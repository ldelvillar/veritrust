"""Find which Sources studied only animals or laboratory samples, which cannot settle a claim about people."""

import logging
from collections.abc import Sequence
from functools import lru_cache
from typing import Any, Literal

from langchain_core.exceptions import OutputParserException
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable
from langchain_core.runnables.config import ContextThreadPoolExecutor
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.agents.numbered_answers import NumberedAnswers
from app.agents.relevance import format_candidates, next_judge_model
from app.agents.sanitize import neutralize_delimiters
from app.core.claim import Claim, Evidence, StudySubjects, with_subjects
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


def _ask(
    prompt: StudySubjectsPrompt, claim: Claim, papers: Sequence[Evidence]
) -> tuple[bool, dict[str, StudySubjects]] | None:
    """Whether the claim is about people and what each paper studied, or ``None`` if the answer is unusable."""
    # A provider failure is raised, as the judge's is, since this answer moves the Verdict.
    chain = get_subjects_chain(
        prompt.text, prompt.user_message, len(papers), next_judge_model()
    )
    try:
        answer = chain.invoke(
            {
                "claim": neutralize_delimiters(claim.text_en or claim.search_query),
                "sources": format_candidates(papers),
                "count": len(papers),
            }
        )
    except (ValidationError, OutputParserException):
        answer = None
    # Structured output gives None when the model answers in prose or its tool call is malformed.
    if answer is None:
        logger.warning(
            "[Sujetos] Respuesta inservible; las posturas quedan como las dio el juez"
        )
        return None
    subjects = STUDY_SUBJECTS.in_order(answer, len(papers))
    return answer.claim_about == "people", {
        paper.url: subject for paper, subject in zip(papers, subjects, strict=True)
    }


def check_subjects(prompt: StudySubjectsPrompt, claims: Sequence[Claim]) -> list[Claim]:
    """Ask what the papers of every judged claim studied, one call per claim, and apply the answers."""
    papers = {
        position: found
        for position, claim in enumerate(claims)
        if claim.outcome == "judged"
        and (found := [item for item in claim.evidence if item.database in _PAPERS])
    }
    checked = list(claims)
    if not papers:
        return checked
    with ContextThreadPoolExecutor(max_workers=len(papers)) as pool:
        answers = dict(
            zip(
                papers,
                pool.map(lambda p: _ask(prompt, claims[p], papers[p]), papers),
            )
        )
    # The first answer on a paper holds for every claim that cites it, since the report shows it once.
    studied: dict[str, StudySubjects] = {}
    for answer in answers.values():
        for url, subject in (answer[1] if answer else {}).items():
            studied.setdefault(url, subject)
    for position, answer in answers.items():
        # A claim without an answer is taken to be about people, as nearly all are.
        about_people = answer[0] if answer else True
        checked[position] = with_subjects(
            claims[position], studied, about_people=about_people
        )
    return checked
