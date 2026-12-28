"""Rejudge the claims and candidate Sources recorded in a pipeline checkpoint, without running the rest of the pipeline, to compare judge models chosen by env as in the pipeline (e.g. ``LLM_PROVIDER=mistral`` or ``OLLAMA_JUDGE_MODEL=gemma4:12b``)."""

import argparse
import json
import logging
from collections import Counter, defaultdict
from collections.abc import Callable, Container
from dataclasses import astuple, dataclass
from functools import partial
from hashlib import sha256
from pathlib import Path
from time import time
from typing import Any, TypedDict, cast

from langchain_core.runnables import RunnableLambda
from langfuse import Evaluation
from langfuse.api import NotFoundError

from app.agents.relevance import judge_evidence
from app.core.claim import Claim, evidence_search, with_hits, with_judgments
from app.core.config import get_settings
from app.core.tracing import get_langfuse, get_langfuse_handler
from app.core.verdict import decide, kind_of
from app.prompts.agents import load_prompts
from app.utils.llm import configured_models, ensure_llm_available
from evaluation.evaluate_pipeline import (
    CheckpointMismatchError,
    MissingDatasetItemsError,
    SampleFailedError,
    git_describe,
    langfuse_run_name,
    load_checkpoint,
    prepare_checkpoint,
    replayed_hits,
)
from evaluation.load_data import STANCES_PATH

logger = logging.getLogger(__name__)

# Order in which the investigator gathers a claim's source results.
_SOURCE_ORDER = ("europepmc", "pubmed", "openfda", "cima")

_LABELS = ("verdadera", "falsa")

_FIRM = ("supports", "contradicts")

# Langfuse dataset with one item per claim and all its labelled Sources, which evaluation.upload_datasets creates.
JUDGE_DATASET = "judge-stances-by-claim-es"


@dataclass(frozen=True)
class JudgeCase:
    """A recorded sample, its label and its claim with the candidate Sources the judge saw."""

    text: str
    expected: str
    claim: Claim


class JudgedSource(TypedDict):
    """Stance the judge gave a candidate Source."""

    url: str
    stance: str


class JudgeRow(TypedDict):
    """The judge's answer for a case and the Verdict it decides with it."""

    text: str
    claim: str
    expected: str
    sources: list[JudgedSource]
    predicted: str


@dataclass(frozen=True)
class StanceLabel:
    """Correct Stance of a Source for a claim, labelled by hand."""

    claim: str
    url: str
    label: str
    stance: str
    reason: str


def load_cases(path: Path) -> list[JudgeCase]:
    """Cases of a pipeline checkpoint, the samples of one translated claim with some candidate Source."""
    cases: list[JudgeCase] = []
    rows = list(load_checkpoint(path).values())
    for row in rows:
        translated = row.get("translated") or []
        # With several claims the row does not say which searches belong to which.
        if len(translated) != 1 or not translated[0] or "evidence" not in row:
            continue
        calls = sorted(
            (call for call in row["evidence"] if call["hits"] is not None),
            key=lambda call: _SOURCE_ORDER.index(call["source"]),
        )
        found = with_hits(
            Claim(index=0, text=row["extracted"][0], text_en=translated[0]),
            [hit for call in calls for hit in replayed_hits(call)],
        )
        if found.evidence:
            cases.append(
                JudgeCase(text=row["text"], expected=row["expected"], claim=found)
            )
    logger.info("%d casos de %d muestras grabadas", len(cases), len(rows))
    return cases


# Judges one case and returns its row, or None if it got no usable answer and is left for the resume.
JudgeOne = Callable[[JudgeCase], JudgeRow | None]

# Runs one case through the judge as an experiment item.
RunCase = Callable[[JudgeCase, JudgeOne], JudgeRow | None]


def judge_case(prompt_text: str, progress: str, case: JudgeCase) -> JudgeRow | None:
    """Judge a case and decide its Verdict, or return None if the judge fails or gives no usable answer."""
    try:
        judgments = judge_evidence(prompt_text, case.claim.text_en, case.claim.evidence)
    except Exception:
        logger.exception("%s fallo al juzgar; se reintentará al reanudar", progress)
        return None
    # An unusable answer is not saved as a judgment either, so it is retried on resume.
    if judgments is None:
        logger.warning("%s respuesta inservible del juez; se reintentará", progress)
        return None
    judged = with_judgments(case.claim, judgments)
    verdict = decide([judged], evidence_search([judged]))
    return {
        "text": case.text,
        "claim": case.claim.text,
        "expected": case.expected,
        "sources": [
            {"url": item.url, "stance": judgment.stance}
            for item, judgment in zip(case.claim.evidence, judgments, strict=True)
        ],
        "predicted": verdict.label,
    }


def judge_cases(
    cases: list[JudgeCase],
    prompt_text: str,
    checkpoint_path: Path,
    minutes: float | None = None,
    run_case: RunCase | None = None,
) -> list[JudgeRow]:
    """Judge the cases without a checkpoint row, where an unanswered one is not saved and is retried on resume."""
    done = cast(dict[str, JudgeRow], load_checkpoint(checkpoint_path))
    pending = [case for case in cases if case.text not in done]
    deadline = time() + minutes * 60 if minutes else None

    with checkpoint_path.open("a", encoding="utf-8") as handle:
        for i, case in enumerate(pending, start=1):
            # A time budget leaves the run at a point it resumes from.
            if deadline is not None and time() > deadline:
                logger.info(
                    "Presupuesto agotado con %d casos pendientes", len(pending) - i + 1
                )
                break
            judge = partial(judge_case, prompt_text, f"[{i}/{len(pending)}]")
            row = run_case(case, judge) if run_case else judge(case)
            if row is None:
                continue
            done[case.text] = row
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
            handle.flush()
            logger.info(
                "[%d/%d] esperado=%s predicho=%s",
                i,
                len(pending),
                case.expected,
                row["predicted"],
            )
    return [done[case.text] for case in cases if case.text in done]


def compute_judge_metrics(rows: list[JudgeRow]) -> dict:
    """Hits on firm Verdicts and the spread of Stances by the real label."""
    firm = [row for row in rows if kind_of(row["predicted"]) != "uncertain"]
    correct = sum(row["predicted"] == row["expected"] for row in firm)
    return {
        "judged": len(rows),
        "firm": len(firm),
        "correct": correct,
        "accuracy": correct / len(firm) if firm else 0.0,
        "false_as_true": sum(
            row["expected"] == "falsa" and row["predicted"] == "verdadera"
            for row in firm
        ),
        "true_as_false": sum(
            row["expected"] == "verdadera" and row["predicted"] == "falsa"
            for row in firm
        ),
        "stances": {
            label: Counter(
                source["stance"]
                for row in rows
                if row["expected"] == label
                for source in row["sources"]
            )
            for label in _LABELS
        },
    }


def load_stance_labels(path: Path) -> list[StanceLabel]:
    """Read the hand-labelled Stances from a JSONL, one per claim and Source pair."""
    with path.open(encoding="utf-8") as handle:
        records = [json.loads(line) for line in handle if line.strip()]
    return [
        StanceLabel(
            claim=record["claim"],
            url=record["url"],
            label=record["label"],
            stance=record["stance"],
            reason=record["reason"],
        )
        for record in records
    ]


def labels_version(labels: list[StanceLabel]) -> str:
    """Short hash of the labelled Stances, whatever their order."""
    stances = sorted(astuple(label) for label in labels)
    return sha256(json.dumps(stances).encode()).hexdigest()[:16]


def score_stances(rows: list[JudgeRow], labels: list[StanceLabel]) -> dict:
    """Compare the judge's Stances with the labelled ones: unfounded firm ones, extra discards and inverted polarity."""
    judged = {
        (row["claim"], source["url"]): source["stance"]
        for row in rows
        for source in row["sources"]
    }
    scored = [
        (label, judged[(label.claim, label.url)])
        for label in labels
        if (label.claim, label.url) in judged
    ]
    loose = [
        (label, stance)
        for label, stance in scored
        if stance in _FIRM and label.stance not in _FIRM
    ]
    return {
        "labels": len(labels),
        "scored": len(scored),
        "agreed": sum(stance == label.stance for label, stance in scored),
        "judge_firm": sum(stance in _FIRM for _, stance in scored),
        "loose": len(loose),
        # The ones that push their claim towards the wrong Verdict.
        "loose_wrong_way": sum(
            (label.label, stance)
            in (("verdadera", "contradicts"), ("falsa", "supports"))
            for label, stance in loose
        ),
        "loose_reasons": Counter(label.reason for label, _ in loose),
        "gold_firm": sum(label.stance in _FIRM for label, _ in scored),
        "strict": sum(
            label.stance in _FIRM and stance not in _FIRM for label, stance in scored
        ),
        "polarity": sum(
            label.stance in _FIRM and stance in _FIRM and stance != label.stance
            for label, stance in scored
        ),
    }


def format_stance_report(scores: dict) -> str:
    """Compose the report of Stances against the hand-labelled ones."""

    def share(part: int, whole: int) -> str:
        return f"{part}/{whole} ({part / whole:.1%})" if whole else f"{part}/0"

    reasons = " · ".join(
        f"{reason} {n}" for reason, n in scores["loose_reasons"].most_common()
    )
    return "\n".join(
        [
            "",
            f"Posturas etiquetadas: {scores['scored']}/{scores['labels']} puntuadas",
            f"  Acuerdo             : {share(scores['agreed'], scores['scored'])}",
            f"  Firmes sin base     : {share(scores['loose'], scores['judge_firm'])}"
            f" · {scores['loose_wrong_way']} hacia el veredicto equivocado",
            f"    por motivo        : {reasons or '-'}",
            f"  Descartes de más    : {share(scores['strict'], scores['gold_firm'])}",
            f"  Polaridad invertida : {scores['polarity']}",
        ]
    )


def score_case(*, output: dict, expected_output: dict, **_: Any) -> list[Evaluation]:
    """Score a claim's Stances by the share of its labelled Sources that the judge agrees on, naming the others."""
    judged, labelled = output["stances"], expected_output["stances"]
    seen = [url for url in labelled if url in judged]
    if not seen:
        return []
    missed = [
        f"{url}: {judged[url]} (etiqueta {labelled[url]})"
        for url in seen
        if judged[url] != labelled[url]
    ]
    return [
        Evaluation(
            name="stance_agreement",
            value=1 - len(missed) / len(seen),
            comment="\n".join(missed) or None,
        )
    ]


def stance_run_scores(scores: dict) -> dict[str, float]:
    """Turn the counts of score_stances into run scores, with rates so runs over different cases compare."""
    rates = {
        "stance_agreement": (scores["agreed"], scores["scored"]),
        "loose_rate": (scores["loose"], scores["judge_firm"]),
        "strict_rate": (scores["strict"], scores["gold_firm"]),
    }
    return {
        **{name: part / whole for name, (part, whole) in rates.items() if whole},
        "scored_sources": scores["scored"],
        "loose_wrong_way": scores["loose_wrong_way"],
        "polarity_inverted": scores["polarity"],
    }


class JudgeExperiment:
    """Run the labelled cases as a scored Langfuse experiment, one dataset item and one judge call per claim as in production."""

    def __init__(
        self, client: Any, labels: list[StanceLabel], run_name: str, run: dict
    ) -> None:
        self._client = client
        self._run_name = run_name
        self._labelled: dict[str, dict[str, str]] = defaultdict(dict)
        for label in labels:
            self._labelled[label.claim][label.url] = label.stance
        try:
            items = client.get_dataset(JUDGE_DATASET).items
        except NotFoundError:
            items = []
        self._items = {item.input["claim"]: item for item in items}
        # Item scores read the dataset and run scores the labels, so both must hold the same Stances.
        outdated = sum(
            claim not in self._items
            or self._items[claim].expected_output != {"stances": stances}
            for claim, stances in self._labelled.items()
        )
        if outdated:
            raise MissingDatasetItemsError(
                f"{outdated} afirmaciones faltan en el dataset {JUDGE_DATASET} de Langfuse "
                "o tienen otras posturas; súbelo con "
                f"python -m evaluation.upload_datasets {JUDGE_DATASET}."
            )
        # Langfuse takes metadata as strings only.
        self._metadata = {
            key: value
            if isinstance(value, str)
            else json.dumps(value, ensure_ascii=False)
            for key, value in run.items()
            if value is not None
        }
        # Fixed by the dataset and run name, so every case and a resume share one experiment.
        self.experiment_id = client.create_trace_id(seed=f"{JUDGE_DATASET}/{run_name}")

    def labelled_sources(self, case: JudgeCase) -> int:
        """Candidate Sources of the case with a labelled Stance, where a case without any is left out of the experiment."""
        stances = self._labelled.get(case.claim.text, {})
        return sum(item.url in stances for item in case.claim.evidence)

    def one_case_per_claim(
        self, cases: list[JudgeCase], judged: Container[str]
    ) -> list[JudgeCase]:
        """Drop the cases that repeat a sample or a claim, since each claim has a single dataset item."""
        texts: set[str] = set()
        claims: set[str] = set()
        kept: list[JudgeCase] = []

        def priority(case: JudgeCase) -> tuple[bool, int]:
            # A resume keeps the repeat it already judged, and a new run the one with most labelled Sources.
            return case.text in judged, self.labelled_sources(case)

        for case in sorted(cases, key=priority, reverse=True):
            if case.text not in texts and case.claim.text not in claims:
                texts.add(case.text)
                claims.add(case.claim.text)
                kept.append(case)
        return kept

    def __call__(self, case: JudgeCase, judge: JudgeOne) -> JudgeRow | None:
        """Judge a case under its dataset item, or directly when no label scores it."""
        if not self.labelled_sources(case):
            return judge(case)
        rows: list[JudgeRow] = []
        unexpected: list[Exception] = []

        def judge_traced(_claim: str) -> JudgeRow | None:
            return judge(case)

        def task(**_: Any) -> dict:
            try:
                # The callback reaches the judge's own chain, so the trace shows its prompt and answer.
                row = RunnableLambda(judge_traced, name="judge").invoke(
                    case.claim.text_en, config={"callbacks": [get_langfuse_handler()]}
                )
            except Exception as exc:
                unexpected.append(exc)
                raise
            if row is None:
                raise SampleFailedError("El caso falló; se reintentará al reanudar.")
            rows.append(row)
            return {
                "stances": {s["url"]: s["stance"] for s in row["sources"]},
                "label": row["predicted"],
            }

        self._client.run_experiment(
            name=JUDGE_DATASET,
            run_name=self._run_name,
            experiment_id=self.experiment_id,
            data=[self._items[case.claim.text]],
            task=task,
            evaluators=[score_case],
            metadata=self._metadata,
        )
        # Langfuse only logs a task's error, so a bug is raised here instead of failing every case.
        if unexpected:
            raise unexpected[0]
        return rows[0] if rows else None

    def record_scores(self, scores: dict) -> None:
        """Score the experiment with score_stances over all its rows, resumed ones included."""
        for name, value in stance_run_scores(scores).items():
            self._client.create_score(
                dataset_run_id=self.experiment_id,
                # A fixed id per score, so a resumed run updates it instead of adding one.
                score_id=f"{self.experiment_id}-{name}",
                name=name,
                value=value,
            )
        self._client.flush()


def format_judge_report(metrics: dict, run: dict, cases: int) -> str:
    """Compose the judge report: the configuration, the Verdicts and the spread of Stances."""
    lines = [
        "",
        "===== Evaluación del juez =====",
        f"Proveedor : {run['provider']} · git {run.get('git') or 'desconocido'}",
        f"Juez      : {run['models']['judge']} · prompt {run['prompts']['judge']}",
        f"Casos     : {', '.join(Path(p).name for p in run['replay_evidence'])}",
        f"Juzgados  : {metrics['judged']}/{cases}",
        f"Firmes    : {metrics['firm']} · aciertos {metrics['correct']} "
        f"({metrics['accuracy']:.1%})",
        f"falsa→verdadera {metrics['false_as_true']} · "
        f"verdadera→falsa {metrics['true_as_false']}",
        "",
        "Posturas por etiqueta real (s:c = supports por contradicts):",
    ]
    for label, counts in metrics["stances"].items():
        supports, contradicts = counts["supports"], counts["contradicts"]
        ratio = f"{supports / contradicts:.2f}" if contradicts else "∞"
        lines.append(
            f"  {label:<10} supports {supports:>4} · contradicts {contradicts:>4} · "
            f"inconclusive {counts['inconclusive']:>4} · unrelated {counts['unrelated']:>4}"
            f" · s:c {ratio}"
        )
    return "\n".join(lines)


def main() -> dict:
    """Script entry point that judges the recorded cases and prints the report."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cases",
        required=True,
        nargs="+",
        metavar="CKPT",
        help="Checkpoints del pipeline con la evidencia bruta grabada que se vuelve a juzgar.",
    )
    parser.add_argument(
        "--checkpoint", required=True, help="Ruta del checkpoint JSONL de esta corrida."
    )
    parser.add_argument(
        "--fresh",
        action="store_true",
        help="Ignora cualquier checkpoint previo y juzga desde cero.",
    )
    parser.add_argument(
        "--minutes",
        type=float,
        default=None,
        help="Deja de empezar casos pasado este tiempo; la corrida se reanuda después.",
    )
    parser.add_argument(
        "--stance-labels",
        default=None,
        metavar="JSONL",
        help="Posturas etiquetadas a mano con las que puntuar cada fuente juzgada.",
    )
    parser.add_argument(
        "--langfuse-run",
        default=None,
        type=langfuse_run_name,
        metavar="NOMBRE",
        help=f"Registra la corrida como experimento de Langfuse con este nombre, sobre el dataset {JUDGE_DATASET}; usa un nombre nuevo por corrida desde cero.",
    )
    args = parser.parse_args()

    cases_paths = [Path(path).resolve() for path in args.cases]
    checkpoint_path = Path(args.checkpoint)
    if checkpoint_path.resolve() in cases_paths:
        raise SystemExit("--cases debe apuntar a otros checkpoints que --checkpoint.")
    cases = [case for path in cases_paths for case in load_cases(path)]
    if not cases:
        raise SystemExit(
            "Los checkpoints de --cases no existen o no tienen casos de una afirmación."
        )
    labels_path = Path(args.stance_labels) if args.stance_labels else None
    if args.langfuse_run:
        # The dataset holds the repo's labels, so no other file can score its experiment.
        repo_labels = Path(STANCES_PATH)
        if labels_path and labels_path.resolve() != repo_labels.resolve():
            raise SystemExit(
                f"--langfuse-run solo admite las posturas de {repo_labels.name}, "
                "las del dataset de Langfuse."
            )
        labels_path = repo_labels
        if not get_settings().langfuse_enabled():
            raise SystemExit(
                "--langfuse-run exige LANGFUSE_PUBLIC_KEY y LANGFUSE_SECRET_KEY."
            )
    labels = load_stance_labels(labels_path) if labels_path else None

    checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
    if args.fresh:
        checkpoint_path.unlink(missing_ok=True)

    ensure_llm_available()

    prompts = load_prompts()
    # Run identity, since resuming with another judge would mix results.
    run = {
        "provider": get_settings().llm_provider_name(),
        "models": {"judge": configured_models()["judge"]},
        "prompts": {"judge": prompts.judge.version},
        "replay_evidence": [str(path) for path in cases_paths],
        "git": git_describe(),
        # Part of the identity, so an experiment's run scores only count its own rows.
        "langfuse_run": args.langfuse_run,
    }
    if args.langfuse_run and labels is not None:
        run["stance_labels"] = labels_version(labels)
    try:
        recorded = prepare_checkpoint(checkpoint_path, run)
    except CheckpointMismatchError as exc:
        raise SystemExit(str(exc)) from exc
    # The items already scored would keep the old labels while the run scores took the new ones.
    if recorded.get("stance_labels") != run.get("stance_labels"):
        raise SystemExit(
            "Las posturas etiquetadas cambiaron desde que empezó esta corrida; "
            "usa otro nombre en --langfuse-run y otro --checkpoint."
        )
    run = recorded

    experiment: JudgeExperiment | None = None
    if args.langfuse_run and labels is not None:
        try:
            experiment = JudgeExperiment(get_langfuse(), labels, args.langfuse_run, run)
        except MissingDatasetItemsError as exc:
            raise SystemExit(str(exc)) from exc
        repeated = len(cases)
        cases = experiment.one_case_per_claim(cases, load_checkpoint(checkpoint_path))
        repeated -= len(cases)
        if repeated:
            logger.info("%d casos repetidos se dejan fuera", repeated)
        covered = sum(experiment.labelled_sources(case) > 0 for case in cases)
        if not covered:
            raise SystemExit("Ningún caso de --cases tiene posturas etiquetadas.")
        logger.info("%d de %d casos van al experimento", covered, len(cases))

    rows = judge_cases(
        cases,
        prompts.judge.text,
        checkpoint_path,
        args.minutes,
        experiment,
    )
    metrics = compute_judge_metrics(rows)
    print(format_judge_report(metrics, run, len(cases)))
    if labels is not None:
        metrics["stance_labels"] = score_stances(rows, labels)
        print(format_stance_report(metrics["stance_labels"]))
        # With nothing scored the counts are all zero, which would read as a perfect run.
        if experiment is not None and metrics["stance_labels"]["scored"]:
            experiment.record_scores(metrics["stance_labels"])
    return metrics


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s"
    )
    main()
