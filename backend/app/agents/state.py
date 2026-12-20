"""Typed LangGraph graph states that the agents read and update."""

from typing import List, Optional, TypedDict

from app.core.claim import Claim, Database, EvidenceSearch
from app.core.report import Report
from app.core.verdict import Verdict


class ClaimsState(TypedDict, total=False):
    """Text and claims, the state both graphs share and all the evidence-only graph carries."""

    input_text: str
    claims: List[Claim]
    title: Optional[str]


class AgentState(ClaimsState, total=False):
    """State of the full graph, where each node returns only the keys it updates."""

    # Claims trimmed to the Sources the report shows, the only ones the Verdict counts.
    shown_claims: List[Claim]
    sources: List[dict]
    # Literature sources that answered any claim's search, with or without results.
    searched_databases: List[Database]
    evidence_search: EvidenceSearch
    judge_failures: int
    verdict: Optional[Verdict]
    report: Optional[Report]
