"""openFDA API client that retrieves drug labels."""

import logging

import requests
from langfuse import observe

from app.core.config import get_settings
from app.utils.evidence import join_label_sections, raise_retrieval_error, wrap_terms

logger = logging.getLogger(__name__)

_LABEL_PATH = "/drug/label.json"
_DAILYMED_URL = "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid="

# Label sections that serve the judge, where current labels warn in warnings_and_cautions.
_ABSTRACT_SECTIONS = (
    "purpose",
    "indications_and_usage",
    "boxed_warning",
    "warnings",
    "warnings_and_cautions",
    "contraindications",
    "adverse_reactions",
    "overdosage",
    "pregnancy",
)


def _first(values: object) -> str:
    """Return the first element of an openFDA field, which is always an array."""
    if isinstance(values, list) and values:
        return str(values[0]).strip()
    return ""


def _build_abstract(result: dict) -> str | None:
    """Join the key label sections, each trimmed, into a summary for the judge."""
    parts: list[str] = []
    for section in _ABSTRACT_SECTIONS:
        value = result.get(section)
        if isinstance(value, list) and value:
            parts.append(" ".join(str(item).strip() for item in value if item))
    return join_label_sections(parts)


def _map_result(result: dict) -> dict:
    """Map an openFDA label to the metadata we persist, where the ``abstract`` is transient and only used to judge relevance."""
    openfda = result.get("openfda") or {}
    title = _first(openfda.get("brand_name")) or _first(openfda.get("generic_name"))
    set_id = str(result.get("set_id") or "").strip()
    effective = str(result.get("effective_time") or "").strip()
    return {
        "title": title,
        "url": f"{_DAILYMED_URL}{set_id}"
        if set_id
        else "https://dailymed.nlm.nih.gov/",
        "database": "openfda",
        "source": "FDA",
        "year": effective[:4] or None,
        "study_type": "drug_label" if set_id else None,
        "abstract": _build_abstract(result),
    }


@observe(name="openfda", as_type="retriever", capture_output=False)
def search_evidence(query: str, *, max_results: int) -> list[dict]:
    """Search openFDA drug labels for ``query``, raising ``EvidenceRetrievalError`` on network failures or unparseable responses."""
    cleaned = query.strip()
    if not cleaned:
        return []

    settings = get_settings()
    params: dict[str, str | int] = {
        # openFDA joins the words of an unquoted term with OR.
        "search": wrap_terms(cleaned, '"', '"'),
        "limit": max_results,
    }
    if settings.openfda_api_key:
        params["api_key"] = settings.openfda_api_key

    try:
        response = requests.get(
            f"{settings.openfda_base_url}{_LABEL_PATH}",
            params=params,
            timeout=settings.openfda_timeout_seconds,
            headers={"Accept": "application/json"},
        )
        # openFDA answers 404 when nothing matches, which is not a failure.
        if response.status_code == 404:
            return []
        response.raise_for_status()
        payload = response.json()
    except (requests.exceptions.RequestException, ValueError) as e:
        raise_retrieval_error("openFDA", e)

    results = payload.get("results") or []
    mapped = [_map_result(item) for item in results]
    return [item for item in mapped if item["title"]][:max_results]
