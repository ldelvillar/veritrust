"""Find which Sources studied only animals or laboratory samples, which cannot settle a claim about people."""

import logging
from collections.abc import Sequence
from functools import lru_cache
from typing import Any, Literal

from langchain_core.exceptions import OutputParserException
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable
from langchain_core.runnables.config import ContextThreadPoolExecutor
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from app.agents.numbered_answers import NumberedAnswers
from app.agents.relevance import format_candidates, next_judge_model
from app.agents.sanitize import neutralize_delimiters
from app.core.claim import (
    Claim,
    Evidence,
    StudySubjects,
    with_subjects,
)
from app.prompts.agents import StudySubjectsPrompt
from app.utils.llm import build_chat_model

logger = logging.getLogger(__name__)

# Papers only, since a drug label is about people even where it describes animal tests.
_PAPERS = frozenset({"pubmed", "europepmc"})


class _ClaimSubject(BaseModel):
    """De quién trata la afirmación, que se responde antes que las fuentes."""

    model_config = ConfigDict(extra="forbid")

    claim_about: Literal["people", "other"] = Field(
        description="'people' si trata de la salud o el cuerpo de las personas, 'other' si trata de animales, microbios, alimentos u objetos."
    )

    @model_validator(mode="before")
    @classmethod
    def _fill_missing(cls, data: Any) -> Any:
        """Take a claim to be about people, as nearly all are, when the answer leaves it out, though the schema requires it."""
        return {"claim_about": "people", **data} if isinstance(data, dict) else data


STUDY_SUBJECTS = NumberedAnswers(
    name="StudySubjects",
    field="source",
    answer=StudySubjects,
    description="En quién o en qué se hizo el estudio de la fuente {n}.",
    base=_ClaimSubject,
)


@lru_cache(maxsize=64)
def get_subjects_chain(
    system: str, user: str, sources: int, model: str | None = None
) -> Runnable[dict[str, Any], Any]:
    """Return the chain for ``sources`` papers, cached by prompt, count and model."""
    # The judge's model already reads these abstracts, so this step uses it too.
    llm = build_chat_model("judge", model)
    prompt = ChatPromptTemplate.from_messages([("system", system), ("user", user)])
    return prompt | llm.with_structured_output(STUDY_SUBJECTS.schema(sources))


# When two claims get different answers on a paper, the one that lets it settle the least holds.
_CAUTION: tuple[StudySubjects | None, ...] = (
    None,
    "other",
    "people",
    "laboratory",
    "animals",
)


class _UnusableAnswer(Exception):
    """The model answered without saying what each paper studied, as opposed to a provider failure, which fails the Run."""


def _ask(
    prompt: StudySubjectsPrompt, claim: str, papers: Sequence[Evidence]
) -> tuple[bool, tuple[StudySubjects, ...]]:
    """Whether the claim is about people and what each paper studied, from one call."""
    # Built outside the try, so a settings error is never taken for an answer.
    chain = get_subjects_chain(
        prompt.text, prompt.user_message, len(papers), next_judge_model()
    )
    try:
        answer = chain.invoke(
            {
                "claim": neutralize_delimiters(claim),
                "sources": format_candidates(papers),
                "count": len(papers),
            }
        )
    except (ValidationError, OutputParserException) as error:
        raise _UnusableAnswer("Respuesta sin un sujeto válido por fuente") from error
    # Structured output gives None when the model answers in prose or its tool call is malformed.
    if answer is None:
        raise _UnusableAnswer("El modelo no devolvió una llamada válida")
    return (
        answer.claim_about == "people",
        STUDY_SUBJECTS.in_order(answer, len(papers)),
    )


def _ask_or_split(
    prompt: StudySubjectsPrompt, claim: str, papers: Sequence[Evidence]
) -> tuple[bool, tuple[StudySubjects, ...]] | None:
    """Ask about the papers, in halves if the answer is unusable, or ``None`` if a half is too."""
    try:
        try:
            return _ask(prompt, claim, papers)
        except _UnusableAnswer:
            if len(papers) < 2:
                raise
            half = len(papers) // 2
            first, second = (
                _ask(prompt, claim, part) for part in (papers[:half], papers[half:])
            )
            return first[0] or second[0], first[1] + second[1]
    except _UnusableAnswer:
        logger.warning(
            "[Sujetos] Respuesta inservible; sus estudios no deciden la afirmación",
            exc_info=True,
        )
        return None


def check_subjects(prompt: StudySubjectsPrompt, claims: Sequence[Claim]) -> list[Claim]:
    """Ask what the papers of every judged claim studied, one call per claim, and apply the answers."""
    papers = {
        position: found
        for position, claim in enumerate(claims)
        if claim.outcome == "judged"
        and (found := [item for item in claim.evidence if item.database in _PAPERS])
    }
    if not papers:
        return list(claims)
    with ContextThreadPoolExecutor(max_workers=len(papers)) as pool:
        answers = dict(
            zip(
                papers,
                pool.map(
                    lambda p: _ask_or_split(
                        prompt, claims[p].text_en or claims[p].search_query, papers[p]
                    ),
                    papers,
                ),
            )
        )
    # The report shows a paper once, so what it studied cannot depend on the claim that cites it.
    studied: dict[str, StudySubjects | None] = {}
    for position, found in papers.items():
        answer = answers[position]
        for paper, subject in zip(found, answer[1] if answer else [None] * len(found)):
            studied[paper.url] = max(
                subject, studied.get(paper.url), key=_CAUTION.index
            )
    return [
        with_subjects(
            claim,
            studied,
            about_people=answer[0] if (answer := answers.get(position)) else True,
        )
        for position, claim in enumerate(claims)
    ]
