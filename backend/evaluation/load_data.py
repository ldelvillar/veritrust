"""Load the labelled evaluation sets from JSONL files."""

import json
import logging
import os

import pandas as pd

logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Hand-written gold set, JSONL so each label can be reviewed in a diff.
GOLD_PATH = os.path.join(BASE_DIR, "data", "gold_es.jsonl")

# Claim and negation pairs over the same literature, which isolate the judge's polarity.
NEGATIONS_PATH = os.path.join(BASE_DIR, "data", "negations_es.jsonl")

# Hand-labelled Stances of a Source against a claim, which score the judge.
STANCES_PATH = os.path.join(BASE_DIR, "data", "judge_stances_es.jsonl")


def load_dataset(partition: str) -> pd.DataFrame:
    """Load one of the repo's labelled claim sets."""

    if partition == "gold":
        data_path = GOLD_PATH
    elif partition == "negations":
        data_path = NEGATIONS_PATH
    else:
        raise ValueError("La partición debe ser 'gold' o 'negations'.")

    return load_jsonl(data_path)


def load_jsonl(path: str) -> pd.DataFrame:
    """Load a labelled JSONL set from any path, like the held-out one that does not live in the repo."""
    if not os.path.exists(path):
        raise FileNotFoundError(f"No se encontró el archivo en: {path}.")

    logger.info("Cargando datos desde: %s", path)
    with open(path, encoding="utf-8") as handle:
        rows = [json.loads(line) for line in handle if line.strip()]
    # Values keep their JSON type, since pandas would turn quoted numbers, and booleans among numbers, into 0 and 1.
    return pd.DataFrame(rows, dtype=object)
