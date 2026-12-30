"""Tests of the Analysis lifecycle against real PostgreSQL, through its interface."""

import asyncio
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.core.analysis_lifecycle import (
    AnalysisFailure,
    AnalysisIntake,
    AnalysisRefused,
    AnalysisRunner,
    Completion,
    FileContent,
    Submitter,
    TextContent,
    UrlContent,
)
from app.core.plans import FREE, PRO, month_window
from app.core.report import Report, SummaryPoint
from app.core.verdict import ClaimVerdict, Verdict
from app.db.deleted_users import mark_deleted
from app.db.history import delete_user_analysis, get_user_analysis_status
from app.db.pool import DatabaseError
from app.schemas.analysis import AnalysisRequest, SourceType
from app.schemas.errors import ErrorCode
from tests.db.seed import seed_created_at, seed_usage
from tests.support.lifecycle import (
    InMemoryAnalysisQueue,
    RecordingMonitor,
    RecordingNotifier,
)

pytestmark = pytest.mark.db

USER = "user-a"
EMAIL = "user-a@example.com"
WEB = Submitter(user_id=USER, origin="web", limits=PRO, notify_email=EMAIL)
FREE_WEB = Submitter(user_id=USER, origin="web", limits=FREE, notify_email=EMAIL)
MAX_FILE_BYTES = 1024
PDF = b"%PDF-1.4 contenido minimo"


class _Upload:
    """Test uploaded file that counts how many times it is read."""

    def __init__(self, filename, data, size=None):
        self.filename = filename
        self.size = size
        self.reads = 0
        self._data = data

    async def read(self):
        self.reads += 1
        return self._data


@pytest.fixture
def queue():
    return InMemoryAnalysisQueue()


@pytest.fixture
def monitor():
    return RecordingMonitor()


@pytest.fixture
def intake(queue, monitor):
    return AnalysisIntake(queue, max_file_bytes=MAX_FILE_BYTES, monitor=monitor)


async def _row(pool, analysis_id: str) -> dict:
    async with pool.connection() as conn:
        async with conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(
                "SELECT *, created_at > NOW() - interval '1 minute' AS fresh "
                "FROM public.analysis_history WHERE id = %s",
                (analysis_id,),
            )
            row = await cur.fetchone()
    assert row is not None
    return row


async def _count(pool) -> int:
    async with pool.connection() as conn:
        cur = await conn.execute("SELECT COUNT(*) FROM public.analysis_history")
        row = await cur.fetchone()
    return row[0]


async def _usage_kinds(pool) -> list[str]:
    """Every user's Usage, in the order it was recorded."""
    async with pool.connection() as conn:
        cur = await conn.execute("SELECT kind FROM public.usage_events ORDER BY id")
        return [row[0] for row in await cur.fetchall()]


async def _spend(units: int, occurred_at: datetime | None = None) -> None:
    """Record ``units`` units of the user's Usage, now by default."""
    for _ in range(units):
        await seed_usage(user_id=USER, occurred_at=occurred_at or datetime.now(UTC))


async def _arrange(pool, analysis_id: str, **columns) -> None:
    """Force a row's columns and age it, as if a previous Run had already finished."""
    assignments = ", ".join(f"{column} = %s" for column in columns)
    async with pool.connection() as conn:
        await conn.execute(
            f"UPDATE public.analysis_history SET {assignments}, "
            "created_at = NOW() - interval '1 hour', completed_at = NOW() WHERE id = %s",
            (*columns.values(), analysis_id),
        )


async def _failed(pool, intake, queue, **columns) -> str:
    analysis_id = await intake.submit(
        WEB, AnalysisRequest(text="La lejía cura la COVID")
    )
    queue.finish(analysis_id)
    await _arrange(
        pool,
        analysis_id,
        status="failed",
        error_code="INTERNAL",
        stage="investigator",
        **columns,
    )
    return analysis_id


async def _done(pool, intake, queue) -> str:
    analysis_id = await intake.submit(
        WEB, AnalysisRequest(text="La lejía cura la COVID")
    )
    queue.finish(analysis_id)
    await _arrange(
        pool,
        analysis_id,
        status="done",
        label="falsa",
        title="Lejía y COVID",
        verdict="fake",
        confidence=0.9,
        evidence_coverage=0.5,
        explanation="Sin evidencia.",
        headline="La lejía no cura nada",
        summary=Jsonb([{"text": "Sin respaldo.", "sources": [0]}]),
        claims=Jsonb([{"text": "La lejía cura", "label": "falsa", "confidence": 0.9}]),
        sources=Jsonb([{"title": "Estudio", "url": "https://doi.org/10.1/x"}]),
        pipeline=Jsonb({"provider": "ollama"}),
        share_token="token-publico",
    )
    return analysis_id


async def test_a_done_analysis_cannot_lose_its_title(db_pool, intake, queue):
    analysis_id = await _done(db_pool, intake, queue)

    with pytest.raises(psycopg.errors.CheckViolation):
        await _arrange(db_pool, analysis_id, title=None)


async def test_submit_opens_a_pending_text_analysis_and_enqueues_it(
    db_pool, intake, queue
):
    analysis_id = await intake.submit(
        WEB, AnalysisRequest(text="La lejía cura la COVID")
    )

    row = await _row(db_pool, analysis_id)
    assert row["status"] == "pending"
    assert (row["source_type"], row["origin"]) == ("text", "web")
    assert (row["input_text"], row["input_url"]) == ("La lejía cura la COVID", None)
    assert queue.enqueued == [(analysis_id, EMAIL)]


async def test_submit_stores_the_link_of_an_mcp_url_without_an_email(
    db_pool, intake, queue
):
    mcp = Submitter(user_id=USER, origin="mcp", limits=PRO)
    request = AnalysisRequest(
        url="https://ejemplo.com/noticia", source_type=SourceType.URL
    )

    analysis_id = await intake.submit(mcp, request)

    row = await _row(db_pool, analysis_id)
    assert (row["source_type"], row["origin"]) == ("url", "mcp")
    assert (row["input_text"], row["input_url"]) == (
        None,
        "https://ejemplo.com/noticia",
    )
    assert queue.enqueued == [(analysis_id, None)]


async def test_submit_without_a_queue_refuses_before_writing(db_pool):
    intake = AnalysisIntake(None, max_file_bytes=MAX_FILE_BYTES, monitor=None)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE
    assert await _count(db_pool) == 0


async def test_submit_fails_the_row_when_the_queue_is_down(db_pool, intake, queue):
    queue.down = True

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE
    async with db_pool.connection() as conn:
        cur = await conn.execute(
            "SELECT status, error_code FROM public.analysis_history"
        )
        assert await cur.fetchall() == [("failed", "SERVICE_UNAVAILABLE")]


async def test_submit_still_refuses_when_failing_the_row_also_fails(
    db_pool, db_faults, intake, queue
):
    queue.down = True
    db_faults.fail_on("SET status = 'failed'")

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE


async def test_submit_refuses_with_save_failed_when_the_insert_fails(
    db_faults, intake, queue
):
    db_faults.fail_on("INSERT INTO")

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.ANALYSIS_SAVE_FAILED
    assert queue.enqueued == []


async def test_submit_file_stores_the_bytes_and_enqueues_it(db_pool, intake, queue):
    analysis_id = await intake.submit_file(WEB, _Upload("informe.PDF", PDF))

    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["source_type"], row["origin"]) == (
        "pending",
        "file",
        "web",
    )
    assert row["file_filename"] == "informe.PDF"
    assert bytes(row["file_data"]) == PDF
    assert queue.enqueued == [(analysis_id, EMAIL)]


@pytest.mark.parametrize(
    ("upload", "code"),
    [
        (_Upload("virus.exe", b"MZ"), ErrorCode.INVALID_FILE),
        (_Upload(None, b"texto"), ErrorCode.INVALID_FILE),
        (_Upload("grande.txt", b"x" * (MAX_FILE_BYTES + 1)), ErrorCode.FILE_TOO_LARGE),
        (_Upload("vacio.txt", b""), ErrorCode.INVALID_FILE),
        (_Upload("falso.pdf", b"no soy un pdf"), ErrorCode.INVALID_FILE),
    ],
    ids=["suffix", "no-name", "too-large", "empty", "pdf-signature"],
)
async def test_submit_file_refuses_invalid_uploads_without_writing(
    db_pool, intake, queue, upload, code
):
    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit_file(WEB, upload)

    assert refusal.value.code == code
    assert await _count(db_pool) == 0
    assert queue.enqueued == []


async def test_submit_file_never_reads_an_upload_declared_too_large(db_pool, intake):
    upload = _Upload("grande.pdf", PDF, size=MAX_FILE_BYTES + 1)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit_file(WEB, upload)

    assert refusal.value.code == ErrorCode.FILE_TOO_LARGE
    assert upload.reads == 0


async def test_submit_file_checks_the_queue_before_the_upload(db_pool):
    intake = AnalysisIntake(None, max_file_bytes=MAX_FILE_BYTES, monitor=None)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit_file(WEB, _Upload("virus.exe", b"MZ"))

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE


async def test_retry_reopens_a_failed_analysis_and_enqueues_it(db_pool, intake, queue):
    analysis_id = await _failed(db_pool, intake, queue)

    assert await intake.retry(WEB, analysis_id) == analysis_id

    row = await _row(db_pool, analysis_id)
    assert row["status"] == "pending"
    assert (row["error_code"], row["stage"], row["completed_at"]) == (None, None, None)
    # created_at goes back to NOW(), so the reaper grants a fresh grace period.
    assert row["fresh"] is True
    assert row["input_text"] == "La lejía cura la COVID"
    assert queue.enqueued[-1] == (analysis_id, EMAIL)


async def test_reanalyze_discards_the_verdict_but_keeps_input_and_share_link(
    db_pool, intake, queue
):
    analysis_id = await _done(db_pool, intake, queue)

    assert await intake.reanalyze(WEB, analysis_id) == analysis_id

    row = await _row(db_pool, analysis_id)
    assert row["status"] == "pending"
    for column in (
        "label",
        "title",
        "verdict",
        "confidence",
        "evidence_coverage",
        "explanation",
        "headline",
        "summary",
        "claims",
        "sources",
        "searched_databases",
        "pipeline",
        "completed_at",
    ):
        assert row[column] is None, column
    assert row["fresh"] is True
    assert row["input_text"] == "La lejía cura la COVID"
    assert row["share_token"] == "token-publico"
    assert queue.enqueued[-1] == (analysis_id, EMAIL)


@pytest.mark.parametrize(
    ("reopen", "arrange", "code"),
    [
        ("retry", _done, ErrorCode.ANALYSIS_NOT_RETRYABLE),
        ("reanalyze", _failed, ErrorCode.ANALYSIS_NOT_REANALYZABLE),
    ],
)
async def test_reopen_refuses_an_analysis_in_the_wrong_status(
    db_pool, intake, queue, reopen, arrange, code
):
    analysis_id = await arrange(db_pool, intake, queue)
    enqueued = list(queue.enqueued)

    with pytest.raises(AnalysisRefused) as refusal:
        await getattr(intake, reopen)(WEB, analysis_id)

    assert refusal.value.code == code
    assert queue.enqueued == enqueued


@pytest.mark.parametrize(
    ("reopen", "arrange"), [("retry", _failed), ("reanalyze", _done)]
)
async def test_reopen_hides_other_users_analyses(
    db_pool, intake, queue, reopen, arrange
):
    analysis_id = await arrange(db_pool, intake, queue)
    stranger = Submitter(user_id="user-b", origin="web", limits=PRO)

    with pytest.raises(AnalysisRefused) as refusal:
        await getattr(intake, reopen)(stranger, analysis_id)

    assert refusal.value.code == ErrorCode.ANALYSIS_NOT_FOUND


@pytest.mark.parametrize(
    ("reopen", "arrange", "code"),
    [
        ("retry", _failed, ErrorCode.ANALYSIS_NOT_RETRYABLE),
        ("reanalyze", _done, ErrorCode.ANALYSIS_NOT_REANALYZABLE),
    ],
)
async def test_reopen_waits_until_the_previous_run_releases_its_job(
    db_pool, intake, queue, reopen, arrange, code
):
    analysis_id = await arrange(db_pool, intake, queue)
    # The previous Run wrote its final status but still sends the email with the job alive.
    queue.live.add(analysis_id)
    status_before = (await _row(db_pool, analysis_id))["status"]

    with pytest.raises(AnalysisRefused) as refusal:
        await getattr(intake, reopen)(WEB, analysis_id)

    assert refusal.value.code == code
    assert (await _row(db_pool, analysis_id))["status"] == status_before


@pytest.mark.parametrize(
    ("reopen", "arrange", "marker", "code"),
    [
        ("retry", _failed, "SELECT status, stage", ErrorCode.ANALYSIS_FETCH_FAILED),
        ("retry", _failed, "SET status = 'pending'", ErrorCode.ANALYSIS_RETRY_FAILED),
        ("reanalyze", _done, "SELECT status, stage", ErrorCode.ANALYSIS_FETCH_FAILED),
        (
            "reanalyze",
            _done,
            "SET status = 'pending'",
            ErrorCode.ANALYSIS_REANALYZE_FAILED,
        ),
    ],
)
async def test_reopen_maps_each_database_failure_to_its_contract_code(
    db_pool, db_faults, intake, queue, reopen, arrange, marker, code
):
    analysis_id = await arrange(db_pool, intake, queue)
    db_faults.fail_on(marker)

    with pytest.raises(AnalysisRefused) as refusal:
        await getattr(intake, reopen)(WEB, analysis_id)

    assert refusal.value.code == code


async def test_concurrent_retries_open_a_single_run(db_pool, intake, queue):
    analysis_id = await _failed(db_pool, intake, queue)
    enqueued_before = len(queue.enqueued)

    results = await asyncio.gather(
        intake.retry(WEB, analysis_id),
        intake.retry(WEB, analysis_id),
        return_exceptions=True,
    )

    refusals = [r for r in results if isinstance(r, AnalysisRefused)]
    assert [r.code for r in refusals] == [ErrorCode.ANALYSIS_NOT_RETRYABLE]
    assert len(queue.enqueued) == enqueued_before + 1


async def test_reopen_refuses_without_touching_the_row_when_the_queue_is_down(
    db_pool, intake, queue
):
    analysis_id = await _failed(db_pool, intake, queue)
    queue.down = True

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.retry(WEB, analysis_id)

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE
    assert (await _row(db_pool, analysis_id))["status"] == "failed"


async def test_reopen_fails_the_row_again_when_enqueueing_fails(db_pool, intake, queue):
    analysis_id = await _done(db_pool, intake, queue)
    queue.fail_enqueue = True

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.reanalyze(WEB, analysis_id)

    assert refusal.value.code == ErrorCode.SERVICE_UNAVAILABLE
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["error_code"]) == ("failed", "SERVICE_UNAVAILABLE")


async def test_cancel_runs_cancels_every_deleted_analysis_at_once(intake, queue):
    await intake.cancel_runs(["a", "b"])
    await intake.cancel_runs([])

    assert queue.cancelled == [["a", "b"]]


async def test_cancel_runs_never_raises_when_the_queue_is_down(intake, queue):
    queue.down = True

    await intake.cancel_runs(["a", "b"])

    assert queue.cancelled == []


async def test_cancel_runs_without_a_queue_does_nothing():
    await AnalysisIntake(None, max_file_bytes=MAX_FILE_BYTES, monitor=None).cancel_runs(
        ["a"]
    )


PIPELINE = {"provider": "test", "models": {}, "prompts": {"judge": "v0"}}


REPORT = Report(
    headline="La lejía no cura nada",
    summary=(SummaryPoint(text="Ninguna fuente la respalda.", sources=(0,)),),
    reasons=("Sin evidencia.",),
)


def _completion(
    *, confidence=0.9, evidence_coverage=0.5, report: Report | None = REPORT
) -> Completion:
    verdict = Verdict(
        kind="fake",
        confidence=confidence,
        falsehood=0.9,
        evidence_coverage=evidence_coverage,
        claims=(
            ClaimVerdict(
                text="La lejía cura",
                excerpt="la lejía cura el COVID",
                kind="fake",
                confidence=0.9,
            ),
        ),
    )
    return Completion(
        verdict=verdict,
        title="Lejía y COVID",
        report=report,
        sources=[{"title": "Estudio", "url": "https://doi.org/10.1/x"}],
        searched_databases=["pubmed", "openfda"],
        pipeline=PIPELINE,
    )


def _returning(result, seen=None):
    """Run work that records the Run it receives and returns or raises ``result``."""

    async def work(run):
        if seen is not None:
            seen.append(run)
        if isinstance(result, BaseException):
            raise result
        return result

    return work


@pytest.fixture
def notifier():
    return RecordingNotifier()


@pytest.fixture
def runner(queue, notifier, monitor):
    return AnalysisRunner(
        queue=queue,
        notifier=notifier,
        monitor=monitor,
        run_timeout_seconds=5,
        stale_after_seconds=300,
    )


async def _submit(intake, request=None) -> str:
    return await intake.submit(
        WEB, request or AnalysisRequest(text="La lejía cura la COVID")
    )


async def _stage(analysis_id: str) -> str | None:
    status = await get_user_analysis_status(
        user_id=USER, analysis_id=analysis_id, visible_since=None
    )
    assert status is not None
    return status.stage


async def _age(pool, analysis_id: str) -> None:
    async with pool.connection() as conn:
        await conn.execute(
            "UPDATE public.analysis_history "
            "SET created_at = NOW() - interval '1 hour' WHERE id = %s",
            (analysis_id,),
        )


async def test_run_completes_the_analysis_and_notifies_the_submitter(
    db_pool, intake, runner, notifier
):
    analysis_id = await _submit(intake)

    outcome = await runner.run(
        analysis_id, _returning(_completion()), notify_email=EMAIL
    )

    assert outcome == "done"
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["error_code"]) == ("done", None)
    assert (row["label"], row["verdict"]) == ("falsa", "fake")
    assert row["title"] == "Lejía y COVID"
    assert (row["confidence"], row["evidence_coverage"]) == (0.9, 0.5)
    assert row["explanation"] == REPORT.markdown(["La lejía cura"])
    assert row["summary"] == [{"text": "Ninguna fuente la respalda.", "sources": [0]}]
    assert row["headline"] == "La lejía no cura nada"
    assert row["claims"] == [
        {
            "text": "La lejía cura",
            "excerpt": "la lejía cura el COVID",
            "label": "falsa",
            "confidence": 0.9,
            "why": "Sin evidencia.",
        }
    ]
    assert row["sources"] == [{"title": "Estudio", "url": "https://doi.org/10.1/x"}]
    assert row["searched_databases"] == ["pubmed", "openfda"]
    # The result is attributed to the configuration the worker started with.
    assert row["pipeline"] == PIPELINE
    assert row["completed_at"] is not None
    assert notifier.sent == [(USER, EMAIL, analysis_id, None)]


async def test_run_stores_a_verdict_without_report_and_a_zero_coverage(
    db_pool, intake, runner
):
    analysis_id = await _submit(intake)

    await runner.run(
        analysis_id,
        _returning(_completion(report=None, evidence_coverage=0.0)),
    )

    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["explanation"], row["headline"], row["summary"]) == (
        "done",
        None,
        None,
        None,
    )
    assert row["claims"][0]["why"] is None
    # Zero coverage is a measurement, stored as 0.0 and not as NULL.
    assert row["evidence_coverage"] == 0.0
    assert row["completed_at"] >= row["created_at"]


@pytest.mark.parametrize(
    ("open_analysis", "expected"),
    [
        (
            lambda intake: _submit(intake),
            TextContent(text="La lejía cura la COVID"),
        ),
        (
            lambda intake: _submit(
                intake,
                AnalysisRequest(
                    url="https://ejemplo.com/noticia", source_type=SourceType.URL
                ),
            ),
            UrlContent(
                url="https://ejemplo.com/noticia", max_chars=PRO.max_input_chars
            ),
        ),
        (
            lambda intake: intake.submit_file(WEB, _Upload("informe.pdf", PDF)),
            FileContent(
                data=PDF, filename="informe.pdf", max_chars=PRO.max_input_chars
            ),
        ),
    ],
    ids=["text", "url", "file"],
)
async def test_run_hands_the_work_the_pending_content(
    db_pool, intake, runner, open_analysis, expected
):
    analysis_id = await open_analysis(intake)
    seen: list = []

    await runner.run(analysis_id, _returning(_completion(), seen))

    [run] = seen
    assert run.analysis_id == analysis_id
    assert run.content == expected


async def test_run_shows_preparing_and_then_the_stage_after_each_finished_one(
    db_pool, intake, runner
):
    analysis_id = await _submit(intake)
    stages: list = []

    async def work(run):
        stages.append(await _stage(analysis_id))
        await run.stage_finished("preparing")
        stages.append(await _stage(analysis_id))
        await run.stage_finished("extractor")
        stages.append(await _stage(analysis_id))
        await run.stage_finished("health_expert")
        stages.append(await _stage(analysis_id))
        return _completion()

    await runner.run(analysis_id, work)

    assert stages == ["preparing", "extractor", "translator", "translator"]


async def test_run_keeps_the_extracted_file_text_even_when_it_fails(
    db_pool, intake, runner
):
    analysis_id = await intake.submit_file(WEB, _Upload("informe.pdf", PDF))

    async def work(run):
        await run.keep_input_text("Texto extraído del archivo")
        raise AnalysisFailure(ErrorCode.NO_MEDICAL_CLAIMS)

    await runner.run(analysis_id, work)

    row = await _row(db_pool, analysis_id)
    assert row["status"] == "failed"
    # The History can find the file by its text even though the Run failed.
    assert row["input_text"] == "Texto extraído del archivo"


@pytest.mark.parametrize(
    "code",
    [
        ErrorCode.URL_EXTRACTION,
        ErrorCode.FILE_EXTRACTION,
        ErrorCode.CONNECTION,
        ErrorCode.NO_MEDICAL_CLAIMS,
    ],
)
async def test_run_fails_with_the_reason_the_work_reports(
    db_pool, intake, runner, notifier, code
):
    analysis_id = await _submit(intake)

    outcome = await runner.run(
        analysis_id, _returning(AnalysisFailure(code)), notify_email=EMAIL
    )

    assert outcome == "failed"
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["error_code"]) == ("failed", code.value)
    assert row["completed_at"] is not None
    assert notifier.sent == [(USER, EMAIL, analysis_id, code)]


async def test_run_fails_as_internal_on_an_unexpected_error(db_pool, intake, runner):
    analysis_id = await _submit(intake)

    outcome = await runner.run(analysis_id, _returning(RuntimeError("grafo roto")))

    assert outcome == "failed"
    assert (await _row(db_pool, analysis_id))["error_code"] == "INTERNAL"


async def test_run_fails_as_service_unavailable_when_it_runs_out_of_time(
    db_pool, intake, queue, notifier
):
    runner = AnalysisRunner(
        queue=queue,
        notifier=notifier,
        monitor=RecordingMonitor(),
        run_timeout_seconds=0.05,
        stale_after_seconds=300,
    )
    analysis_id = await _submit(intake)

    async def hanging(run):
        await asyncio.sleep(5)

    outcome = await runner.run(analysis_id, hanging, notify_email=EMAIL)

    assert outcome == "failed"
    assert (await _row(db_pool, analysis_id))["error_code"] == "SERVICE_UNAVAILABLE"
    assert notifier.sent == [(USER, EMAIL, analysis_id, ErrorCode.SERVICE_UNAVAILABLE)]


async def test_a_cancelled_run_leaves_the_analysis_pending_for_the_reaper(
    db_pool, intake, runner, notifier
):
    analysis_id = await _submit(intake)
    started = asyncio.Event()

    async def hanging(run):
        started.set()
        await asyncio.sleep(30)

    task = asyncio.create_task(runner.run(analysis_id, hanging, notify_email=EMAIL))
    await started.wait()
    task.cancel()

    with pytest.raises(asyncio.CancelledError):
        await task
    assert (await _row(db_pool, analysis_id))["status"] == "pending"
    assert notifier.sent == []


async def test_a_run_whose_analysis_is_deleted_stops_at_the_next_stage(
    db_pool, intake, runner, notifier
):
    analysis_id = await _submit(intake)
    reached: list[str] = []

    async def deleted_meanwhile(run):
        # Deleted while its job is still in arq without an abort, as with a stuck queue.
        async with db_pool.connection() as conn:
            await conn.execute(
                "DELETE FROM public.analysis_history WHERE id = %s", (analysis_id,)
            )
        await run.stage_finished("preparing")
        reached.append("extractor")
        return _completion()

    outcome = await runner.run(analysis_id, deleted_meanwhile, notify_email=EMAIL)

    assert outcome == "discarded"
    assert reached == []
    assert notifier.sent == []


async def test_run_skips_an_analysis_that_is_no_longer_pending(
    db_pool, intake, queue, runner, notifier
):
    analysis_id = await _failed(db_pool, intake, queue)
    seen: list = []

    outcome = await runner.run(
        analysis_id, _returning(_completion(), seen), notify_email=EMAIL
    )

    assert outcome == "skipped"
    assert seen == []
    assert notifier.sent == []


async def test_run_fails_a_file_analysis_whose_upload_is_gone(db_pool, intake, runner):
    analysis_id = await intake.submit_file(WEB, _Upload("informe.pdf", PDF))
    async with db_pool.connection() as conn:
        await conn.execute(
            "UPDATE public.analysis_history SET file_data = NULL WHERE id = %s",
            (analysis_id,),
        )
    seen: list = []

    outcome = await runner.run(analysis_id, _returning(_completion(), seen))

    assert outcome == "failed"
    assert seen == []
    assert (await _row(db_pool, analysis_id))["error_code"] == "FILE_EXTRACTION"


@pytest.mark.parametrize(
    "result", [_completion(), AnalysisFailure(ErrorCode.CONNECTION)]
)
async def test_a_late_close_is_discarded_without_notifying(
    db_pool, intake, runner, notifier, result
):
    analysis_id = await _submit(intake)

    async def reaped_meanwhile(run):
        # The reaper declared it orphaned while the worker was still working.
        async with db_pool.connection() as conn:
            await conn.execute(
                "UPDATE public.analysis_history "
                "SET status = 'failed', error_code = 'SERVICE_UNAVAILABLE' WHERE id = %s",
                (analysis_id,),
            )
        return await _returning(result)(run)

    outcome = await runner.run(analysis_id, reaped_meanwhile, notify_email=EMAIL)

    assert outcome == "discarded"
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["error_code"]) == ("failed", "SERVICE_UNAVAILABLE")
    assert row["label"] is None
    assert notifier.sent == []
    assert await _usage_kinds(db_pool) == []


async def test_run_without_an_email_notifies_nobody(db_pool, intake, runner, notifier):
    analysis_id = await _submit(intake)

    await runner.run(analysis_id, _returning(_completion()), notify_email=None)

    assert notifier.sent == []


async def test_the_monitor_hears_how_each_run_ended_and_why(
    db_pool, intake, queue, runner, monitor
):
    broken = RuntimeError("grafo roto")
    refused = AnalysisFailure(ErrorCode.CONNECTION)
    for result in (_completion(), broken, refused):
        await runner.run(await _submit(intake), _returning(result))

    assert monitor.ended == [
        (None, 1),
        (ErrorCode.INTERNAL, 1),
        (ErrorCode.CONNECTION, 1),
    ]
    assert monitor.causes == [None, broken, refused]


async def test_the_monitor_hears_of_reaped_orphans(
    db_pool, intake, queue, runner, monitor
):
    for _ in range(2):
        orphan = await _submit(intake)
        queue.finish(orphan)
        await _age(db_pool, orphan)

    await runner.reap_orphans()

    assert monitor.ended == [(ErrorCode.SERVICE_UNAVAILABLE, 2)]


async def test_the_monitor_hears_each_time_the_database_refuses_to_close(
    db_pool, db_faults, intake, queue, runner, monitor
):
    orphan = await _submit(intake)
    queue.finish(orphan)
    await _age(db_pool, orphan)
    db_faults.fail_on("SET status = 'failed'")

    with pytest.raises(DatabaseError):
        await runner.run(orphan, _returning(RuntimeError("grafo roto")))
    with pytest.raises(DatabaseError):
        await runner.reap_orphans()

    # The Run is not counted as failed, since its Analysis is still pending.
    assert monitor.ended == []
    assert len(monitor.refused_saves) == 2


async def test_the_monitor_hears_each_time_the_database_refuses_to_open(
    db_pool, db_faults, intake, queue, monitor
):
    failed = await _failed(db_pool, intake, queue)
    db_faults.fail_on("INSERT INTO public.analysis_history")
    db_faults.fail_on("SET status = 'pending'")

    with pytest.raises(AnalysisRefused):
        await _submit(intake)
    with pytest.raises(AnalysisRefused):
        await intake.submit_file(WEB, _Upload("informe.pdf", PDF))
    with pytest.raises(AnalysisRefused):
        await intake.retry(WEB, failed)

    assert len(monitor.refused_saves) == 3


async def test_a_failing_monitor_never_undoes_the_verdict(
    db_pool, intake, queue, notifier
):
    runner = AnalysisRunner(
        queue=queue,
        notifier=notifier,
        monitor=RecordingMonitor(broken=True),
        run_timeout_seconds=5,
        stale_after_seconds=300,
    )
    analysis_id = await _submit(intake)

    assert await runner.run(analysis_id, _returning(_completion())) == "done"
    assert (await _row(db_pool, analysis_id))["status"] == "done"


async def test_a_failing_notifier_never_undoes_the_verdict(db_pool, intake, queue):
    runner = AnalysisRunner(
        queue=queue,
        notifier=RecordingNotifier(broken=True),
        monitor=RecordingMonitor(),
        run_timeout_seconds=5,
        stale_after_seconds=300,
    )
    analysis_id = await _submit(intake)

    outcome = await runner.run(
        analysis_id, _returning(_completion()), notify_email=EMAIL
    )

    assert outcome == "done"
    assert (await _row(db_pool, analysis_id))["status"] == "done"


async def test_a_stage_that_cannot_be_shown_never_breaks_the_run(
    db_pool, db_faults, intake, runner
):
    analysis_id = await _submit(intake)
    db_faults.fail_on("SET stage")

    async def work(run):
        await run.stage_finished("preparing")
        return _completion()

    assert await runner.run(analysis_id, work) == "done"


@pytest.mark.parametrize(
    ("marker", "completion"),
    [
        ("SET label", _completion()),
        (None, _completion(confidence=1.2)),
        (None, _completion(evidence_coverage=1.5)),
    ],
    ids=[
        "write-fails",
        "confidence-out-of-range",
        "coverage-out-of-range",
    ],
)
async def test_a_verdict_that_cannot_be_saved_fails_the_run_as_internal(
    db_pool, db_faults, intake, runner, notifier, marker, completion
):
    analysis_id = await _submit(intake)
    if marker:
        db_faults.fail_on(marker)

    outcome = await runner.run(analysis_id, _returning(completion), notify_email=EMAIL)

    assert outcome == "failed"
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["error_code"]) == ("failed", "INTERNAL")
    assert notifier.sent == [(USER, EMAIL, analysis_id, ErrorCode.INTERNAL)]


async def test_a_failure_that_cannot_be_saved_reaches_arq(
    db_pool, db_faults, intake, runner
):
    analysis_id = await _submit(intake)
    db_faults.fail_on("SET status = 'failed'")

    with pytest.raises(DatabaseError):
        await runner.run(analysis_id, _returning(AnalysisFailure(ErrorCode.CONNECTION)))

    assert (await _row(db_pool, analysis_id))["status"] == "pending"


async def test_a_file_text_that_cannot_be_saved_fails_the_run_as_internal(
    db_pool, db_faults, intake, runner
):
    analysis_id = await intake.submit_file(WEB, _Upload("informe.pdf", PDF))
    db_faults.fail_on("SET input_text")

    async def work(run):
        await run.keep_input_text("Texto extraído del archivo")
        return _completion()

    assert await runner.run(analysis_id, work) == "failed"
    assert (await _row(db_pool, analysis_id))["error_code"] == "INTERNAL"


async def test_reaper_fails_only_orphaned_analyses(db_pool, intake, queue, runner):
    orphaned = await _submit(intake)
    running = await _submit(intake)
    fresh = await _submit(intake)
    for analysis_id in (orphaned, running):
        await _age(db_pool, analysis_id)
    queue.finish(orphaned)
    queue.finish(fresh)

    assert await runner.reap_orphans() == 1

    orphaned_row = await _row(db_pool, orphaned)
    assert (orphaned_row["status"], orphaned_row["error_code"]) == (
        "failed",
        "SERVICE_UNAVAILABLE",
    )
    assert (await _row(db_pool, running))["status"] == "pending"
    assert (await _row(db_pool, fresh))["status"] == "pending"


async def test_reaper_leaves_the_queue_alone_when_nothing_is_stale(
    db_pool, intake, queue, runner
):
    await _submit(intake)
    # A queue query would fail, so it must not run without candidates.
    queue.down = True

    assert await runner.reap_orphans() == 0


async def test_retry_restarts_the_grace_period_of_the_reaper(
    db_pool, intake, queue, runner
):
    analysis_id = await _failed(db_pool, intake, queue)
    await intake.retry(WEB, analysis_id)
    queue.finish(analysis_id)

    assert await runner.reap_orphans() == 0
    assert (await _row(db_pool, analysis_id))["status"] == "pending"


async def test_submit_fixes_the_plans_text_limit_on_the_row_for_the_worker(
    db_pool, intake, runner
):
    request = AnalysisRequest(
        url="https://ejemplo.com/noticia", source_type=SourceType.URL
    )
    analysis_id = await intake.submit(FREE_WEB, request)
    seen: list = []

    await runner.run(analysis_id, _returning(_completion(), seen))

    assert (await _row(db_pool, analysis_id))["max_input_chars"] == FREE.max_input_chars
    assert seen[0].content.max_chars == FREE.max_input_chars


async def test_submit_refuses_text_longer_than_the_plan_allows(db_pool, intake, queue):
    longest = "a" * FREE.max_input_chars

    await intake.submit(FREE_WEB, AnalysisRequest(text=longest))
    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(FREE_WEB, AnalysisRequest(text=longest + "a"))

    assert refusal.value.code == ErrorCode.TEXT_TOO_LONG_FOR_PLAN
    assert await _count(db_pool) == 1


async def test_submit_file_refuses_a_plan_without_files_before_reading_it(
    db_pool, intake, queue
):
    upload = _Upload("informe.pdf", PDF)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit_file(FREE_WEB, upload)

    assert refusal.value.code == ErrorCode.PLAN_REQUIRED
    assert upload.reads == 0
    assert await _count(db_pool) == 0
    assert queue.enqueued == []


async def test_submit_refuses_once_the_allowance_is_spent(db_pool, intake, queue):
    await _spend(FREE.analyses_per_month)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(FREE_WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.ALLOWANCE_EXHAUSTED
    assert await _count(db_pool) == 0
    assert queue.enqueued == []
    # The same user on Pro still has free Runs.
    assert await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))


async def test_pending_analyses_count_against_the_allowance(db_pool, intake):
    await _spend(FREE.analyses_per_month - 2)
    for _ in range(2):
        await intake.submit(FREE_WEB, AnalysisRequest(text="La lejía cura la COVID"))

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(FREE_WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.ALLOWANCE_EXHAUSTED


async def test_usage_counts_only_within_the_madrid_month(db_pool, intake):
    month_start, _ = month_window(datetime.now(UTC))
    await _spend(FREE.analyses_per_month, month_start - timedelta(microseconds=1))

    await intake.submit(FREE_WEB, AnalysisRequest(text="La lejía cura la COVID"))
    await _spend(FREE.analyses_per_month - 1, month_start)
    with pytest.raises(AnalysisRefused) as refusal:
        await intake.submit(FREE_WEB, AnalysisRequest(text="La lejía cura la COVID"))

    assert refusal.value.code == ErrorCode.ALLOWANCE_EXHAUSTED


async def test_concurrent_submissions_with_one_unit_left_open_one_analysis(
    db_pool, intake
):
    await _spend(FREE.analyses_per_month - 1)
    request = AnalysisRequest(text="La lejía cura la COVID")

    results = await asyncio.gather(
        intake.submit(FREE_WEB, request),
        intake.submit(FREE_WEB, request),
        return_exceptions=True,
    )

    refusals = [r for r in results if isinstance(r, AnalysisRefused)]
    assert [r.code for r in refusals] == [ErrorCode.ALLOWANCE_EXHAUSTED]
    assert await _count(db_pool) == 1


async def test_a_failed_run_consumes_nothing(db_pool, intake, runner):
    analysis_id = await _submit(intake)

    await runner.run(analysis_id, _returning(AnalysisFailure(ErrorCode.CONNECTION)))

    assert await _usage_kinds(db_pool) == []


async def test_the_first_done_run_counts_as_analysis_and_each_reanalyze_as_another(
    db_pool, intake, queue, runner
):
    analysis_id = await _submit(intake)
    await runner.run(analysis_id, _returning(_completion()))
    assert await _usage_kinds(db_pool) == ["analysis"]

    for _ in range(2):
        queue.finish(analysis_id)
        await intake.reanalyze(WEB, analysis_id)
        await runner.run(analysis_id, _returning(_completion()))

    assert await _usage_kinds(db_pool) == ["analysis", "reanalysis", "reanalysis"]


async def test_a_retry_that_ends_done_consumes_a_single_unit(
    db_pool, intake, queue, runner
):
    analysis_id = await _submit(intake)
    await runner.run(analysis_id, _returning(AnalysisFailure(ErrorCode.CONNECTION)))
    queue.finish(analysis_id)

    await intake.retry(WEB, analysis_id)
    await runner.run(analysis_id, _returning(_completion()))

    assert await _usage_kinds(db_pool) == ["analysis"]


@pytest.mark.parametrize(
    ("reopen", "arrange"), [("retry", _failed), ("reanalyze", _done)]
)
async def test_reopening_needs_a_free_unit(db_pool, intake, queue, reopen, arrange):
    analysis_id = await arrange(db_pool, intake, queue)
    status_before = (await _row(db_pool, analysis_id))["status"]
    await _spend(FREE.analyses_per_month)

    with pytest.raises(AnalysisRefused) as refusal:
        await getattr(intake, reopen)(FREE_WEB, analysis_id)

    assert refusal.value.code == ErrorCode.ALLOWANCE_EXHAUSTED
    assert (await _row(db_pool, analysis_id))["status"] == status_before


async def test_reopening_refuses_an_analysis_outside_the_history_window(
    db_pool, intake, queue
):
    analysis_id = await _failed(db_pool, intake, queue)
    await seed_created_at(
        analysis_id=analysis_id, created_at=datetime.now(UTC) - timedelta(days=31)
    )

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.retry(FREE_WEB, analysis_id)

    assert refusal.value.code == ErrorCode.PLAN_REQUIRED
    # Pro sees its whole History and can retry it.
    assert await intake.retry(WEB, analysis_id) == analysis_id


async def test_deleting_an_analysis_keeps_its_usage(db_pool, intake, runner):
    analysis_id = await _submit(intake)
    await runner.run(analysis_id, _returning(_completion()))

    await delete_user_analysis(user_id=USER, analysis_id=analysis_id)

    assert await _usage_kinds(db_pool) == ["analysis"]


async def test_a_done_run_whose_usage_cannot_be_written_is_never_done(
    db_pool, db_faults, intake, runner
):
    analysis_id = await _submit(intake)
    db_faults.fail_on("INSERT INTO public.usage_events")

    outcome = await runner.run(analysis_id, _returning(_completion()))

    assert outcome == "failed"
    row = await _row(db_pool, analysis_id)
    assert (row["status"], row["label"]) == ("failed", None)
    assert await _usage_kinds(db_pool) == []


async def test_a_deleted_account_cannot_open_an_analysis(db_pool, intake, queue):
    await mark_deleted(USER)

    with pytest.raises(AnalysisRefused) as text_refusal:
        await intake.submit(WEB, AnalysisRequest(text="La lejía cura la COVID"))
    with pytest.raises(AnalysisRefused) as file_refusal:
        await intake.submit_file(WEB, _Upload("informe.pdf", PDF))

    assert text_refusal.value.code == ErrorCode.INVALID_TOKEN
    assert file_refusal.value.code == ErrorCode.INVALID_TOKEN
    assert await _count(db_pool) == 0
    assert queue.enqueued == []


async def test_a_deleted_account_cannot_reopen_an_analysis_a_restore_brought_back(
    db_pool, intake, queue
):
    analysis_id = await _failed(db_pool, intake, queue)
    await mark_deleted(USER)

    with pytest.raises(AnalysisRefused) as refusal:
        await intake.retry(WEB, analysis_id)

    assert refusal.value.code == ErrorCode.INVALID_TOKEN
    assert (await _row(db_pool, analysis_id))["status"] == "failed"
