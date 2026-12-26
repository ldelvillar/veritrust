"""Europe PMC REST API client that retrieves biomedical literature."""

import logging
import re

import requests
from langfuse import observe

from app.core.config import get_settings
from app.utils.evidence import raise_retrieval_error, study_type_of

logger = logging.getLogger(__name__)

_SEARCH_PATH = "/search"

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


@observe(name="europepmc", as_type="retriever", capture_output=False)
def search_evidence(query: str, *, max_results: int) -> list[dict]:
    """Search Europe PMC articles for ``query``, raising ``EvidenceRetrievalError`` on network failures or unparseable responses."""
    cleaned = query.strip()
    if not cleaned:
        return []

    settings = get_settings()
    params: dict[str, str | int] = {
        "query": _group_alternatives(cleaned),
        "format": "json",
        "pageSize": max_results,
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
    return [item for item in mapped if item["title"]][:max_results]
