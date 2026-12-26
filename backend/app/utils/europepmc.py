"""Europe PMC REST API client that retrieves biomedical literature."""

import logging
import re

import requests
from langfuse import observe

from app.core.claim import StudyType
from app.core.config import get_settings
from app.utils.evidence import raise_retrieval_error, study_type_of

logger = logging.getLogger(__name__)

_SEARCH_PATH = "/search"

# Europe PMC returns the newest papers first, so the best ones are picked from this many.
_CANDIDATES = 100
# Reviews and trials go before other studies that match the query as well.
_STUDY_RANK: dict[StudyType, int] = {
    "meta_analysis": 3,
    "systematic_review": 3,
    "guideline": 3,
    "rct": 2,
    "clinical_trial": 2,
    "review": 2,
    "observational": 1,
}
_FILLER = frozenset(
    "a an and are as at be by can for from in is it may not of on or the to with".split()
)

# A parenthesised list joined only by OR, without quotes or nested groups.
_ALTERNATIVES = re.compile(r'\((?![^()]*\b(?:AND|NOT)\b)[^()"]*\bOR\b[^()"]*\)')
# Two or more words in a row, none of them an operator.
_WORD = r"(?!(?:AND|OR|NOT)\b)[^\s()]+"
_MULTI_WORD_TERM = re.compile(rf"(?<![^\s(]){_WORD}(?:\s+{_WORD})+")


def _group_alternatives(query: str) -> str:
    """Parenthesise the multi-word terms of "(a b OR c d)", which Europe PMC reads as "a AND d"."""
    return _ALTERNATIVES.sub(
        lambda group: _MULTI_WORD_TERM.sub(r"(\g<0>)", group[0]), query
    )


def _build_article_url(result: dict) -> str:
    """Build a stable article URL, the DOI if any and otherwise Europe PMC."""
    doi = (result.get("doi") or "").strip()
    if doi:
        return f"https://doi.org/{doi}"

    source = (result.get("source") or "").strip()
    article_id = (result.get("id") or "").strip()
    if source and article_id:
        return f"https://europepmc.org/article/{source}/{article_id}"

    return "https://europepmc.org/"


def _map_result(result: dict) -> dict:
    """Map a Europe PMC result to the metadata we persist, where only the quoted sentence of the ``abstract`` is persisted."""
    # The core result names the journal under journalInfo, the lite one under journalTitle.
    journal_info = (result.get("journalInfo") or {}).get("journal") or {}
    journal = str(journal_info.get("title") or result.get("journalTitle") or "").strip()
    year = str(result.get("pubYear")).strip() if result.get("pubYear") else None
    pub_types = (result.get("pubTypeList") or {}).get("pubType") or []
    return {
        "title": (result.get("title") or "").strip(),
        "url": _build_article_url(result),
        "database": "europepmc",
        "source": journal or None,
        "year": year,
        "study_type": study_type_of(str(name) for name in pub_types),
        "abstract": (result.get("abstractText") or "").strip() or None,
    }


def _stems(text: str) -> set[str]:
    """The words of ``text`` cut to a rough stem, so that plurals and word forms match."""
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {word[:6].rstrip("s") for word in words if word not in _FILLER}


def _concepts(query: str) -> list[list[set[str]]]:
    """Split ``query`` at each ``AND`` into concepts, each a list of alternatives joined by ``OR``."""
    parts = (re.split(r"\bOR\b", part) for part in re.split(r"\bAND\b", query))
    concepts = [[stems for term in part if (stems := _stems(term))] for part in parts]
    return [concept for concept in concepts if concept]


def _match(text: str, concepts: list[list[set[str]]]) -> float:
    """Add up how much of each concept ``text`` names, by its best alternative."""
    words = _stems(text)
    return sum(
        max(len(stems & words) / len(stems) for stems in concept)
        for concept in concepts
    )


def _rank(papers: list[dict], query: str) -> list[dict]:
    """Order ``papers`` by whether they have an abstract, how well they match ``query`` and their study type."""
    concepts = _concepts(query)

    def key(paper: dict) -> tuple[bool, float, int]:
        title, abstract = paper["title"], paper["abstract"] or ""
        # The title counts twice, since a paper on the claim names its concepts there.
        match = _match(title, concepts) + _match(f"{title} {abstract}", concepts)
        return bool(abstract), match, _STUDY_RANK.get(paper["study_type"], 0)

    return sorted(papers, key=key, reverse=True)


def _fetch(query: str) -> list[dict]:
    """Return the papers Europe PMC finds for ``query``, newest first."""
    settings = get_settings()
    params: dict[str, str | int] = {
        "query": query,
        "format": "json",
        "pageSize": _CANDIDATES,
        # "core" includes the abstract, needed to judge relevance.
        "resultType": "core",
    }

    try:
        response = requests.get(
            f"{settings.europepmc_base_url}{_SEARCH_PATH}",
            params=params,
            timeout=settings.europepmc_timeout_seconds,
            headers={"Accept": "application/json"},
        )
        response.raise_for_status()
        payload = response.json()
    except (requests.exceptions.RequestException, ValueError) as e:
        raise_retrieval_error("Europe PMC", e)

    results = (payload.get("resultList") or {}).get("result") or []
    mapped = [_map_result(item) for item in results]
    return [item for item in mapped if item["title"]]


@observe(name="europepmc", as_type="retriever", capture_output=False)
def search_evidence(query: str, *, max_results: int) -> list[dict]:
    """Search Europe PMC for the papers that best match ``query``, raising ``EvidenceRetrievalError`` on network failures or unparseable responses."""
    cleaned = query.strip()
    if not cleaned:
        return []

    grouped = _group_alternatives(cleaned)
    # A search of the full text also returns papers that only mention the terms in passing.
    papers = _rank(_fetch(f"TITLE_ABS:({grouped})"), cleaned)
    if len(papers) < max_results:
        known = {paper["url"] for paper in papers}
        extra = [paper for paper in _fetch(grouped) if paper["url"] not in known]
        papers += _rank(extra, cleaned)
    return papers[:max_results]
