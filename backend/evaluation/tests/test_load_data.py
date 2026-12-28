"""Unit tests for the data loading module."""

import pytest

from evaluation import load_data


def test_load_dataset_raises_for_invalid_partition() -> None:
    with pytest.raises(ValueError, match="partición"):
        load_data.load_dataset("dev")


def test_load_dataset_reads_gold_partition_as_jsonl(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    gold = tmp_path / "gold_es.jsonl"
    gold.write_text('{"claim": "afirmación", "label": 0}\n\n', encoding="utf-8")
    monkeypatch.setattr(load_data, "GOLD_PATH", str(gold))

    out = load_data.load_dataset("gold")

    assert out.to_dict("records") == [{"claim": "afirmación", "label": 0}]


def test_load_jsonl_raises_when_file_does_not_exist(tmp_path) -> None:
    with pytest.raises(FileNotFoundError, match="No se encontró el archivo"):
        load_data.load_jsonl(str(tmp_path / "no_existe.jsonl"))


def test_negations_set_pairs_each_claim_with_its_negation() -> None:
    df = load_data.load_dataset("negations")

    # Each topic has its affirmative and negated version, with opposite labels.
    for _, pair in df.groupby("topic"):
        assert sorted(pair["negated"]) == [False, True]
        assert sorted(pair["label"]) == [0, 1]
