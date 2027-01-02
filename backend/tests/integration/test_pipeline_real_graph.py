"""Tests of the real four-agent graph with only the external services mocked."""

import re
import threading
from dataclasses import replace

import httpx
import pytest
from langchain_core.exceptions import OutputParserException

import app.agents.extractor as extractor_module
import app.agents.health_expert as health_module
import app.agents.relevance as relevance_module
import app.agents.source_quotes as source_quotes_module
import app.agents.study_subjects as study_subjects_module
import app.agents.translator as translator_module
import app.worker as worker_module
from app.agents.errors import OllamaConnectionError, ainvoke_graph
from app.agents.literature_sources import LiteratureSources
from app.agents.main import create_evidence_graph, create_graph
from app.core.analysis_lifecycle import AnalysisFailure, TextContent
from app.core.config import Settings
from app.core.report import SummaryPoint
from app.prompts.agents import (
    PromptItem,
    Prompts,
    SourceQuotesPrompt,
    StudySubjectsPrompt,
    load_prompts,
)
from app.schemas.errors import ErrorCode
from app.utils.evidence import EvidenceRetrievalError
from app.utils.llm import LLMUnavailableError
from tests.support.lifecycle import FakeRun

QUOTED = "No reduce el riesgo en adultos sanos."
QUOTED_ES = "No disminuye el riesgo en adultos sanos."

PIPELINE = {"provider": "test", "models": {}, "prompts": {"judge": "v0"}}


class _QuoteChain:
    """Quoting double that picks every Source's first sentence, which only a long enough one keeps."""

    def __init__(self, sources):
        self._schema = source_quotes_module.SOURCE_QUOTES.schema(sources)
        self._sources = sources

    def invoke(self, payload):
        return self._schema.model_validate(
            {
                f"source_{n}": {"sentence": 1, "quote_es": QUOTED_ES}
                for n in range(1, self._sources + 1)
            }
        )


@pytest.fixture(autouse=True)
def _quoting_never_reaches_the_provider(monkeypatch):
    """Every test here quotes through the double, so none calls the real LLM provider."""
    monkeypatch.setattr(
        source_quotes_module,
        "get_quote_chain",
        lambda system, user, model=None: _QuoteChain(1),
    )


def _stub_subjects(monkeypatch, subjects="people"):
    """Mock only the LLM that says whom each study was done on, for claims about people."""

    class _Chain:
        def __init__(self, sources):
            self._sources = sources

        def invoke(self, payload):
            schema = study_subjects_module.STUDY_SUBJECTS.schema(self._sources)
            answers = {f"source_{n}": subjects for n in range(1, self._sources + 1)}
            return schema.model_validate({"claim_about": "people", **answers})

    monkeypatch.setattr(
        study_subjects_module,
        "get_subjects_chain",
        lambda system, user, sources, model=None: _Chain(sources),
    )


@pytest.fixture(autouse=True)
def _every_study_is_on_people(monkeypatch):
    """Studies are on people unless a test says otherwise."""
    _stub_subjects(monkeypatch)


@pytest.fixture
def prompts():
    return Prompts(
        extractor=PromptItem(version="v1", text="extractor"),
        translator=PromptItem(version="v1", text="translator"),
        judge=PromptItem(version="v1", text="judge"),
        study_subjects=StudySubjectsPrompt(
            version="v1", text="study_subjects", user_message="{claim}{sources}{count}"
        ),
        source_quotes=SourceQuotesPrompt(
            version="v3", text="source_quotes", user_message="{sources}{count}"
        ),
        # The expert renders the YAML templates, so the real prompt goes here.
        health_expert=load_prompts().health_expert,
    )


def _initial_state(text: str) -> dict:
    """Replicate the exact initial state the worker sends to the graph."""
    return {
        "input_text": text,
        "claims": [],
        "sources": [],
        "report": None,
    }


def _stub_extractor(monkeypatch, statements, queries, drug_terms=None):
    """Mock only the extractor's LLM call, keeping the rest of the agent real."""

    class _Chain:
        def invoke(self, payload):
            return extractor_module.MedicalStatements(
                claims=[
                    extractor_module.ExtractedClaim(
                        statement=statement,
                        excerpt="",
                        search_query=query,
                        drug_term=drug,
                    )
                    for statement, query, drug in zip(
                        statements,
                        queries,
                        drug_terms or [""] * len(statements),
                        strict=True,
                    )
                ],
                title="Titular de prueba",
            )

    monkeypatch.setattr(
        extractor_module,
        "get_extractor_chain",
        lambda prompt_text, model=None: _Chain(),
    )


def _stub_translator(monkeypatch, translations):
    """Mock only the translator's LLM call, validated against the schema it requests."""

    class _Chain:
        def __init__(self, statements):
            self._schema = translator_module.TRANSLATIONS.schema(statements)

        def invoke(self, payload):
            return self._schema.model_validate(
                {f"translation_{n}": t for n, t in enumerate(translations, start=1)}
            )

    monkeypatch.setattr(
        translator_module,
        "get_translator_chain",
        lambda prompt_text, statements: _Chain(statements),
    )


def _guard_translator(monkeypatch):
    """Fail the test if the translator ever invokes its LLM."""

    def _should_not_be_called(prompt_text, statements):
        raise AssertionError("El traductor no debe invocar su LLM sin afirmaciones")

    monkeypatch.setattr(
        translator_module, "get_translator_chain", _should_not_be_called
    )


def _stub_health(monkeypatch, llm_error=None):
    """Mock the expert's report chain, recording the message it receives."""
    captured: dict = {"human": None}

    def _chain(claims, second_try=False):
        class _FakeChain:
            def invoke(self, messages):
                if llm_error is not None:
                    raise llm_error
                captured["human"] = messages[-1].content
                copied = re.findall(
                    r"^- Afirmacion \d+: '(.*)' \(veredicto: ", captured["human"], re.M
                )
                return health_module.REPORT.schema(claims)(
                    point_1="Informe médico integrado",
                    point_1_sources=[1],
                    **{
                        f"point_{n}{suffix}": value
                        for n in range(2, 5)
                        for suffix, value in (("", ""), ("_sources", []))
                    },
                    **{f"claim_{n}": text for n, text in enumerate(copied, start=1)},
                    **{f"reason_{n}": f"Motivo {n}" for n in range(1, claims + 1)},
                )

        return _FakeChain()

    monkeypatch.setattr(health_module, "get_report_chain", _chain)
    return captured


def _guard_health(monkeypatch):
    """Fail the test if the expert ever instantiates its LLM."""

    def _fail(*args, **kwargs):
        raise AssertionError("No debe usarse el LLM sin afirmaciones")

    monkeypatch.setattr(health_module, "get_report_chain", _fail)


def _stub_sources(europepmc=None, pubmed=None, openfda=None, cima=None):
    """Build the four Literature sources, where None means returning nothing."""

    def _as_search(impl):
        if impl is None:
            return lambda query, max_results=3: []
        return impl

    return LiteratureSources(
        europepmc=_as_search(europepmc),
        pubmed=_as_search(pubmed),
        openfda=_as_search(openfda),
        cima=_as_search(cima),
    )


def _failing_search(query, max_results=3):
    raise EvidenceRetrievalError("fuente caída")


def _stub_judge(monkeypatch, stance="inconclusive", record=None, error=None):
    """Mock only the judge's LLM, keeping the real filtering active."""

    class _Chain:
        def __init__(self, sources):
            self._sources = sources

        def invoke(self, payload):
            if error is not None:
                raise error
            if record is not None:
                record.append(payload["claim"])
            return _judgments([stance] * self._sources, self._sources)

    monkeypatch.setattr(
        relevance_module,
        "get_relevance_chain",
        lambda prompt_text, sources, model=None: _Chain(sources),
    )


def _judgments(stances: list[str], sources: int):
    """Judge answer validated, as in production, against the schema of ``sources`` Sources."""
    schema = relevance_module.EVIDENCE_JUDGMENTS.schema(sources)
    return schema.model_validate(
        {
            f"source_{n}": {"finding": "hallazgo", "stance": stance}
            for n, stance in enumerate(stances, start=1)
        }
    )


def test_full_pipeline_carries_claims_from_extraction_to_verdict(monkeypatch, prompts):
    """Claims flow extractor, translator, investigator and expert without getting lost."""
    _stub_extractor(
        monkeypatch,
        statements=[
            "El ibuprofeno cura la gripe",
            "La vitamina C previene el resfriado",
        ],
        queries=['"ibuprofen" AND "flu"', '"vitamin C" AND "cold"'],
        drug_terms=["ibuprofeno", ""],
    )
    _stub_translator(
        monkeypatch, ["Ibuprofen cures the flu", "Vitamin C prevents the common cold"]
    )
    captured = _stub_health(monkeypatch)

    def fake_europepmc(query, max_results=3):
        return [
            {
                "title": f"Estudio sobre {query}",
                "url": f"https://europepmc.org/{abs(hash(query))}",
                "database": "europepmc",
                "source": "BMJ",
                "year": "2021",
                "abstract": "No reduce el riesgo en adultos sanos.",
            }
        ]

    def fake_cima(drug, max_results=3):
        return [
            {
                "title": f"Ficha técnica de {drug}",
                "url": f"https://cima.aemps.es/{drug}",
                "database": "cima",
                "source": "AEMPS",
                "year": "2020",
                "abstract": "Puede causar molestias de estómago en adultos.",
            }
        ]

    # PubMed and openFDA are down, so the pipeline must go on with the live sources.
    literature = _stub_sources(
        europepmc=fake_europepmc,
        pubmed=_failing_search,
        openfda=_failing_search,
        cima=fake_cima,
    )
    judged: list[str] = []
    _stub_judge(monkeypatch, stance="supports", record=judged)

    graph = create_graph(prompts, literature)
    result = graph.invoke(_initial_state("El ibuprofeno cura la gripe..."))

    # The judge evaluates the translations, never the original Spanish text.
    assert judged == [
        "Ibuprofen cures the flu",
        "Vitamin C prevents the common cold",
    ]
    verdict = result["verdict"]
    # Per-claim Verdicts keep the original Spanish text.
    assert [c.text for c in verdict.claims] == [
        "El ibuprofeno cura la gripe",
        "La vitamina C previene el resfriado",
    ]
    assert verdict.label == "verdadera"
    # Supporting Evidence (2 and 1 Sources) gives a mean falsehood of (1/4 + 1/3) / 2 = 7/24.
    assert verdict.confidence == pytest.approx(17 / 24)
    assert verdict.evidence_coverage == 1.0
    report = result["report"]
    assert report.summary == (
        SummaryPoint(text="Informe médico integrado", sources=(0,)),
    )
    assert report.reasons == ("Motivo 1", "Motivo 2")
    assert result["title"] == "Titular de prueba"

    # The merged Sources link each original claim they support.
    urls = {s["url"] for s in result["sources"]}
    assert "https://cima.aemps.es/ibuprofeno" in urls
    linked = {st["text"] for s in result["sources"] for st in s["statements"]}
    assert linked == {
        "El ibuprofeno cura la gripe",
        "La vitamina C previene el resfriado",
    }
    # Only a study's abstract is quoted, never the drug label's.
    quoted = {s["url"]: (s["quote"], s["quote_es"]) for s in result["sources"]}
    assert quoted["https://cima.aemps.es/ibuprofeno"] == (None, None)
    assert set(quoted.values()) == {(QUOTED, QUOTED_ES), (None, None)}
    # The expert's report is grounded in the retrieved Sources.
    assert "Estudio sobre" in captured["human"]


def test_ready_claims_reach_the_same_verdict_without_extractor_or_translator(
    monkeypatch, prompts
):
    _stub_extractor(
        monkeypatch,
        statements=["El ibuprofeno cura la gripe"],
        queries=["ibuprofen AND influenza"],
        drug_terms=["ibuprofeno"],
    )
    _stub_translator(monkeypatch, ["Ibuprofen cures influenza"])
    _stub_health(monkeypatch)
    _stub_judge(monkeypatch, stance="contradicts")
    searched: list[str] = []

    def recording(query, max_results=3):
        searched.append(query)
        return [
            {
                "title": "Estudio",
                "url": "https://e.org/x",
                "database": "europepmc",
                "abstract": QUOTED,
            }
        ]

    literature = _stub_sources(europepmc=recording, cima=recording)
    full = create_graph(prompts, literature).invoke(_initial_state("Texto"))
    first_searches = sorted(searched)
    searched.clear()
    ready = [
        replace(claim, outcome="unsearched", evidence=(), searched_in=frozenset())
        for claim in full["claims"]
    ]

    def _never(*args):
        raise AssertionError("las afirmaciones ya vienen dadas")

    monkeypatch.setattr(extractor_module, "get_extractor_chain", _never)
    _guard_translator(monkeypatch)
    replayed = create_graph(prompts, literature, claims_ready=True).invoke(
        {**_initial_state("Texto"), "claims": ready}
    )

    assert sorted(searched) == first_searches
    assert replayed["claims"] == full["claims"]
    assert replayed["verdict"] == full["verdict"]
    assert replayed["verdict"].kind == "fake"


def test_the_report_is_written_while_the_sources_are_quoted(monkeypatch, prompts):
    """Neither the quotes nor the report wait for the other to finish, and both reach the result."""
    _stub_extractor(monkeypatch, statements=["Afirmación"], queries=['"q"'])
    _stub_translator(monkeypatch, ["Claim EN"])
    _stub_health(monkeypatch)
    _stub_judge(monkeypatch, stance="supports")
    # Each side goes on only once the other has started too.
    both_started = threading.Barrier(2, timeout=5)

    def _meeting(build):
        class _Chain:
            def __init__(self, *args):
                self._chain = build(*args)

            def invoke(self, payload):
                both_started.wait()
                return self._chain.invoke(payload)

        return _Chain

    monkeypatch.setattr(
        health_module, "get_report_chain", _meeting(health_module.get_report_chain)
    )
    monkeypatch.setattr(
        source_quotes_module,
        "get_quote_chain",
        _meeting(source_quotes_module.get_quote_chain),
    )
    literature = _stub_sources(
        europepmc=lambda query, max_results=3: [
            {
                "title": "Estudio",
                "url": "https://e.org/x",
                "database": "europepmc",
                "abstract": QUOTED,
            }
        ]
    )

    result = create_graph(prompts, literature).invoke(_initial_state("Texto"))

    assert [s["quote_es"] for s in result["sources"]] == [QUOTED_ES]
    assert result["report"].reasons == ("Motivo 1",)


@pytest.mark.parametrize(
    ("subjects", "study_type", "stance", "kind"),
    [
        ("people", None, "supports", "real"),
        ("animals", "animal", "inconclusive", "uncertain"),
        ("laboratory", "in_vitro", "inconclusive", "uncertain"),
    ],
)
def test_only_a_study_on_people_settles_a_claim_about_them(
    monkeypatch, prompts, subjects, study_type, stance, kind
):
    _stub_extractor(
        monkeypatch,
        statements=["El protector solar previene el cáncer de piel"],
        queries=['"sunscreen" AND "skin cancer"'],
    )
    _stub_translator(monkeypatch, ["Sunscreen prevents skin cancer"])
    _stub_health(monkeypatch)
    _stub_judge(monkeypatch, stance="supports")
    _stub_subjects(monkeypatch, subjects)
    study = {
        "title": "Sunscreen and squamous cell carcinoma",
        "url": "https://e.org/sunscreen",
        "database": "europepmc",
        "abstract": "Sunscreen lowered the number of tumours.",
    }
    literature = _stub_sources(europepmc=lambda query, max_results=3: [study])

    result = create_graph(prompts, literature).invoke(_initial_state("El protector"))

    assert result["verdict"].kind == kind
    [source] = result["sources"]
    assert source["study_type"] == study_type
    assert source["statements"][0]["stance"] == stance


async def test_pipeline_with_no_claims_ends_as_no_medical_claims_row(
    monkeypatch, prompts
):
    """Text without claims runs no downstream LLMs and leaves a failed NO_MEDICAL_CLAIMS row."""
    _stub_extractor(monkeypatch, statements=[], queries=[], drug_terms=[])
    _guard_translator(monkeypatch)
    _guard_health(monkeypatch)

    def _no_search(query, max_results=3):
        raise AssertionError("El investigador no debe buscar sin afirmaciones")

    literature = _stub_sources(
        europepmc=_no_search,
        pubmed=_no_search,
        openfda=_no_search,
        cima=_no_search,
    )

    ctx = {
        "verification_system": create_graph(prompts, literature),
        "pipeline": PIPELINE,
    }
    with pytest.raises(AnalysisFailure) as failure:
        await worker_module.analyse(
            ctx, FakeRun(TextContent("Hoy hace un día soleado en Madrid"))
        )

    assert failure.value.code == ErrorCode.NO_MEDICAL_CLAIMS


async def test_pipeline_with_explanation_disabled_still_completes(monkeypatch, prompts):
    """Without the expert's report the Verdict is stored all the same and is never NO_MEDICAL_CLAIMS."""
    _stub_extractor(
        monkeypatch,
        statements=["La vitamina C previene el resfriado"],
        queries=['"vitamin C" AND "cold"'],
    )
    _stub_translator(monkeypatch, ["Vitamin C prevents the common cold"])
    _stub_health(monkeypatch)
    monkeypatch.setattr(
        health_module,
        "get_settings",
        lambda: Settings(health_expert_explanation_enabled=False),
    )

    def fake_europepmc(query, max_results=3):
        return [
            {
                "title": "Vitamin C for preventing colds",
                "url": "https://europepmc.org/vitc",
                "database": "europepmc",
                "abstract": "Resumen.",
            }
        ]

    literature = _stub_sources(europepmc=fake_europepmc)
    _stub_judge(monkeypatch, stance="contradicts")

    ctx = {
        "verification_system": create_graph(prompts, literature),
        "pipeline": PIPELINE,
    }
    completion = await worker_module.analyse(
        ctx, FakeRun(TextContent("La vitamina C previene el resfriado"))
    )

    assert completion.verdict.label == "falsa"
    assert completion.report is None


def test_missing_search_queries_fall_back_to_translated_claims(monkeypatch, prompts):
    """If the extractor leaves a claim's query empty, it is searched with the translation."""
    _stub_extractor(
        monkeypatch,
        statements=["Afirmación uno", "Afirmación dos"],
        queries=['"query one"', ""],
        drug_terms=[],
    )
    _stub_translator(monkeypatch, ["Claim one EN", "Claim two EN"])
    _stub_health(monkeypatch)
    _stub_judge(monkeypatch)

    europepmc_queries: list[str] = []

    def recording_europepmc(query, max_results=3):
        europepmc_queries.append(query)
        return [
            {
                "title": f"Hit {query}",
                "url": f"https://europepmc.org/{len(europepmc_queries)}",
                "database": "europepmc",
                "abstract": "Resumen.",
            }
        ]

    literature = _stub_sources(europepmc=recording_europepmc)

    graph = create_graph(prompts, literature)
    result = graph.invoke(_initial_state("Texto"))

    # The claim without a focused query is investigated with its English translation, in no guaranteed order since searches run in a thread pool.
    assert set(europepmc_queries) == {'"query one"', "Claim two EN"}
    assert result["verdict"].evidence_coverage == 1.0


def test_empty_translator_output_still_produces_a_verdict(monkeypatch, prompts):
    """A translator that leaves translations empty must not break the following agents."""
    _stub_extractor(
        monkeypatch,
        statements=["Afirmación uno", "Afirmación dos"],
        queries=['"query one"', '"query two"'],
        drug_terms=[],
    )
    _stub_translator(monkeypatch, ["", ""])
    _stub_health(monkeypatch)
    judged_claims: list[str] = []
    _stub_judge(monkeypatch, stance="supports", record=judged_claims)

    def fake_europepmc(query, max_results=3):
        return [
            {
                "title": f"Hit {query}",
                "url": f"https://e.org/{query}",
                "database": "europepmc",
                "abstract": "R.",
            }
        ]

    literature = _stub_sources(europepmc=fake_europepmc)

    graph = create_graph(prompts, literature)
    result = graph.invoke(_initial_state("Texto"))

    # The claims stay untranslated and the pipeline keeps going.
    assert [claim.text_en for claim in result["claims"]] == ["", ""]
    # Without a translation the relevance judge gets the query as a fallback.
    assert judged_claims == ['"query one"', '"query two"']
    assert result["verdict"].label == "verdadera"
    assert len(result["verdict"].claims) == 2


async def test_a_claim_without_reachable_sources_fails_the_run_with_connection(
    monkeypatch, prompts
):
    """With every source down for a claim there is no Verdict, and the expert is never asked for a report."""
    _stub_extractor(
        monkeypatch,
        statements=["Afirmación uno"],
        queries=['"query one"'],
        drug_terms=[],
    )
    _stub_translator(monkeypatch, ["Claim one EN"])
    captured = _stub_health(monkeypatch)
    _stub_judge(monkeypatch)
    literature = _stub_sources(
        europepmc=_failing_search,
        pubmed=_failing_search,
        openfda=_failing_search,
    )

    ctx = {
        "verification_system": create_graph(prompts, literature),
        "pipeline": PIPELINE,
    }
    with pytest.raises(AnalysisFailure) as failure:
        await worker_module.analyse(ctx, FakeRun(TextContent("Texto")))

    assert failure.value.code == ErrorCode.CONNECTION
    assert captured["human"] is None


async def test_a_judge_mistral_keeps_rate_limiting_fails_the_run(monkeypatch, prompts):
    """A judge that cannot answer fails the Run as any other agent's LLM would, instead of leaving its claim uncertain."""
    _stub_extractor(
        monkeypatch, statements=["Afirmación"], queries=['"q"'], drug_terms=[]
    )
    _stub_translator(monkeypatch, ["Claim EN"])
    _stub_health(monkeypatch)
    # What the Mistral client raises once its retries of a 429 run out.
    _stub_judge(monkeypatch, error=LLMUnavailableError("429"))

    def fake_europepmc(query, max_results=3):
        return [
            {
                "title": "Estudio",
                "url": "https://e.org/x",
                "database": "europepmc",
                "abstract": "R.",
            }
        ]

    literature = _stub_sources(europepmc=fake_europepmc)

    ctx = {
        "verification_system": create_graph(prompts, literature),
        "pipeline": PIPELINE,
    }
    with pytest.raises(AnalysisFailure) as failure:
        await worker_module.analyse(ctx, FakeRun(TextContent("Texto")))

    assert failure.value.code == ErrorCode.CONNECTION


def test_judge_rejecting_all_sources_leaves_claim_uncovered(monkeypatch, prompts):
    """Evidence found but irrelevant is discarded by the judge and coverage drops to 0."""
    _stub_extractor(
        monkeypatch, statements=["Afirmación"], queries=['"q"'], drug_terms=[]
    )
    _stub_translator(monkeypatch, ["Claim EN"])
    _stub_health(monkeypatch)
    _stub_judge(monkeypatch, stance="unrelated")

    def fake_europepmc(query, max_results=3):
        return [
            {
                "title": "Otro tema",
                "url": "https://e.org/x",
                "database": "europepmc",
                "abstract": "R.",
            }
        ]

    literature = _stub_sources(europepmc=fake_europepmc)

    graph = create_graph(prompts, literature)
    result = graph.invoke(_initial_state("Texto"))

    # The judge's real filtering empties the Sources and penalises the Confidence to the maximum.
    assert result["sources"] == []
    assert result["verdict"].evidence_coverage == 0.0
    assert result["verdict"].confidence == pytest.approx(0.5 * 0.75)


async def test_midgraph_transport_failure_surfaces_with_partial_stages(
    monkeypatch, prompts
):
    """Ollama down in the expert gives a typed error with only the previous stages completed."""
    _stub_extractor(
        monkeypatch, statements=["Afirmación"], queries=['"q"'], drug_terms=[]
    )
    _stub_translator(monkeypatch, ["Claim EN"])
    _stub_health(monkeypatch, llm_error=httpx.ConnectError("ollama down"))
    _stub_judge(monkeypatch)
    literature = _stub_sources()

    stages: list[str] = []

    async def on_stage(node: str) -> None:
        stages.append(node)

    graph = create_graph(prompts, literature)
    with pytest.raises(OllamaConnectionError):
        await ainvoke_graph(graph, _initial_state("Texto"), on_stage=on_stage)

    # The expert never finished, so the stages reflect the real partial progress.
    assert stages[:3] == ["extractor", "translator", "investigator"]
    # The quoting beside it may finish or not before the Run fails.
    assert "health_expert" not in stages


async def test_worker_maps_real_graph_transport_failure_to_connection_row(
    monkeypatch, prompts
):
    """An Ollama outage inside the real graph ends as a failed CONNECTION row."""
    _stub_extractor(
        monkeypatch, statements=["Afirmación"], queries=['"q"'], drug_terms=[]
    )
    _stub_translator(monkeypatch, ["Claim EN"])
    _stub_health(monkeypatch, llm_error=httpx.ConnectError("ollama down"))
    _stub_judge(monkeypatch)
    literature = _stub_sources()

    ctx = {
        "verification_system": create_graph(prompts, literature),
        "pipeline": PIPELINE,
    }
    with pytest.raises(AnalysisFailure) as failure:
        await worker_module.analyse(ctx, FakeRun(TextContent("Texto")))

    assert failure.value.code == ErrorCode.CONNECTION


# One scenario that walks through every claim outcome at once.
_CLAIM_QUERIES = [
    '"q0"',
    "",
    '"q2"',
    '"q3"',
    '"q4"',
    '"q5"',
    "()",
    '"q7"',
    '"q8"',
    '"q9"',
    '"q10"',
]
# The last claim is never searched, so its translation is not asked for.
_CLAIM_TRANSLATIONS = [f"Claim {i} EN" if i != 1 else "" for i in range(10)]
_HITS_BY_SOURCE = {
    "europepmc": {
        '"q0"': ["A0", "A1"],
        '"q3"': ["B3a", "B3b"],
        '"q4"': ["D4"],
        '"q5"': ["E5", "A1"],
        "Claim 6 EN": ["G0", "G1", "G2"],
        '"q8"': ["H0", "H1"],
        '"q9"': ["I9"],
        '"q10"': ["J10"],
    },
    "pubmed": {"Claim 6 EN": ["G2", "G3", "G4"]},
    "openfda": {"Claim 6 EN": ["G5", "G6", "G7"]},
    "cima": {"ibuprofeno": ["C5"]},
}
_STANCES_BY_CLAIM = {
    "Claim 0 EN": "supports",
    "Claim 4 EN": "unrelated",
    "Claim 5 EN": "contradicts",
    "Claim 6 EN": [
        "supports",
        "supports",
        "inconclusive",
        "unrelated",
        "contradicts",
        "supports",
        "supports",
        "supports",
    ],
    "Claim 8 EN": "supports",
}


def _hit(key: str) -> dict:
    return {
        "title": f"Estudio {key}",
        "url": f"https://e.org/{key}",
        "database": "pubmed",
        "source": "BMJ",
        "year": "2021",
        "study_type": "rct",
        "abstract": f"Resumen {key}.",
    }


def _search_by_query(name: str, down_query: str | None):
    """Mock source that answers by query, where ``down_query`` brings it down."""

    def search(query, max_results=3):
        if query == down_query:
            raise EvidenceRetrievalError("fuente caída")
        return [_hit(key) for key in _HITS_BY_SOURCE[name].get(query, [])]

    return search


def _stub_outcome_scenario(
    monkeypatch, *, down_query: str | None = '"q2"'
) -> LiteratureSources:
    """Mock LLMs and sources for the 11 claims of the outcomes scenario, with claim 2's sources down unless told otherwise."""
    _stub_extractor(
        monkeypatch,
        statements=[f"Afirmación {i}" for i in range(11)],
        queries=_CLAIM_QUERIES,
        drug_terms=["", "", "", "", "", "ibuprofeno", "paracetamol", "", "", "", ""],
    )
    _stub_translator(monkeypatch, _CLAIM_TRANSLATIONS)
    _stub_health(monkeypatch)

    class _Chain:
        def __init__(self, sources):
            self._sources = sources

        def invoke(self, payload):
            if payload["claim"] == "Claim 3 EN":
                raise OutputParserException("respuesta inservible")
            stances = _STANCES_BY_CLAIM[payload["claim"]]
            if isinstance(stances, str):
                stances = [stances] * self._sources
            return _judgments(stances, self._sources)

    monkeypatch.setattr(
        relevance_module,
        "get_relevance_chain",
        lambda prompt_text, sources, model=None: _Chain(sources),
    )
    return _stub_sources(
        europepmc=_search_by_query("europepmc", down_query),
        pubmed=_search_by_query("pubmed", down_query),
        openfda=_search_by_query("openfda", down_query),
        cima=_search_by_query("cima", down_query),
    )


def _stored_source(key: str, *links: tuple[int, str | None]) -> dict:
    hit = _hit(key)
    return {
        "title": hit["title"],
        "url": hit["url"],
        "database": hit["database"],
        "source": hit["source"],
        "year": hit["year"],
        "study_type": hit["study_type"],
        "quote": None,
        "quote_es": None,
        "statements": [
            {"claim_index": index, "text": f"Afirmación {index}", "stance": stance}
            for index, stance in links
        ],
    }


def _judged_hit(key: str, stance: str) -> dict:
    return {**_hit(key), "stance": stance}


async def test_every_claim_outcome_reaches_the_report_unchanged(monkeypatch, prompts):
    """Pin the Sources, coverage and Verdict of an Analysis that walks through every claim outcome that leaves a Verdict."""
    # Claim 2's sources stay up, since one whose sources all fail leaves no Verdict.
    literature = _stub_outcome_scenario(monkeypatch, down_query=None)

    result = await ainvoke_graph(
        create_graph(prompts, literature), {"input_text": "Texto con once afirmaciones"}
    )

    # Only 12 Sources are stored, so G7 and claim 8's two are left out.
    assert result["sources"] == [
        _stored_source("A0", (0, "supports")),
        _stored_source("A1", (0, "supports"), (5, "contradicts")),
        _stored_source("B3a", (3, None)),
        _stored_source("B3b", (3, None)),
        _stored_source("E5", (5, "contradicts")),
        _stored_source("C5", (5, "contradicts")),
        _stored_source("G0", (6, "supports")),
        _stored_source("G1", (6, "supports")),
        _stored_source("G2", (6, "inconclusive")),
        _stored_source("G4", (6, "contradicts")),
        _stored_source("G5", (6, "supports")),
        _stored_source("G6", (6, "supports")),
    ]
    # 10 searchable, covering 0, 5, 6 and 8, the last even though the cap hides its Sources, but not the unjudged 3.
    evidence_search = result["evidence_search"]
    assert (evidence_search.total, evidence_search.covered) == (10, 4)
    assert result["judge_failures"] == 1
    # Each claim keeps all its Evidence, while the Verdict only sees what the report shows.
    found, shown = result["claims"], result["shown_claims"]
    assert [item.url[-2:] for item in found[8].evidence] == ["H0", "H1"]
    assert shown[8].evidence == ()
    assert [item.url[-2:] for item in found[6].evidence][-1] == "G7"
    assert [item.url[-2:] for item in shown[6].evidence][-1] == "G6"

    verdict = result["verdict"]
    assert [(c.text, c.label, c.confidence) for c in verdict.claims] == [
        ("Afirmación 0", "verdadera", pytest.approx(0.75)),
        ("Afirmación 1", "incierta", pytest.approx(0.5)),
        ("Afirmación 2", "incierta", pytest.approx(0.5)),
        ("Afirmación 3", "incierta", pytest.approx(0.5)),
        ("Afirmación 4", "incierta", pytest.approx(0.5)),
        ("Afirmación 5", "falsa", pytest.approx(0.8)),
        ("Afirmación 6", "verdadera", pytest.approx(5 / 7)),
        ("Afirmación 7", "incierta", pytest.approx(0.5)),
        ("Afirmación 8", "incierta", pytest.approx(0.5)),
        ("Afirmación 9", "incierta", pytest.approx(0.5)),
        ("Afirmación 10", "incierta", pytest.approx(0.5)),
    ]
    falsehood = (1 / 4 + 4 / 5 + 2 / 7) / 3
    # The true claims 0 and 6 do not offset the false claim 5, so it is partly false with its Confidence.
    assert verdict.label == "parcialmente falsa"
    assert verdict.falsehood == pytest.approx(falsehood)
    assert verdict.evidence_coverage == 0.4
    assert verdict.confidence == pytest.approx(0.8 * (1 - 0.25 * 0.6))


async def test_every_claim_outcome_reaches_the_evidence_job_unchanged(
    monkeypatch, prompts
):
    """Pin the evidence job's result for each claim outcome."""
    literature = _stub_outcome_scenario(monkeypatch)
    recorded: list[str] = []

    async def record_evidence_search(user_id):
        recorded.append(user_id)

    monkeypatch.setattr(worker_module, "record_evidence_search", record_evidence_search)

    result = await worker_module.run_evidence_search(
        {"evidence_system": create_evidence_graph(prompts, literature)},
        "Texto con once afirmaciones",
        "user-a",
    )
    assert recorded == ["user-a"]

    def entry(index, query, hits, judged):
        return {
            "claim_index": index,
            "query": query,
            "claim": f"Claim {index} EN",
            "original": f"Afirmación {index}",
            "hits": hits,
            "judged": judged,
        }

    # Claim 1 has no query and the cap of 8 leaves out 9 and 10.
    assert result == {
        "claims": [
            entry(
                0,
                '"q0"',
                [_judged_hit("A0", "supports"), _judged_hit("A1", "supports")],
                True,
            ),
            entry(2, '"q2"', None, False),
            entry(3, '"q3"', [_hit("B3a"), _hit("B3b")], False),
            entry(4, '"q4"', [], True),
            entry(
                5,
                '"q5"',
                [
                    _judged_hit("E5", "contradicts"),
                    _judged_hit("A1", "contradicts"),
                    _judged_hit("C5", "contradicts"),
                ],
                True,
            ),
            entry(
                6,
                "Claim 6 EN",
                [
                    _judged_hit("G0", "supports"),
                    _judged_hit("G1", "supports"),
                    _judged_hit("G2", "inconclusive"),
                    _judged_hit("G4", "contradicts"),
                    _judged_hit("G5", "supports"),
                    _judged_hit("G6", "supports"),
                    _judged_hit("G7", "supports"),
                ],
                True,
            ),
            entry(7, '"q7"', [], True),
            entry(
                8,
                '"q8"',
                [_judged_hit("H0", "supports"), _judged_hit("H1", "supports")],
                True,
            ),
        ],
        "unsearched_claims": 2,
    }
