"""Tests of the verdict module, with Stances and search counts in and a typed Verdict out."""

from dataclasses import replace

import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.core.claim import Claim, Evidence, EvidenceSearch
from app.core.verdict import (
    ClaimVerdict,
    confidence_level_of,
    credibility_of,
    decide,
    kind_of,
)


def _full(claims: int) -> EvidenceSearch:
    """Search in which the literature covered every claim."""
    return EvidenceSearch(total=claims, covered=claims)


def _claim(
    supports: int = 0,
    contradicts: int = 0,
    *,
    index: int = 0,
    text: str = "S1",
    others: tuple = (),
) -> Claim:
    """Judged claim with as many supporting and contradicting Sources as asked, as the investigator leaves it."""
    stances = ["supports"] * supports + ["contradicts"] * contradicts + list(others)
    return Claim(
        index=index,
        text=text,
        query='"q"',
        outcome="judged",
        evidence=tuple(
            Evidence(
                database="pubmed",
                title=f"Fuente {i}",
                url=f"https://doi.org/10.1/{index}-{i}",
                stance=stance,
            )
            for i, stance in enumerate(stances)
        ),
    )


@pytest.mark.parametrize(
    ("supports", "contradicts", "kind", "confidence"),
    [
        # No Source rules, so it is uncertain for lack of Evidence, never false.
        (0, 0, "uncertain", 0.5),
        # Laplace smoothing, so one Source does not give full certainty and three give more.
        (1, 0, "real", 2 / 3),
        (3, 0, "real", 0.8),
        (0, 1, "fake", 2 / 3),
        (0, 3, "fake", 0.8),
        # Two supporting and one contradicting give falsehood 0.4, still true with less Confidence.
        (2, 1, "real", 0.6),
        # Balanced Evidence gives falsehood 0.5, and the neutral point is uncertain.
        (1, 1, "uncertain", 0.5),
        # The edges of the neutral band (0.45 and 0.55) are still uncertain.
        (10, 8, "uncertain", 0.55),
        (8, 10, "uncertain", 0.45),
        # Just outside the band there is a firm Verdict.
        (11, 8, "real", 12 / 21),
        (8, 11, "fake", 12 / 21),
    ],
)
def test_one_claim_is_banded_by_its_smoothed_falsehood(
    supports, contradicts, kind, confidence
) -> None:
    verdict = decide([_claim(supports, contradicts)], _full(1))

    assert verdict.kind == kind
    assert verdict.confidence == pytest.approx(confidence)
    assert verdict.claims == (
        ClaimVerdict(
            text="S1",
            excerpt=None,
            kind=kind,
            confidence=pytest.approx(confidence),
        ),
    )


def test_each_claim_verdict_carries_its_excerpt() -> None:
    claims = [replace(_claim(1), excerpt="el ajo cura"), _claim(1, index=1)]

    verdict = decide(claims, _full(2))

    assert [claim.excerpt for claim in verdict.claims] == ["el ajo cura", None]


def test_inconclusive_or_unjudged_evidence_does_not_count() -> None:
    verdict = decide([_claim(others=("inconclusive", None))], _full(1))

    assert (verdict.kind, verdict.confidence) == ("uncertain", 0.5)


def test_minority_contradiction_only_lowers_the_confidence() -> None:
    claims = [
        _claim(supports=2, contradicts=1, index=0),
        _claim(supports=2, index=1),
        _claim(supports=2, index=2),
    ]

    verdict = decide(claims, _full(3))

    # Mean falsehood = (0.4 + 0.25 + 0.25) / 3 = 0.3, true and below 0.75.
    assert verdict.kind == "real"
    assert verdict.falsehood == pytest.approx(0.3)
    assert verdict.confidence == pytest.approx(0.7)


def test_claims_the_literature_ignores_do_not_dilute_the_verdict() -> None:
    search = EvidenceSearch(total=2, covered=2)

    verdict = decide([_claim(contradicts=3), _claim(index=1, text="S2")], search)

    # Only S1 (falsehood 0.8) is averaged, and S2, without a Stance, is uncertain on its own.
    assert (verdict.kind, verdict.falsehood) == ("fake", pytest.approx(0.8))
    assert verdict.claims[1].kind == "uncertain"


def test_a_true_claim_never_offsets_a_false_one() -> None:
    # A hoax wrapped in a truth, bleach refuted by one Source and paracetamol backed by four.
    claims = [_claim(contradicts=1, index=0), _claim(supports=4, index=1)]

    verdict = decide(claims, _full(2))

    # The mean (0.67 + 0.17) / 2 = 0.42 would call it true, but it is partly false.
    assert verdict.kind == "mixed"
    assert verdict.falsehood == pytest.approx(5 / 12)
    assert [c.kind for c in verdict.claims] == ["fake", "real"]


def test_partly_false_confidence_is_the_strongest_false_claim() -> None:
    claims = [
        _claim(contradicts=1, index=0),
        _claim(contradicts=3, index=1),
        _claim(supports=3, index=2),
    ]

    verdict = decide(claims, _full(3))

    assert (verdict.kind, verdict.confidence) == ("mixed", pytest.approx(0.8))


def test_an_uncertain_claim_does_not_soften_a_false_one() -> None:
    # False (12/21) next to an uncertain one (0.45), where the mean 0.51 would fall in the neutral band.
    claims = [_claim(8, 11), _claim(10, 8, index=1, text="S2")]

    verdict = decide(claims, _full(2))

    assert (verdict.kind, verdict.confidence) == ("fake", pytest.approx(12 / 21))


@pytest.mark.parametrize(
    ("neutral", "confidence"),
    [
        # Bleach with no Source ruling next to backed paracetamol.
        ((0, 0), 0.5),
        # An uncertain one with balanced Evidence (falsehood 0.55) brings its Confidence.
        ((8, 10), 0.45),
    ],
)
def test_a_true_claim_never_vouches_for_an_uncertain_one(neutral, confidence) -> None:
    claims = [_claim(supports=4), _claim(*neutral, index=1, text="S2")]

    verdict = decide(claims, _full(2))

    assert (verdict.kind, verdict.confidence) == (
        "uncertain",
        pytest.approx(confidence),
    )
    assert [c.kind for c in verdict.claims] == ["real", "uncertain"]


def test_only_uncertain_claims_keep_the_analysis_uncertain() -> None:
    claims = [_claim(supports=1, contradicts=1), _claim(10, 8, index=1, text="S2")]

    verdict = decide(claims, _full(2))

    # Falsehoods 0.5 and 0.45 have a mean of 0.475, still in the neutral band.
    assert (verdict.kind, verdict.confidence) == ("uncertain", pytest.approx(0.525))


@pytest.mark.parametrize(
    ("search", "coverage", "confidence"),
    [
        # All the literature found, so no attenuation.
        (EvidenceSearch(total=2, covered=2), 1.0, 0.75),
        # Half coverage gives 0.75 × (1 − 0.25 × 0.5).
        (EvidenceSearch(total=2, covered=1), 0.5, 0.65625),
        # Nothing to search, so coverage 0 and maximum attenuation.
        (EvidenceSearch(total=0, covered=0), 0.0, 0.5625),
    ],
)
def test_confidence_is_attenuated_by_evidence_coverage(
    search, coverage, confidence
) -> None:
    verdict = decide([_claim(supports=2)], search)

    assert verdict.evidence_coverage == pytest.approx(coverage)
    assert verdict.confidence == pytest.approx(confidence)
    # The attenuation is of the overall Verdict, and each claim's does not change.
    assert verdict.claims[0].confidence == pytest.approx(0.75)
    # The falsehood is the one the band saw, before attenuation.
    assert verdict.falsehood == pytest.approx(0.25)


@pytest.mark.parametrize(
    ("contradicts", "supports", "label"),
    [(3, 0, "falsa"), (0, 3, "verdadera"), (1, 1, "incierta")],
)
def test_the_spanish_label_follows_the_verdict(contradicts, supports, label) -> None:
    verdict = decide([_claim(supports, contradicts)], _full(1))

    assert verdict.label == verdict.claims[0].label == label
    # Reading the stored label returns the same Verdict.
    assert kind_of(label) == verdict.kind


def test_the_partly_false_label_reads_back_as_mixed() -> None:
    verdict = decide([_claim(contradicts=3), _claim(supports=3, index=1)], _full(2))

    assert verdict.label == "parcialmente falsa"
    assert kind_of(verdict.label) == "mixed"


@pytest.mark.parametrize("label", ["", None, "Falsa", "true", "fake", "dudosa"])
def test_an_unknown_stored_label_reads_as_uncertain(label) -> None:
    assert kind_of(label) == "uncertain"


@pytest.mark.parametrize(
    ("kind", "confidence", "credibility"),
    [
        ("real", 0.9, 90),
        # A false Verdict inverts the Confidence, so very false is barely credible.
        ("fake", 0.85, 15),
        # An uncertain Verdict has no well-defined Credibility even with Confidence.
        ("uncertain", 0.6, None),
        # Partly false content has none either, since one number does not describe the mix.
        ("mixed", 0.8, None),
        ("real", None, None),
        # Out of range is clamped to [0, 100].
        ("fake", -0.2, 100),
        ("real", -0.5, 0),
    ],
)
def test_credibility_follows_from_verdict_and_confidence(
    kind, confidence, credibility
) -> None:
    assert credibility_of(kind, confidence) == credibility


@pytest.mark.parametrize(
    ("confidence", "level"),
    [
        (0.85, "high"),
        (0.849, "medium"),
        (0.6, "medium"),
        (0.599, "low"),
        (0.0, "low"),
        (None, None),
    ],
)
def test_confidence_level_bands_at_inclusive_lower_bounds(confidence, level) -> None:
    assert confidence_level_of(confidence) == level


# A claim's supporting and contradicting Sources, the ones that do not rule, and its text.
_CLAIM_SPECS = st.tuples(
    st.integers(0, 6),
    st.integers(0, 6),
    st.lists(st.sampled_from(["inconclusive", None]), max_size=2),
    # Two texts only, so claims that read the same show up and must still keep their own Evidence.
    st.sampled_from(["Misma frase", "Otra frase"]),
)
_CLAIMS = st.lists(_CLAIM_SPECS, min_size=1, max_size=6).map(
    lambda specs: [
        _claim(supports, contradicts, index=index, text=text, others=tuple(others))
        for index, (supports, contradicts, others, text) in enumerate(specs)
    ]
)
_SEARCHES = st.integers(0, 8).flatmap(
    lambda total: st.builds(
        EvidenceSearch, total=st.just(total), covered=st.integers(0, total)
    )
)
_KIND_RANK = {"fake": 0, "uncertain": 1, "real": 2}


def _lean(claim: Claim) -> tuple[int, float]:
    """How far a claim's Verdict leans true, by kind first and then by how little its literature refutes it."""
    verdict = decide([claim], _full(1))
    return _KIND_RANK[verdict.claims[0].kind], -verdict.falsehood


@given(_CLAIMS, _SEARCHES)
def test_the_analysis_reads_true_only_when_every_claim_does(claims, search) -> None:
    verdict = decide(claims, search)
    kinds = {claim.kind for claim in verdict.claims}

    # ADR-0002: a false claim makes the Analysis false, or partly false next to a true one.
    if "fake" in kinds:
        assert verdict.kind == ("mixed" if "real" in kinds else "fake")
    # ADR-0003: true only when every claim is true.
    assert (verdict.kind == "real") == (kinds == {"real"})


@given(_CLAIMS, _SEARCHES)
def test_each_claim_is_decided_from_its_own_evidence(claims, search) -> None:
    alone = tuple(decide([claim], _full(1)).claims[0] for claim in claims)

    assert decide(claims, search).claims == alone


@pytest.mark.parametrize("stance", ["contradicts", "supports"])
@given(spec=_CLAIM_SPECS)
def test_one_more_source_moves_its_claim_its_way(stance, spec) -> None:
    supports, contradicts, others, text = spec
    claim = _claim(supports, contradicts, text=text, others=tuple(others))
    extra = Evidence(
        database="pubmed", title="Nueva", url="https://doi.org/10.1/new", stance=stance
    )

    before = _lean(claim)
    after = _lean(replace(claim, evidence=claim.evidence + (extra,)))

    assert after < before if stance == "contradicts" else after > before


@given(_CLAIMS, st.integers(1, 8), st.data())
def test_less_evidence_coverage_lowers_the_confidence(claims, total, data) -> None:
    covered = data.draw(st.integers(1, total))
    fewer = data.draw(st.integers(0, covered - 1))

    full = decide(claims, EvidenceSearch(total=total, covered=covered))
    thin = decide(claims, EvidenceSearch(total=total, covered=fewer))

    assert thin.kind == full.kind
    assert thin.confidence < full.confidence
