"""Tests of splitting an abstract into the sentences a quote is chosen from."""

import pytest

from app.utils.sentences import abstract_sentences, plain_text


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
        (
            "Mortality fell.<sup>3</sup>Harm was rare.<sup>4,5</sup> It works.",
            ["Mortality fell.", "Harm was rare.", "It works."],
        ),
        (
            "There were 45</p><p><sup>1</sup>Adjusted for age.",
            ["There were 45", "1Adjusted for age."],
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
        "citations-after-a-period",
        "superscript-opens-a-paragraph",
        "empty",
    ],
)
def test_abstract_sentences_splits_only_at_real_sentence_ends(abstract, sentences):
    assert abstract_sentences(abstract) == sentences


@pytest.mark.parametrize(
    ("markup", "text"),
    [
        # Citation markers, after a word, a sign or a year.
        ("45%<sup>3</sup> of adults", "45% of adults"),
        ("aspirin<sup>3</sup> helped", "aspirin helped"),
        ("aspirin <sup>3</sup> helped", "aspirin helped"),
        ("in 2019<sup>12</sup> and", "in 2019 and"),
        ("in 2015-2019<sup>12</sup> and", "in 2015-2019 and"),
        ("in 2019.<sup>12</sup> Then", "in 2019. Then"),
        ("rose by 45,<sup>3</sup> then", "rose by 45, then"),
        ("10<sup>9</sup><sup>,3</sup> cells", "10^9 cells"),
        ("(n = 45)<sup>3</sup> fell", "(n = 45) fell"),
        ("Risk fell.<sup>3</sup> Harm rose.", "Risk fell. Harm rose."),
        ("Risk fell.<sup>3</sup>Harm rose.", "Risk fell.Harm rose."),
        ("vitamin C<sup>3</sup> helped", "vitamin C helped"),
        ("TNF-α<sup>3</sup> rose", "TNF-α rose"),
        # Lists and ranges of them, also after a figure.
        ("45%<sup>3,4</sup> of", "45% of"),
        ("aspirin<sup>3, 5–7</sup> helped", "aspirin helped"),
        ("aspirin<sup>[3]</sup> helped", "aspirin helped"),
        ("45%<sup>3</sup><sup>,4</sup> of", "45% of"),
        ("in 2019<sup>3,4</sup> and", "in 2019 and"),
        # Names that end in a digit are words, not figures.
        ("45<sup>3,4</sup> patients", "45 patients"),
        ("COVID-19<sup>12</sup> cases", "COVID-19 cases"),
        ("vitamin B<sub>12</sub><sup>3</sup> rose", "vitamin B12 rose"),
        # Exponents, whole, signed, decimal or in a range.
        ("150 x 10<sup>9</sup>/L", "150 x 10^9/L"),
        ("150 x 10 <sup>9</sup>/L", "150 x 10^9/L"),
        ("1.5x10<sup>9</sup>/L", "1.5x10^9/L"),
        ("n=10<sup>6</sup> cells", "n=10^6 cells"),
        ("2 x 10<sup>-5</sup> M", "2 x 10^-5 M"),
        ("10<sup>4.5</sup> TCID50", "10^4.5 TCID50"),
        ("10<sup>5-6</sup> CFU", "10^5-6 CFU"),
        ("<b>10</b><sup>9</sup>/L", "10^9/L"),
        # Powers of units and statistics.
        ("eGFR per 1.73m<sup>2</sup>", "eGFR per 1.73m2"),
        ("30 kg/m <sup>2</sup> or more", "30 kg/m2 or more"),
        ("30 kg/m<sup>2</sup> or more", "30 kg/m2 or more"),
        ("weight (kg)/height (m)<sup>2</sup>", "weight (kg)/height (m)2"),
        ("5 cm<sup>3</sup> of", "5 cm3 of"),
        ("I<sup>2</sup> = 45%", "I2 = 45%"),
        ("I<sup>2</sup>=45%", "I2=45%"),
        ("χ<sup>2</sup> = 4.1", "χ2 = 4.1"),
        ("η<sub>p</sub><sup>2</sup> = 0.1", "ηp2 = 0.1"),
        ("5 mL min<sup>-1</sup>", "5 mL min-1"),
        # Isotopes, charges, ordinals and marks.
        ("<sup>18</sup>F-FDG", "18F-FDG"),
        ("with [<sup>68</sup>Ga]Ga-PSMA", "with [68Ga]Ga-PSMA"),
        ("<p><sup>131</sup>I therapy", "131I therapy"),
        ("<sup>99m</sup>Tc", "99mTc"),
        ("Ca<sup>2+</sup> and CD4<sup>+</sup>", "Ca2+ and CD4+"),
        ("SO<sub>4</sub><sup>2-</sup>", "SO4^2-"),
        ("the 1<sup>st</sup> dose", "the 1st dose"),
        ("BEVAC<sup>®</sup>", "BEVAC®"),
        # Powers of ten, whatever comes before them.
        ("∼10<sup>6</sup> cells", "∼10^6 cells"),
        ("2⋅10<sup>9</sup>/L", "2⋅10^9/L"),
        ("10<sup>5</sup>—10<sup>6</sup>", "10^5—10^6"),
        ("10<sup>-</sup><sup>5</sup> M", "10^-5 M"),
        ("10<sup>9</sup><sup>3</sup> cells", "10^9 cells"),
        ("5X10<sup>9</sup>/L", "5X10^9/L"),
        # Squared statistics and units in other spellings.
        ("Chi<sup>2</sup> = 4.5", "Chi2 = 4.5"),
        ("Tau<sup>2</sup> was 0.1", "Tau2 was 0.1"),
        ("ΔR<sup>2</sup> = .1", "ΔR2 = .1"),
        ("R<sub>adj</sub><sup>2</sup> = .1", "Radj2 = .1"),
        ("30 kg/m<sup>2,3</sup> or more", "30 kg/m2 or more"),
        ("per 1.73-m<sup>2</sup>", "per 1.73-m2"),
        ("30 kg.m<sup>-2</sup>", "30 kg.m-2"),
        # Isotopes in other spellings, also after a count.
        ("of 45 <sup>99m</sup>Tc scans", "of 45 99mTc scans"),
        ("of 10 <sup>18</sup>F scans", "of 10 18F scans"),
        ("In 2019 <sup>131</sup>I was", "In 2019 131I was"),
        ("I<sup>131</sup> therapy", "I131 therapy"),
        ("a <sup>99</sup>mTc scan", "a 99mTc scan"),
        ("an <sup>131</sup>iodine dose", "an 131iodine dose"),
        ("of<sup>18</sup>F-FDG", "of18F-FDG"),
        # Charges split over two superscripts.
        ("Ca<sup>2</sup><sup>+</sup> influx", "Ca2+ influx"),
        ("Ca<sup>2</sup>+ influx", "Ca2+ influx"),
        # Numbers that are part of a name.
        ("Δ<sup>9</sup>-tetrahydrocannabinol", "Δ9-tetrahydrocannabinol"),
        ("Akt at Ser<sup>473</sup>", "Akt at Ser473"),
        ("m<sup>6</sup>A levels", "m6A levels"),
        ("CO<sup>2</sup> and PCO<sup>2</sup>", "CO2 and PCO2"),
        ("SpO<sup>2</sup> fell", "SpO2 fell"),
        ("vitamin B<sup>12</sup> levels", "vitamin B12 levels"),
        ("<sup>1</sup>/<sub>2</sub> dose", "1/2 dose"),
        # A spaced number after a count is a reference, not its power.
        ("were 45 <sup>3</sup> and", "were 45 and"),
        ("Smith et al<sup>3</sup> found", "Smith et al found"),
        ("the WHO<sup>3</sup> said", "the WHO said"),
        ("at follow-up<sup>3</sup> it", "at follow-up it"),
        ("hepatitis B<sup>12</sup> fell", "hepatitis B fell"),
        # Rarer spellings of isotopes, statistics, ions and names.
        ("H<sub>2</sub><sup>15</sup>O PET", "H2^15O PET"),
        ("the <sup>18</sup> F-FDG PET", "the 18 F-FDG PET"),
        ("R <sup>2</sup> was 0.45", "R 2 was 0.45"),
        ("kg/height<sup>2</sup> was", "kg/height2 was"),
        ("MgSO<sup>4</sup> given", "MgSO4 given"),
        ("1,25(OH)<sup>2</sup>D<sup>3</sup>", "1,25(OH)2D3"),
        ("omega-<sup>3</sup> acids", "omega-3 acids"),
        ("100 mg/m<sup>2/day</sup> of", "100 mg/m2/day of"),
        ("SO<sub>4</sub><sup>2</sup>- ion", "SO4^2- ion"),
        ("CD4<sup>+</sup><sup>3</sup> T cells", "CD4+3 T cells"),
        ("mid-10<sup>5</sup> copies", "mid-10^5 copies"),
        ("LOG10<sup>3</sup> CFU", "LOG10^3 CFU"),
        ("at 10 <sup>12</sup> weeks", "at 10 12 weeks"),
        # Spaces and commas set inside the tag.
        ("aspirin<sup>3 </sup>helped", "aspirin helped"),
        ("CD4<sup>+ </sup>T cells", "CD4+ T cells"),
        ("aspirin<sup>3,</sup> ibuprofen<sup>4</sup> and", "aspirin, ibuprofen and"),
    ],
)
def test_superscripts_never_turn_a_citation_into_a_figure(markup, text):
    assert plain_text(markup) == text


@pytest.mark.parametrize(
    ("markup", "text"),
    [
        ("It fell (p &lt; 0.05).", "It fell (p < 0.05)."),
        ("Doses &gt;20&#xa0;mg &amp; more.", "Doses >20 mg & more."),
        ("It fell &#177;2 in 45%&lt;sup&gt;3&lt;/sup&gt;.", "It fell ±2 in 45%."),
        ("It did not fall&#10;in adults.", "It did not fall in adults."),
        ("Ibuprofen&paracetamol fell.", "Ibuprofen&paracetamol fell."),
        ("Grade <I and >III fell.", "Grade <I and >III fell."),
    ],
    ids=[
        "comparison",
        "space-and-ampersand",
        "escaped-markup",
        "encoded-line-feed",
        "incomplete",
        "signs",
    ],
)
def test_quotes_decode_complete_entities_as_plain_text_does(markup, text):
    assert plain_text(markup) == text
    assert abstract_sentences(markup) == [text]
