"""Tests of the investigator node with the evidence sources mocked."""

import logging
import threading
from dataclasses import replace
from types import SimpleNamespace

import pytest

from app.agents import investigator as investigator_module
from app.agents.errors import EvidenceUnavailable
from app.agents.investigator import (
    EVIDENCE_MAX_STATEMENTS,
    gather_evidence,
    investigator,
)
from app.agents.literature_sources import LiteratureSources
from app.core.claim import Claim, EvidenceSearch, Judgment
from app.utils.evidence import EvidenceRetrievalError

_PROMPTS = SimpleNamespace(
    judge=SimpleNamespace(text="judge-prompt"),
    study_subjects=SimpleNamespace(text="subjects-prompt", user_message=""),
)
_NOTHING_SEARCHED = EvidenceSearch(total=0, covered=0)


@pytest.fixture(autouse=True)
def _every_study_is_on_people(monkeypatch):
    """No test here asks the provider whom a study was done on, which test_study_subjects covers."""
    monkeypatch.setattr(
        investigator_module,
        "check_subjects",
        lambda prompt, claims, max_sources=None: list(claims),
    )


def _claims(
    translations: list[str],
    *,
    originals: list[str] | None = None,
    queries: list[str] | None = None,
    drug_terms: list[str] | None = None,
) -> list[Claim]:
    """Already translated claims, as the translator leaves them in the state."""
    empty = [""] * len(translations)
    return [
        Claim(index=index, text=text, text_en=text_en, query=query, drug_term=drug)
        for index, (text, text_en, query, drug) in enumerate(
            zip(
                originals if originals is not None else empty,
                translations,
                queries or empty,
                drug_terms or empty,
                strict=True,
            )
        )
    ]


def _sources(fake) -> LiteratureSources:
    """The four Literature sources (Europe PMC, PubMed, openFDA and CIMA) answered by the double."""
    return LiteratureSources(europepmc=fake, pubmed=fake, openfda=fake, cima=fake)


def _never_searched(query, *, max_results):
    raise AssertionError("sin afirmaciones no se busca evidencia")


# Literature sources of the tests that have nothing to search.
_UNSEARCHED = _sources(_never_searched)


def _patch_judge(monkeypatch, judge):
    """Replace the judge with a double that receives prompt, claim and Evidence."""
    monkeypatch.setattr(investigator_module, "judge_evidence", judge)


def _judge_all(stance):
    """Judge that gives every candidate Source the same Stance."""
    return lambda prompt, claim, evidence: (Judgment(stance=stance),) * len(evidence)


def _investigate(
    monkeypatch, literature: LiteratureSources, claims: list[Claim]
) -> dict:
    """Run the investigator with a judge that finds every Source supporting."""
    _patch_judge(monkeypatch, _judge_all("supports"))
    return investigator({"claims": claims}, literature, _PROMPTS)


def test_returns_empty_without_claims():
    update = investigator({"claims": []}, _UNSEARCHED)
    assert update == {
        "claims": [],
        "shown_claims": [],
        "sources": [],
        "searched_databases": [],
        "evidence_search": _NOTHING_SEARCHED,
        "judge_failures": 0,
    }


def test_collects_sources_and_full_coverage(monkeypatch):
    def fake_search(query, *, max_results):
        return [
            {
                "database": "pubmed",
                "title": f"hit for {query}",
                "url": f"https://x/{query}",
            }
        ]

    literature = _sources(fake_search)
    update = _investigate(
        monkeypatch, literature, _claims(["A", "B"], originals=["a", "b"])
    )

    assert set(update.keys()) == {
        "claims",
        "shown_claims",
        "sources",
        "searched_databases",
        "evidence_search",
        "judge_failures",
    }
    assert update["evidence_search"] == EvidenceSearch(total=2, covered=2)
    # The four sources return the same URL per claim, deduplicated to one.
    assert len(update["sources"]) == 2
    assert update["sources"][0]["statements"] == [
        {"claim_index": 0, "text": "a", "stance": "supports"}
    ]


def test_merges_distinct_hits_from_both_sources(monkeypatch):
    def fake_europepmc(query, *, max_results):
        return [{"database": "europepmc", "title": "pmc", "url": "https://pmc/1"}]

    def fake_pubmed(query, *, max_results):
        return [{"database": "pubmed", "title": "pubmed", "url": "https://pubmed/1"}]

    def fake_empty(query, *, max_results):
        return []

    literature = LiteratureSources(
        europepmc=fake_europepmc,
        pubmed=fake_pubmed,
        openfda=fake_empty,
        cima=fake_empty,
    )

    update = _investigate(monkeypatch, literature, _claims(["A"], originals=["a"]))

    # Different results from each source are both kept for the same claim.
    assert update["evidence_search"] == EvidenceSearch(total=1, covered=1)
    assert {source["url"] for source in update["sources"]} == {
        "https://pmc/1",
        "https://pubmed/1",
    }


def test_cap_drops_extra_statements_and_counts_them_uncovered(monkeypatch):
    queried: set[str] = set()

    def fake_search(query, *, max_results):
        queried.add(query)
        return [{"database": "pubmed", "title": query, "url": f"https://x/{query}"}]

    literature = _sources(fake_search)

    total = EVIDENCE_MAX_STATEMENTS + 2
    statements = [f"S{i}" for i in range(total)]
    update = _investigate(monkeypatch, literature, _claims(statements))

    # Only the first N claims are searched, and the trimmed ones count as uncovered.
    assert queried == set(statements[:EVIDENCE_MAX_STATEMENTS])
    assert update["evidence_search"] == EvidenceSearch(
        total=total,
        covered=EVIDENCE_MAX_STATEMENTS,
    )
    assert len(update["sources"]) == EVIDENCE_MAX_STATEMENTS


def test_a_failed_source_is_logged_with_its_cause(caplog):
    def fake_pubmed(query, *, max_results):
        raise EvidenceRetrievalError("Error al consultar PubMed: HTTPError 429")

    literature = replace(_sources(lambda query, *, max_results: []), pubmed=fake_pubmed)

    with caplog.at_level(logging.WARNING, logger="app.agents.investigator"):
        investigator({"claims": _claims(["A"])}, literature)

    assert "Error al consultar PubMed: HTTPError 429" in caplog.text


def test_a_claim_whose_sources_all_failed_fails_the_investigation(monkeypatch):
    def fake_search(query, *, max_results):
        if query == "B-en":
            raise EvidenceRetrievalError("down")
        return [
            {
                "database": "pubmed",
                "title": query,
                "url": f"https://x/{query}",
                "abstract": "abs",
            }
        ]

    literature = _sources(fake_search)

    # Uncertain would blame the literature for our failure, so the Run fails and a Retry may succeed (ADR-0006).
    with pytest.raises(EvidenceUnavailable, match="1 afirmaciones"):
        _investigate(monkeypatch, literature, _claims(["A-en", "B-en"]))


def test_one_source_down_still_uses_the_other(monkeypatch):
    def fake_europepmc(query, *, max_results):
        raise EvidenceRetrievalError("pmc down")

    def fake_pubmed(query, *, max_results):
        return [{"database": "pubmed", "title": "pubmed", "url": "https://pubmed/1"}]

    def fake_empty(query, *, max_results):
        return []

    literature = LiteratureSources(
        europepmc=fake_europepmc,
        pubmed=fake_pubmed,
        openfda=fake_empty,
        cima=fake_empty,
    )

    update = _investigate(monkeypatch, literature, _claims(["A"]))

    # One down source does not invalidate the claim, since the others do bring Evidence.
    assert update["evidence_search"] == EvidenceSearch(total=1, covered=1)
    assert [source["url"] for source in update["sources"]] == ["https://pubmed/1"]


def test_searched_databases_list_those_that_answered_even_without_results(
    monkeypatch,
):
    def fake_europepmc(query, *, max_results):
        raise EvidenceRetrievalError("pmc down")

    def fake_pubmed(query, *, max_results):
        return [{"database": "pubmed", "title": "pubmed", "url": "https://pubmed/1"}]

    def fake_empty(query, *, max_results):
        return []

    literature = LiteratureSources(
        europepmc=fake_europepmc,
        pubmed=fake_pubmed,
        openfda=fake_empty,
        cima=fake_empty,
    )

    update = _investigate(
        monkeypatch, literature, _claims(["A"], drug_terms=["ibuprofeno"])
    )

    # openFDA answered with nothing and is listed, while Europe PMC never answered.
    assert update["searched_databases"] == ["pubmed", "cima", "openfda"]


def test_blank_translations_skip_lookups():
    called = False

    def fake_search(query, *, max_results):
        nonlocal called
        called = True
        return []

    literature = _sources(fake_search)

    # Blank (padding) translations leave nothing to query.
    claims = gather_evidence(_claims(["", "  "]), literature)

    assert [claim.outcome for claim in claims] == ["unsearchable", "unsearchable"]
    assert called is False


def test_runs_lookups_concurrently(monkeypatch):
    # The barrier only releases if all 6 searches (3 claims by 2 literature indexes, no drug labels without a drug) overlap, so a sequential run would time out.
    barrier = threading.Barrier(6, timeout=5)

    def fake_search(query, *, max_results):
        barrier.wait()
        return [{"database": "pubmed", "title": query, "url": f"https://x/{query}"}]

    literature = _sources(fake_search)
    update = _investigate(monkeypatch, literature, _claims(["A", "B", "C"]))

    assert update["evidence_search"] == EvidenceSearch(total=3, covered=3)
    assert len(update["sources"]) == 3


def _recording(name: str, calls: list[tuple[str, str]]):
    """Search that notes its source's name and the query it received, and finds nothing."""

    def search(query, *, max_results):
        calls.append((name, query))
        return []

    return search


def _recording_sources(calls: list[tuple[str, str]]) -> LiteratureSources:
    """The four Literature sources, each noting its searches in ``calls``."""
    return LiteratureSources(
        **{
            name: _recording(name, calls)
            for name in ("europepmc", "pubmed", "openfda", "cima")
        }
    )


def test_a_drug_claim_also_searches_the_label_sources():
    calls: list[tuple[str, str]] = []
    claims = _claims(
        ["ibuprofen cures cancer"],
        queries=['"ibuprofen" AND "cancer"'],
        drug_terms=["ibuprofeno"],
    )

    gather_evidence(claims, _recording_sources(calls))

    # CIMA takes the Spanish drug term and the others the focused English query.
    assert sorted(calls) == [
        ("cima", "ibuprofeno"),
        ("europepmc", '"ibuprofen" AND "cancer"'),
        ("openfda", '"ibuprofen" AND "cancer"'),
        ("pubmed", '"ibuprofen" AND "cancer"'),
    ]


def test_a_claim_without_a_drug_skips_the_label_sources():
    calls: list[tuple[str, str]] = []

    gather_evidence(
        _claims(["a diet claim"], queries=['"diet"']), _recording_sources(calls)
    )

    assert sorted(calls) == [("europepmc", '"diet"'), ("pubmed", '"diet"')]


def test_a_claim_without_a_drug_is_unavailable_when_both_literature_indexes_fail():
    def down(query, *, max_results):
        raise EvidenceRetrievalError("down")

    literature = replace(_recording_sources([]), europepmc=down, pubmed=down)

    claims = gather_evidence(_claims(["a diet claim"]), literature)

    # openFDA was never asked, so its silence cannot pass for an answer.
    assert [claim.outcome for claim in claims] == ["unavailable"]


def test_claims_about_the_same_drug_share_its_label_search():
    calls: list[tuple[str, str]] = []
    found = {"database": "cima", "title": "label", "url": "https://cima/1"}

    def fake_cima(query, *, max_results):
        calls.append(("cima", query))
        return [found]

    literature = replace(_recording_sources(calls), cima=fake_cima)

    claims = gather_evidence(
        _claims(["cures A", "cures B"], drug_terms=["ibuprofeno"] * 2), literature
    )

    assert calls.count(("cima", "ibuprofeno")) == 1
    assert [[item.url for item in claim.evidence] for claim in claims] == [
        ["https://cima/1"]
    ] * 2


def test_a_claim_is_judged_while_another_is_still_searched(monkeypatch):
    first_judged = threading.Event()

    def fake_search(query, *, max_results):
        if query == "slow":
            # Waiting for every search before judging would leave this one without its signal.
            assert first_judged.wait(timeout=5)
        return [{"database": "pubmed", "title": query, "url": f"https://x/{query}"}]

    def fake_judge(prompt, claim, evidence):
        first_judged.set()
        return (Judgment(stance="supports"),) * len(evidence)

    _patch_judge(monkeypatch, fake_judge)

    claims = gather_evidence(_claims(["slow", "fast"]), _sources(fake_search), _PROMPTS)

    assert [claim.outcome for claim in claims] == ["judged", "judged"]


def test_judge_receives_the_english_claim_or_its_query(monkeypatch):
    def fake_search(query, *, max_results):
        return [{"database": "pubmed", "title": query, "url": f"https://x/{query}"}]

    literature = _sources(fake_search)
    judged: list[str] = []

    def fake_judge(prompt, claim, evidence):
        judged.append(claim)
        return (Judgment(stance="supports"),) * len(evidence)

    _patch_judge(monkeypatch, fake_judge)

    gather_evidence(
        _claims(["A-en", ""], originals=["a", "b"], queries=['"qa"', '"qb"']),
        literature,
        _PROMPTS,
    )

    # Without a translation the judge gets the query as a fallback.
    assert sorted(judged) == ['"qb"', "A-en"]


def test_judge_runs_concurrently(monkeypatch):
    def fake_search(query, *, max_results):
        return [
            {
                "database": "pubmed",
                "title": query,
                "url": f"https://x/{query}",
                "abstract": "abs",
            }
        ]

    literature = _sources(fake_search)

    # The barrier only releases if the 3 judgments overlap, so a sequential run would time out.
    barrier = threading.Barrier(3, timeout=5)

    def fake_judge(prompt, claim, evidence):
        barrier.wait()
        return (Judgment(stance="supports"),) * len(evidence)

    _patch_judge(monkeypatch, fake_judge)

    update = investigator(
        {"claims": _claims(["A", "B", "C"], originals=["a", "b", "c"])},
        literature,
        _PROMPTS,
    )

    assert update["evidence_search"] == EvidenceSearch(total=3, covered=3)
    assert len(update["sources"]) == 3


def test_parallel_judge_isolates_one_unusable_answer(monkeypatch):
    def fake_search(query, *, max_results):
        return [
            {
                "database": "pubmed",
                "title": query,
                "url": f"https://x/{query}",
                "abstract": "abs",
            }
        ]

    literature = _sources(fake_search)

    # The judge's answer is unusable for a single claim and in parallel must not drag the rest down.
    def fake_judge(prompt, claim, evidence):
        return (
            None if claim == "B-en" else (Judgment(stance="supports"),) * len(evidence)
        )

    _patch_judge(monkeypatch, fake_judge)

    update = investigator(
        {"claims": _claims(["A-en", "B-en"], originals=["a", "b"])},
        literature,
        _PROMPTS,
    )

    # The unjudged claim keeps its Evidence without Stances and does not cover, while the other is judged normally.
    assert update["evidence_search"] == EvidenceSearch(total=2, covered=1)
    assert [claim.outcome for claim in update["claims"]] == ["judged", "unjudged"]
    by_url = {source["url"]: source for source in update["sources"]}
    assert by_url["https://x/A-en"]["statements"] == [
        {"claim_index": 0, "text": "a", "stance": "supports"}
    ]
    assert by_url["https://x/B-en"]["statements"] == [
        {"claim_index": 1, "text": "b", "stance": None}
    ]


def test_reports_judge_failures_when_sources_go_unjudged(monkeypatch):
    """An unusable judge answer leaves its Sources without a Stance, so they must be counted."""

    def fake_search(query, max_results):
        return [{"database": "pubmed", "url": "u1", "title": "T1", "abstract": "A1"}]

    literature = _sources(fake_search)
    _patch_judge(monkeypatch, lambda prompt, claim, evidence: None)

    update = investigator(
        {"claims": _claims(["Claim in English"], originals=["Afirmación"])},
        literature,
        _PROMPTS,
    )

    assert update["judge_failures"] == 1


def test_no_judge_failures_when_every_source_is_judged(monkeypatch):
    def fake_search(query, max_results):
        return [{"database": "pubmed", "url": "u1", "title": "T1", "abstract": "A1"}]

    literature = _sources(fake_search)
    update = _investigate(
        monkeypatch, literature, _claims(["Claim in English"], originals=["Afirmación"])
    )

    assert update["judge_failures"] == 0


def test_gather_evidence_marks_unjudged_and_unavailable_claims(monkeypatch):
    def fake_search(query, *, max_results):
        if query == "B-en":
            raise EvidenceRetrievalError("down")
        return [{"database": "pubmed", "title": "t", "url": "https://x/a"}]

    literature = _sources(fake_search)
    _patch_judge(monkeypatch, lambda prompt, claim, evidence: None)

    claims = gather_evidence(
        _claims(["A-en", "B-en"], originals=["a", "b"]), literature, _PROMPTS
    )

    # Every source failed for the second claim, so no Evidence is available.
    assert [claim.outcome for claim in claims] == ["unjudged", "unavailable"]
    assert [item.url for item in claims[0].evidence] == ["https://x/a"]
    assert claims[1].evidence == ()


def test_gather_evidence_leaves_claims_beyond_the_cap_unsearched():
    literature = _sources(lambda query, *, max_results: [])

    statements = [f"S{i}" for i in range(EVIDENCE_MAX_STATEMENTS + 2)]
    claims = gather_evidence(_claims(statements), literature)

    # With no Sources to judge, the searched claim counts as judged.
    assert [claim.outcome for claim in claims] == [
        "judged"
    ] * EVIDENCE_MAX_STATEMENTS + [
        "unsearched",
        "unsearched",
    ]


def test_gather_evidence_is_empty_without_claims():
    assert gather_evidence([], _UNSEARCHED) == []
