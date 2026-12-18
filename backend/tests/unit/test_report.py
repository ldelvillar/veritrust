import pytest

from app.core.report import Report, SummaryPoint


def test_markdown_cites_sources_from_one_and_skips_claims_without_a_reason():
    report = Report(
        headline=None,
        summary=(
            SummaryPoint(text="Es falso.", sources=()),
            SummaryPoint(text="No previene el resfriado.", sources=(0, 2)),
        ),
        reasons=("Ninguna fuente lo respalda.", None),
    )

    assert report.markdown(["Previene el resfriado", "Refuerza la inmunidad"]) == (
        "**En resumen**\n"
        "\n"
        "- Es falso.\n"
        "- No previene el resfriado. (fuentes 1, 3)\n"
        "\n"
        "**Por qué**\n"
        "\n"
        "- *Previene el resfriado*: Ninguna fuente lo respalda."
    )


def test_markdown_has_no_reasons_section_when_no_claim_has_one():
    report = Report(
        headline=None,
        summary=(SummaryPoint(text="Incierto.", sources=()),),
        reasons=(None,),
    )

    assert report.markdown(["Afirmación"]) == "**En resumen**\n\n- Incierto."


def test_markdown_has_no_summary_heading_without_points():
    report = Report(headline=None, summary=(), reasons=("Sin fuentes.",))

    assert report.markdown(["Afirmación"]) == (
        "**Por qué**\n\n- *Afirmación*: Sin fuentes."
    )


@pytest.mark.parametrize(
    ("text", "written"),
    [
        ("[aquí]**(//evil.example)", r"\[aquí\]\*\*\(//evil.example\)"),
        ("![img]**(x.png)", r"\!\[img\]\*\*\(x.png\)"),
        ("[x] (javascript:alert(1))", r"\[x\] \(javascript:alert\(1\)\)"),
        ("Escribe a <a@evil.example>", r"Escribe a \<a@evil.example\>"),
        ("ALT <LSN y _AST_ >2", r"ALT \<LSN y \_AST\_ \>2"),
        ("C:\\ruta", r"C:\\ruta"),
        ("a `b` ~~c~~ &lt; ## d", r"a \`b\` \~\~c\~\~ \&lt; \#\# d"),
    ],
)
def test_markdown_writes_model_text_literally(text, written):
    """No link, image, autolink, tag or emphasis can form from what the model wrote."""
    report = Report(
        headline=None, summary=(SummaryPoint(text=text, sources=()),), reasons=(text,)
    )

    assert report.markdown([text]) == (
        f"**En resumen**\n\n- {written}\n\n**Por qué**\n\n- *{written}*: {written}"
    )
