"""arq worker that runs the multi-agent pipeline outside the HTTP request."""

import asyncio
import logging
from functools import partial

from arq import cron, func, run_worker
from arq.connections import RedisSettings
from langfuse import propagate_attributes

from app.agents.errors import (
    EvidenceUnavailable,
    OllamaConnectionError,
    ainvoke_graph,
)
from app.agents.literature_sources import live_literature_sources
from app.agents.main import (
    create_evidence_graph,
    create_graph,
    describe_pipeline,
)
from app.agents.sanitize import neutralize_delimiters
from app.core.analysis_jobs import ArqAnalysisQueue
from app.core.analysis_lifecycle import (
    AnalysisFailure,
    AnalysisRun,
    AnalysisRunner,
    Completion,
    FileContent,
    UrlContent,
)
from app.core.claim import evidence_report
from app.core.config import get_settings
from app.core.failure_alerts import FailureAlerts
from app.core.logging import configure_logging
from app.core.tracing import get_langfuse
from app.db.billing import record_evidence_search
from app.db.deleted_users import UserDeleted, prune_expired
from app.db.pool import DatabaseError, close_pool, get_pool
from app.prompts.agents import load_prompts
from app.schemas.errors import ErrorCode
from app.schemas.mcp import EVIDENCE_RESULT_TTL_SECONDS, MAX_ABSTRACT_CHARS
from app.utils.email import ResendNotifier, send_operator_alert
from app.utils.extract_text_from_file import FileExtractionError, extract_text_from_file
from app.utils.extract_text_from_url import URLExtractionError, extract_text_from_url
from app.utils.llm import ensure_llm_available

configure_logging()
logger = logging.getLogger(__name__)

# Margin of arq's job_timeout over the internal budget, to notify before the hard cut.
_JOB_TIMEOUT_GRACE_SECONDS = 30


async def _input_text(run: AnalysisRun) -> str:
    """Get the text to check, the pasted one or the one extracted from the URL or file, up to the Plan's cap."""
    content = run.content
    if isinstance(content, UrlContent):
        try:
            text = await asyncio.to_thread(extract_text_from_url, content.url)
        except URLExtractionError as exc:
            logger.info("[Worker] Extracción de URL fallida para %s", run.analysis_id)
            raise AnalysisFailure(ErrorCode.URL_EXTRACTION) from exc
    elif isinstance(content, FileContent):
        try:
            text = await asyncio.to_thread(
                extract_text_from_file, content.data, content.filename
            )
        except FileExtractionError as exc:
            logger.info(
                "[Worker] Extracción de archivo fallida para %s", run.analysis_id
            )
            raise AnalysisFailure(ErrorCode.FILE_EXTRACTION) from exc
    else:
        return content.text

    # NULs mean another encoding or a binary, and Postgres refuses to store them.
    if "\x00" in text:
        raise AnalysisFailure(
            ErrorCode.URL_EXTRACTION
            if isinstance(content, UrlContent)
            else ErrorCode.FILE_EXTRACTION
        )
    # Store what is actually analysed, the text already cut to the Plan's cap.
    text = text[: content.max_chars]
    await run.keep_input_text(text)
    return text


async def analyse(ctx: dict, run: AnalysisRun) -> Completion:
    """Turn the input of a pending Analysis into its Verdict with the multi-agent graph."""
    text = neutralize_delimiters(await _input_text(run))
    initial_state: dict[str, object] = {
        "input_text": text,
        "claims": [],
        "sources": [],
        "report": None,
    }

    await run.stage_finished("preparing")
    try:
        # The Analysis id is the session, so every Run of one Analysis groups together.
        with propagate_attributes(session_id=run.analysis_id):
            result = await ainvoke_graph(
                ctx["verification_system"], initial_state, on_stage=run.stage_finished
            )
    except OllamaConnectionError as exc:
        logger.exception("[Worker] No se pudo conectar al LLM para %s", run.analysis_id)
        raise AnalysisFailure(ErrorCode.CONNECTION) from exc
    except EvidenceUnavailable as exc:
        logger.warning("[Worker] %s en %s", exc, run.analysis_id)
        raise AnalysisFailure(ErrorCode.CONNECTION) from exc

    verdict = result.get("verdict")
    if verdict is None:
        raise AnalysisFailure(ErrorCode.NO_MEDICAL_CLAIMS)
    title = result.get("title")
    if title is None:
        logger.error(
            "[Worker] Análisis %s con veredicto pero sin título", run.analysis_id
        )
        raise AnalysisFailure(ErrorCode.INTERNAL)

    report = result.get("report")
    if report is None:
        logger.warning("[Worker] Análisis %s sin informe del experto", run.analysis_id)

    return Completion(
        verdict=verdict,
        title=title,
        report=report,
        sources=result.get("sources") or [],
        searched_databases=result.get("searched_databases") or [],
        pipeline=ctx["pipeline"],
    )


async def run_analysis(
    ctx: dict,
    *,
    analysis_id: str,
    notify_email: str | None = None,
) -> None:
    """Run a pending Analysis's Run through the lifecycle."""
    logger.info("[Worker] Procesando análisis %s", analysis_id)
    outcome = await ctx["analysis_runner"].run(
        analysis_id, partial(analyse, ctx), notify_email=notify_email
    )
    logger.info("[Worker] Análisis %s: %s", analysis_id, outcome)


def _truncate_abstract(text: str | None) -> str | None:
    """Trim the abstract to bound the size of the result stored in Redis."""
    if not text or len(text) <= MAX_ABSTRACT_CHARS:
        return text
    return text[:MAX_ABSTRACT_CHARS].rstrip() + "…"


async def run_evidence_search(ctx: dict, claim: str, user_id: str) -> dict:
    """Search and judge a claim's Evidence without a Verdict and return a serialisable dict."""
    logger.info("[Worker] Procesando búsqueda de evidencia")
    initial_state: dict[str, object] = {
        "input_text": neutralize_delimiters(claim),
        "claims": [],
    }

    try:
        result = await asyncio.wait_for(
            ainvoke_graph(ctx["evidence_system"], initial_state),
            timeout=get_settings().analysis_job_timeout_seconds,
        )
    except TimeoutError:
        logger.warning("[Worker] La búsqueda de evidencia agotó el tiempo")
        return {"error_code": ErrorCode.SERVICE_UNAVAILABLE.value}
    except OllamaConnectionError:
        logger.exception("[Worker] No se pudo conectar al LLM en la búsqueda")
        return {"error_code": ErrorCode.CONNECTION.value}
    except Exception:
        logger.exception("[Worker] Error inesperado en la búsqueda de evidencia")
        return {"error_code": ErrorCode.INTERNAL.value}

    report = evidence_report(result.get("claims") or [])
    if not report["claims"]:
        return {"error_code": ErrorCode.NO_MEDICAL_CLAIMS.value}

    for entry in report["claims"]:
        for hit in entry["hits"] or []:
            hit["abstract"] = _truncate_abstract(hit["abstract"])

    # Only a search with a result consumes Allowance, and the result is delivered even if recording it fails, unless the account is gone.
    try:
        await record_evidence_search(user_id)
    except UserDeleted:
        logger.info("[Worker] Búsqueda de evidencia de una cuenta ya eliminada")
        return {"error_code": ErrorCode.INVALID_TOKEN.value}
    except DatabaseError:
        logger.exception(
            "[Worker] No se pudo anotar la búsqueda de evidencia en el Usage"
        )
    return report


async def reap_orphaned_analyses(ctx: dict) -> None:
    """Cron that fails orphaned analyses."""
    await ctx["analysis_runner"].reap_orphans()


async def prune_deleted_users(ctx: dict) -> None:
    """Cron that forgets the account deletions older than their retention."""
    try:
        pruned = await prune_expired()
    except DatabaseError:
        logger.exception("[Worker] No se pudieron purgar las bajas de usuarios")
        return
    if pruned:
        logger.info("[Worker] Bajas de usuarios purgadas: %s", pruned)


async def startup(ctx: dict) -> None:
    """Set up AI resources once when the worker starts."""
    settings = get_settings()
    settings.validate_runtime(web=False)
    # Registered before any job, so @observe reuses this client instead of building its own.
    get_langfuse()
    ensure_llm_available()
    prompts = load_prompts()
    literature = live_literature_sources()
    ctx["verification_system"] = create_graph(prompts, literature)
    ctx["pipeline"] = describe_pipeline(prompts)
    ctx["evidence_system"] = create_evidence_graph(prompts, literature)
    alerts = FailureAlerts(ctx["redis"], send_operator_alert)
    ctx["analysis_runner"] = AnalysisRunner(
        queue=ArqAnalysisQueue(ctx["redis"]),
        notifier=ResendNotifier(),
        monitor=alerts,
        run_timeout_seconds=settings.analysis_job_timeout_seconds,
        stale_after_seconds=settings.analysis_stale_after_seconds,
    )
    await get_pool()
    ctx["alerts_task"] = asyncio.create_task(alerts.keep_sending())
    logger.info("[Worker] Listo para procesar análisis")


async def shutdown(ctx: dict) -> None:
    """Close the database pool and send pending traces when the worker stops."""
    if alerts_task := ctx.get("alerts_task"):
        alerts_task.cancel()
    try:
        await close_pool()
    finally:
        # Last, so a slow Langfuse can only lose traces, never leave the pool open.
        if get_langfuse.cache_info().currsize:
            await asyncio.to_thread(get_langfuse().flush)


class WorkerSettings:
    """arq worker configuration."""

    functions = [
        run_analysis,
        # The result is kept so get_evidence can collect it even if the MCP call already expired.
        func(run_evidence_search, keep_result=EVIDENCE_RESULT_TTL_SECONDS),
    ]
    cron_jobs = [
        cron(reap_orphaned_analyses, second=0),  # About once a minute.
        cron(prune_deleted_users, hour=4, minute=0, second=0),  # Daily.
    ]
    on_startup = startup
    on_shutdown = shutdown
    job_timeout = (
        get_settings().analysis_job_timeout_seconds + _JOB_TIMEOUT_GRACE_SECONDS
    )
    max_jobs = get_settings().worker_max_jobs
    keep_result = 0
    # Deleting a pending Analysis aborts its job, so the running agent finishes but no other starts.
    allow_abort_jobs = True
    health_check_interval = 30


def main() -> None:
    """Worker entry point (``python -m app.worker``)."""
    redis_settings = RedisSettings.from_dsn(get_settings().redis_url)
    run_worker(WorkerSettings, redis_settings=redis_settings)  # type: ignore[arg-type]


if __name__ == "__main__":
    main()
