"""Tests of the prompt loader the worker's startup consumes."""

from types import SimpleNamespace

import pytest

import app.prompts.agents as prompts_module
from app.agents.sanitize import USER_INPUT_END, USER_INPUT_START


def test_load_prompts_reads_packaged_yaml_with_all_agents():
    """The packaged YAML must bring the four prompts, without which the worker does not start."""
    prompts = prompts_module.load_prompts()

    for item in (
        prompts.extractor,
        prompts.translator,
        prompts.judge,
        prompts.health_expert,
    ):
        assert item.version.strip()
        assert item.text.strip()

    # The expert's user message also lives in the YAML, not inline in Python.
    expert = prompts.health_expert
    for template in (
        expert.user_message,
        expert.verdict_certain,
        expert.verdict_uncertain,
        expert.closing_real,
        expert.closing_fake,
        expert.closing_uncertain,
        expert.closing_mixed,
        expert.evidence_sources,
        expert.evidence_missing,
        expert.unsearched_claims,
    ):
        assert template.strip()


def test_health_expert_summary_does_not_restate_the_verdict():
    """The band shows the verdict, so the expert writes a headline and a summary told not to repeat it."""
    text = prompts_module.load_prompts().health_expert.text

    assert "TITULAR" in text
    assert "el resumen NO repite ni resume el veredicto global" in text
    assert "la primera da la conclusion" not in text


def test_health_expert_headline_rule_follows_each_verdict():
    """Each verdict's closing tells the headline what to do: correct, say what is missing or confirm."""
    expert = prompts_module.load_prompts().health_expert

    assert "corrige la afirmación falsa más importante" in expert.closing_fake
    assert "corrige la afirmación falsa más importante" in expert.closing_mixed
    assert "no corrige nada ni afirma que algo no funciona" in expert.closing_uncertain
    assert "confirma la afirmación principal" in expert.closing_real


def test_agents_reading_user_derived_text_are_told_it_is_delimited_data():
    """Text that comes from the user arrives between markers and the prompt must name them."""
    prompts = prompts_module.load_prompts()

    for item in (
        prompts.extractor,
        prompts.translator,
        prompts.judge,
        prompts.study_subjects,
    ):
        assert USER_INPUT_START in item.text
        assert USER_INPUT_END in item.text


def test_load_prompts_raises_value_error_on_invalid_yaml(tmp_path, monkeypatch):
    bad_yaml = tmp_path / "prompts.yaml"
    bad_yaml.write_text("extractor: [sin cerrar", encoding="utf-8")
    monkeypatch.setattr(
        prompts_module,
        "get_settings",
        lambda: SimpleNamespace(prompt_file_path=str(bad_yaml)),
    )

    with pytest.raises(ValueError, match="YAML inválido"):
        prompts_module.load_prompts()
