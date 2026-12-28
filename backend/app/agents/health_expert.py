"""Health expert agent that takes the Verdict from the Stance of the retrieved literature and explains it in rigorous medical terms."""

import logging
import re
from collections.abc import Sequence
from dataclasses import replace
from difflib import SequenceMatcher
from functools import lru_cache
from typing import Annotated, Any

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import Runnable
from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    ValidationError,
    create_model,
    model_validator,
)

from app.agents import sanitize
from app.agents.numbered_answers import NumberedAnswers
from app.agents.state import AgentState
from app.core.claim import Claim, Evidence, source_records
from app.core.config import get_settings
from app.core.report import Report, SummaryPoint
from app.core.verdict import decide
from app.prompts.agents import HealthExpertPrompt, Prompts
from app.utils.llm import build_chat_model
from app.utils.sentences import plain_text

logger = logging.getLogger(__name__)

_neutralize_delimiters = sanitize.neutralize_delimiters

# Spanish phrase the evidence block uses for each Stance.
_STANCE_LABEL = {
    "supports": "respalda",
    "contradicts": "contradice",
    "inconclusive": "no es concluyente sobre",
}

# Tells the report why such a Source settles nothing, whatever result its abstract gives.
_SUBJECTS_NOTE = {
    "animal": "\n  Estudio: hecho solo en animales, no en personas",
    "in_vitro": "\n  Estudio: hecho solo en laboratorio, no en personas",
}

# The design shows a short summary, so the schema has room for this many points.
_SUMMARY_POINTS = 4

# Hard cap on the band headline, above the prompt's 70 characters; same cap as the CHECK on analysis_history.headline.
HEADLINE_MAX_CHARS = 75

_SPACE_BEFORE_PUNCTUATION = re.compile(r"\s+([.,;:])")
# A web address or email a GFM renderer would link: a scheme URL, mailto: or xmpp:, www. or an email, with an autolink's "<".
_URL = re.compile(
    r"<?(?:[a-z][a-z0-9+.-]*://|(?:mailto|xmpp):|www\.)\S+|<?[\w.+-]+@[\w-]+(?:\.[\w-]+)+>?",
    re.IGNORECASE,
)
# A whole number, never part of a decimal such as "1.5" or a range such as "1-3", "1–3" or "1 - 3".
_NUMBER = re.compile(r"(?<![\d.\-–])(?<![\-–] )\d+(?!\.?\d|\s?[\-–]\s?\d)")


def _text(value: Any) -> Any:
    """A sentence as text, or empty when Mistral sends null or anything but text."""
    return value if isinstance(value, str) else ""


def _source_numbers(value: Any) -> Any:
    """Source numbers as integers, also when Mistral writes them as "[1]", 1.0, a bare number or null."""
    items = value if isinstance(value, list) else [value]
    return [n for item in items for n in _numbers_in(item)]


def _numbers_in(item: Any) -> list[int]:
    """The Source numbers one item of the list holds; a bool, null or fraction holds none."""
    if isinstance(item, str):
        return [int(n) for n in _NUMBER.findall(item)]
    if isinstance(item, bool):
        return []
    if isinstance(item, int):
        return [item]
    if isinstance(item, float) and item.is_integer():
        return [int(item)]
    return []


_Sentence = Annotated[str, BeforeValidator(_text)]
_Sources = Annotated[list[int], BeforeValidator(_source_numbers)]

# A short summary may need only two points, so the rest default to empty.
_REQUIRED_POINTS = 2


def _summary_fields() -> dict[str, Any]:
    """One text field and one Sources field per summary point, all top level, since Mistral flattens nested objects."""
    fields: dict[str, Any] = {}
    for n in range(1, _SUMMARY_POINTS + 1):
        required = n <= _REQUIRED_POINTS
        fields[f"point_{n}"] = (
            _Sentence,
            Field(
                ... if required else "",
                description=f"Frase {n} del resumen, sin números de fuentes; vacía si el resumen ya está completo.",
            ),
        )
        fields[f"point_{n}_sources"] = (
            _Sources,
            Field(
                ... if required else [],
                description=f"Números de las fuentes que respaldan la frase {n}, como 1 para 'Fuente 1'; vacía si ninguna.",
            ),
        )
    return fields


class _Answers(BaseModel):
    """Base of the report schema, where an extra field invalidates the answer and a missing one reads as empty."""

    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def _fill_missing(cls, data: Any) -> Any:
        """Read a field Mistral left out as empty, while the schema keeps it required so Mistral rarely does."""
        if not isinstance(data, dict):
            return data
        empty = {
            name: [] if name.endswith("_sources") else "" for name in cls.model_fields
        }
        return {**empty, **data}


_ReportAnswer = create_model(
    "_ReportAnswer",
    __base__=_Answers,
    headline=(
        _Sentence,
        Field(
            ...,
            description="Titular del informe, de 60 a 70 caracteres, unas 10 palabras como mucho, y sin punto final.",
        ),
    ),
    **_summary_fields(),
)


# One reason per claim, which Ollama enforces; one that Mistral leaves out or writes for another claim is dropped and logged.
REPORT = NumberedAnswers(
    name="HealthExpertReport",
    field="reason",
    answer=_Sentence,
    description="Por qué la afirmación copiada en claim_{n} recibe su veredicto, según las fuentes, sin repetir la afirmación ni su veredicto.",
    base=_ReportAnswer,
    # By number alone, Mistral often wrote reasons under other claims.
    copied=("claim", "Texto de la afirmación {n}, copiado tal cual y sin traducir."),
)


def _build_evidence_block(
    prompt: HealthExpertPrompt, claims: Sequence[Claim], numbers: dict[str, int]
) -> str:
    """List each shown Source once, under the number it is cited by, with its Stances and abstract as DATA."""
    stances: dict[str, list[str]] = {}
    items: dict[str, Evidence] = {}
    for position, claim in enumerate(claims, start=1):
        for item in claim.evidence:
            items.setdefault(item.url, item)
            stance = _STANCE_LABEL.get(item.stance or "", "no se juzgó frente a")
            stances.setdefault(item.url, []).append(
                f"{stance} la afirmación {position}"
            )

    lines = []
    for url, item in items.items():
        # Plain text, so the model has no tag or exponent markup to copy into the report.
        title = _neutralize_delimiters(plain_text(item.title)).strip()
        if not title:
            continue
        meta = ", ".join(
            part.strip()
            for part in (_neutralize_delimiters(item.source or ""), item.year or "")
            if part.strip()
        )
        abstract = _neutralize_delimiters(plain_text(item.abstract or "")).strip()
        lines.append(
            f"Fuente {numbers[url]}: {title}"
            + (f" ({meta})" if meta else "")
            + f"\n  Postura: {'; '.join(stances[url])}"
            + _SUBJECTS_NOTE.get(item.study_type or "", "")
            + f"\n  Resumen: {abstract or 'no disponible'}"
        )

    if not lines:
        return prompt.evidence_missing
    return prompt.evidence_sources.format(listing="\n".join(lines))


# The second try only completes the report of a decided Verdict, so it gets few retries and 30 s, about twice what Mistral takes for 8 Claims.
_SECOND_TRY_TIMEOUT_SECONDS = 30
_SECOND_TRY_MAX_RETRIES = 1


@lru_cache(maxsize=2)
def get_health_expert_llm(second_try: bool = False) -> BaseChatModel:
    """Return the configured health expert LLM, cached, with tighter limits for the second try."""
    if not second_try:
        return build_chat_model("health_expert")
    return build_chat_model(
        "health_expert",
        timeout=_SECOND_TRY_TIMEOUT_SECONDS,
        max_retries=_SECOND_TRY_MAX_RETRIES,
    )


@lru_cache(maxsize=16)
def get_report_chain(claims: int, second_try: bool = False) -> Runnable[Any, Any]:
    """Return the report chain for ``claims`` claims, cached by count and try."""
    # As a tool call, its default, Mistral often split the report into several calls or added fields.
    mistral = get_settings().llm_provider_name() == "mistral"
    options: dict[str, Any] = {"method": "json_schema"} if mistral else {}
    return get_health_expert_llm(second_try).with_structured_output(
        REPORT.schema(claims), **options
    )


def _clean(text: str) -> str:
    """A model sentence on one line without tags or web addresses, its other text as written, so "<LSN" stays intact."""
    # Addresses go last, after spacing is closed up, so "www .x" cannot rejoin once removed.
    text = _URL.sub(" ", _SPACE_BEFORE_PUNCTUATION.sub(r"\1", plain_text(text)))
    return _SPACE_BEFORE_PUNCTUATION.sub(r"\1", " ".join(text.split()))


def _headline(raw: str) -> str | None:
    """The model's headline without a final period, or ``None`` when it is empty or too long for the band."""
    headline = _clean(raw).rstrip(".").rstrip()
    if not headline or len(headline) > HEADLINE_MAX_CHARS:
        return None
    return headline


def _names_claim(copy: str, position: int, claims: Sequence[str]) -> bool:
    """Whether the copy, shortened or not, fits the claim at ``position`` better than any other; a lone claim has none to be confused with."""
    if len(claims) == 1:
        return True
    fits = [_fit(copy, claim) for claim in claims]
    own = fits[position]
    return own > (0, 0) and all(
        own > fit or claim == claims[position]
        for fit, claim in zip(fits, claims, strict=True)
    )


def _fit(copy: str, claim: str) -> tuple[float, float]:
    """How much of the copy is in the claim and, to break ties, how alike the two are."""
    written, words = _words(copy), _words(claim)
    matcher = SequenceMatcher(None, written, words, autojunk=False)
    matched = sum(block.size for block in matcher.get_matching_blocks())
    return matched / max(len(written), 1), matcher.ratio()


def _words(text: str) -> list[str]:
    """The words and comparison signs of a text in lowercase, so other punctuation never tells two copies apart."""
    return re.findall(r"\w+|[<>≤≥=+]", text.casefold())


def _report(
    answer: Any, claims: Sequence[str], numbers: Sequence[int]
) -> Report | None:
    """The validated answer as a Report citing only Sources the model was shown, or ``None`` when nothing usable is left."""
    known = set(numbers)
    summary = []
    for n in range(1, _SUMMARY_POINTS + 1):
        text = _clean(getattr(answer, f"point_{n}"))
        if not text:
            continue
        cited = dict.fromkeys(
            source
            for source in getattr(answer, f"point_{n}_sources")
            if source in known
        )
        summary.append(SummaryPoint(text=text, sources=tuple(s - 1 for s in cited)))
    size = len(claims)
    # The model may order the reasons its own way, so each one counts only under the claim copied before it.
    pairs = zip(REPORT.copies(answer, size), REPORT.in_order(answer, size), strict=True)
    reasons = tuple(
        (_clean(reason) or None) if _names_claim(copy, position, claims) else None
        for position, (copy, reason) in enumerate(pairs)
    )
    missing = [n for n, reason in enumerate(reasons, start=1) if reason is None]
    if missing:
        logger.warning("[Experto] Falta el porqué de las afirmaciones %s", missing)
    if not summary and not any(reasons):
        return None
    return Report(
        headline=_headline(answer.headline), summary=tuple(summary), reasons=reasons
    )


def _ask(
    chain: Runnable[Any, Any],
    messages: list,
    claims: Sequence[str],
    numbers: Sequence[int],
) -> Report | None:
    """Ask the model for the report once, or ``None`` when its answer is unusable."""
    try:
        answer = chain.invoke(messages)
    except (ValidationError, OutputParserException):
        answer = None
    # Structured output gives None when the model answers in prose or its tool call is malformed.
    return None if answer is None else _report(answer, claims, numbers)


def _second_try(
    first: Report | None, messages: list, claims: Sequence[str], numbers: Sequence[int]
) -> Report | None:
    """Ask once more and complete the first report with the answer, or keep it as it was if that fails."""
    logger.warning("[Experto] Informe incompleto; se pide otra vez")
    try:
        chain = get_report_chain(len(claims), second_try=True)
        second = _ask(chain, messages, claims, numbers)
    except Exception:
        # The Verdict is already decided, so no failure of this optional call may lose it.
        logger.exception("[Experto] Segundo intento fallido")
        return first
    if first is None or second is None:
        return first or second
    return Report(
        headline=first.headline or second.headline,
        summary=first.summary or second.summary,
        reasons=tuple(
            kept or added
            for kept, added in zip(first.reasons, second.reasons, strict=True)
        ),
    )


def _write_report(
    messages: list, claims: Sequence[str], numbers: Sequence[int]
) -> Report | None:
    """Ask for the report, and once more if it comes back unusable or without any of its reasons."""
    report = _ask(get_report_chain(len(claims)), messages, claims, numbers)
    incomplete = report is None or not all(report.reasons)
    # Self-hosted Ollama enforces the schema and queues calls behind other analyses, so it gets no second try.
    if incomplete and get_settings().llm_provider_name() != "ollama":
        report = _second_try(report, messages, claims, numbers)
    if report is None:
        logger.warning("[Experto] Respuesta inservible; el análisis queda sin informe")
    return report


def health_expert(state: AgentState, prompts: Prompts) -> AgentState:
    """Check the extracted claims against the Stance of the retrieved literature and write the medical report with the configured LLM."""
    logger.info("[Experto] Evaluando afirmaciones y redactando informe médico")

    claims = state.get("shown_claims", [])

    if not claims:
        return {"verdict": None, "report": None}

    prompt = prompts.health_expert
    system_prompt = SystemMessage(content=prompt.text)

    # The Stance of the literature is the only source of the Verdict.
    verdict = decide(claims, state["evidence_search"])

    # Asked for a reason per claim of a long text, Mistral often leaves them all out, and an unsearched claim has none to give.
    explained = [p for p, claim in enumerate(claims) if claim.searched] or list(
        range(len(claims))
    )
    # Each claim numbered with its Verdict, so the report can say which ones are false.
    statements = "".join(
        f"- Afirmacion {n}: '{_neutralize_delimiters(verdict.claims[p].text)}' (veredicto: {verdict.claims[p].label})\n"
        for n, p in enumerate(explained, start=1)
    )
    unexplained = len(claims) - len(explained)

    # Sources are numbered in the order they are stored, so a citation points at the stored one.
    numbers = {
        record["url"]: n for n, record in enumerate(source_records(claims), start=1)
    }
    evidence_block = _build_evidence_block(
        prompt, [claims[p] for p in explained], numbers
    )

    # An uncertain Verdict must not read as a firm conclusion, so the report explains the ambiguity.
    if verdict.kind == "uncertain":
        verdict_line = prompt.verdict_uncertain
    else:
        verdict_line = prompt.verdict_certain.format(
            label=verdict.label, confidence=verdict.confidence * 100
        )
    # Each Verdict asks the headline for something else: confirm, correct or say what is missing.
    closing_line = {
        "real": prompt.closing_real,
        "fake": prompt.closing_fake,
        "mixed": prompt.closing_mixed,
        "uncertain": prompt.closing_uncertain,
    }[verdict.kind]

    expert_message = HumanMessage(
        content=prompt.user_message.format(
            verdict_line=verdict_line,
            statements=statements,
            unsearched=(
                prompt.unsearched_claims.format(count=unexplained)
                if unexplained
                else ""
            ),
            evidence_block=evidence_block,
            closing_line=closing_line,
        )
    )

    # The report does not decide the label, so evaluation skips it to save tokens.
    if not get_settings().health_expert_explanation_enabled:
        logger.info("[Experto] Explicación desactivada; solo se calcula el veredicto")
        return {"verdict": verdict, "report": None}

    logger.info("[Experto] Generando informe médico")
    report = _write_report(
        [system_prompt, expert_message],
        [verdict.claims[p].text for p in explained],
        list(numbers.values()),
    )
    if report:
        reasons: list[str | None] = [None] * len(claims)
        for p, reason in zip(explained, report.reasons, strict=True):
            reasons[p] = reason
        report = replace(report, reasons=tuple(reasons))
    logger.info("[Experto] Informe médico generado")
    return {"verdict": verdict, "report": report}
