"""Upload the labelled evaluation sets to Langfuse as datasets, so eval runs can be linked to their items."""

import argparse
import logging
from collections.abc import Callable
from hashlib import sha256
from typing import Any, TypedDict

import pandas as pd

from app.core.config import get_settings
from app.core.tracing import get_langfuse
from evaluation.evaluate_judge import JUDGE_DATASET
from evaluation.evaluate_pipeline import LANGFUSE_DATASETS, labelled_claims
from evaluation.load_data import STANCES_PATH, load_dataset, load_jsonl

logger = logging.getLogger(__name__)


class DatasetItem(TypedDict):
    """A dataset item keyed by its row's own id within the set."""

    key: object
    input: dict[str, Any]
    expected_output: dict[str, Any]
    metadata: dict[str, Any]


def claim_items(df: pd.DataFrame) -> list[DatasetItem]:
    """Turn a labelled claim set into items, keeping the same claims and text the pipeline eval samples."""
    return [
        {
            "key": row["claim_id"],
            "input": {"text": row["text"]},
            "expected_output": {"label": row["expected"]},
            "metadata": {
                k: v
                for k, v in row.items()
                if k not in ("claim", "label", "text", "expected")
            },
        }
        for row in labelled_claims(df).to_dict("records")
    ]


def stance_items(df: pd.DataFrame) -> list[DatasetItem]:
    """Turn the hand-labelled Stances into items of a claim with all its labelled Sources, as the judge sees them in one call."""
    items: list[DatasetItem] = []
    for claim, pairs in df.groupby("claim", sort=False):
        rows = pairs.to_dict("records")
        items.append(
            {
                # Hashed from the claim, since only its pairs have an id.
                "key": sha256(str(claim).encode()).hexdigest()[:16],
                "input": {
                    "claim": claim,
                    "sources": [{"url": r["url"], "title": r["title"]} for r in rows],
                },
                "expected_output": {"stances": {r["url"]: r["stance"] for r in rows}},
                "metadata": {
                    "set": rows[0]["set"],
                    "label": rows[0]["label"],
                    "sources": {
                        r["url"]: {k: r[k] for k in ("pair_id", "reason", "note")}
                        for r in rows
                    },
                },
            }
        )
    return items


DATASETS: dict[str, tuple[str, Callable[[], list[DatasetItem]]]] = {
    LANGFUSE_DATASETS["gold"]: (
        "Afirmaciones médicas en español escritas y etiquetadas a mano.",
        lambda: claim_items(load_dataset("gold")),
    ),
    LANGFUSE_DATASETS["negations"]: (
        "Pares de afirmación y su negación sobre la misma literatura.",
        lambda: claim_items(load_dataset("negations")),
    ),
    JUDGE_DATASET: (
        "Afirmaciones con las posturas etiquetadas a mano de sus fuentes.",
        lambda: stance_items(load_jsonl(STANCES_PATH)),
    ),
}


def upload(client: Any, name: str, description: str, items: list[DatasetItem]) -> None:
    """Create the dataset and upsert its items, so uploading again updates them instead of duplicating."""
    client.create_dataset(name=name, description=description)
    for item in items:
        client.create_dataset_item(
            dataset_name=name,
            # Item ids are unique across every dataset, so the set's name prefixes the row's.
            id=f"{name}-{item['key']}",
            input=item["input"],
            expected_output=item["expected_output"],
            metadata=item["metadata"],
        )


def main(argv: list[str] | None = None) -> None:
    """Script entry point that uploads the named evaluation sets, or all of them, to the configured Langfuse project."""
    parser = argparse.ArgumentParser(description=__doc__)
    # Checked by hand, since argparse rejects an empty nargs="*" list that has choices.
    parser.add_argument(
        "datasets",
        nargs="*",
        help=f"Datasets a subir ({', '.join(DATASETS)}); por defecto, todos.",
    )
    args = parser.parse_args(argv)
    unknown = set(args.datasets) - set(DATASETS)
    if unknown:
        parser.error(f"datasets desconocidos: {', '.join(sorted(unknown))}")
    logging.basicConfig(level=logging.INFO)
    if not get_settings().langfuse_enabled():
        raise SystemExit(
            "Configura LANGFUSE_PUBLIC_KEY y LANGFUSE_SECRET_KEY para subir los datasets."
        )

    for name in args.datasets or DATASETS:
        description, load_items = DATASETS[name]
        items = load_items()
        upload(get_langfuse(), name, description, items)
        logger.info("Dataset %s: %d ítems", name, len(items))


if __name__ == "__main__":
    main()
