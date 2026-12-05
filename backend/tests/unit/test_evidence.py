"""Tests of what every evidence client puts in a failure, which the investigator logs, and of the study type it names."""

import traceback

import pytest
import requests

from app.utils import cima, europepmc, openfda, pubmed
from app.utils.evidence import EvidenceRetrievalError, study_type_of


def _rate_limited(url):
    response = requests.Response()
    response.status_code = 429
    return requests.exceptions.HTTPError(
        f"429 Client Error: Too Many Requests for url: {url}?api_key=dummy-key",
        response=response,
    )


def _unreachable(url):
    return requests.exceptions.ConnectionError(
        f"Max retries exceeded with url: {url}?api_key=dummy-key"
    )


@pytest.mark.usefixtures("pacing_clock")
@pytest.mark.parametrize(
    "client",
    [europepmc, pubmed, openfda, cima],
    ids=["europepmc", "pubmed", "openfda", "cima"],
)
@pytest.mark.parametrize(
    ("error", "cause"),
    [(_rate_limited, "HTTPError 429"), (_unreachable, "ConnectionError")],
    ids=["http-status", "no-status"],
)
def test_failure_gives_the_cause_but_never_the_url(monkeypatch, client, error, cause):
    # The request URL carries the query and any api_key, so neither the message nor the traceback may show it.
    def fake_get(url, **kwargs):
        raise error(url)

    monkeypatch.setattr(requests, "get", fake_get)

    with pytest.raises(EvidenceRetrievalError) as raised:
        client.search_evidence("query", max_results=3)

    assert str(raised.value).endswith(cause)
    assert "dummy-key" not in "".join(traceback.format_exception(raised.value))


@pytest.mark.parametrize(
    ("publication_types", "expected"),
    [
        # The strongest design wins, whatever the order.
        (["Journal Article", "Review", "Meta-Analysis"], "meta_analysis"),
        (["Systematic Review", "Review"], "systematic_review"),
        (["Randomized Controlled Trial", "Clinical Trial, Phase III"], "rct"),
        (["Clinical Trial, Phase II"], "clinical_trial"),
        (["Practice Guideline"], "guideline"),
        (["Observational Study"], "observational"),
        (["Case Reports"], "case_report"),
        (["case-report", "Journal Article"], "case_report"),
        (["Network Meta-Analysis", "Systematic Review"], "meta_analysis"),
        (["Equivalence Trial"], "clinical_trial"),
        # Europe PMC spells its own types in lower case with hyphens.
        (["review-article", "Journal Article"], "review"),
        (["systematic-review"], "systematic_review"),
        # A type that names no design, or none at all, says nothing.
        (["Journal Article", "Comparative Study"], None),
        (["Peer Review"], None),
        ([], None),
    ],
)
def test_study_type_of_names_the_strongest_design(publication_types, expected):
    assert study_type_of(publication_types) == expected
