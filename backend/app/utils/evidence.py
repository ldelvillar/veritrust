"""Contract shared by the biomedical evidence source clients."""

import re
from collections.abc import Iterable
from typing import NoReturn

from app.core.claim import StudyType

# Cap on each section of a drug label, so none crowds out the following ones.
LABEL_SECTION_MAX_CHARS = 500


_OPERATOR = re.compile(r"\b(?:AND|OR|NOT)\b")
# Two or more words in a row, none of them an operator.
_WORD = r"(?!(?:AND|OR|NOT)\b)[^\s()]+"
_MULTI_WORD_TERM = re.compile(rf"(?<![^\s(]){_WORD}(?:\s+{_WORD})+")


class EvidenceRetrievalError(Exception):
    """Raised when a query to an evidence source fails."""


def raise_retrieval_error(source: str, exc: Exception) -> NoReturn:
    """Raise the EvidenceRetrievalError of a failed request to ``source``, naming its cause without the request URL."""
    # Not chained, since the request error carries the URL with the query and any api_key, which a traceback would print.
    raise EvidenceRetrievalError(
        f"Error al consultar {source}: {_failure_cause(exc)}"
    ) from None


def _failure_cause(exc: Exception) -> str:
    """Name a failed request by its exception type and HTTP status."""
    status = getattr(getattr(exc, "response", None), "status_code", None)
    return type(exc).__name__ if status is None else f"{type(exc).__name__} {status}"


def wrap_terms(query: str, opening: str, closing: str) -> str:
    """Wrap a boolean query's multi-word terms, for a source that would split their words."""
    # Quotes already group their words, and one phrase may hold an operator.
    if '"' in query or not _OPERATOR.search(query):
        return query
    return _MULTI_WORD_TERM.sub(lambda term: f"{opening}{term[0]}{closing}", query)


def join_label_sections(sections: Iterable[str]) -> str | None:
    """Join the sections of a label, trimming each so the judge sees them all."""
    text = " ".join(
        section.strip()[:LABEL_SECTION_MAX_CHARS]
        for section in sections
        if section.strip()
    )
    return text or None


# Publication types each study type is named by in PubMed and Europe PMC, the strongest design first.
_STUDY_TYPES: tuple[tuple[StudyType, frozenset[str]], ...] = (
    ("meta_analysis", frozenset({"meta analysis", "network meta analysis"})),
    ("systematic_review", frozenset({"systematic review"})),
    ("guideline", frozenset({"guideline", "practice guideline"})),
    ("rct", frozenset({"randomized controlled trial"})),
    (
        "clinical_trial",
        frozenset(
            {
                "clinical trial",
                "controlled clinical trial",
                "clinical trial, phase i",
                "clinical trial, phase ii",
                "clinical trial, phase iii",
                "clinical trial, phase iv",
                "pragmatic clinical trial",
                "equivalence trial",
                "adaptive clinical trial",
            }
        ),
    ),
    ("observational", frozenset({"observational study"})),
    ("case_report", frozenset({"case reports", "case report"})),
    ("review", frozenset({"review", "review article", "scoping review"})),
)


def study_type_of(publication_types: Iterable[str]) -> StudyType | None:
    """The strongest study type among a record's publication types, or ``None`` if none is known."""
    names = {
        " ".join(name.lower().replace("-", " ").split()) for name in publication_types
    }
    for study_type, known in _STUDY_TYPES:
        if names & known:
            return study_type
    return None
