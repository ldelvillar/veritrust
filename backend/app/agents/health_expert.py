"""Health expert agent that takes the Verdict from the Stance of the retrieved literature and explains it in rigorous medical terms."""

import logging
import re
from collections.abc import Sequence
from functools import lru_cache
from typing import Any

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import Runnable
from pydantic import BaseModel, ConfigDict, Field, ValidationError, create_model

from app.agents import sanitize
from app.agents.numbered_answers import NumberedAnswers
from app.agents.state import AgentState
from app.core.claim import Claim, Evidence, source_records
from app.core.config import get_settings
from app.core.report import Report, SummaryPoint
from app.core.verdict import decide
from app.prompts.agents import HealthExpertPrompt, Prompts
from app.utils.llm import build_chat_model

logger = logging.getLogger(__name__)

_neutralize_delimiters = sanitize.neutralize_delimiters

# Spanish phrase the evidence block uses for each Stance.
_STANCE_LABEL = {
    "supports": "respalda",
    "contradicts": "contradice",
    "inconclusive": "no es concluyente sobre",
}

# The design shows a short summary, so the schema has room for this many points.
_SUMMARY_POINTS = 4

_MARKDOWN_LINK = re.compile(r"\[([^\]]*)\]\([^)]*\)")
_SUPERSCRIPT = re.compile(r"<sup>(.*?)</sup>", re.IGNORECASE | re.DOTALL)
# Anything tag-shaped, autolinks such as <ftp://x> included; "< 50" is not, since a tag starts with a letter.
_TAG = re.compile(r"</?[A-Za-z][^<>]*>")
_URL = re.compile(r"https?://\S+|www\.\S+")
_MARKDOWN = re.compile(r"\*+|`+|^\s*#+\s*", re.MULTILINE)
_SPACE_BEFORE_PUNCTUATION = re.compile(r"\s+([.,;:])")


def _summary_fields() -> dict[str, Any]:
    """One text field and one Sources field per summary point, all top level, since Mistral flattens nested objects."""
    fields: dict[str, Any] = {}
    for n in range(1, _SUMMARY_POINTS + 1):
        fields[f"point_{n}"] = (
            str,
            Field(
                description=f"Frase {n} del resumen, sin números de fuentes; vacía si el resumen ya está completo."
            ),
        )
        fields[f"point_{n}_sources"] = (
            list[int],
            Field(
                description=f"Números [n] de las fuentes que respaldan la frase {n}; vacía si ninguna."
            ),
        )
    return fields


class _Answers(BaseModel):
    """Base of the report schema, where an extra field invalidates the answer."""

    model_config = ConfigDict(extra="forbid")


_ReportAnswer = create_model("_ReportAnswer", __base__=_Answers, **_summary_fields())


# One reason per claim, so the model cannot merge, drop or add claims.
REPORT = NumberedAnswers(
    name="HealthExpertReport",
    field="reason",
    answer=str,
    description="Por qué la afirmación {n} recibe su veredicto, según las fuentes, sin repetir la afirmación ni su veredicto.",
    base=_ReportAnswer,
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
        title = _neutralize_delimiters(item.title).strip()
        if not title:
            continue
        meta = ", ".join(
            part.strip()
            for part in (_neutralize_delimiters(item.source or ""), item.year or "")
            if part.strip()
        )
        abstract = _neutralize_delimiters(item.abstract or "").strip()
        lines.append(
            f"[{numbers[url]}] {title}"
            + (f" ({meta})" if meta else "")
            + f"\n  Postura: {'; '.join(stances[url])}"
            + f"\n  Resumen: {abstract or 'no disponible'}"
        )

    if not lines:
        return prompt.evidence_missing
    return prompt.evidence_sources.format(listing="\n".join(lines))


@lru_cache(maxsize=1)
def get_health_expert_llm() -> BaseChatModel:
    """Return the configured, cached health expert LLM."""
    return build_chat_model("health_expert")


@lru_cache(maxsize=16)
def get_report_chain(claims: int) -> Runnable[Any, Any]:
    """Return the report chain for ``claims`` claims, cached by count."""
    return get_health_expert_llm().with_structured_output(REPORT.schema(claims))


def _clean(text: str) -> str:
    """A model sentence as plain text, with no markup or links an injected abstract could plant."""
    text = _MARKDOWN_LINK.sub(r"\1", text)
    text = _SUPERSCRIPT.sub(r"^\1", text)
    # A space, so sentences a block tag separated stay apart.
    text = _TAG.sub(" ", text)
    text = _URL.sub("", text)
    text = _MARKDOWN.sub("", text)
    return _SPACE_BEFORE_PUNCTUATION.sub(r"\1", " ".join(text.split()))


def _report(answer: Any, claims: int, numbers: Sequence[int]) -> Report | None:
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
    reasons = tuple(
        _clean(reason) or None for reason in REPORT.in_order(answer, claims)
    )
    if not summary and not any(reasons):
        return None
    return Report(summary=tuple(summary), reasons=reasons)


def _write_report(messages: list, claims: int, numbers: Sequence[int]) -> Report | None:
    """Ask the model for the report, or ``None`` when its answer is unusable."""
    try:
        answer = get_report_chain(claims).invoke(messages)
    except (ValidationError, OutputParserException):
        answer = None
    # Structured output gives None when the model answers in prose or its tool call is malformed.
    report = None if answer is None else _report(answer, claims, numbers)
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

    # Each claim numbered with its Verdict, so the report can say which ones are false.
    all_statements = "".join(
        f"- Afirmacion {n}: '{_neutralize_delimiters(claim.text)}' (veredicto: {claim.label})\n"
        for n, claim in enumerate(verdict.claims, start=1)
    )

    # Sources are numbered in the order they are stored, so a citation points at the stored one.
    numbers = {
        record["url"]: n for n, record in enumerate(source_records(claims), start=1)
    }
    evidence_block = _build_evidence_block(prompt, claims, numbers)

    # An uncertain Verdict must not read as a firm conclusion, so the report explains the ambiguity.
    if verdict.kind == "uncertain":
        verdict_line = prompt.verdict_uncertain
        closing_line = prompt.closing_uncertain
    else:
        verdict_line = prompt.verdict_certain.format(
            label=verdict.label, confidence=verdict.confidence * 100
        )
        closing_line = (
            prompt.closing_mixed if verdict.kind == "mixed" else prompt.closing_certain
        )

    expert_message = HumanMessage(
        content=prompt.user_message.format(
            verdict_line=verdict_line,
            statements=all_statements,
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
        [system_prompt, expert_message], len(verdict.claims), list(numbers.values())
    )
    logger.info("[Experto] Informe médico generado")
    return {"verdict": verdict, "report": report}
