"""Claims of an Analysis, the record the pipeline builds once and carries to the Verdict."""

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from typing import Literal, get_args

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
]
# How far a claim's Evidence search got.
ClaimOutcome = Literal[
    "unsearchable", "unsearched", "unavailable", "unjudged", "judged"
]

_SEARCHED: tuple[ClaimOutcome, ...] = ("unavailable", "unjudged", "judged")

# Only databases of papers, since a drug label also describes the drug's animal tests.
_PAPER_DATABASES: tuple[Database, ...] = ("europepmc", "pubmed")
# Trials in people, as those in animals have publication types of their own.
_HUMAN_TRIALS: tuple[StudyType, ...] = ("rct", "clinical_trial")
_SPECIES = (
    r"(?:mice|rats|rodents|rabbits|hamsters|guinea pigs|gerbils|ferrets|zebrafish"
    r"|macaques|monkeys|non-?human primates|(?<!hot )dogs|cats|pets|pigs|piglets"
    r"|sheep|cattle|cows|calves|horses|chickens)"
)
# Any animal word, enough for a paper MEDLINE already indexes as an animal study.
_ANIMAL = re.compile(
    rf"\b(?:{_SPECIES}|animals?|mouse|murine|rat|rodent|rabbit|hamster|guinea pig"
    r"|gerbil|ferret|macaque|monkey|dog|canine|cat|feline|pig|porcine|bovine|horse"
    r"|equine|chicken|drosophila)\b"
)
# Animals named as the ones studied, as in "in BALB/c mice" or "a mouse model", and not as a cause, as in "dog bites".
_ANIMAL_SUBJECTS = re.compile(
    rf"\b(?:in|among)\s+(?:\S+\s+){{0,3}}?{_SPECIES}\b"
    rf"|\b{_SPECIES}\s+(?:were|received|fed|treated|given|showed|developed)\b"
    r"|\b(?:mouse|murine|rat|rodent|rabbit|hamster|guinea pig|ferret|macaque|monkey"
    r"|canine|feline|porcine)\s+models?\b"
)
_PEOPLE_WORDS = (
    r"(?:(?:in|out)?patients?|people|persons?|participants?|volunteers?|individuals"
    r"|m[ae]n|wom[ae]n|child|children|infants?|newborns?|neonates?|toddlers?"
    r"|adolescents?|teenagers?|girls?|boys?|mothers?|adults|subjects|cases"
    r"|students?|athletes?|(?:non-?)?smokers?|workers?)"
)
# Any mention of people or of a study design only people take part in.
_PEOPLE = re.compile(
    rf"(?<!non-)(?<!non )\bhumans?\b|\b{_PEOPLE_WORDS}\b"
    r"|\b(?:cohort|case-control|pregnan\w+|clinical trials?|controlled trials?"
    r"|epidemiolog\w+)\b"
)
# People counted as the ones studied, as in "120 older patients".
_PEOPLE_COUNTED = re.compile(rf"\b\d[\d,.]*\s+(?:\S+\s+){{0,2}}?{_PEOPLE_WORDS}\b")
# A claim about animals, which a study of animals can settle.
_ANIMAL_CLAIM = re.compile(rf"\b(?:{_SPECIES}|animals)\b")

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


def is_animal_only(title: str, abstract: str | None, mesh: Iterable[str] = ()) -> bool:
    """Whether a paper studied animals and no people, by its MeSH headings if it has any and otherwise by its words."""
    text = _lower_words(f"{title}. {abstract or ''}")
    headings = set(mesh)
    if headings:
        # MEDLINE's automatic indexing leaves "Humans" off some trials in people, so the text has to agree.
        return (
            "Animals" in headings
            and "Humans" not in headings
            and bool(_ANIMAL.search(text))
            and not _PEOPLE_COUNTED.search(text)
        )
    return bool(_ANIMAL_SUBJECTS.search(text)) and not _PEOPLE.search(text)


def _lower_words(text: str) -> str:
    """``text`` in lower case without its acronyms, since "RATs" are rapid antigen tests and "PET" is a scan."""
    if not text.isupper():
        text = re.sub(r"\b[A-Z]{3,}s?\b", "", text)
    return text.lower()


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
    """Apply the judge's answer, one Judgment per Source, where an animal study never settles a claim about people, leaving the Evidence unjudged without an answer."""
    if judgments is None:
        return claim
    # Such a study cannot speak for people, whom any claim that names no animal is about.
    about_animals = bool(_ANIMAL_CLAIM.search(_lower_words(claim.text_en)))
    return replace(
        claim,
        outcome="judged",
        evidence=tuple(
            replace(
                item,
                stance="inconclusive"
                if item.study_type == "animal" and not about_animals
                else judgment.stance,
            )
            for item, judgment in zip(claim.evidence, judgments, strict=True)
            if judgment.stance != "unrelated"
        ),
    )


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
            if claim.outcome in _SEARCHED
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
    """Turn the source results into Evidence, keeping the first of each URL."""
    # One database may have indexed a paper that the other has not yet.
    mesh: dict[str, set[str]] = {}
    for hit in hits:
        mesh.setdefault(hit["url"], set()).update(hit.get("mesh") or ())
    seen: set[str] = set()
    unique: list[Evidence] = []
    for hit in hits:
        url = hit["url"]
        if url in seen:
            continue
        seen.add(url)
        unique.append(
            Evidence(
                title=hit["title"],
                url=url,
                database=hit["database"],
                source=hit.get("source"),
                year=hit.get("year"),
                study_type=_study_type(hit, mesh[url]),
                abstract=hit.get("abstract"),
            )
        )
    return tuple(unique)


def _study_type(hit: dict, mesh: Iterable[str]) -> StudyType | None:
    """The study type its database gave, or ``animal`` for a paper that studied no people."""
    study_type = hit.get("study_type")
    if (
        hit["database"] in _PAPER_DATABASES
        and study_type not in _HUMAN_TRIALS
        and is_animal_only(hit["title"], hit.get("abstract"), mesh)
    ):
        return "animal"
    return study_type


def _usable(query: str) -> bool:
    """A query without alphanumeric characters retrieves nothing."""
    return any(char.isalnum() for char in query)
