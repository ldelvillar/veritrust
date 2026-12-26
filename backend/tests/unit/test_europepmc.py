"""Tests of the Europe PMC client with the network mocked."""

import pytest

from app.utils import europepmc
from app.utils.europepmc import search_evidence
from app.utils.evidence import EvidenceRetrievalError


class _FakeResponse:
    def __init__(self, payload, *, raise_exc=None, json_exc=None):
        self._payload = payload
        self._raise_exc = raise_exc
        self._json_exc = json_exc

    def raise_for_status(self):
        if self._raise_exc:
            raise self._raise_exc

    def json(self):
        if self._json_exc:
            raise self._json_exc
        return self._payload


def _patch_get(monkeypatch, response=None):
    def fake_get(url, **kwargs):
        return response

    monkeypatch.setattr(europepmc.requests, "get", fake_get)


def test_search_evidence_maps_results_with_doi_url(monkeypatch):
    payload = {
        "resultList": {
            "result": [
                {
                    "title": "Vitamin C and the common cold",
                    "doi": "10.1000/abc",
                    "journalInfo": {"journal": {"title": "BMJ"}},
                    "pubYear": "2021",
                    "abstractText": "Vitamin C does not prevent the common cold.",
                    "pubTypeList": {"pubType": ["review-article", "Journal Article"]},
                }
            ]
        }
    }
    _patch_get(monkeypatch, _FakeResponse(payload))

    results = search_evidence("vitamin c cold", max_results=3)

    assert results == [
        {
            "title": "Vitamin C and the common cold",
            "url": "https://doi.org/10.1000/abc",
            "database": "europepmc",
            "source": "BMJ",
            "year": "2021",
            "study_type": "review",
            "abstract": "Vitamin C does not prevent the common cold.",
        }
    ]


def test_search_evidence_builds_europepmc_url_without_doi(monkeypatch):
    payload = {
        "resultList": {
            "result": [
                {"title": "A study", "source": "MED", "id": "123", "pubYear": "2020"}
            ]
        }
    }
    _patch_get(monkeypatch, _FakeResponse(payload))

    results = search_evidence("query", max_results=3)

    assert results[0]["url"] == "https://europepmc.org/article/MED/123"


def test_search_evidence_drops_results_without_title(monkeypatch):
    payload = {"resultList": {"result": [{"doi": "10.1/x"}, {"title": "  "}]}}
    _patch_get(monkeypatch, _FakeResponse(payload))

    assert search_evidence("query", max_results=3) == []


def test_search_evidence_returns_empty_for_blank_query(monkeypatch):
    def _fail(*args, **kwargs):
        raise AssertionError("no debe llamarse a la red con query vacío")

    monkeypatch.setattr(europepmc.requests, "get", _fail)

    assert search_evidence("   ", max_results=3) == []


def test_search_evidence_raises_on_invalid_json(monkeypatch):
    response = _FakeResponse(None, json_exc=ValueError("no json"))
    _patch_get(monkeypatch, response)

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("query", max_results=3)


@pytest.mark.parametrize(
    ("query", "sent"),
    [
        (
            "(myocardial infarction OR heart attack) AND statins",
            "((myocardial infarction) OR (heart attack)) AND statins",
        ),
        (
            "bone loss AND (oral corticosteroids OR prednisone)",
            "bone loss AND ((oral corticosteroids) OR prednisone)",
        ),
    ],
)
def test_search_evidence_groups_the_words_of_each_alternative(monkeypatch, query, sent):
    assert _sent_query(monkeypatch, query) == sent


@pytest.mark.parametrize(
    "query",
    [
        "hand hygiene AND hospital infections OR nosocomial infections",
        "bleach AND (digestive burns OR chemical burns AND gastrointestinal tract)",
        '("heart attack" OR stroke) AND statins',
        "(garlic) AND (common cold)",
        "Vaccines do NOT cause autism in children",
        "Ibuprofen (Advil) or paracetamol reduces fever",
    ],
)
def test_search_evidence_sends_any_other_query_as_it_is(monkeypatch, query):
    assert _sent_query(monkeypatch, query) == query


def _sent_query(monkeypatch, query):
    captured = {}

    def fake_get(url, **kwargs):
        captured.update(kwargs["params"])
        return _FakeResponse({})

    monkeypatch.setattr(europepmc.requests, "get", fake_get)

    search_evidence(query, max_results=3)

    return captured["query"]
