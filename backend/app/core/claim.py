"""Claims of an Analysis, the record the pipeline builds once and carries to the Verdict."""

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from typing import Literal, get_args

from app.utils.sentences import plain_text

Stance = Literal["supports", "contradicts", "inconclusive"]
# Judge answer per Source, a Stance or "unrelated" when it is about another topic.
JudgeStance = Literal["supports", "contradicts", "inconclusive", "unrelated"]
# Literature search a Source was found in.
Database = Literal["pubmed", "europepmc", "cima", "openfda"]
# Kind of publication a Source is, when its database says.
StudyType = Literal[
    "meta_analysis",
    "systematic_review",
    "guideline",
    "rct",
    "clinical_trial",
    "observational",
    "case_report",
    "review",
    "drug_label",
    "animal",
    "in_vitro",
]
# Whom or what a study was done on.
StudySubjects = Literal["people", "animals", "laboratory", "other"]
# How far a claim's Evidence search got.
ClaimOutcome = Literal[
    "unsearchable", "unsearched", "unavailable", "unjudged", "judged"
]

_SEARCHED: tuple[ClaimOutcome, ...] = ("unavailable", "unjudged", "judged")

# Study types that people's claims cannot rest on alone, by whom they were done on.
_TYPE_BY_SUBJECTS: dict[StudySubjects, StudyType] = {
    "animals": "animal",
    "laboratory": "in_vitro",
}

# An excerpt's words and punctuation marks, matched one by one against the text.
_EXCERPT_TOKEN = re.compile(r"\w+|[^\w\s]")
_WORD_START = re.compile(r"\w")


@dataclass(frozen=True)
class EvidenceSearch:
    """Literature search counts that measure Evidence coverage."""

    # Claims with a usable query, the coverage denominator.
    total: int
    # The ones the literature spoke to.
    covered: int


@dataclass(frozen=True)
class Judgment:
    """The judge's answer on one Source: its Stance on the claim."""

    stance: JudgeStance


@dataclass(frozen=True)
class Quote:
    """The sentence of a Source's abstract that states its main result, and its Spanish translation if one passed."""

    quote: str
    quote_es: str | None


@dataclass(frozen=True)
class Evidence:
    """A Source found for a claim, with the judge's Stance and the sentence quoted from its abstract."""

    title: str
    url: str
    database: Database
    source: str | None = None
    year: str | None = None
    study_type: StudyType | None = None
    # Read by the judge, the quoting step and the Health Expert; the report stores only the quoted sentence.
    abstract: str | None = None
    # None until the judge has ruled.
    stance: Stance | None = None
    # None until quoted, and for Sources whose abstract gave no verifiable sentence.
    quote: Quote | None = None


@dataclass(frozen=True)
class Claim:
    """A medical claim of the content, with what its Evidence search needs and what it found."""

    # Position in the Analysis, the key that links Sources and Verdict to the claim.
    index: int
    # As extracted, in the content's language.
    text: str
    # Verbatim fragment of the text the Extractor read, after delimiter neutralizing, or None if not found there.
    excerpt: str | None = None
    # Clinical English translation, empty if the translator dropped it.
    text_en: str = ""
    # Boolean query from the extractor, empty if it gave none.
    query: str = ""
    # Drug it names, or empty if it is not about a specific one.
    drug_term: str = ""
    # How far its search got, which before searching only depends on having a query.
    outcome: ClaimOutcome = "unsearched"
    # Found Sources the judge did not discard, in arrival order.
    evidence: tuple[Evidence, ...] = ()
    # Literature sources that answered its search, with or without results.
    searched_in: frozenset[Database] = frozenset()

    def __post_init__(self) -> None:
        """Mark a still unsearched claim as unsearchable if it has no query, and vice versa."""
        if self.outcome in ("unsearched", "unsearchable"):
            outcome = "unsearched" if self.search_query else "unsearchable"
            object.__setattr__(self, "outcome", outcome)

    @property
    def searched(self) -> bool:
        """Whether its Evidence was looked for, whatever that found."""
        return self.outcome in _SEARCHED

    @property
    def search_query(self) -> str:
        """Search query, the extractor's if usable, otherwise the translation, or empty if neither."""
        if _usable(self.query):
            return self.query
        return self.text_en if self.text_en.strip() else ""


def locate_excerpt(text: str, excerpt: str) -> str | None:
    """Return the text's own spelling of the excerpt, whatever its whitespace, or ``None`` if it is not there."""
    tokens = _EXCERPT_TOKEN.findall(excerpt)
    if not tokens:
        return None
    pattern = re.escape(tokens[0])
    for previous, token in zip(tokens, tokens[1:]):
        # Words need whitespace between them, while scraped pages often break the line before a punctuation mark.
        words = _WORD_START.match(previous) and _WORD_START.match(token)
        pattern += (r"\s+" if words else r"\s*") + re.escape(token)
    match = re.search(pattern, text)
    return match.group(0) if match else None


def with_hits(
    claim: Claim,
    hits: Sequence[dict] | None,
    searched_in: Iterable[Database] = (),
) -> Claim:
    """Record what the searched sources returned, ``None`` if they all failed, or their results and the sources that answered."""
    if hits is None:
        return replace(claim, outcome="unavailable")
    evidence = _unique_evidence(hits)
    # Without Evidence there is nothing the judge could leave unjudged.
    return replace(
        claim,
        outcome="unjudged" if evidence else "judged",
        evidence=evidence,
        searched_in=frozenset(searched_in),
    )


def searched_databases(claims: Sequence[Claim]) -> list[Database]:
    """Literature sources that answered any claim's search, in a fixed order."""
    searched = {database for claim in claims for database in claim.searched_in}
    return [database for database in get_args(Database) if database in searched]


def with_judgments(claim: Claim, judgments: Sequence[Judgment] | None) -> Claim:
    """Apply the judge's answer, one Judgment per Source, leaving the Evidence unjudged without an answer."""
    if judgments is None:
        return claim
    return replace(
        claim,
        outcome="judged",
        evidence=tuple(
            replace(item, stance=judgment.stance)
            for item, judgment in zip(claim.evidence, judgments, strict=True)
            if judgment.stance != "unrelated"
        ),
    )


def with_subjects(
    claim: Claim,
    studied: Mapping[str, StudySubjects | None],
    *,
    about_people: bool,
) -> Claim:
    """Type each Source, by URL, that studied only animals or laboratory samples, which settles nothing ``about_people``, and unjudge the claim if a firm one's subjects are unknown (``None``)."""

    def firm(item: Evidence) -> bool:
        return item.stance in ("supports", "contradicts")

    def typed(item: Evidence) -> Evidence:
        study_type = _TYPE_BY_SUBJECTS.get(studied.get(item.url) or "other")
        if study_type is None:
            return item
        stance = "inconclusive" if about_people and firm(item) else item.stance
        return replace(item, study_type=study_type, stance=stance)

    evidence = tuple(typed(item) for item in claim.evidence)
    unknown = {url for url, subjects in studied.items() if subjects is None}
    if about_people and any(firm(item) and item.url in unknown for item in evidence):
        # The Stances left could tip the Verdict without the missing one, so none counts (ADR-0006).
        return replace(
            claim,
            outcome="unjudged",
            evidence=tuple(replace(item, stance=None) for item in evidence),
        )
    return replace(claim, evidence=evidence)


def evidence_search(claims: Sequence[Claim]) -> EvidenceSearch:
    """Count, by each claim's outcome, how many could be searched and how many the literature was found to speak to."""
    return EvidenceSearch(
        total=sum(claim.outcome != "unsearchable" for claim in claims),
        # What the literature says of an unjudged claim is unknown, so only a judged one covers.
        covered=sum(
            claim.outcome == "judged" and bool(claim.evidence) for claim in claims
        ),
    )


def with_quotes(claim: Claim, quotes: Mapping[str, Quote]) -> Claim:
    """Attach each quoted Source's Quote, by URL, leaving the others without one."""
    return replace(
        claim,
        evidence=tuple(
            replace(item, quote=quotes[item.url]) if item.url in quotes else item
            for item in claim.evidence
        ),
    )


def keep_shown_sources(claims: Sequence[Claim], limit: int) -> list[Claim]:
    """Trim each claim's Evidence to the first ``limit`` distinct Sources, the ones the report shows."""
    shown: set[str] = set()
    for item in (item for claim in claims for item in claim.evidence):
        if len(shown) == limit:
            break
        shown.add(item.url)
    return [
        replace(
            claim, evidence=tuple(item for item in claim.evidence if item.url in shown)
        )
        for claim in claims
    ]


def source_records(claims: Sequence[Claim]) -> list[dict]:
    """Sources as stored, one per URL with its Quote, linked to each claim that cites it with its Stance."""
    by_url: dict[str, dict] = {}
    for claim in claims:
        for item in claim.evidence:
            record = by_url.setdefault(
                item.url,
                {
                    "title": item.title,
                    "url": item.url,
                    "database": item.database,
                    "source": item.source,
                    "year": item.year,
                    "study_type": item.study_type,
                    "quote": item.quote.quote if item.quote else None,
                    "quote_es": item.quote.quote_es if item.quote else None,
                    "statements": [],
                },
            )
            if all(link["claim_index"] != claim.index for link in record["statements"]):
                record["statements"].append(
                    {
                        "claim_index": claim.index,
                        "text": claim.text,
                        "stance": item.stance,
                    }
                )
    return list(by_url.values())


def evidence_report(claims: Sequence[Claim]) -> dict:
    """Serialisable result of an Evidence search, each searched claim with its judged Sources."""
    return {
        "claims": [
            {
                "claim_index": claim.index,
                "query": claim.search_query,
                "claim": claim.text_en,
                "original": claim.text,
                "hits": (
                    None
                    if claim.outcome == "unavailable"
                    else [_hit(item) for item in claim.evidence]
                ),
                "judged": claim.outcome == "judged",
            }
            for claim in claims
            if claim.searched
        ],
        "unsearched_claims": sum(claim.outcome == "unsearched" for claim in claims),
    }


def _hit(item: Evidence) -> dict:
    """One Source of the search result, without a Stance key if the judge did not rule."""
    hit = {
        "title": item.title,
        "url": item.url,
        "database": item.database,
        "source": item.source,
        "year": item.year,
        "study_type": item.study_type,
        "abstract": item.abstract,
    }
    return hit if item.stance is None else {**hit, "stance": item.stance}


def _unique_evidence(hits: Sequence[dict]) -> tuple[Evidence, ...]:
    """Turn the source results into Evidence with plain-text titles, keeping the first of each URL."""
    seen: set[str] = set()
    unique: list[Evidence] = []
    for hit in hits:
        url = hit["url"]
        if url in seen:
            continue
        seen.add(url)
        unique.append(
            Evidence(
                title=plain_text(hit["title"]),
                url=url,
                database=hit["database"],
                source=hit.get("source"),
                year=hit.get("year"),
                study_type=hit.get("study_type"),
                abstract=hit.get("abstract"),
            )
        )
    return tuple(unique)


def _usable(query: str) -> bool:
    """A query without alphanumeric characters retrieves nothing."""
    return any(char.isalnum() for char in query)
