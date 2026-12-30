"""Tests of the live Literature sources the worker and the evaluation search."""

from dataclasses import fields
from typing import get_args

from app.agents.literature_sources import LiteratureSources, live_literature_sources
from app.core.claim import Database
from app.utils import cima, europepmc, openfda, pubmed


def test_each_live_literature_source_searches_its_own_database():
    live = live_literature_sources()

    # A swapped pair would send CIMA the English query, or openFDA the Spanish drug term.
    assert live.europepmc is europepmc.search_evidence
    assert live.pubmed is pubmed.search_evidence
    assert live.openfda is openfda.search_evidence
    assert live.cima is cima.search_evidence


def test_the_searched_sources_are_the_databases_the_api_declares():
    # The public site lists its sources from the API's Database type, so both must name the same ones.
    searched = {field.name for field in fields(LiteratureSources)}

    assert searched == set(get_args(Database))
