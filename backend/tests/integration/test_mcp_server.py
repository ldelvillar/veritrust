"""Tests of the MCP tools with the SDK's in-process client and queue and DB doubles."""

from types import SimpleNamespace

import fakeredis
import jwt
import pytest
from arq.jobs import JobStatus
from fastapi.testclient import TestClient
from mcp import Client
from mcp.server.auth.provider import AccessToken
from redis.exceptions import RedisError

import app.mcp.auth as auth_module
import app.mcp.server as server_module
from app.core import report_url
from app.core.analysis_lifecycle import Submitter
from app.core.config import Settings
from app.core.errors import make_error_detail
from app.core.plans import PRO
from app.db.billing import Usage
from app.db.pool import DatabaseError
from app.schemas.analysis import AnalysisStatusResponse
from app.schemas.errors import ErrorCode
from app.schemas.history import AnalysisHistoryItem
from tests.support.billing import make_subscription
from tests.support.lifecycle import StubIntake

ANALYSIS_ID = "11111111-1111-1111-1111-111111111111"
USER_ID = "user_123"


def _settings(**overrides) -> Settings:
    """Deterministic Settings for the MCP server, ignoring .env."""
    base: dict[str, object] = {
        "environment": "production",
        "cors_allowed_origins": "https://veritrust.es",
        "clerk_issuer": "https://tenant.clerk.accounts.dev",
        "app_base_url": "https://veritrust.es",
        "mcp_resource_url": "http://testserver/mcp",
        "mcp_tool_wait_seconds": 5,
        "rate_limit_max_requests": 5,
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


JOB_ID = "0123456789abcdef0123456789abcdef"


class _ScriptedJob:
    """Double of arq.jobs.Job that walks a sequence of statuses and ends with a result."""

    def __init__(self, steps):
        self._steps = list(steps)

    def _current(self):
        return self._steps[0]

    async def result_info(self):
        step = self._current()
        if isinstance(step, tuple):
            success, result = step
            return SimpleNamespace(success=success, result=result)
        return None

    async def status(self):
        step = self._current()
        if len(self._steps) > 1:
            self._steps.pop(0)
        return step


def _patch_job(monkeypatch, *steps):
    """Make the server reopen the evidence jobs with the given script."""
    created: list[str] = []
    job = _ScriptedJob(steps)

    def factory(job_id, redis):
        created.append(job_id)
        return job

    monkeypatch.setattr(server_module, "Job", factory)
    return created


class _ArqPool:
    """Double of the arq pool that records enqueues."""

    def __init__(self, fail=False):
        self.enqueued: list[tuple] = []
        self._fail = fail

    async def enqueue_job(self, name, *args, **kwargs):
        if self._fail:
            raise RedisError("down")
        self.enqueued.append((name, args, kwargs))
        return SimpleNamespace(job_id=kwargs.get("_job_id"))


def _record(status="done", **overrides) -> AnalysisHistoryItem:
    """History row of an MCP Analysis."""
    base: dict = {
        "analysis_id": ANALYSIS_ID,
        "user_id": USER_ID,
        "source_type": "text",
        "origin": "mcp",
        "input_text": "La lejía cura la COVID",
        "created_at": "2026-09-17T00:00:00+00:00",
        "status": status,
        "headline": None,
        "searched_databases": None,
    }
    if status == "done":
        base.update(
            label="falsa",
            confidence=0.9,
            evidence_coverage=0.5,
            explanation="No hay evidencia.",
            claims=[
                {
                    "text": "La lejía cura",
                    "excerpt": None,
                    "label": "falsa",
                    "confidence": 0.9,
                }
            ],
            sources=[
                {
                    "title": "Estudio",
                    "url": "https://doi.org/10.1/x",
                    "database": "pubmed",
                    "quote": None,
                    "quote_es": None,
                }
            ],
        )
    base.update(overrides)
    return AnalysisHistoryItem(**base)


@pytest.fixture
def plan(monkeypatch, stripe_settings):
    """Subscription and Usage the server reads, Pro and unused unless the test changes them."""
    state: dict = {
        "subscription": make_subscription(user_id=USER_ID),
        "usage": Usage(used=0, pending=0),
    }

    async def fake_subscription(user_id):
        assert user_id == USER_ID
        if isinstance(state["subscription"], Exception):
            raise state["subscription"]
        return state["subscription"]

    async def fake_usage(user_id, start, end):
        assert user_id == USER_ID
        return state["usage"]

    monkeypatch.setattr(server_module, "get_user_subscription", fake_subscription)
    monkeypatch.setattr(server_module, "usage_this_month", fake_usage)
    return state


@pytest.fixture
def env(monkeypatch, plan):
    """Configure settings, OAuth identity and fast polling for the tools."""
    settings = _settings()
    monkeypatch.setattr(server_module, "get_settings", lambda: settings)
    monkeypatch.setattr(report_url, "get_settings", lambda: settings)
    monkeypatch.setattr(server_module, "_POLL_INTERVAL_SECONDS", 0.01)
    monkeypatch.setattr(
        server_module,
        "get_access_token",
        lambda: AccessToken(token="t", client_id="client", scopes=[], subject=USER_ID),
    )
    return settings


def _patch_db(monkeypatch, records) -> list[str]:
    """Replace the poll reads, where the status walks through the rows and the report reads the current one."""
    rows = list(records)
    cursor = -1
    report_reads: list[str] = []

    async def fake_status(*, user_id, analysis_id, visible_since):
        nonlocal cursor
        assert (user_id, visible_since) == (USER_ID, None)
        cursor = min(cursor + 1, len(rows) - 1)
        row = rows[cursor]
        if row is None:
            return None
        return AnalysisStatusResponse(status=row.status, stage=row.stage)

    async def fake_get(*, user_id, analysis_id, visible_since):
        assert (user_id, visible_since) == (USER_ID, None)
        report_reads.append(analysis_id)
        return rows[max(cursor, 0)]

    monkeypatch.setattr(server_module, "get_user_analysis_status", fake_status)
    monkeypatch.setattr(server_module, "get_user_analysis_by_id", fake_get)
    return report_reads


def _server(pool=None, redis=None, intake=None):
    """Build the MCP server with queue, Redis and analysis intake doubles."""
    return server_module.build_mcp_server(
        arq_pool=pool or _ArqPool(),
        redis=redis if redis is not None else fakeredis.aioredis.FakeRedis(),
        analysis_intake=intake if intake is not None else StubIntake(),
    )


async def test_lists_the_four_tools(env):
    async with Client(_server()) as client:
        tools = await client.list_tools()

    assert sorted(tool.name for tool in tools.tools) == [
        "get_evidence",
        "get_verification",
        "search_evidence",
        "verify_claim",
    ]


async def test_verify_claim_opens_the_analysis_and_waits_until_done(env, monkeypatch):
    _patch_db(monkeypatch, [_record("pending", stage="investigator"), _record("done")])
    intake = StubIntake()
    progress: list[float] = []

    async def on_progress(value, total, message):
        progress.append(value)

    async with Client(_server(intake=intake)) as client:
        result = await client.call_tool(
            "verify_claim",
            {"text": "La lejía cura la COVID"},
            progress_callback=on_progress,
        )

    assert not result.is_error
    body = result.structured_content
    assert body["status"] == "done"
    assert body["verdict"] == "fake"
    assert body["credibility"] == 10
    assert body["report_url"] == f"https://veritrust.es/app/analisis/{ANALYSIS_ID}"
    # Same intake as the web route, with Origin mcp and no email for the MCP client.
    [(kind, submitter, request)] = intake.calls
    assert (kind, submitter) == (
        "submit",
        Submitter(user_id=USER_ID, origin="mcp", limits=PRO),
    )
    assert request.text == "La lejía cura la COVID"


async def test_verify_claim_accepts_a_url(env, monkeypatch):
    _patch_db(monkeypatch, [_record("done", source_type="url")])
    intake = StubIntake()

    async with Client(_server(intake=intake)) as client:
        result = await client.call_tool(
            "verify_claim", {"url": "https://ejemplo.com/noticia"}
        )

    assert not result.is_error
    [(_, _, request)] = intake.calls
    assert request.source_type.value == "url"
    assert str(request.url) == "https://ejemplo.com/noticia"


async def test_verify_claim_returns_pending_when_the_wait_runs_out(env, monkeypatch):
    env.mcp_tool_wait_seconds = 0
    _patch_db(monkeypatch, [_record("pending", stage="extractor")])

    async with Client(_server()) as client:
        result = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )

    body = result.structured_content
    assert body["status"] == "pending"
    assert body["stage"] == "extractor"
    assert "get_verification" in body["message"]


@pytest.mark.parametrize(
    "arguments",
    [{}, {"text": "La lejía cura la COVID", "url": "https://ejemplo.com"}],
    ids=["neither", "both"],
)
async def test_verify_claim_requires_exactly_one_input(env, monkeypatch, arguments):
    _patch_db(monkeypatch, [_record()])
    intake = StubIntake()

    async with Client(_server(intake=intake)) as client:
        result = await client.call_tool("verify_claim", arguments)

    assert result.is_error
    assert intake.calls == []


@pytest.mark.parametrize(
    "code", [ErrorCode.SERVICE_UNAVAILABLE, ErrorCode.ANALYSIS_SAVE_FAILED]
)
async def test_verify_claim_reports_the_intake_refusal(env, monkeypatch, code):
    _patch_db(monkeypatch, [_record()])

    async with Client(_server(intake=StubIntake(refuse=code))) as client:
        result = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )

    assert result.is_error
    detail = make_error_detail(code)
    assert result.content[0].text.endswith(f"{detail['code']}: {detail['message']}")


async def test_verify_claim_shares_the_web_rate_limit(env, monkeypatch):
    env.rate_limit_max_requests = 1
    _patch_db(monkeypatch, [_record()])
    redis = fakeredis.aioredis.FakeRedis()

    async with Client(_server(redis=redis)) as client:
        first = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )
        second = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )

    assert not first.is_error
    assert second.is_error
    assert "RATE_LIMIT" in second.content[0].text
    assert await redis.zcard(f"rate_limit:{USER_ID}") == 1


async def test_verify_claim_requires_an_authenticated_user(env, monkeypatch):
    monkeypatch.setattr(server_module, "get_access_token", lambda: None)

    async with Client(_server()) as client:
        result = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )

    assert result.is_error
    assert "UNAUTHENTICATED" in result.content[0].text


async def test_get_verification_returns_the_failed_state(env, monkeypatch):
    _patch_db(monkeypatch, [_record("failed", error_code="NO_MEDICAL_CLAIMS")])

    async with Client(_server()) as client:
        result = await client.call_tool(
            "get_verification", {"analysis_id": ANALYSIS_ID}
        )

    body = result.structured_content
    assert body["status"] == "failed"
    assert body["error_code"] == "NO_MEDICAL_CLAIMS"
    assert body["label"] is None


async def test_get_verification_polls_the_status_and_reads_the_report_once(
    env, monkeypatch
):
    report_reads = _patch_db(
        monkeypatch,
        [
            _record("pending", stage="extractor"),
            _record("pending", stage="investigator"),
            _record("done"),
        ],
    )

    async with Client(_server()) as client:
        result = await client.call_tool(
            "get_verification", {"analysis_id": ANALYSIS_ID}
        )

    assert result.structured_content["status"] == "done"
    assert report_reads == [ANALYSIS_ID]


async def test_get_verification_rejects_unknown_and_invalid_ids(env, monkeypatch):
    _patch_db(monkeypatch, [None])

    async with Client(_server()) as client:
        missing = await client.call_tool(
            "get_verification", {"analysis_id": ANALYSIS_ID}
        )
        invalid = await client.call_tool("get_verification", {"analysis_id": "nope"})

    assert "ANALYSIS_NOT_FOUND" in missing.content[0].text
    assert "INVALID_ANALYSIS_ID" in invalid.content[0].text


async def test_get_verification_canonicalises_the_analysis_id(env, monkeypatch):
    env.mcp_tool_wait_seconds = 0
    _patch_db(monkeypatch, [_record("pending", stage="extractor")])

    async with Client(_server()) as client:
        result = await client.call_tool(
            "get_verification", {"analysis_id": "{" + ANALYSIS_ID.upper() + "}"}
        )

    body = result.structured_content
    assert body["analysis_id"] == ANALYSIS_ID
    assert body["report_url"] == f"https://veritrust.es/app/analisis/{ANALYSIS_ID}"


@pytest.mark.parametrize(
    "read", ["get_user_analysis_status", "get_user_analysis_by_id"]
)
async def test_get_verification_reports_database_errors(env, monkeypatch, read):
    _patch_db(monkeypatch, [_record("done")])

    async def broken_read(**kwargs):
        raise DatabaseError("down")

    monkeypatch.setattr(server_module, read, broken_read)

    async with Client(_server()) as client:
        result = await client.call_tool(
            "get_verification", {"analysis_id": ANALYSIS_ID}
        )

    assert "ANALYSIS_FETCH_FAILED" in result.content[0].text


_EVIDENCE_RESULT = {
    "claims": [
        {
            "claim_index": 0,
            "query": "vitamin C AND common cold",
            "claim": "Vitamin C prevents colds",
            "original": "La vitamina C previene el resfriado",
            "hits": [
                {
                    "title": "Cochrane review",
                    "url": "https://doi.org/10.1/c",
                    "database": "pubmed",
                    "source": "Cochrane",
                    "year": "2013",
                    "study_type": "meta_analysis",
                    "stance": "contradicts",
                    "abstract": "Regular supplementation does not prevent colds.",
                }
            ],
            "judged": True,
        },
        {
            "claim_index": 1,
            "query": "q",
            "claim": "B",
            "original": "b",
            "hits": None,
            "judged": False,
        },
    ],
    "unsearched_claims": 1,
}


async def test_search_evidence_waits_for_the_result(env, monkeypatch):
    created = _patch_job(
        monkeypatch, JobStatus.queued, JobStatus.in_progress, (True, _EVIDENCE_RESULT)
    )
    pool = _ArqPool()
    redis = fakeredis.aioredis.FakeRedis()
    progress: list[str] = []

    async def on_progress(value, total, message):
        progress.append(message)

    async with Client(_server(pool, redis)) as client:
        result = await client.call_tool(
            "search_evidence",
            {"claim": "La vitamina C previene el resfriado"},
            progress_callback=on_progress,
        )

    assert not result.is_error
    body = result.structured_content
    assert body["status"] == "done"
    first, second = body["claims"]
    assert first["claim"] == "La vitamina C previene el resfriado"
    assert first["claim_en"] == "Vitamin C prevents colds"
    assert first["judged"] is True
    assert first["evidence"][0]["stance"] == "contradicts"
    assert (first["evidence"][0]["database"], first["evidence"][0]["study_type"]) == (
        "pubmed",
        "meta_analysis",
    )
    assert first["evidence"][0]["abstract"].startswith("Regular supplementation")
    assert second["sources_unavailable"] is True
    assert second["evidence"] == []
    assert body["unsearched_claims"] == 1
    assert progress == ["Queued", "Searching the literature"]

    ((name, args, kwargs),) = pool.enqueued
    # The worker records the search in the Usage of whoever started it.
    assert (name, args) == (
        "run_evidence_search",
        ("La vitamina C previene el resfriado", USER_ID),
    )
    # The job is reopened by its id and stays bound to the user who started it.
    assert created == [kwargs["_job_id"]] == [body["job_id"]]
    owner_key = f"mcp:evidence_owner:{body['job_id']}"
    assert await redis.get(owner_key) == USER_ID.encode()
    assert await redis.ttl(owner_key) > server_module.EVIDENCE_RESULT_TTL_SECONDS


async def test_search_evidence_returns_pending_when_the_wait_runs_out(env, monkeypatch):
    env.mcp_tool_wait_seconds = 0
    _patch_job(monkeypatch, JobStatus.in_progress)

    async with Client(_server()) as client:
        result = await client.call_tool(
            "search_evidence", {"claim": "La vitamina C previene el resfriado"}
        )

    body = result.structured_content
    assert body["status"] == "pending"
    assert body["claims"] == []
    assert "get_evidence" in body["message"]
    assert len(body["job_id"]) == 32


async def test_get_evidence_resumes_the_users_search(env, monkeypatch):
    _patch_job(monkeypatch, JobStatus.in_progress, (True, _EVIDENCE_RESULT))
    redis = fakeredis.aioredis.FakeRedis()
    await redis.set(f"mcp:evidence_owner:{JOB_ID}", USER_ID)

    async with Client(_server(redis=redis)) as client:
        result = await client.call_tool("get_evidence", {"job_id": JOB_ID})

    body = result.structured_content
    assert body["status"] == "done"
    assert body["job_id"] == JOB_ID
    assert len(body["claims"]) == 2


async def test_get_evidence_hides_other_users_and_unknown_searches(env, monkeypatch):
    _patch_job(monkeypatch, (True, _EVIDENCE_RESULT))
    redis = fakeredis.aioredis.FakeRedis()
    await redis.set(f"mcp:evidence_owner:{JOB_ID}", "someone_else")

    async with Client(_server(redis=redis)) as client:
        foreign = await client.call_tool("get_evidence", {"job_id": JOB_ID})
        unknown = await client.call_tool("get_evidence", {"job_id": "f" * 32})
        malformed = await client.call_tool("get_evidence", {"job_id": "nope"})

    assert "EVIDENCE_SEARCH_NOT_FOUND" in foreign.content[0].text
    assert "EVIDENCE_SEARCH_NOT_FOUND" in unknown.content[0].text
    assert malformed.is_error


async def test_get_evidence_reports_an_expired_search(env, monkeypatch):
    _patch_job(monkeypatch, JobStatus.not_found)
    redis = fakeredis.aioredis.FakeRedis()
    await redis.set(f"mcp:evidence_owner:{JOB_ID}", USER_ID)

    async with Client(_server(redis=redis)) as client:
        result = await client.call_tool("get_evidence", {"job_id": JOB_ID})

    assert "EVIDENCE_SEARCH_NOT_FOUND" in result.content[0].text


@pytest.mark.parametrize(
    ("step", "code"),
    [
        ((True, {"error_code": "NO_MEDICAL_CLAIMS"}), "NO_MEDICAL_CLAIMS"),
        ((False, TimeoutError()), "INTERNAL"),
    ],
    ids=["worker-error-code", "job-crashed"],
)
async def test_search_evidence_maps_job_failures(env, monkeypatch, step, code):
    _patch_job(monkeypatch, step)

    async with Client(_server()) as client:
        result = await client.call_tool("search_evidence", {"claim": "Hola, ¿qué tal?"})

    assert result.is_error
    assert code in result.content[0].text


async def test_search_evidence_reports_enqueue_failures(env, monkeypatch):
    _patch_job(monkeypatch, JobStatus.queued)

    async with Client(_server(_ArqPool(fail=True))) as client:
        result = await client.call_tool(
            "search_evidence", {"claim": "La vitamina C previene el resfriado"}
        )

    assert "SERVICE_UNAVAILABLE" in result.content[0].text


_EVERY_TOOL = [
    ("verify_claim", {"text": "La lejía cura la COVID"}),
    ("get_verification", {"analysis_id": ANALYSIS_ID}),
    ("search_evidence", {"claim": "La vitamina C previene el resfriado"}),
    ("get_evidence", {"job_id": JOB_ID}),
]


@pytest.mark.parametrize(("tool", "arguments"), _EVERY_TOOL)
@pytest.mark.parametrize(
    "subscription",
    [None, make_subscription(user_id=USER_ID, status="canceled")],
    ids=["free", "canceled"],
)
async def test_every_tool_needs_pro(
    env, monkeypatch, plan, tool, arguments, subscription
):
    plan["subscription"] = subscription
    _patch_db(monkeypatch, [_record()])
    pool, intake = _ArqPool(), StubIntake()

    async with Client(_server(pool, intake=intake)) as client:
        result = await client.call_tool(tool, arguments)

    assert result.is_error
    assert "PLAN_REQUIRED" in result.content[0].text
    assert (intake.calls, pool.enqueued) == ([], [])


async def test_a_plan_that_cannot_be_read_fails_the_tool(env, monkeypatch, plan):
    plan["subscription"] = DatabaseError("db down")
    intake = StubIntake()

    async with Client(_server(intake=intake)) as client:
        result = await client.call_tool(
            "verify_claim", {"text": "La lejía cura la COVID"}
        )

    assert "BILLING_FETCH_FAILED" in result.content[0].text
    assert intake.calls == []


@pytest.mark.parametrize(
    "usage", [Usage(used=300, pending=0), Usage(used=299, pending=1)]
)
async def test_search_evidence_refuses_once_the_allowance_is_spent(
    env, monkeypatch, plan, usage
):
    plan["usage"] = usage
    pool = _ArqPool()

    async with Client(_server(pool)) as client:
        result = await client.call_tool(
            "search_evidence", {"claim": "La vitamina C previene el resfriado"}
        )

    assert result.is_error
    assert "ALLOWANCE_EXHAUSTED" in result.content[0].text
    assert pool.enqueued == []


def test_http_app_requires_a_bearer_token_and_publishes_metadata(env):
    http_app = server_module.build_mcp_http_app(_server())
    client = TestClient(http_app)

    unauthenticated = client.post("/mcp", json={})
    metadata = client.get(server_module.MCP_METADATA_PATH)

    assert unauthenticated.status_code == 401
    assert "resource_metadata" in unauthenticated.headers["www-authenticate"]
    assert metadata.status_code == 200
    assert metadata.json()["authorization_servers"] == [
        "https://tenant.clerk.accounts.dev"
    ]
    assert metadata.json()["resource"] == "http://testserver/mcp"


@pytest.mark.parametrize(
    ("failure", "status"),
    [
        (jwt.PyJWKClientConnectionError("connection refused"), 503),
        (jwt.PyJWKClientError('Unable to find a signing key that matches: "x"'), 401),
    ],
    ids=["jwks-unreachable", "unknown-kid"],
)
def test_http_app_answers_503_only_when_the_jwks_is_unreachable(
    env, monkeypatch, failure, status
):
    client = _http_client_with_jwks_failure(env, monkeypatch, failure)

    response = client.post(
        "/mcp", json={}, headers={"Authorization": "Bearer some.oauth.token"}
    )

    assert response.status_code == status
    if status == 503:
        assert response.json()["error"] == "temporarily_unavailable"
        assert response.headers["retry-after"] == "5"


def test_http_app_serves_the_metadata_with_a_stale_token_while_the_jwks_is_unreachable(
    env, monkeypatch
):
    client = _http_client_with_jwks_failure(
        env, monkeypatch, jwt.PyJWKClientConnectionError("connection refused")
    )

    response = client.get(
        server_module.MCP_METADATA_PATH,
        headers={"Authorization": "Bearer some.oauth.token"},
    )

    assert response.status_code == 200
    assert response.json()["resource"] == "http://testserver/mcp"


def _http_client_with_jwks_failure(env, monkeypatch, failure) -> TestClient:
    """Serve the MCP HTTP app with a token verifier whose signing-key lookup raises ``failure``."""

    def _signing_key(token):
        raise failure

    monkeypatch.setattr(auth_module, "get_settings", lambda: env)
    monkeypatch.setattr(auth_module, "get_signing_key", _signing_key)
    return TestClient(server_module.build_mcp_http_app(_server()))
