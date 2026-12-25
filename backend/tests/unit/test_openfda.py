"""Tests of the openFDA (drug labels) client with the network mocked."""

import pytest
import requests

from app.utils import openfda
from app.utils.evidence import EvidenceRetrievalError
from app.utils.openfda import search_evidence

_LABEL = {
    "openfda": {"brand_name": ["Advil"], "generic_name": ["IBUPROFEN"]},
    "purpose": ["Pain reliever/fever reducer"],
    "indications_and_usage": ["For the temporary relief of minor aches."],
    "warnings": ["Stomach bleeding warning."],
    "set_id": "abc-123",
    "effective_time": "20240115",
}


class _FakeResponse:
    def __init__(self, *, status_code=200, payload=None, raise_exc=None):
        self.status_code = status_code
        self._payload = payload
        self._raise_exc = raise_exc

    def raise_for_status(self):
        if self._raise_exc:
            raise self._raise_exc

    def json(self):
        return self._payload


def _patch_get(monkeypatch, response=None):
    def fake_get(url, **kwargs):
        return response

    monkeypatch.setattr(openfda.requests, "get", fake_get)


def test_search_evidence_maps_label_to_dailymed_source(monkeypatch):
    _patch_get(monkeypatch, _FakeResponse(payload={"results": [_LABEL]}))

    results = search_evidence("ibuprofen pain", max_results=3)

    assert results == [
        {
            "title": "Advil",
            "url": "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc-123",
            "database": "openfda",
            "source": "FDA",
            "year": "2024",
            "study_type": "drug_label",
            "abstract": (
                "Pain reliever/fever reducer For the temporary relief of minor "
                "aches. Stomach bleeding warning."
            ),
        }
    ]


def test_search_evidence_keeps_the_overdose_section_after_long_ones(monkeypatch):
    label = {
        **_LABEL,
        "purpose": [],
        "warnings": [],
        "indications_and_usage": ["1 INDICATIONS AND USAGE " + "x" * 3000],
        "warnings_and_cautions": ["5 WARNINGS AND PRECAUTIONS Lactic acidosis."],
        "overdosage": ["10 OVERDOSAGE Liver damage may occur."],
    }
    _patch_get(monkeypatch, _FakeResponse(payload={"results": [label]}))

    (source,) = search_evidence("metformin", max_results=3)

    # Each section is trimmed separately, so the first does not eat the others.
    assert "5 WARNINGS AND PRECAUTIONS Lactic acidosis." in source["abstract"]
    assert source["abstract"].endswith("10 OVERDOSAGE Liver damage may occur.")
    assert len(source["abstract"]) < 1000


def test_search_evidence_falls_back_to_generic_name(monkeypatch):
    label = {**_LABEL, "openfda": {"generic_name": ["IBUPROFEN"]}}
    _patch_get(monkeypatch, _FakeResponse(payload={"results": [label]}))

    results = search_evidence("query", max_results=3)

    assert results[0]["title"] == "IBUPROFEN"


def test_search_evidence_treats_404_as_no_results(monkeypatch):
    # openFDA answers 404 when nothing matches, which is not a failure.
    _patch_get(monkeypatch, _FakeResponse(status_code=404))

    assert search_evidence("nonexistent drug", max_results=3) == []


def test_search_evidence_drops_labels_without_title(monkeypatch):
    label = {"openfda": {}, "set_id": "x", "effective_time": "20200101"}
    _patch_get(monkeypatch, _FakeResponse(payload={"results": [label]}))

    assert search_evidence("query", max_results=3) == []


def test_search_evidence_returns_empty_for_blank_query(monkeypatch):
    def _fail(*args, **kwargs):
        raise AssertionError("no debe llamarse a la red con query vacío")

    monkeypatch.setattr(openfda.requests, "get", _fail)

    assert search_evidence("   ", max_results=3) == []


def test_search_evidence_raises_on_http_error(monkeypatch):
    _patch_get(
        monkeypatch,
        _FakeResponse(status_code=500, raise_exc=requests.exceptions.HTTPError("boom")),
    )

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("query", max_results=3)


def test_search_evidence_names_no_label_without_its_set_id(monkeypatch):
    label = {**_LABEL, "set_id": ""}
    _patch_get(monkeypatch, _FakeResponse(payload={"results": [label]}))

    (source,) = search_evidence("ibuprofen pain", max_results=3)

    assert (source["url"], source["study_type"]) == (
        "https://dailymed.nlm.nih.gov/",
        None,
    )


def test_search_evidence_quotes_multi_word_terms(monkeypatch):
    captured = {}

    def fake_get(url, **kwargs):
        captured.update(kwargs["params"])
        return _FakeResponse(status_code=404)

    monkeypatch.setattr(openfda.requests, "get", fake_get)

    search_evidence("(folic acid OR folate) AND (neural tube defects)", max_results=3)

    assert captured["search"] == '("folic acid" OR folate) AND ("neural tube defects")'
