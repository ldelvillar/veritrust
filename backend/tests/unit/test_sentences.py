"""Tests of splitting an abstract into the sentences a quote is chosen from."""

import pytest

from app.utils.sentences import abstract_sentences


@pytest.mark.parametrize(
    ("abstract", "sentences"),
    [
        (
            "Mortality fell. No harm was seen!  Is it safe? Yes.",
            ["Mortality fell.", "No harm was seen!", "Is it safe?", "Yes."],
        ),
        (
            "<h4>Results</h4>Mortality fell.<h4>Conclusion</h4>It works.",
            ["Results", "Mortality fell.", "Conclusion", "It works."],
        ),
        (
            "Approval was granted in the U.S. after two trials. Smith et al. found "
            "no effect. Patients received 5 mg i.v. twice daily. Risk rose in pts. "
            "aged 65. See Fig. 2 for details.",
            [
                "Approval was granted in the U.S. after two trials.",
                "Smith et al. found no effect.",
                "Patients received 5 mg i.v. twice daily.",
                "Risk rose in pts. aged 65.",
                "See Fig. 2 for details.",
            ],
        ),
        (
            "Platelets fell below 150 x 10<sup>9</sup>/L. HbA<sub>1c</sub> fell "
            "in <i>adults</i>.",
            ["Platelets fell below 150 x 10^9/L.", "HbA1c fell in adults."],
        ),
        (
            "Doses <10 mg helped but doses >20 mg did not. It is clear.",
            ["Doses <10 mg helped but doses >20 mg did not.", "It is clear."],
        ),
        (
            "Wash clothing regularly.Topically applied permethrin helps.",
            ["Wash clothing regularly.", "Topically applied permethrin helps."],
        ),
        (
            "The odds ratio was 0.93 (95% CI 0.87-0.99). In 2020, 30 of 120 fell ill.",
            [
                "The odds ratio was 0.93 (95% CI 0.87-0.99).",
                "In 2020, 30 of 120 fell ill.",
            ],
        ),
        ('He said "it works." Then he left.', ['He said "it works."', "Then he left."]),
        (
            "Patients took vitamin C. Mortality fell (n = 5). Infection with S. "
            "aureus fell.",
            [
                "Patients took vitamin C. Mortality fell (n = 5).",
                "Infection with S. aureus fell.",
            ],
        ),
        (
            "Mortality fell in <i>adults</i> . Harm was rare.",
            ["Mortality fell in adults .", "Harm was rare."],
        ),
        (
            "From Jan. 2020 to Mar. 2021 mortality did not fall. Harm was rare.",
            ["From Jan. 2020 to Mar. 2021 mortality did not fall.", "Harm was rare."],
        ),
        (
            "QTc rose by 10 ms. No arrhythmia occurred. Dr. Smith saw it in Eq. 3 "
            "and Suppl. Tab. 2. Smith et al. agree. Avoid Al. Plain ones are safe.",
            [
                "QTc rose by 10 ms.",
                "No arrhythmia occurred.",
                "Dr. Smith saw it in Eq. 3 and Suppl. Tab. 2.",
                "Smith et al. agree.",
                "Avoid Al.",
                "Plain ones are safe.",
            ],
        ),
        (
            "<title>Background</title> Colds are common. <italic>Vitamin C</italic> "
            "did not help (P < 0.001). <bold>Conclusions</bold> It is safe.",
            [
                "Background",
                "Colds are common.",
                "Vitamin C did not help (P < 0.001).",
                "Conclusions It is safe.",
            ],
        ),
        (
            "No vaccine against S. Typhimurium reduced shedding. Rates of grade "
            "<I and >III toxicity were alike.",
            [
                "No vaccine against S. Typhimurium reduced shedding.",
                "Rates of grade <I and >III toxicity were alike.",
            ],
        ),
        (
            "BEVAC<sup>®</sup> and <sup>18</sup>F-FDG worked in CD4<sup>+</sup> "
            "cells at 2 x 10<sup>-5</sup> M and <i>10</i><sup><i>9</i></sup>/L.",
            ["BEVAC® and 18F-FDG worked in CD4+ cells at 2 x 10^-5 M and 10^9/L."],
        ),
        ("", []),
    ],
    ids=[
        "punctuation",
        "headings",
        "abbreviations",
        "markup",
        "comparison-signs",
        "run-together",
        "decimals",
        "closing-quote",
        "lone-capital-merges",
        "spaced-period",
        "months",
        "units-titles-and-references",
        "jats-markup",
        "genus-and-comparisons",
        "superscripts",
        "empty",
    ],
)
def test_abstract_sentences_splits_only_at_real_sentence_ends(abstract, sentences):
    assert abstract_sentences(abstract) == sentences
