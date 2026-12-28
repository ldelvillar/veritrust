"""Unit tests for uploading the evaluation sets to Langfuse."""

from types import SimpleNamespace
from typing import Any

import pandas as pd
import pytest

from evaluation import upload_datasets
from evaluation.upload_datasets import claim_items, stance_items, upload


class FakeLangfuse:
    """Record the datasets and items written, keyed as Langfuse upserts them."""

    def __init__(self) -> None:
        self.datasets: dict[str, str | None] = {}
        self.items: dict[str, dict[str, Any]] = {}

    def create_dataset(self, *, name: str, description: str | None = None) -> None:
        self.datasets[name] = description

    def create_dataset_item(
        self, *, dataset_name: str, id: str | None = None, **fields: Any
    ) -> None:
        assert dataset_name in self.datasets
        assert id is not None
        self.items[id] = {"dataset": dataset_name, **fields}


def test_claim_items_keep_only_binary_labels_with_the_pipeline_eval_labels() -> None:
    df = pd.DataFrame(
        {
            "claim_id": [7, 8, 9],
            "claim": ["Verdad\xa0cierta ", "Bulo", "No se sabe"],
            "label": [0, 1, 2],
            "topic": ["a", "b", "c"],
        }
    )

    items = claim_items(df)

    assert [(i["key"], i["input"], i["expected_output"]) for i in items] == [
        (7, {"text": "Verdad cierta"}, {"label": "verdadera"}),
        (8, {"text": "Bulo"}, {"label": "falsa"}),
    ]
    assert items[0]["metadata"] == {"claim_id": 7, "topic": "a"}


def _pair(pair_id: int, claim: str, key: str, stance: str) -> dict[str, Any]:
    return {
        "pair_id": pair_id,
        "set": "gold",
        "claim": claim,
        "label": "falsa",
        "url": f"https://doi.org/{key}",
        "title": f"Título {key}",
        "stance": stance,
        "reason": "on_point",
        "note": f"Nota {key}",
    }


def test_stance_items_group_every_labelled_source_under_its_claim() -> None:
    df = pd.DataFrame(
        [
            _pair(1, "Bulo", "x", "contradicts"),
            _pair(2, "Otra", "y", "supports"),
            _pair(3, "Bulo", "z", "unrelated"),
        ]
    )

    bulo, otra = stance_items(df)

    assert bulo["input"] == {
        "claim": "Bulo",
        "sources": [
            {"url": "https://doi.org/x", "title": "Título x"},
            {"url": "https://doi.org/z", "title": "Título z"},
        ],
    }
    assert bulo["expected_output"] == {
        "stances": {
            "https://doi.org/x": "contradicts",
            "https://doi.org/z": "unrelated",
        }
    }
    assert bulo["metadata"] == {
        "set": "gold",
        "label": "falsa",
        "sources": {
            "https://doi.org/x": {
                "pair_id": 1,
                "reason": "on_point",
                "note": "Nota x",
            },
            "https://doi.org/z": {
                "pair_id": 3,
                "reason": "on_point",
                "note": "Nota z",
            },
        },
    }
    assert otra["input"]["claim"] == "Otra"


def test_a_newly_labelled_source_updates_its_claims_item() -> None:
    first = _pair(5, "Bulo", "x", "contradicts")
    added = _pair(2, "Bulo", "z", "unrelated")

    [before] = stance_items(pd.DataFrame([first]))
    [after] = stance_items(pd.DataFrame([added, first]))

    assert before["key"] == after["key"]


def test_uploading_again_updates_the_same_items_without_clashing_across_sets() -> None:
    client = FakeLangfuse()
    df = pd.DataFrame({"claim_id": [1], "claim": ["Bulo"], "label": [1]})

    upload(client, "gold-es", "Oro", claim_items(df))
    upload(client, "gold-es", "Oro", claim_items(df))
    upload(client, "negations-es", "Negaciones", claim_items(df))

    assert set(client.items) == {"gold-es-1", "negations-es-1"}
    assert client.items["gold-es-1"]["expected_output"] == {"label": "falsa"}


def test_every_repo_set_loads_into_items() -> None:
    for _description, load_items in upload_datasets.DATASETS.values():
        assert load_items()


def test_main_refuses_to_run_without_langfuse_keys() -> None:
    with pytest.raises(SystemExit, match="LANGFUSE_PUBLIC_KEY"):
        upload_datasets.main([])


def test_main_uploads_only_the_named_datasets(monkeypatch) -> None:
    client = FakeLangfuse()
    monkeypatch.setattr(upload_datasets, "get_langfuse", lambda: client)
    monkeypatch.setattr(
        upload_datasets,
        "get_settings",
        lambda: SimpleNamespace(langfuse_enabled=lambda: True),
    )

    upload_datasets.main(["gold-es"])

    assert client.items
    assert all(item_id.startswith("gold-es-") for item_id in client.items)
