from app.core.report import Report, SummaryPoint


def test_markdown_cites_sources_from_one_and_skips_claims_without_a_reason():
    report = Report(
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
        summary=(SummaryPoint(text="Incierto.", sources=()),), reasons=(None,)
    )

    assert report.markdown(["Afirmación"]) == "**En resumen**\n\n- Incierto."


def test_markdown_has_no_summary_heading_without_points():
    report = Report(summary=(), reasons=("Sin fuentes.",))

    assert report.markdown(["Afirmación"]) == (
        "**Por qué**\n\n- *Afirmación*: Sin fuentes."
    )
