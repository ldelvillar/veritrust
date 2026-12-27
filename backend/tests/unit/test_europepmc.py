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
                    "meshHeadingList": {
                        "meshHeading": [
                            {"majorTopic_YN": "N", "descriptorName": "Humans"}
                        ]
                    },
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
            "mesh": ["Humans"],
        }
    ]


def test_search_evidence_builds_the_url_without_doi(monkeypatch):
    payload = {
        "resultList": {
            "result": [
                {"title": "A study", "source": "PMC", "id": "PMC12", "pubYear": "2020"},
                {"title": "B study", "source": "MED", "id": "123", "pubYear": "2020"},
            ]
        }
    }
    _patch_get(monkeypatch, _FakeResponse(payload))

    results = search_evidence("query", max_results=3)

    assert [item["url"] for item in results] == [
        "https://europepmc.org/article/PMC/PMC12",
        "https://pubmed.ncbi.nlm.nih.gov/123/",
    ]


def test_search_evidence_gives_the_doi_in_lower_case(monkeypatch):
    payload = {"resultList": {"result": [{"title": "A", "doi": "10.2147/NDS.S74718"}]}}
    _patch_get(monkeypatch, _FakeResponse(payload))

    results = search_evidence("query", max_results=3)

    assert results[0]["url"] == "https://doi.org/10.2147/nds.s74718"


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


def test_search_evidence_puts_the_best_match_before_the_newest(monkeypatch):
    newest = _paper("Heart failure in Jordan", abstract="Some patients recovered.")
    passing = _paper("Knee surgery", abstract="Smoking and heart attack were noted.")
    on_point = _paper("Smoking and heart attack risk", abstract="Risk doubled.")
    _patch_search(monkeypatch, title_abstract=[newest, passing, on_point])

    results = search_evidence("smoking AND heart attack", max_results=2)

    assert [item["title"] for item in results] == [on_point["title"], passing["title"]]


def test_search_evidence_matches_any_alternative_and_plurals(monkeypatch):
    other = _paper("Vaccine storage", abstract="Fridges.")
    synonym = _paper("Vaccines and ASD", abstract="No link.")
    _patch_search(monkeypatch, title_abstract=[other, synonym])

    results = search_evidence("vaccine AND (autism OR ASD)", max_results=1)

    assert results[0]["title"] == synonym["title"]


def test_search_evidence_prefers_reviews_and_trials_among_equal_matches(monkeypatch):
    papers = [
        _paper("Garlic A", types=["Journal Article"]),
        _paper("Garlic B", types=["Randomized Controlled Trial"]),
        _paper("Garlic C", types=["Meta-Analysis"]),
    ]
    _patch_search(monkeypatch, title_abstract=papers)

    results = search_evidence("garlic", max_results=3)

    assert [item["title"] for item in results] == ["Garlic C", "Garlic B", "Garlic A"]


def test_search_evidence_puts_papers_without_an_abstract_last(monkeypatch):
    bare = _paper("Garlic and blood pressure", abstract=None)
    judged = _paper("Garlic", abstract="Blood pressure fell.")
    _patch_search(monkeypatch, title_abstract=[bare, judged])

    results = search_evidence("garlic AND blood pressure", max_results=2)

    assert [item["title"] for item in results] == [judged["title"], bare["title"]]


def test_search_evidence_keeps_to_title_and_abstract_when_they_give_enough(monkeypatch):
    papers = [_paper("Garlic A"), _paper("Garlic B")]
    sent = _patch_search(monkeypatch, title_abstract=papers)

    search_evidence("garlic", max_results=2)

    assert sent == ["TITLE_ABS:(garlic)"]


def test_search_evidence_fills_up_from_the_full_text_without_repeats(monkeypatch):
    found = _paper("Garlic")
    better = _paper("Garlic garlic trial", types=["Meta-Analysis"])
    sent = _patch_search(monkeypatch, title_abstract=[found], full_text=[better, found])

    results = search_evidence("garlic", max_results=3)

    assert sent == ["TITLE_ABS:(garlic)", "garlic"]
    assert [item["title"] for item in results] == ["Garlic", "Garlic garlic trial"]


@pytest.mark.parametrize(
    "unfit",
    [
        {"title": "RETRACTED: Garlic cures colds"},
        {"title": "Retracted Article: Garlic cures colds"},
        {"title": "[Retracted] Garlic cures colds"},
        {"title": "Retraction: Garlic cures colds"},
        {"title": 'Retraction notice to "Garlic cures colds"'},
        {"title": "Statement of Retraction: Garlic cures colds"},
        {"title": "Notice of Retraction: Garlic cures colds"},
        {"title": "RETRACTED CHAPTER: Garlic cures colds"},
        {"title": "(Retracted) Garlic cures colds"},
        {"title": "WITHDRAWN: Garlic cures colds"},
        {"title": "[Withdrawn] Garlic cures colds"},
        {"title": "Retraction note : Garlic cures colds"},
        {"title": "REMOVED: Garlic cures colds"},
        {"pubTypeList": {"pubType": ["Retracted Publication"]}},
        {"pubTypeList": {"pubType": ["Retraction of Publication"]}},
        {"source": "PAT"},
    ],
)
def test_search_evidence_leaves_out_patents_and_retractions(monkeypatch, unfit):
    kept = _paper("Garlic after a removed tooth: a trial")
    papers = [_paper("Garlic cures colds") | unfit, kept]
    _patch_search(monkeypatch, title_abstract=papers)

    results = search_evidence("garlic", max_results=3)

    assert [item["title"] for item in results] == [kept["title"]]


@pytest.mark.parametrize(
    "title",
    [
        "Retracted avulsion of the distal semimembranosus tendon",
        "Retraction pocket: surgery or watchful waiting",
        "Removed shunt valves: reasons for failure",
    ],
)
def test_search_evidence_keeps_papers_that_only_mention_retraction(monkeypatch, title):
    _patch_search(monkeypatch, title_abstract=[_paper(title)])

    results = search_evidence("garlic", max_results=1)

    assert [item["title"] for item in results] == [title]


def test_search_evidence_keeps_the_newest_published_version_of_a_study(monkeypatch):
    papers = [
        _version("Garlic for colds", "10.1/bare") | {"abstractText": None},
        _version("Garlic for <i>Colds</i>", "10.1/preprint", source="PPR"),
        _version("Garlic for colds", None, source="AGR"),
        _version("Garlic for colds.", "10.1/second"),
        _version("Garlic for colds", "10.1/first"),
    ]
    _patch_search(monkeypatch, title_abstract=papers)

    results = search_evidence("garlic AND colds", max_results=3)

    assert [item["url"] for item in results] == ["https://doi.org/10.1/second"]


@pytest.mark.parametrize(
    ("first", "second"),
    [
        ({"title": "\u03b1-tocopherol"}, {"title": "\u03b3-tocopherol"}),
        (
            {"title": "\u0427\u0435\u0441\u043d\u043e\u043a"},
            {"title": "\u041c\u0435\u0434"},
        ),
    ],
)
def test_search_evidence_keeps_different_studies_apart(monkeypatch, first, second):
    papers = [_version("", "10.1/a") | first, _version("", "10.1/b") | second]
    _patch_search(monkeypatch, title_abstract=papers)

    assert len(search_evidence("garlic", max_results=2)) == 2


def test_search_evidence_drops_a_repeated_record_under_another_title(monkeypatch):
    papers = [
        _version("Garlic for colds. Reply.", "10.1/a"),
        _version("Garlic for colds.", "10.1/A"),
        _version("Garlic", "10.1/b"),
    ]
    _patch_search(monkeypatch, title_abstract=papers)

    results = search_evidence("garlic AND colds", max_results=3)

    assert [item["url"] for item in results] == [
        "https://doi.org/10.1/a",
        "https://doi.org/10.1/b",
    ]


def test_search_evidence_keeps_the_papers_found_when_the_second_search_fails(
    monkeypatch,
):
    _patch_search(monkeypatch, title_abstract=[_paper("Garlic")], full_text=None)

    results = search_evidence("garlic", max_results=3)

    assert [item["title"] for item in results] == ["Garlic"]


def test_search_evidence_raises_when_nothing_is_found_and_the_second_search_fails(
    monkeypatch,
):
    _patch_search(monkeypatch, title_abstract=[], full_text=None)

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("garlic", max_results=3)


@pytest.mark.parametrize(
    ("query", "on_point", "other"),
    [
        ("hypertension", "Hypertensive adults", "Hyperthyroidism in adults"),
        ("hypothyroidism", "Hypothyroid adults", "We hypothesized"),
        ("virus", "Viruses in adults", "Bacteria in adults"),
        ("Alzheimer's disease", "Alzheimer disease", "Crohn\u2019s disease"),
        ("CO2", "CO<sub>2</sub> in adults", "CO in adults"),
        ("vitamin A", "Vitamin A in adults", "Vitamin D in adults"),
        ("hepatitis A", "Hepatitis A in adults", "Hepatitis B in adults"),
    ],
)
def test_search_evidence_matches_medical_terms(monkeypatch, query, on_point, other):
    _patch_search(monkeypatch, title_abstract=[_paper(other), _paper(on_point)])

    results = search_evidence(query, max_results=2)

    assert [item["title"] for item in results] == [on_point, other]


def _paper(title, *, abstract="Text.", types=()):
    return {
        "title": title,
        "id": title,
        "source": "MED",
        "abstractText": abstract,
        "pubTypeList": {"pubType": list(types)},
    }


def _version(title, doi, *, source="MED"):
    return _paper(title) | {"doi": doi, "source": source}


def _patch_search(monkeypatch, *, title_abstract, full_text=()):
    """Answer the title and abstract search and the full-text one, and record the queries sent, where a ``full_text`` of ``None`` fails."""
    sent = []

    def fake_get(url, **kwargs):
        query = kwargs["params"]["query"]
        sent.append(query)
        found = title_abstract if query.startswith("TITLE_ABS:") else full_text
        if found is None:
            raise europepmc.requests.exceptions.ReadTimeout
        return _FakeResponse({"resultList": {"result": list(found)}})

    monkeypatch.setattr(europepmc.requests, "get", fake_get)
    return sent


def _sent_query(monkeypatch, query):
    """Return the query of the full-text search, once the title and abstract one finds nothing."""
    sent = _patch_search(monkeypatch, title_abstract=[])
    search_evidence(query, max_results=3)
    assert sent[0] == f"TITLE_ABS:({sent[1]})"
    return sent[1]
