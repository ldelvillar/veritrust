"""Unit tests for the data loading module."""

import pandas as pd
import pytest

from evaluation import load_data


def test_load_dataset_raises_for_invalid_partition() -> None:
    with pytest.raises(ValueError, match="partición"):
        load_data.load_dataset("dev")


def test_load_dataset_reads_gold_partition_as_jsonl(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    expected_path = "C:/tmp/gold_es.jsonl"
    fake_df = pd.DataFrame({"claim": ["afirmacion"], "label": [0]})

    monkeypatch.setattr(load_data, "GOLD_PATH", expected_path)
    monkeypatch.setattr(load_data.os.path, "exists", lambda _path: True)

    captured = {"path": None}

    def fake_read_json(path: str, **kwargs: object) -> pd.DataFrame:
        captured["path"] = path
        return fake_df

    monkeypatch.setattr(load_data.pd, "read_json", fake_read_json)

    out = load_data.load_dataset("gold")

    assert captured["path"] == expected_path
    pd.testing.assert_frame_equal(out, fake_df)


def test_load_jsonl_raises_when_file_does_not_exist(tmp_path) -> None:
    with pytest.raises(FileNotFoundError, match="No se encontró el archivo"):
        load_data.load_jsonl(str(tmp_path / "no_existe.jsonl"))


def test_negations_set_pairs_each_claim_with_its_negation() -> None:
    df = load_data.load_dataset("negations")

    # Each topic has its affirmative and negated version, with opposite labels.
    for _, pair in df.groupby("topic"):
        assert sorted(pair["negated"]) == [False, True]
        assert sorted(pair["label"]) == [0, 1]
