"""Tests of the alerts to the operator, on an in-memory Redis."""

import asyncio

import fakeredis.aioredis
import httpx
import psycopg
import pytest

from app.agents.errors import OllamaConnectionError
from app.core import failure_alerts
from app.core.analysis_lifecycle import AnalysisFailure
from app.core.failure_alerts import (
    MIN_GAP_SECONDS,
    REPEAT_AFTER_SECONDS,
    FailureAlerts,
)
from app.db.pool import DatabaseError
from app.schemas.errors import ErrorCode
from app.utils.llm import LLMUnavailableError
from tests.support.mistral import mistral_client


class _Inbox:
    """Operator inbox that records each alert and can refuse them."""

    def __init__(self):
        self.received: list[tuple[str, str]] = []
        self.down = False

    async def __call__(self, subject, body):
        if self.down:
            return False
        self.received.append((subject, body))
        return True


@pytest.fixture
def inbox():
    return _Inbox()


@pytest.fixture
def redis():
    return fakeredis.aioredis.FakeRedis(server=fakeredis.FakeServer())


@pytest.fixture
def alerts(redis, inbox):
    return FailureAlerts(redis, inbox)


def _rejected_by_mistral(status: int) -> BaseException:
    """The error our real Mistral client raises when the API answers ``status``."""
    client = mistral_client(lambda request: httpx.Response(status, json={}))
    with pytest.raises(httpx.HTTPStatusError) as rejected:
        client.invoke("hola")
    return rejected.value


@pytest.mark.parametrize(
    ("status", "reason"), [(401, "clave"), (403, "clave"), (402, "saldo")]
)
async def test_a_rejected_request_alerts_at_the_first_failure(
    alerts, inbox, status, reason
):
    await alerts.runs_failed(ErrorCode.INTERNAL, cause=_rejected_by_mistral(status))
    await alerts.send_due()

    [(subject, body)] = inbox.received
    assert reason in subject
    assert f"HTTP {status}" in body


async def test_an_outage_alerts_once_at_the_third_failure_in_a_row(alerts, inbox):
    limited = httpx.HTTPStatusError(
        "429",
        request=httpx.Request("POST", "https://api.mistral.ai"),
        response=httpx.Response(429),
    )
    down = LLMUnavailableError("429")
    down.__cause__ = limited
    unreachable = OllamaConnectionError("429")
    unreachable.__cause__ = down
    failure = AnalysisFailure(ErrorCode.CONNECTION)
    failure.__cause__ = unreachable

    for expected in (0, 0, 1, 1):
        await alerts.runs_failed(ErrorCode.CONNECTION, cause=failure)
        await alerts.send_due()
        assert len(inbox.received) == expected

    [(_, body)] = inbox.received
    assert "3 análisis seguidos" in body
    assert "CONNECTION, HTTP 429" in body


async def test_orphans_reaped_together_count_one_by_one(alerts, inbox):
    await alerts.runs_failed(ErrorCode.SERVICE_UNAVAILABLE, count=3)
    await alerts.send_due()

    assert len(inbox.received) == 1


@pytest.mark.parametrize(
    "code",
    [
        ErrorCode.URL_EXTRACTION,
        ErrorCode.FILE_EXTRACTION,
        ErrorCode.NO_MEDICAL_CLAIMS,
    ],
)
async def test_what_the_user_sent_never_alerts(alerts, inbox, code):
    # A page that answers 403 to us is not the provider rejecting our key.
    for _ in range(5):
        await alerts.runs_failed(code, cause=_rejected_by_mistral(403))
    await alerts.send_due()

    assert inbox.received == []


async def test_a_success_breaks_the_streak(alerts, inbox):
    for _ in range(3):
        await alerts.runs_failed(ErrorCode.INTERNAL)
        await alerts.runs_failed(ErrorCode.INTERNAL)
        await alerts.run_succeeded()
    await alerts.send_due()

    assert inbox.received == []


async def test_a_lasting_problem_is_repeated_a_day_later(alerts, inbox, redis):
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    await alerts.send_due()

    [sent] = await redis.keys("failure_alerts:sent:*")
    assert MIN_GAP_SECONDS < await redis.ttl(sent) <= REPEAT_AFTER_SECONDS

    # A day later both the sent mark and the shorter claim have expired.
    await redis.delete(sent, *await redis.keys("failure_alerts:claim:*"))
    await alerts.runs_failed(ErrorCode.INTERNAL)
    await alerts.send_due()
    assert len(inbox.received) == 2


async def test_a_problem_that_comes_and_goes_waits_an_hour_between_emails(
    alerts, inbox, redis
):
    rejected = _rejected_by_mistral(402)
    for _ in range(3):
        await alerts.runs_failed(ErrorCode.INTERNAL, cause=rejected)
        await alerts.send_due()
        await alerts.run_succeeded()

    assert len(inbox.received) == 1
    [sent] = await redis.keys("failure_alerts:sent:*")
    assert 0 < await redis.ttl(sent) <= MIN_GAP_SECONDS


async def test_an_undelivered_alert_waits_and_is_tried_again(alerts, inbox, redis):
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    inbox.down = True
    await alerts.send_due()
    inbox.down = False
    await alerts.send_due()
    assert inbox.received == []

    [claim] = await redis.keys("failure_alerts:claim:*")
    assert 0 < await redis.ttl(claim) <= 5 * 60
    await redis.delete(claim)
    await alerts.send_due()
    await alerts.send_due()
    assert len(inbox.received) == 1


async def test_a_success_cancels_an_alert_not_sent_yet(alerts, inbox):
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    await alerts.run_succeeded()
    await alerts.send_due()

    assert inbox.received == []


async def test_a_success_keeps_the_alert_of_a_rejected_request(alerts, inbox):
    await alerts.runs_failed(ErrorCode.INTERNAL, cause=_rejected_by_mistral(402))
    await alerts.run_succeeded()
    await alerts.send_due()

    assert len(inbox.received) == 1


async def test_two_senders_at_once_send_one_email(alerts, inbox):
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    await asyncio.gather(alerts.send_due(), alerts.send_due())

    assert len(inbox.received) == 1


async def test_a_send_cut_halfway_is_tried_again_soon(redis):
    async def cut(subject, body):
        raise asyncio.CancelledError

    alerts = FailureAlerts(redis, cut)
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    with pytest.raises(asyncio.CancelledError):
        await alerts.send_due()

    [claim] = await redis.keys("failure_alerts:claim:*")
    assert 0 < await redis.ttl(claim) <= 5 * 60
    assert await redis.keys("failure_alerts:due:*")


async def test_the_sender_survives_a_failure(alerts, inbox, monkeypatch):
    monkeypatch.setattr(failure_alerts, "_SEND_EVERY_SECONDS", 0)
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    real, failures = alerts.send_due, [RuntimeError("Redis caído")]

    async def flaky():
        if failures:
            raise failures.pop()
        await real()

    monkeypatch.setattr(alerts, "send_due", flaky)
    sender = asyncio.create_task(alerts.keep_sending())
    async with asyncio.timeout(5):
        while not inbox.received:
            await asyncio.sleep(0.01)
    sender.cancel()

    assert len(inbox.received) == 1


def _refused(error: Exception) -> DatabaseError:
    """The error our transitions raise when Postgres answers ``error``."""
    refused = DatabaseError("No se pudo guardar")
    refused.__cause__ = error
    return refused


async def test_a_database_that_refuses_writes_alerts_at_the_third(alerts, inbox):
    for expected in (0, 0, 1, 1):
        await alerts.save_refused(_refused(psycopg.errors.DiskFull("disco lleno")))
        await alerts.send_due()
        assert len(inbox.received) == expected

    [(subject, body)] = inbox.received
    assert "base de datos" in subject
    assert "DiskFull" in body


async def test_a_success_forgets_the_refused_writes(alerts, inbox):
    refused = _refused(psycopg.OperationalError("reinicio"))
    for _ in range(2):
        await alerts.save_refused(refused)
        await alerts.save_refused(refused)
        await alerts.run_succeeded()
    await alerts.send_due()

    assert inbox.received == []


async def test_a_value_postgres_cannot_store_is_not_a_database_problem(alerts, inbox):
    for _ in range(5):
        await alerts.save_refused(_refused(psycopg.DataError("NUL")))
    await alerts.send_due()

    assert inbox.received == []


async def test_a_run_closed_as_failed_breaks_the_refused_writes(alerts, inbox):
    refused = _refused(psycopg.OperationalError("reinicio"))
    for _ in range(3):
        await alerts.save_refused(refused)
        await alerts.save_refused(refused)
        await alerts.runs_failed(ErrorCode.NO_MEDICAL_CLAIMS)
    await alerts.send_due()

    assert inbox.received == []


async def test_a_new_problem_stays_due_while_an_undelivered_one_waits(
    alerts, inbox, redis
):
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)
    inbox.down = True
    await alerts.send_due()
    await alerts.run_succeeded()
    await alerts.runs_failed(ErrorCode.INTERNAL, count=3)

    inbox.down = False
    await redis.delete(*await redis.keys("failure_alerts:claim:*"))
    await alerts.send_due()

    assert len(inbox.received) == 1
