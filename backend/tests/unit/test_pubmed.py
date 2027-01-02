"""Tests of the PubMed (NCBI E-utilities) client with the network mocked."""

import pytest

from app.core.config import get_settings
from app.utils import pubmed
from app.utils.evidence import EvidenceRetrievalError
from app.utils.pubmed import search_evidence

_EFETCH_XML = b"""<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID>123</PMID>
      <Article>
        <Journal>
          <Title>BMJ</Title>
          <JournalIssue><PubDate><Year>2021</Year></PubDate></JournalIssue>
        </Journal>
        <ArticleTitle>Vitamin C and the common cold</ArticleTitle>
        <Abstract>
          <AbstractText>Vitamin C does not prevent the common cold.</AbstractText>
        </Abstract>
        <PublicationTypeList>
          <PublicationType UI="D016428">Journal Article</PublicationType>
          <PublicationType UI="D017418">Meta-Analysis</PublicationType>
        </PublicationTypeList>
      </Article>
    </MedlineCitation>
    <PubmedData>
      <ArticleIdList>
        <ArticleId IdType="pubmed">123</ArticleId>
        <ArticleId IdType="doi">10.1000/abc</ArticleId>
      </ArticleIdList>
    </PubmedData>
  </PubmedArticle>
</PubmedArticleSet>"""

_EFETCH_XML_NO_DOI = b"""<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID>456</PMID>
      <Article>
        <Journal><Title>MED</Title></Journal>
        <ArticleTitle>A study</ArticleTitle>
      </Article>
    </MedlineCitation>
  </PubmedArticle>
</PubmedArticleSet>"""

_EFETCH_XML_NO_TITLE = b"""<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID>789</PMID>
      <Article><Journal><Title>MED</Title></Journal></Article>
    </MedlineCitation>
  </PubmedArticle>
</PubmedArticleSet>"""


class _FakeResponse:
    def __init__(self, *, payload=None, content=b"", raise_exc=None):
        self._payload = payload
        self.content = content
        self._raise_exc = raise_exc

    def raise_for_status(self):
        if self._raise_exc:
            raise self._raise_exc

    def json(self):
        return self._payload


def _patch_get(monkeypatch, *, esearch=None, efetch=None):
    def fake_get(url, **kwargs):
        return esearch if "esearch" in url else efetch

    monkeypatch.setattr(pubmed.requests, "get", fake_get)


def _esearch(ids):
    return _FakeResponse(payload={"esearchresult": {"idlist": ids}})


@pytest.fixture(autouse=True)
def clock(pacing_clock):
    """Every test here paces its requests on the fake clock."""
    return pacing_clock


def test_search_evidence_gives_the_doi_in_lower_case(monkeypatch):
    xml = _EFETCH_XML.replace(b"10.1000/abc", b"10.1000/ABC")
    assert xml != _EFETCH_XML
    _patch_get(
        monkeypatch, esearch=_esearch(["123"]), efetch=_FakeResponse(content=xml)
    )

    results = search_evidence("vitamin c cold", max_results=3)

    assert results[0]["url"] == "https://doi.org/10.1000/abc"


def test_search_evidence_maps_article_with_doi_url(monkeypatch):
    _patch_get(
        monkeypatch,
        esearch=_esearch(["123"]),
        efetch=_FakeResponse(content=_EFETCH_XML),
    )

    results = search_evidence("vitamin c cold", max_results=3)

    assert results == [
        {
            "title": "Vitamin C and the common cold",
            "url": "https://doi.org/10.1000/abc",
            "database": "pubmed",
            "source": "BMJ",
            "year": "2021",
            "study_type": "meta_analysis",
            "abstract": "Vitamin C does not prevent the common cold.",
        }
    ]


def test_search_evidence_keeps_inline_markup_readable_in_the_abstract(monkeypatch):
    xml = _EFETCH_XML.replace(
        b"<AbstractText>Vitamin C does not prevent the common cold.</AbstractText>",
        b"<AbstractText>Platelets fell below 150 x 10<sup>9</sup>/L in <i>all</i> "
        b"adults (P = 2 x 10<sup>-5</sup>).</AbstractText>",
    )
    _patch_get(
        monkeypatch, esearch=_esearch(["123"]), efetch=_FakeResponse(content=xml)
    )

    [result] = search_evidence("platelets", max_results=3)

    # A quote shows this text as the paper's own, so a superscript cannot read as a separate number.
    assert result["abstract"] == (
        "Platelets fell below 150 x 10^9/L in all adults (P = 2 x 10^-5)."
    )


def test_search_evidence_drops_reference_numbers_from_the_abstract(monkeypatch):
    xml = _EFETCH_XML.replace(
        b"<AbstractText>Vitamin C does not prevent the common cold.</AbstractText>",
        b"<AbstractText>Colds fell 45%<sup>3</sup> in 2019<b><sup>12</sup></b>, at "
        b"10<b><sup>9</sup></b>/L of <sup>18</sup><i>F</i>.</AbstractText>",
    )
    _patch_get(
        monkeypatch, esearch=_esearch(["123"]), efetch=_FakeResponse(content=xml)
    )

    [result] = search_evidence("colds", max_results=3)

    assert result["abstract"] == "Colds fell 45% in 2019, at 10^9/L of 18F."


def test_search_evidence_builds_pubmed_url_without_doi(monkeypatch):
    _patch_get(
        monkeypatch,
        esearch=_esearch(["456"]),
        efetch=_FakeResponse(content=_EFETCH_XML_NO_DOI),
    )

    results = search_evidence("query", max_results=3)

    assert results[0]["url"] == "https://pubmed.ncbi.nlm.nih.gov/456/"
    assert results[0]["abstract"] is None


def test_search_evidence_drops_articles_without_title(monkeypatch):
    _patch_get(
        monkeypatch,
        esearch=_esearch(["789"]),
        efetch=_FakeResponse(content=_EFETCH_XML_NO_TITLE),
    )

    assert search_evidence("query", max_results=3) == []


def test_search_evidence_returns_empty_when_no_pmids(monkeypatch):
    # Without PMIDs efetch is never reached, so the esearch response is enough.
    _patch_get(monkeypatch, esearch=_esearch([]))

    assert search_evidence("query", max_results=3) == []


def test_search_evidence_returns_empty_for_blank_query(monkeypatch):
    def _fail(*args, **kwargs):
        raise AssertionError("no debe llamarse a la red con query vacío")

    monkeypatch.setattr(pubmed.requests, "get", _fail)

    assert search_evidence("   ", max_results=3) == []


def _gaps_between_requests(monkeypatch, clock, api_key):
    """Seconds between the starts of the requests of three searches in a row."""
    monkeypatch.setattr(get_settings(), "pubmed_api_key", api_key)
    starts = []

    def fake_get(url, **kwargs):
        starts.append(clock.now)
        if "esearch" in url:
            return _esearch(["123"])
        return _FakeResponse(content=_EFETCH_XML)

    monkeypatch.setattr(pubmed.requests, "get", fake_get)

    for _ in range(3):
        search_evidence("query", max_results=3)

    assert len(starts) == 6
    return [later - earlier for earlier, later in zip(starts, starts[1:])]


def test_a_search_fetches_its_articles_before_the_next_search_starts(monkeypatch):
    waits = []
    monkeypatch.setattr(
        pubmed._pacer, "wait", lambda rate, *, urgent=False: waits.append(urgent)
    )
    _patch_get(
        monkeypatch,
        esearch=_esearch(["123"]),
        efetch=_FakeResponse(content=_EFETCH_XML),
    )

    search_evidence("query", max_results=3)

    assert waits == [False, True]


def test_requests_without_a_key_start_below_ncbi_keyless_limit(monkeypatch, clock):
    # NCBI allows 3 requests per second per IP without an api_key.
    gaps = _gaps_between_requests(monkeypatch, clock, None)

    assert min(gaps) >= 1 / 3


def test_requests_with_a_key_start_below_its_limit_and_faster_than_without(
    monkeypatch, clock
):
    # NCBI allows 10 requests per second with an api_key, which is why env.md asks for one.
    gaps = _gaps_between_requests(monkeypatch, clock, "dummy-key")

    assert min(gaps) >= 1 / 10
    assert max(gaps) < 1 / 3


def test_search_evidence_raises_on_invalid_xml(monkeypatch):
    _patch_get(
        monkeypatch,
        esearch=_esearch(["123"]),
        efetch=_FakeResponse(content=b"<not-valid"),
    )

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("query", max_results=3)


def test_search_evidence_raises_on_esearch_error_inside_a_200(monkeypatch):
    # An empty idlist beside the ERROR would otherwise read as no literature found.
    _patch_get(
        monkeypatch,
        esearch=_FakeResponse(
            payload={"esearchresult": {"ERROR": "Search Backend failed", "idlist": []}}
        ),
    )

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("query", max_results=3)


def test_search_evidence_raises_on_efetch_error_root(monkeypatch):
    _patch_get(
        monkeypatch,
        esearch=_esearch(["123"]),
        efetch=_FakeResponse(content=b"<ERROR>Unable to obtain query #1</ERROR>"),
    )

    with pytest.raises(EvidenceRetrievalError):
        search_evidence("query", max_results=3)
