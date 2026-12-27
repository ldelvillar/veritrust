"""Tests of the claim record: construction, search, judgment and what gets stored of it."""

from dataclasses import replace

import pytest

from app.core.claim import (
    Claim,
    Evidence,
    EvidenceSearch,
    Judgment,
    evidence_report,
    evidence_search,
    is_animal_only,
    keep_shown_sources,
    locate_excerpt,
    source_records,
    with_hits,
    with_judgments,
)

TEXT = (
    "Dicen que el ajo (crudo) cura\nel cáncer. El ajo cura el resfriado en 2+2 días."
    " La leche de\ncúrcuma\n, especia dorada, adelgaza."
)


@pytest.mark.parametrize(
    ("excerpt", "expected"),
    [
        ("el ajo (crudo) cura", "el ajo (crudo) cura"),
        # Any run of whitespace matches, and the text's own spelling is returned.
        ("cura el cáncer", "cura\nel cáncer"),
        ("  cura   el\tcáncer ", "cura\nel cáncer"),
        # A scraped page may break the line before a punctuation mark the excerpt keeps attached.
        ("cúrcuma, especia dorada", "cúrcuma\n, especia dorada"),
        # Words still need whitespace between them.
        ("lalechede cúrcuma", None),
        # Regex metacharacters are matched literally.
        ("en 2+2 días.", "en 2+2 días."),
        ("en 2.2 días", None),
        # A fragment the text repeats is still found.
        ("ajo", "ajo"),
        # A reworded, recased or unaccented fragment is not in the text.
        ("el ajo cura el cáncer", None),
        ("El ajo (crudo)", None),
        ("cura el cancer", None),
        ("", None),
        (" \n ", None),
    ],
)
def test_locate_excerpt_only_keeps_fragments_of_the_text(excerpt, expected) -> None:
    assert locate_excerpt(TEXT, excerpt) == expected


@pytest.mark.parametrize(
    ("query", "text_en", "expected"),
    [
        # The extractor's focused query wins over the translation.
        ('"vitamin C" AND "cold"', "Vitamin C cures colds", '"vitamin C" AND "cold"'),
        # Without a query, or with one without letters or digits, the translation is searched.
        ("", "Vitamin C cures colds", "Vitamin C cures colds"),
        ('"" ()', "Vitamin C cures colds", "Vitamin C cures colds"),
        # Without either there is nothing to search.
        ("", "", ""),
        ("  ", "  ", ""),
    ],
)
def test_search_query_prefers_the_extractor_query_over_the_translation(
    query, text_en, expected
):
    claim = Claim(index=0, text="La vitamina C cura", text_en=text_en, query=query)

    assert claim.search_query == expected


def _hit(key: str, url: str | None = None) -> dict:
    return {
        "title": f"Estudio {key}",
        "url": f"https://e.org/{key}" if url is None else url,
        "database": "pubmed",
        "source": "BMJ",
        "year": "2021",
        "study_type": "review",
        "abstract": f"Resumen {key}.",
    }


def _found(index: int, *keys: str, text: str | None = None) -> Claim:
    """Searched claim whose sources returned the given results, still unjudged."""
    claim = Claim(index=index, text=text or f"Afirmación {index}", query=f'"q{index}"')
    return with_hits(claim, [_hit(key) for key in keys])


def _judged(index: int, *pairs: tuple[str, str], text: str | None = None) -> Claim:
    """Searched and judged claim with one Stance per Source."""
    claim = _found(index, *(key for key, _ in pairs), text=text)
    return with_judgments(
        claim,
        [Judgment(stance=stance) for _, stance in pairs],
    )


def test_a_claim_without_a_search_query_is_unsearchable_until_translated():
    claim = Claim(index=0, text="A")

    assert claim.outcome == "unsearchable"
    # The translation gives it a query, so it becomes pending search.
    assert replace(claim, text_en="A-en").outcome == "unsearched"


def test_with_hits_marks_a_claim_whose_sources_all_failed_as_unavailable():
    claim = with_hits(Claim(index=0, text="A", query='"a"'), None)

    assert (claim.outcome, claim.evidence) == ("unavailable", ())


def test_with_hits_keeps_the_first_result_of_each_url():
    claim = _found(0, "A", "B", "A")

    assert claim.outcome == "unjudged"
    assert [item.url for item in claim.evidence] == [
        "https://e.org/A",
        "https://e.org/B",
    ]
    assert claim.evidence[0] == Evidence(
        title="Estudio A",
        url="https://e.org/A",
        database="pubmed",
        source="BMJ",
        year="2021",
        study_type="review",
        abstract="Resumen A.",
    )


@pytest.mark.parametrize(
    ("title", "abstract", "mesh", "expected"),
    [
        # Indexed, where the headings decide unless the text disagrees.
        ("Garlic shrinks tumours", "It may help patients.", ["Animals"], False),
        ("Garlic shrinks tumours", "In mice. It may help patients.", ["Animals"], True),
        ("Zika virus in newborn mice", None, ["Animals", "Mice"], True),
        ("Garlic and tumours in the rat", None, ["Animals", "Rats"], True),
        ("Garlic in mice", None, ["Animals", "Humans"], False),
        ("Curcumin and pain", "Studies in rats agree.", ["Curcumin"], False),
        ("Garlic in mice", "We then treated 120 older patients.", ["Animals"], False),
        ("Vitamin D and falls", "Older adults fell less.", ["Animals"], False),
        # Not indexed, where the words must name animals as the ones studied and no people.
        ("Garlic in C57BL/6 mice", "Tumours shrank.", [], True),
        ("Sunscreen use in pets", "Tumours in dogs and cats.", [], True),
        ("Garlic and tumours", "We used a mouse model.", [], True),
        ("Infection in non-human primates", None, [], True),
        ("EFFECT OF GARLIC IN RATS", None, [], True),
        ("Garlic in mice", "Cancer kills many patients.", [], False),
        ("Vitamin D", "Protective in mice. We gave it to 2,000 adults.", [], False),
        # The animal is a cause, a food, a tool or part of a name.
        ("Infection after bites of dogs", "Four wounds were infected.", [], False),
        ("Antibiotics for dog bite wounds", "Four wounds were infected.", [], False),
        ("Cat's claw for knee pain", "Pain fell by half.", [], False),
        ("Colorectal cancer", "Risk rose with nitrite in hot dogs.", [], False),
        ("Computer mouse use and wrist pain", "Pain rose with use.", [], False),
        ("Maxillary canine retraction", "Aligners moved the teeth.", [], False),
        ("Gaps in RATs", "80% of RATs were positive.", [], False),
    ],
)
def test_is_animal_only_reads_the_headings_or_the_words(
    title, abstract, mesh, expected
):
    assert is_animal_only(title, abstract, mesh) is expected


@pytest.mark.parametrize(
    ("database", "given", "expected"),
    [
        ("europepmc", "review", "animal"),
        ("pubmed", None, "animal"),
        # A trial's type means people took part, since animal trials have one of their own.
        ("pubmed", "rct", "rct"),
        ("openfda", "drug_label", "drug_label"),
        ("cima", None, None),
    ],
)
def test_only_a_paper_open_to_animals_becomes_an_animal_study(
    database, given, expected
):
    hit = {
        **_hit("A"),
        "title": "Toxicity in rats",
        "database": database,
        "study_type": given,
    }

    claim = with_hits(Claim(index=0, text="A", query='"a"'), [hit])

    assert claim.evidence[0].study_type == expected


@pytest.mark.parametrize("stance", ["supports", "contradicts", "inconclusive"])
def test_an_animal_study_never_settles_a_claim_about_people(stance):
    hits = [{**_hit("A"), "title": "Garlic in mice"}, _hit("B")]
    claim = with_hits(Claim(index=0, text="A", query='"a"'), hits)

    judged = with_judgments(claim, [Judgment(stance=stance)] * 2)

    assert [item.stance for item in judged.evidence] == ["inconclusive", stance]


@pytest.mark.parametrize(
    ("text_en", "stance"),
    [
        ("Cats can catch COVID-19", "supports"),
        ("Animal protein causes cancer", "inconclusive"),
        ("PET scans cause cancer", "inconclusive"),
    ],
)
def test_an_animal_study_settles_only_a_claim_about_animals(text_en, stance):
    claim = with_hits(
        Claim(index=0, text="A", text_en=text_en, query='"a"'),
        [{**_hit("A"), "title": "Effects in cats"}],
    )

    judged = with_judgments(claim, [Judgment(stance="supports")])

    assert judged.evidence[0].stance == stance


def test_with_hits_joins_the_headings_of_every_hit_of_a_paper():
    hits = [
        {**_hit("A"), "title": "Caffeine in mice", "mesh": []},
        {**_hit("A"), "title": "Caffeine in mice", "mesh": ["Animals", "Humans"]},
    ]

    claim = with_hits(Claim(index=0, text="A", query='"a"'), hits)

    assert claim.evidence[0].study_type == "review"


def test_an_unrelated_animal_study_is_still_dropped():
    claim = with_hits(
        Claim(index=0, text="A", query='"a"'),
        [{**_hit("A"), "title": "Garlic in mice"}],
    )

    assert with_judgments(claim, [Judgment(stance="unrelated")]).evidence == ()


def test_a_claim_with_no_results_has_nothing_left_to_judge():
    assert _found(0).outcome == "judged"


def test_with_judgments_drops_unrelated_sources_and_records_their_stance():
    claim = _judged(0, ("A", "supports"), ("B", "unrelated"), ("C", "inconclusive"))

    assert claim.outcome == "judged"
    assert [(item.url, item.stance) for item in claim.evidence] == [
        ("https://e.org/A", "supports"),
        ("https://e.org/C", "inconclusive"),
    ]


def test_with_judgments_without_an_answer_leaves_the_evidence_unjudged():
    claim = _found(0, "A")

    assert with_judgments(claim, None) == claim


@pytest.mark.parametrize(
    ("claims", "expected"),
    [
        # Without claims there is nothing to measure.
        ([], EvidenceSearch(total=0, covered=0)),
        # The one without a query does not count, while the one the cap left out does.
        (
            [
                Claim(index=0, text="A"),
                Claim(index=1, text="B", query='"b"'),
                _judged(2, ("X", "supports")),
            ],
            EvidenceSearch(total=2, covered=1),
        ),
        # Only a judged claim with Evidence covers, since what the literature says of an unjudged one is unknown.
        (
            [_found(0, "X"), _judged(1, ("Y", "supports")), _found(2)],
            EvidenceSearch(total=3, covered=1),
        ),
        # The judge discarded all its Sources, so it was searched but not covered.
        (
            [_judged(0, ("Y", "unrelated"))],
            EvidenceSearch(total=1, covered=0),
        ),
        # A claim whose sources all failed was searched but is not covered.
        (
            [
                with_hits(Claim(index=0, text="A", query='"a"'), None),
                _judged(1, ("X", "supports")),
            ],
            EvidenceSearch(total=2, covered=1),
        ),
    ],
)
def test_evidence_search_counts_the_claims_by_outcome(claims, expected):
    assert evidence_search(claims) == expected


def test_keep_shown_sources_keeps_the_first_distinct_sources_in_claim_order():
    claims = [
        _judged(0, ("A", "supports"), ("S", "supports")),
        _judged(1, ("S", "contradicts"), ("B", "supports"), ("C", "supports")),
        _judged(2, ("D", "supports")),
    ]

    shown = keep_shown_sources(claims, 3)

    # A, S and B fill the quota, and S counts once even though two claims cite it.
    assert [[item.url[-1] for item in claim.evidence] for claim in shown] == [
        ["A", "S"],
        ["S", "B"],
        [],
    ]
    # Trimming the Evidence does not change how far the search got.
    assert [claim.outcome for claim in shown] == ["judged"] * 3


def test_keep_shown_sources_changes_nothing_under_the_limit():
    claims = [_judged(0, ("A", "supports")), _found(1, "B")]

    assert keep_shown_sources(claims, 12) == claims


def test_source_records_merge_a_shared_url_and_link_each_claim_by_index():
    claims = [
        _judged(0, ("A", "supports"), ("S", "supports"), text="Misma frase"),
        _judged(1, ("S", "contradicts"), text="Misma frase"),
        _found(2, "U"),
    ]

    def record(key: str, *statements: dict) -> dict:
        return {
            "title": f"Estudio {key}",
            "url": f"https://e.org/{key}",
            "database": "pubmed",
            "source": "BMJ",
            "year": "2021",
            "study_type": "review",
            "quote": None,
            "quote_es": None,
            "statements": list(statements),
        }

    def link(index: int, text: str, stance: str | None) -> dict:
        return {"claim_index": index, "text": text, "stance": stance}

    # Matching by text would merge the first two, while by index both remain, each with its Stance.
    assert source_records(claims) == [
        record("A", link(0, "Misma frase", "supports")),
        record(
            "S",
            link(0, "Misma frase", "supports"),
            link(1, "Misma frase", "contradicts"),
        ),
        record("U", link(2, "Afirmación 2", None)),
    ]


def test_evidence_report_lists_each_searched_claim_with_its_sources():
    claims = [
        Claim(index=0, text="A"),
        _judged(1, ("J", "supports")),
        _found(2, "U"),
        with_hits(Claim(index=3, text="Afirmación 3", query='"q3"'), None),
        Claim(index=4, text="E", query='"q4"'),
    ]

    # The unjudged Source carries no Stance and the claim without reachable sources carries no list.
    assert evidence_report(claims) == {
        "claims": [
            {
                "claim_index": 1,
                "query": '"q1"',
                "claim": "",
                "original": "Afirmación 1",
                "hits": [{**_hit("J"), "stance": "supports"}],
                "judged": True,
            },
            {
                "claim_index": 2,
                "query": '"q2"',
                "claim": "",
                "original": "Afirmación 2",
                "hits": [_hit("U")],
                "judged": False,
            },
            {
                "claim_index": 3,
                "query": '"q3"',
                "claim": "",
                "original": "Afirmación 3",
                "hits": None,
                "judged": False,
            },
        ],
        "unsearched_claims": 1,
    }
