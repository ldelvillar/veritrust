"""NCBI E-utilities (PubMed) client that retrieves biomedical literature."""

import logging
from xml.etree import ElementTree

import requests
from langfuse import observe

from app.core.config import get_settings
from app.utils.evidence import (
    EvidenceRetrievalError,
    raise_retrieval_error,
    study_type_of,
)
from app.utils.pacing import RequestPacer
from app.utils.sentences import write_superscripts

logger = logging.getLogger(__name__)

_ESEARCH_PATH = "/esearch.fcgi"
_EFETCH_PATH = "/efetch.fcgi"

# Below NCBI's 10 requests per second with an api_key and 3 without, leaving a margin for network jitter.
_REQUESTS_PER_SECOND_WITH_KEY = 8.0
_REQUESTS_PER_SECOND_WITHOUT_KEY = 2.5

_pacer = RequestPacer()


def _wait_for_slot(api_key: str | None, *, urgent: bool = False) -> None:
    """Wait until NCBI's per-second limit lets the next request start, ahead of the waiting ones if ``urgent``."""
    _pacer.wait(
        _REQUESTS_PER_SECOND_WITH_KEY if api_key else _REQUESTS_PER_SECOND_WITHOUT_KEY,
        urgent=urgent,
    )


def _reject_ncbi_error(failed: bool) -> None:
    """Raise ``EvidenceRetrievalError`` when NCBI reported a failure inside an HTTP 200 reply."""
    # The NCBI message is left out, since it can echo the query.
    if failed:
        raise EvidenceRetrievalError("Error al consultar PubMed: respuesta con ERROR")


def _extract_pmids(payload: dict, max_results: int) -> list[str]:
    """Read the PMID list of the esearch result."""
    ids = ((payload.get("esearchresult") or {}).get("idlist")) or []
    return [str(pmid).strip() for pmid in ids if str(pmid).strip()][:max_results]


def _article_url(pmid: str, doi: str) -> str:
    """Build a stable URL, the DOI if any and otherwise the PubMed record."""
    if doi:
        # In lower case as Europe PMC gives it, so that the same paper has the same URL.
        return f"https://doi.org/{doi.lower()}"
    if pmid:
        return f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
    return "https://pubmed.ncbi.nlm.nih.gov/"


def _inline_text(node: ElementTree.Element) -> str:
    """A node's text with its inline children run in, keeping only the <sup> tags."""
    text = node.text or ""
    for child in node:
        inner = _inline_text(child)
        text += f"<sup>{inner}</sup>" if child.tag == "sup" else inner
        text += child.tail or ""
    return text


def _node_text(node: ElementTree.Element | None) -> str:
    """The text of a node and its children as one string, with its superscripts written out and its whitespace collapsed."""
    if node is None:
        return ""
    return " ".join(write_superscripts(_inline_text(node)).split())


def _map_article(article: ElementTree.Element) -> dict | None:
    """Map a <PubmedArticle> to the metadata we persist, where only the quoted sentence of the ``abstract`` is persisted."""
    citation = article.find("MedlineCitation")
    art = citation.find("Article") if citation is not None else None
    if citation is None or art is None:
        return None

    title = _node_text(art.find("ArticleTitle"))
    if not title:
        return None

    abstract = " ".join(
        _node_text(node) for node in art.findall("Abstract/AbstractText")
    ).strip()
    journal = _node_text(art.find("Journal/Title"))
    year = _node_text(art.find("Journal/JournalIssue/PubDate/Year"))

    doi = ""
    for article_id in article.findall("PubmedData/ArticleIdList/ArticleId"):
        if article_id.get("IdType") == "doi" and article_id.text:
            doi = article_id.text.strip()
            break

    pmid = _node_text(citation.find("PMID"))
    return {
        "title": title,
        "url": _article_url(pmid, doi),
        "database": "pubmed",
        "source": journal or None,
        "year": year or None,
        "study_type": study_type_of(
            _node_text(node)
            for node in art.findall("PublicationTypeList/PublicationType")
        ),
        "abstract": abstract or None,
    }


@observe(name="pubmed", as_type="retriever", capture_output=False)
def search_evidence(query: str, *, max_results: int) -> list[dict]:
    """Search PubMed articles for ``query``, raising ``EvidenceRetrievalError`` on network failures or unparseable responses."""
    cleaned = query.strip()
    if not cleaned:
        return []

    settings = get_settings()
    base = settings.pubmed_base_url
    api_key = settings.pubmed_api_key

    search_params: dict[str, str | int] = {
        "db": "pubmed",
        "retmode": "json",
        "term": cleaned,
        "retmax": max_results,
        "sort": "relevance",
    }
    if api_key:
        search_params["api_key"] = api_key

    try:
        _wait_for_slot(api_key)
        search_response = requests.get(
            f"{base}{_ESEARCH_PATH}",
            params=search_params,
            timeout=settings.pubmed_timeout_seconds,
            headers={"Accept": "application/json"},
        )
        search_response.raise_for_status()
        search_payload = search_response.json()
        _reject_ncbi_error(
            bool((search_payload.get("esearchresult") or {}).get("ERROR"))
        )
        pmids = _extract_pmids(search_payload, max_results)
        if not pmids:
            return []

        fetch_params = {"db": "pubmed", "retmode": "xml", "id": ",".join(pmids)}
        if api_key:
            fetch_params["api_key"] = api_key
        # Ends this search before another starts, so its claim can be judged meanwhile.
        _wait_for_slot(api_key, urgent=True)
        fetch_response = requests.get(
            f"{base}{_EFETCH_PATH}",
            params=fetch_params,
            timeout=settings.pubmed_timeout_seconds,
        )
        fetch_response.raise_for_status()
        root = ElementTree.fromstring(fetch_response.content)
        _reject_ncbi_error(root.tag == "ERROR")
    except (
        requests.exceptions.RequestException,
        ValueError,
        ElementTree.ParseError,
    ) as e:
        raise_retrieval_error("PubMed", e)

    mapped = [_map_article(article) for article in root.findall("PubmedArticle")]
    return [item for item in mapped if item][:max_results]
