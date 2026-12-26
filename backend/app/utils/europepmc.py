"""Europe PMC REST API client that retrieves biomedical literature."""

import html
import logging
import re
import unicodedata
from functools import lru_cache

import requests
import snowballstemmer
from langfuse import observe

from app.core.claim import StudyType
from app.core.config import get_settings
from app.utils.evidence import (
    EvidenceRetrievalError,
    raise_retrieval_error,
    study_type_of,
)

logger = logging.getLogger(__name__)

_SEARCH_PATH = "/search"

# Europe PMC returns the newest papers first, so the best ones are picked from this many.
_CANDIDATES = 100
# Some retracted papers, and the notices that retract them, only say so in their title.
_RETRACTED_TITLE = re.compile(
    r"\W*(?:REMOVED\s*:|(?i:(?:retracted|withdrawn)(?: article| paper| publication)?\s*[:\]]"
    r"|(?:statement of )?retraction(?: note| notice)?\s*(?::|to\b)))"
)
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
# Tags that sit inside a word or formula, as in "CO<sub>2</sub>".
_INLINE_TAG = re.compile(r"</?(?:sub|sup|i|b|em|strong|u)\b[^>]*>", re.IGNORECASE)
_TAG = re.compile(r"</?[a-z][^>]*>", re.IGNORECASE)
_POSSESSIVE = re.compile(r"['\u2019]s\b", re.IGNORECASE)
# The A of "vitamin A" names the vitamin, unlike the article.
_LETTER_A = re.compile(
    r"\b(vitamins?|hepatitis|influenza|type|group)[ -]a\b", re.IGNORECASE
)
# What still differs between the stems of "cirrhosis" and "cirrhotic", or "asthma" and "asthmatic".
_STEM_ENDING = re.compile(r"(?<=.{5})(?:si|at|ia|[aicst])$")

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
    """Build a stable article URL, the DOI if any and otherwise PubMed or Europe PMC."""
    doi = (result.get("doi") or "").strip()
    if doi:
        return f"https://doi.org/{doi.lower()}"

    source = (result.get("source") or "").strip()
    article_id = (result.get("id") or "").strip()
    # PubMed's own link, so that the same paper found there has the same URL.
    if source == "MED" and article_id:
        return f"https://pubmed.ncbi.nlm.nih.gov/{article_id}/"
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


def _plain(text: str, *, inline: str) -> str:
    """``text`` without markup or possessives, with ``inline`` in place of the tags inside a word."""
    without_tags = _TAG.sub(" ", _INLINE_TAG.sub(inline, html.unescape(text)))
    return _POSSESSIVE.sub("", without_tags)


@lru_cache(maxsize=20_000)
def _stem(word: str) -> str:
    """The stem of ``word``, so that plurals and word forms match."""
    # A new stemmer each time, since one keeps its word as state and the searches run in threads.
    return _STEM_ENDING.sub("", snowballstemmer.stemmer("english").stemWord(word))


def _stems(text: str) -> set[str]:
    """The stems of the words of ``text`` that carry meaning, a formula both whole and in parts."""
    # NFKD makes a subscript digit a plain one, and both forms split accents from their letters.
    whole = unicodedata.normalize("NFKD", _plain(text, inline=""))
    parts = unicodedata.normalize("NFD", _plain(text, inline=" "))
    letters = "".join(c for c in f"{whole} {parts}" if not unicodedata.combining(c))
    words = re.findall(r"[a-z0-9]+", _LETTER_A.sub(r"\1 lettera", letters).lower())
    return {_stem(word) for word in words if word not in _FILLER}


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


def _is_evidence(result: dict) -> bool:
    """Whether a result is a titled paper, and not a patent, a retracted paper or its notice."""
    title = (result.get("title") or "").strip()
    pub_types = (result.get("pubTypeList") or {}).get("pubType") or []
    retracted = any("retract" in str(name).lower() for name in pub_types)
    return bool(title) and not (
        retracted or result.get("source") == "PAT" or _RETRACTED_TITLE.match(title)
    )


def _distinct(results: list[dict]) -> list[dict]:
    """Keep the first result of each paper, which its versions share the title and first author of."""
    seen: set[str] = set()
    distinct = []
    for result in results:
        title = re.findall(r"\w+", _plain(result["title"], inline="").casefold())
        author = re.findall(r"\w+", (result.get("authorString") or "").casefold())[:1]
        names = {_build_article_url(result), " ".join([*title, "|", *author])}
        if not names & seen:
            distinct.append(result)
        seen |= names
    return distinct


def _rank(results: list[dict], query: str) -> list[dict]:
    """Map ``results`` to papers, ordered by whether they have an abstract, how well they match ``query`` and their study type."""
    concepts = _concepts(query)

    def key(paper: dict) -> tuple[bool, float, int]:
        title, abstract = paper["title"], paper["abstract"] or ""
        # The title counts twice, since a paper on the claim names its concepts there.
        match = _match(title, concepts) + _match(f"{title} {abstract}", concepts)
        return bool(abstract), match, _STUDY_RANK.get(paper["study_type"], 0)

    return sorted(map(_map_result, results), key=key, reverse=True)


def _fetch(query: str) -> list[dict]:
    """Return the results Europe PMC finds for ``query`` that can be Evidence, newest first and preprints last."""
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
    # Preprints go last, so that the published paper is the version kept.
    return sorted(
        filter(_is_evidence, results), key=lambda result: result.get("source") == "PPR"
    )


@observe(name="europepmc", as_type="retriever", capture_output=False)
def search_evidence(query: str, *, max_results: int) -> list[dict]:
    """Search Europe PMC for the papers that best match ``query``, raising ``EvidenceRetrievalError`` on network failures or unparseable responses."""
    cleaned = query.strip()
    if not cleaned:
        return []

    grouped = _group_alternatives(cleaned)
    # A search of the full text also returns papers that only mention the terms in passing.
    found = _distinct(_fetch(f"TITLE_ABS:({grouped})"))
    papers = _rank(found, cleaned)
    if len(papers) < max_results:
        try:
            wider = _distinct(found + _fetch(grouped))
        except EvidenceRetrievalError as exc:
            if not papers:
                raise
            logger.warning("[Europe PMC] Sin ampliar al texto completo: %s", exc)
        else:
            papers += _rank(wider[len(found) :], cleaned)
    return papers[:max_results]
