"""Investigator agent that retrieves Evidence from Europe PMC, PubMed, openFDA and CIMA."""

import logging
from collections import Counter
from collections.abc import Mapping, Sequence
from concurrent.futures import Future

from langchain_core.runnables.config import ContextThreadPoolExecutor

from app.agents.errors import EvidenceUnavailable
from app.agents.literature_sources import LiteratureSources, Search
from app.agents.relevance import judge_evidence
from app.agents.state import AgentState
from app.agents.study_subjects import check_subjects
from app.core.claim import (
    Claim,
    Database,
    evidence_search,
    keep_shown_sources,
    searched_databases,
    source_records,
    with_hits,
    with_judgments,
)
from app.prompts.agents import Prompts
from app.utils.evidence import EvidenceRetrievalError

logger = logging.getLogger(__name__)

# Caps that bound the pipeline's latency and cost against the Literature sources.
EVIDENCE_MAX_STATEMENTS = 8
EVIDENCE_RESULTS_PER_STATEMENT = 3
EVIDENCE_MAX_SOURCES = 12


# A query to one Literature source, which several claims may share.
_Lookup = tuple[Database, str]


def _search_source(lookup: _Lookup, search: Search) -> list[dict] | None:
    """Query one Literature source, with ``None`` as its hits if it fails."""
    _, query = lookup
    try:
        return search(query, max_results=EVIDENCE_RESULTS_PER_STATEMENT)
    except EvidenceRetrievalError as exc:
        logger.warning(
            "[Investigador] Fallo recuperando evidencia; se continúa: %s", exc
        )
        return None


def _lookups(claim: Claim) -> list[_Lookup]:
    """The searches a claim needs, in the order its Evidence is listed."""
    lookups: list[_Lookup] = [
        ("europepmc", claim.search_query),
        ("pubmed", claim.search_query),
    ]
    # openFDA and CIMA only hold drug labels, noise for a claim that names no drug, and CIMA takes the Spanish drug_term.
    if claim.drug_term:
        lookups += [("openfda", claim.search_query), ("cima", claim.drug_term)]
    return lookups


def _with_found(claim: Claim, found: Mapping[Database, list[dict] | None]) -> Claim:
    """Record what each of the claim's Literature sources returned, failing it only when they ALL failed."""
    answered = {name: hits for name, hits in found.items() if hits is not None}
    hits = [hit for hits in answered.values() for hit in hits] if answered else None
    return with_hits(claim, hits, answered)


def _judge(claim: Claim, judge_prompt: str) -> Claim:
    """Judge a claim's Evidence, leaving it unjudged if the answer is unusable."""
    if claim.outcome != "unjudged":
        return claim
    answer = judge_evidence(
        judge_prompt, claim.text_en or claim.search_query, claim.evidence
    )
    return with_judgments(claim, answer)


def _search_and_judge(
    claims: Sequence[Claim], literature: LiteratureSources, judge_prompt: str | None
) -> tuple[list[Claim], list[Claim]]:
    """Search every claim at once and judge each as soon as its own searches end, returning them as found and as judged."""
    # Claims about the same drug ask CIMA the same thing, so each distinct search runs once.
    distinct = dict.fromkeys(lookup for claim in claims for lookup in _lookups(claim))

    with (
        ContextThreadPoolExecutor(max_workers=len(distinct)) as searchers,
        ContextThreadPoolExecutor(max_workers=len(claims)) as judges,
    ):
        searches: dict[_Lookup, Future[list[dict] | None]] = {
            lookup: searchers.submit(
                _search_source, lookup, getattr(literature, lookup[0])
            )
            for lookup in distinct
        }

        def investigate(claim: Claim) -> tuple[Claim, Claim]:
            found = _with_found(
                claim,
                {lookup[0]: searches[lookup].result() for lookup in _lookups(claim)},
            )
            return found, found if judge_prompt is None else _judge(found, judge_prompt)

        investigated = list(judges.map(investigate, claims))
    return [found for found, _ in investigated], [judged for _, judged in investigated]


def gather_evidence(
    claims: Sequence[Claim],
    literature: LiteratureSources,
    prompts: Prompts | None = None,
    max_sources: int | None = None,
) -> list[Claim]:
    """Search and judge the claims' Evidence and return them all with their search outcome, checking whom studies were done on only where it bears on the first ``max_sources`` Sources if given."""
    # An unusable query would silently degrade the search, so it is logged.
    degenerate = sum(
        1 for claim in claims if claim.query and claim.search_query != claim.query
    )
    if degenerate:
        logger.warning(
            "[Investigador] %d consultas inservibles; se busca con el texto traducido",
            degenerate,
        )

    searchable = [p for p, claim in enumerate(claims) if claim.outcome == "unsearched"]
    positions = searchable[:EVIDENCE_MAX_STATEMENTS]
    if len(positions) < len(searchable):
        logger.warning(
            "[Investigador] %d afirmaciones sin buscar por la cota de %d",
            len(searchable) - len(positions),
            EVIDENCE_MAX_STATEMENTS,
        )
    if not positions:
        return list(claims)

    found, investigated = _search_and_judge(
        [claims[p] for p in positions],
        literature,
        prompts.judge.text if prompts else None,
    )
    if prompts:
        investigated = check_subjects(prompts.study_subjects, investigated, max_sources)

    for before, after in zip(found, investigated):
        # Raw to relevant per claim, keeping a search failure apart from the judge's filtering.
        if after.outcome != "unavailable":
            logger.info(
                "[Investigador] '%s': %d brutas -> %d relevantes (%s)",
                (after.text or after.search_query)[:60],
                len(before.evidence),
                len(after.evidence),
                Counter(str(item.stance) for item in after.evidence).most_common(),
            )

    result = list(claims)
    for position, claim in zip(positions, investigated):
        result[position] = claim
    return result


def investigator(
    state: AgentState, literature: LiteratureSources, prompts: Prompts | None = None
) -> AgentState:
    """Retrieve relevant biomedical literature and count how many claims it reaches."""
    logger.info(
        "[Investigador] Buscando evidencia en Europe PMC, PubMed, openFDA y CIMA"
    )

    # A claim without any shown Source is uncertain whoever they studied, and the judge's answer alone says it is covered.
    claims = gather_evidence(
        state.get("claims", []), literature, prompts, EVIDENCE_MAX_SOURCES
    )
    search = evidence_search(claims)

    unreached = sum(1 for claim in claims if claim.outcome == "unavailable")
    # Uncertain would blame the literature for our failure, which a Retry may fix (ADR-0006).
    if unreached:
        raise EvidenceUnavailable(f"{unreached} afirmaciones sin fuentes alcanzables")

    judge_failures = sum(1 for claim in claims if claim.outcome == "unjudged")
    if judge_failures:
        logger.warning(
            "[Investigador] %d afirmaciones con evidencia sin juzgar",
            judge_failures,
        )

    # The report shows a bounded number of Sources and the Verdict only counts those.
    shown = keep_shown_sources(claims, EVIDENCE_MAX_SOURCES)
    sources = source_records(shown)

    logger.info(
        "[Investigador] %d fuentes para %d/%d afirmaciones",
        len(sources),
        search.covered,
        search.total,
    )
    return {
        "claims": claims,
        "shown_claims": shown,
        "sources": sources,
        "searched_databases": searched_databases(claims),
        "evidence_search": search,
        "judge_failures": judge_failures,
    }
