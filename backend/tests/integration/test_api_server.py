"""Integration tests for the API server's endpoints and error handling."""

import contextlib
import csv
import io
import types
from datetime import UTC, datetime, timedelta

import fakeredis
import pytest
from fastapi.testclient import TestClient
from redis.exceptions import RedisError

from app.api.dependencies.analysis_intake import REFUSAL_HTTP_STATUS
from app.api.dependencies.get_current_user import get_current_user
from app.api.dependencies.plan import current_plan
from app.core.analysis_lifecycle import REFUSAL_CODES, AnalysisIntake, Submitter
from app.core.config import get_settings
from app.core.errors import make_error_detail
from app.core.plans import FREE, PRO
from app.db.history import DeletedHistory, HiddenAnalysis
from app.db.history_query import HistoryPage
from app.db.pool import DatabaseError
from app.schemas.analysis import (
    MAX_INPUT_TEXT_LENGTH,
    MIN_INPUT_TEXT_LENGTH,
    AnalysisStatusResponse,
    PreviousAnalysis,
)
from app.schemas.errors import ErrorCode
from app.schemas.feedback import AnalysisFeedback
from app.schemas.history import (
    AnalysisHistoryItem,
    HistoryQuery,
    HistoryVerdictCounts,
    PublicAnalysisReport,
)
from app.utils.extract_text_from_file import ALLOWED_FILE_SUFFIXES
from tests.support.api import fresh_server_module
from tests.support.billing import make_subscription
from tests.support.lifecycle import ANALYSIS_ID, StubIntake


class _FakeArqPool:
    """Fake arq pool for the healthcheck."""

    async def close(self):
        pass


class _LoopSafeFakeRedis:
    """Fake Redis that survives the TestClient's event loop changes."""

    def __init__(self):
        self._server = fakeredis.FakeServer()

    def pipeline(self, *args, **kwargs):
        client = fakeredis.aioredis.FakeRedis(server=self._server)
        return client.pipeline(*args, **kwargs)

    async def ping(self):
        client = fakeredis.aioredis.FakeRedis(server=self._server)
        return await client.ping()


def _load_server_module(monkeypatch):
    server_module = fresh_server_module()

    # TestClient(app) does not run the lifespan, so the pool and the intake are injected by hand.
    fake_pool = _FakeArqPool()
    server_module.app.state.arq_pool = fake_pool
    server_module.app.state.analysis_intake = StubIntake()

    # Fresh fake Redis per test so the rate limit does not build up between tests.
    server_module.app.state.redis = _LoopSafeFakeRedis()
    server_module.app.dependency_overrides[get_current_user] = lambda: {
        "sub": "test-user",
        "email": "test-user@example.com",
    }
    # Pro by default, so each Free restriction test changes the Plan with _as_free.
    server_module.app.dependency_overrides[current_plan] = lambda: PRO

    return server_module, fake_pool


def _as_free(server_module) -> None:
    """Give the test user the Free Plan."""
    server_module.app.dependency_overrides[current_plan] = lambda: FREE


async def _ok_database():
    return None


def test_healthz_returns_ready_when_dependencies_respond(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    # The real DB is unavailable in tests, so only the fake Redis is probed.
    monkeypatch.setattr("app.api.routes.health._check_database", _ok_database)
    client = TestClient(server_module.app)

    response = client.get("/healthz")

    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_healthz_returns_503_when_pool_failed_to_initialize(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.state.arq_pool = None
    client = TestClient(server_module.app)

    response = client.get("/healthz")

    assert response.status_code == 503


def test_healthz_returns_503_when_database_is_down(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)

    async def fail_database():
        raise RuntimeError("db down")

    monkeypatch.setattr("app.api.routes.health._check_database", fail_database)
    client = TestClient(server_module.app)

    response = client.get("/healthz")

    assert response.status_code == 503


def test_healthz_returns_503_when_redis_is_down(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    monkeypatch.setattr("app.api.routes.health._check_database", _ok_database)

    async def fail_redis(_redis):
        raise RuntimeError("redis down")

    monkeypatch.setattr("app.api.routes.health._check_redis", fail_redis)
    client = TestClient(server_module.app)

    response = client.get("/healthz")

    assert response.status_code == 503


def test_analisis_returns_429_when_rate_limit_exceeded(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    # The default limit is 5 requests per window, so the first 5 pass.
    for _ in range(5):
        ok = client.post("/analysis", json={"text": "Bleach cures COVID"})
        assert ok.status_code == 200

    blocked = client.post("/analysis", json={"text": "Bleach cures COVID"})

    assert blocked.status_code == 429
    assert blocked.json()["detail"]["code"] == "RATE_LIMIT"


def test_analisis_returns_503_when_redis_errors(monkeypatch):
    """Fail-closed, since the limit cannot be enforced when Redis fails."""
    server_module, _ = _load_server_module(monkeypatch)

    class _BrokenRedis:
        def pipeline(self, *args, **kwargs):
            raise RedisError("redis down")

    server_module.app.state.redis = _BrokenRedis()
    client = TestClient(server_module.app)

    response = client.post("/analysis", json={"text": "Bleach cures COVID"})

    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "SERVICE_UNAVAILABLE"


def test_analisis_returns_503_when_redis_unavailable(monkeypatch):
    """Fail-closed, since the costly pipeline must not be enqueued without Redis."""
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.state.redis = None
    client = TestClient(server_module.app)

    response = client.post("/analysis", json={"text": "Bleach cures COVID"})

    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "SERVICE_UNAVAILABLE"


def test_analisis_rejects_invalid_url(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post(
        "/analysis",
        json={"url": "not-a-valid-url", "source_type": "url"},
    )

    assert response.status_code == 422
    assert server_module.app.state.analysis_intake.calls == []


def test_analisis_detail_returns_analysis_for_authenticated_user(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    record = AnalysisHistoryItem(
        analysis_id="11111111-1111-1111-1111-111111111111",
        user_id="test-user",
        headline=None,
        searched_databases=["pubmed", "openfda"],
        source_type="text",
        origin="mcp",
        input_text="Texto ejemplo",
        input_url=None,
        label="falsa",
        confidence=0.88,
        evidence_coverage=0.6,
        explanation="Explicación de ejemplo",
        summary=[{"text": "Sin respaldo.", "sources": [0]}],
        status="done",
        error_code=None,
        created_at="2026-04-10T12:00:00+00:00",
        completed_at="2026-04-10T12:03:20+00:00",
        claims=[
            {
                "text": "Afirmación",
                "excerpt": "la afirmación",
                "label": "falsa",
                "confidence": 0.88,
                "why": "Ninguna fuente la respalda.",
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
        file_filename=None,
        share_token=None,
        stage=None,
    )

    async def fake_get_user_analysis_by_id(*, user_id, analysis_id, visible_since):
        assert user_id == "test-user"
        assert analysis_id == "11111111-1111-1111-1111-111111111111"
        return record

    async def fake_get_analysis_feedback(*, user_id, analysis_id):
        return None

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_by_id",
        fake_get_user_analysis_by_id,
    )
    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_feedback",
        fake_get_analysis_feedback,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 200
    body = response.json()
    assert body["analysis_id"] == "11111111-1111-1111-1111-111111111111"
    assert body["user_id"] == "test-user"
    assert body["origin"] == "mcp"
    assert body["status"] == "done"
    assert body["evidence_coverage"] == 0.6
    assert body["completed_at"] == "2026-04-10T12:03:20+00:00"
    assert body["summary"] == [{"text": "Sin respaldo.", "sources": [0]}]
    assert body["searched_databases"] == ["pubmed", "openfda"]
    assert body["claims"] == [
        {
            "text": "Afirmación",
            "excerpt": "la afirmación",
            "label": "falsa",
            "confidence": 0.88,
            "why": "Ninguna fuente la respalda.",
            "verdict": "fake",
        }
    ]
    assert body["feedback"] is None


def test_analisis_detail_returns_pending_status(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    record = AnalysisHistoryItem(
        analysis_id="11111111-1111-1111-1111-111111111111",
        user_id="test-user",
        headline=None,
        searched_databases=None,
        source_type="text",
        origin="web",
        input_text="Texto ejemplo",
        input_url=None,
        label=None,
        confidence=None,
        evidence_coverage=None,
        explanation=None,
        status="pending",
        error_code=None,
        created_at="2026-04-10T12:00:00+00:00",
        completed_at=None,
        claims=None,
        sources=None,
        file_filename=None,
        share_token=None,
        stage=None,
    )

    async def fake_get_user_analysis_by_id(*, user_id, analysis_id, visible_since):
        return record

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_by_id",
        fake_get_user_analysis_by_id,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "pending"
    assert body["label"] is None
    assert body["confidence"] is None
    assert body["evidence_coverage"] is None


def test_analisis_detail_returns_failed_status_with_error_code(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    record = AnalysisHistoryItem(
        analysis_id="11111111-1111-1111-1111-111111111111",
        user_id="test-user",
        headline=None,
        searched_databases=None,
        source_type="text",
        origin="web",
        input_text="Texto sin claim",
        input_url=None,
        label=None,
        confidence=None,
        evidence_coverage=None,
        explanation=None,
        status="failed",
        error_code="NO_MEDICAL_CLAIMS",
        created_at="2026-04-10T12:00:00+00:00",
        completed_at="2026-04-10T12:01:05+00:00",
        claims=None,
        sources=None,
        file_filename=None,
        share_token=None,
        stage=None,
    )

    async def fake_get_user_analysis_by_id(*, user_id, analysis_id, visible_since):
        return record

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_by_id",
        fake_get_user_analysis_by_id,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "failed"
    assert body["error_code"] == "NO_MEDICAL_CLAIMS"


def test_analisis_detail_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_returns_none(**kwargs):
        return None

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_by_id",
        fake_returns_none,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


def test_analisis_detail_returns_400_when_id_is_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get("/analysis/not-a-uuid")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_analisis_detail_authenticates_before_validating_the_id(monkeypatch):
    """The id dependency runs after auth, so without a token it answers 401, not 400."""
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.dependency_overrides.clear()
    client = TestClient(server_module.app)

    response = client.get("/analysis/not-a-uuid")

    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "UNAUTHENTICATED"


def test_analisis_detail_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_user_analysis_by_id(*, user_id, analysis_id, visible_since):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_by_id",
        fake_get_user_analysis_by_id,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_analisis_status_returns_only_status_and_stage(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_user_analysis_status(*, user_id, analysis_id, visible_since):
        assert user_id == "test-user"
        assert analysis_id == "11111111-1111-1111-1111-111111111111"
        return AnalysisStatusResponse(status="pending", stage="investigator")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_status",
        fake_get_user_analysis_status,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/status")

    assert response.status_code == 200
    assert response.json() == {"status": "pending", "stage": "investigator"}


def test_analisis_status_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_returns_none(**kwargs):
        return None

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_status",
        fake_returns_none,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/status")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


def test_analisis_status_returns_400_when_id_is_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get("/analysis/not-a-uuid/status")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_analisis_status_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_user_analysis_status(*, user_id, analysis_id, visible_since):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_user_analysis_status",
        fake_get_user_analysis_status,
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/status")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_delete_analisis_returns_200_when_deleted(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_user_analysis(*, user_id, analysis_id):
        assert user_id == "test-user"
        assert analysis_id == "11111111-1111-1111-1111-111111111111"
        return "pending"

    monkeypatch.setattr(
        "app.api.routes.analysis.delete_user_analysis",
        fake_delete_user_analysis,
    )

    response = client.delete("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "deleted"
    assert body["analysis_id"] == "11111111-1111-1111-1111-111111111111"
    calls = server_module.app.state.analysis_intake.calls
    assert calls == [("cancel_runs", ["11111111-1111-1111-1111-111111111111"])]


def test_delete_analisis_cancels_the_run_by_its_canonical_id(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_user_analysis(**kwargs):
        return "pending"

    monkeypatch.setattr(
        "app.api.routes.analysis.delete_user_analysis",
        fake_delete_user_analysis,
    )

    response = client.delete("/analysis/AAAAAAAABBBBCCCCDDDDEEEEEEEEEEEE")

    assert response.status_code == 200
    calls = server_module.app.state.analysis_intake.calls
    assert calls == [("cancel_runs", ["aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"])]


def test_delete_analisis_of_a_finished_analysis_cancels_no_run(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_user_analysis(**kwargs):
        return "done"

    monkeypatch.setattr(
        "app.api.routes.analysis.delete_user_analysis",
        fake_delete_user_analysis,
    )

    response = client.delete("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 200
    assert server_module.app.state.analysis_intake.calls == []


def test_delete_analisis_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_finds_nothing(**kwargs):
        return None

    monkeypatch.setattr(
        "app.api.routes.analysis.delete_user_analysis",
        fake_finds_nothing,
    )

    response = client.delete("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"
    assert server_module.app.state.analysis_intake.calls == []


def test_delete_analisis_returns_400_when_id_is_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.delete("/analysis/not-a-uuid")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_delete_analisis_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_user_analysis(*, user_id, analysis_id):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.analysis.delete_user_analysis",
        fake_delete_user_analysis,
    )

    response = client.delete("/analysis/11111111-1111-1111-1111-111111111111")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_DELETE_FAILED"


def test_delete_history_returns_200_with_deleted_count(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_all_user_analyses(*, user_id):
        assert user_id == "test-user"
        return DeletedHistory(count=3, pending_ids=["p1", "p2"])

    monkeypatch.setattr(
        "app.api.routes.history.delete_all_user_analyses",
        fake_delete_all_user_analyses,
    )

    response = client.delete("/history")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "deleted"
    assert body["deleted_count"] == 3
    calls = server_module.app.state.analysis_intake.calls
    assert calls == [("cancel_runs", ["p1", "p2"])]


def test_delete_history_returns_200_when_nothing_to_delete(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_all_user_analyses(*, user_id):
        return DeletedHistory(count=0, pending_ids=[])

    monkeypatch.setattr(
        "app.api.routes.history.delete_all_user_analyses",
        fake_delete_all_user_analyses,
    )

    response = client.delete("/history")

    assert response.status_code == 200
    assert response.json()["deleted_count"] == 0


def test_delete_history_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_delete_all_user_analyses(*, user_id):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.history.delete_all_user_analyses",
        fake_delete_all_user_analyses,
    )

    response = client.delete("/history")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "HISTORY_DELETE_FAILED"


_RETRY_ID = "11111111-1111-1111-1111-111111111111"


def _failed_record(
    *,
    source_type: str = "text",
    input_text: str | None = "Bleach cures COVID",
    input_url: str | None = None,
    status: str = "failed",
) -> AnalysisHistoryItem:
    """Build a History record for the retry tests."""
    return AnalysisHistoryItem(
        analysis_id=_RETRY_ID,
        user_id="test-user",
        headline=None,
        searched_databases=None,
        source_type=source_type,
        input_text=input_text,
        input_url=input_url,
        created_at="2026-06-01T00:00:00+00:00",
        status=status,
        error_code="CONNECTION",
    )


def _done_record(
    *,
    source_type: str = "text",
    input_text: str | None = "Bleach cures COVID",
    input_url: str | None = None,
) -> AnalysisHistoryItem:
    """Build a ``done`` record for the reanalysis tests."""
    return AnalysisHistoryItem(
        analysis_id=_RETRY_ID,
        user_id="test-user",
        headline=None,
        searched_databases=None,
        source_type=source_type,
        input_text=input_text,
        input_url=input_url,
        created_at="2026-06-01T00:00:00+00:00",
        status="done",
        label="falsa",
        confidence=0.9,
    )


def _feedback(
    *,
    is_correct: bool = True,
    suggested_verdict: str | None = None,
    comment: str | None = None,
) -> AnalysisFeedback:
    """Build stored feedback for the feedback tests."""
    return AnalysisFeedback(
        is_correct=is_correct,
        suggested_verdict=suggested_verdict,
        comment=comment,
        created_at="2026-07-16T00:00:00+00:00",
    )


def test_feedback_saves_verdict_confirmation(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        assert user_id == "test-user"
        return _done_record()

    created = []

    async def fake_create(**kwargs):
        created.append(kwargs)
        return _feedback(is_correct=True)

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "saved"
    assert body["feedback"]["is_correct"] is True
    assert body["feedback"]["suggested_verdict"] is None
    assert created == [
        {
            "user_id": "test-user",
            "analysis_id": _RETRY_ID,
            "is_correct": True,
            "suggested_verdict": None,
            "comment": None,
        }
    ]


def test_feedback_saves_correction_with_verdict_and_comment(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    created = []

    async def fake_create(**kwargs):
        created.append(kwargs)
        return _feedback(
            is_correct=False, suggested_verdict="real", comment="Fuente en contra."
        )

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)

    response = client.post(
        f"/analysis/{_RETRY_ID}/feedback",
        json={
            "is_correct": False,
            "suggested_verdict": "real",
            "comment": "  Fuente en contra.  ",
        },
    )

    assert response.status_code == 200
    assert response.json()["feedback"]["suggested_verdict"] == "real"
    # The comment arrives trimmed by the body validation.
    assert created[0]["comment"] == "Fuente en contra."
    assert created[0]["suggested_verdict"] == "real"


def test_feedback_drops_correction_fields_when_confirming(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    created = []

    async def fake_create(**kwargs):
        created.append(kwargs)
        return _feedback(is_correct=True)

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)

    response = client.post(
        f"/analysis/{_RETRY_ID}/feedback",
        json={"is_correct": True, "suggested_verdict": "real", "comment": "sobra"},
    )

    # Confirming the Verdict drops the correction, so the labels stay clean.
    assert response.status_code == 200
    assert created[0]["suggested_verdict"] is None
    assert created[0]["comment"] is None


def test_feedback_returns_422_when_verdict_is_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post(
        f"/analysis/{_RETRY_ID}/feedback",
        json={"is_correct": False, "suggested_verdict": "engañoso"},
    )

    assert response.status_code == 422


def test_feedback_returns_400_when_id_is_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post("/analysis/not-a-uuid/feedback", json={"is_correct": True})

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_feedback_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return None

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


def test_feedback_returns_409_when_not_done(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _failed_record(status="pending")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "FEEDBACK_NOT_ALLOWED"


def test_feedback_returns_409_when_already_submitted(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    async def fake_create(**kwargs):
        return None

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "FEEDBACK_ALREADY_SUBMITTED"


def test_feedback_returns_500_when_fetch_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_feedback_returns_500_when_save_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    async def fake_create(**kwargs):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "FEEDBACK_SAVE_FAILED"


def _stub_saved_feedback(monkeypatch) -> None:
    """Make any feedback on an own ``done`` Analysis get stored."""

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    async def fake_create(**kwargs):
        return _feedback(is_correct=True)

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.create_analysis_feedback", fake_create)


def test_feedback_is_not_blocked_by_the_submission_rate_limit(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _stub_saved_feedback(monkeypatch)
    client = TestClient(server_module.app)

    for _ in range(get_settings().rate_limit_max_requests):
        ok = client.post("/analysis", json={"text": "Bleach cures COVID"})
        assert ok.status_code == 200

    response = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})

    assert response.status_code == 200


def test_feedback_does_not_spend_the_submission_rate_limit(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _stub_saved_feedback(monkeypatch)
    client = TestClient(server_module.app)

    for _ in range(get_settings().rate_limit_max_requests):
        ok = client.post(f"/analysis/{_RETRY_ID}/feedback", json={"is_correct": True})
        assert ok.status_code == 200

    response = client.post("/analysis", json={"text": "Bleach cures COVID"})

    assert response.status_code == 200


def test_analisis_detail_includes_active_feedback_when_done(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    async def fake_get_feedback(*, user_id, analysis_id):
        assert (user_id, analysis_id) == ("test-user", _RETRY_ID)
        return _feedback(
            is_correct=False, suggested_verdict="real", comment="Fuente en contra."
        )

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_feedback", fake_get_feedback
    )

    response = client.get(f"/analysis/{_RETRY_ID}")

    assert response.status_code == 200
    assert response.json()["feedback"] == {
        "is_correct": False,
        "suggested_verdict": "real",
        "comment": "Fuente en contra.",
        "created_at": "2026-07-16T00:00:00+00:00",
    }


def test_analisis_detail_skips_feedback_lookup_while_pending(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _failed_record(status="pending")

    lookups = []

    async def fake_get_feedback(**kwargs):
        lookups.append(kwargs)
        return None

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_feedback", fake_get_feedback
    )

    response = client.get(f"/analysis/{_RETRY_ID}")

    # Polling a pending row must not pay for the feedback query.
    assert response.status_code == 200
    assert response.json()["feedback"] is None
    assert lookups == []


def test_analisis_detail_returns_500_when_feedback_lookup_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _done_record()

    async def fake_get_feedback(*, user_id, analysis_id):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_feedback", fake_get_feedback
    )

    response = client.get(f"/analysis/{_RETRY_ID}")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_validation_errors_follow_the_structured_error_contract(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post(
        "/analysis",
        json={
            "text": "El ibuprofeno daña los riñones si se toma a diario.",
            "url": "https://ejemplo.com/noticia",
        },
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": {
            "code": "VALIDATION",
            "message": "Value error, Debes enviar exactamente uno: 'text' o 'url'.",
        }
    }


def test_query_validation_errors_follow_the_structured_error_contract(
    monkeypatch,
):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get("/history", params={"page": "primera"})

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "VALIDATION"


def test_openapi_documents_every_422_as_the_structured_error(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    spec = server_module.app.openapi()

    documented = {
        f"{method.upper()} {path}": operation["responses"]["422"]
        for path, operations in spec["paths"].items()
        for method, operation in operations.items()
        if "422" in operation["responses"]
    }

    # Any route with parameters or a body can answer 422, and without the declaration FastAPI documents its own shape.
    assert "POST /analysis" in documented and "GET /history" in documented
    assert {
        route: schema["content"]["application/json"]["schema"]["$ref"]
        for route, schema in documented.items()
        if not schema["content"]["application/json"]["schema"]["$ref"].endswith(
            "/ErrorResponse"
        )
    } == {}
    assert "HTTPValidationError" not in spec["components"]["schemas"]


_PUBLIC_OPERATIONS = {
    "GET /shared/{token}",
    "POST /contact",
    "POST /billing/webhook",
    "POST /webhooks/clerk",
    "GET /config",
    "GET /healthz",
}


def test_openapi_documents_auth_failures_on_every_authenticated_route(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    spec = server_module.app.openapi()

    # Every authenticated route can answer 401 (token) or 503 (Clerk JWKS down).
    missing = {
        f"{method.upper()} {path}": sorted({"401", "503"} - set(operation["responses"]))
        for path, operations in spec["paths"].items()
        for method, operation in operations.items()
        if f"{method.upper()} {path}" not in _PUBLIC_OPERATIONS
    }

    assert "GET /dashboard/summary" in missing
    assert {route: codes for route, codes in missing.items() if codes} == {}


def test_analisis_returns_422_when_text_is_empty_or_whitespace(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    empty_response = client.post("/analysis", json={"text": ""})
    whitespace_response = client.post("/analysis", json={"text": "   \n\t  "})

    assert empty_response.status_code == 422
    assert whitespace_response.status_code == 422
    assert server_module.app.state.analysis_intake.calls == []


def test_analisis_returns_422_when_text_is_too_long(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    very_long_text = "a" * 10001
    response = client.post("/analysis", json={"text": very_long_text})

    assert response.status_code == 422
    assert server_module.app.state.analysis_intake.calls == []


def test_analisis_requires_auth_when_dependency_is_not_overridden(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)
    server_module.app.dependency_overrides.pop(get_current_user, None)

    response = client.post("/analysis", json={"text": "Texto"})

    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "UNAUTHENTICATED"


def test_historial_returns_user_history(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    history_rows = [
        {
            "analysis_id": "11111111-1111-1111-1111-111111111111",
            "source_type": "text",
            "input_text": "Texto ejemplo",
            "input_url": None,
            "label": "falsa",
            "confidence": 0.88,
            "evidence_coverage": 0.75,
            "status": "done",
            "stage": None,
            "error_code": None,
            "created_at": "2026-04-10T12:00:00+00:00",
            "file_filename": "documento.pdf",
            "share_token": "tok_share_xyz",
        }
    ]

    async def fake_search_history(*, user_id, query, page, page_size, visible_since):
        assert user_id == "test-user"
        assert (page, page_size) == (1, 10)
        # Pro sees its whole History.
        assert visible_since is None
        # Without an explicit 'status' parameter the status filter stays "all".
        assert query == HistoryQuery(
            search="vacuna",
            source_type="text",
            verdict="fake",
            date_range="30d",
            sort="credibility_high",
        )
        return HistoryPage(
            items=[types.SimpleNamespace(**row) for row in history_rows],
            total=12,
            verdict_counts=HistoryVerdictCounts(
                total=12, real=3, fake=6, mixed=2, uncertain=1
            ),
        )

    monkeypatch.setattr("app.api.routes.history.search_history", fake_search_history)

    response = client.get(
        "/history?page=1&page_size=10&search=vacuna&source_type=text"
        "&verdict=fake&date_range=30d&sort=credibility_high"
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "success"
    assert body["count"] == 12
    assert body["page"] == 1
    assert body["page_size"] == 10
    assert body["items"][0]["source_type"] == "text"
    assert body["items"][0]["evidence_coverage"] == 0.75
    # The list carries neither the report body nor the user id, since the table does not draw them.
    assert not {"explanation", "claims", "sources", "user_id"} & set(body["items"][0])
    # The Verdict and Credibility are still derived to draw the indicator.
    assert body["items"][0]["verdict"] == "fake"
    assert body["items"][0]["credibility"] == 12
    assert body["items"][0]["confidence_level"] == "high"
    # The list must keep the file name rather than drop it in the route.
    assert body["items"][0]["file_filename"] == "documento.pdf"
    # The share token must arrive to draw the "Compartido" badge.
    assert body["items"][0]["share_token"] == "tok_share_xyz"
    # Global counts per Verdict for the cards, independent of the page.
    assert body["verdict_counts"] == {
        "total": 12,
        "real": 3,
        "fake": 6,
        "mixed": 2,
        "uncertain": 1,
    }


def test_historial_forwards_status_filter(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_search_history(*, query, **kwargs):
        assert query.status == "failed"
        return HistoryPage(
            items=[],
            total=0,
            verdict_counts=HistoryVerdictCounts(
                total=0, real=0, fake=0, mixed=0, uncertain=0
            ),
        )

    monkeypatch.setattr("app.api.routes.history.search_history", fake_search_history)

    response = client.get("/history?status=failed")

    assert response.status_code == 200
    assert response.json()["count"] == 0


def test_historial_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_search_history(**kwargs):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.history.search_history", fake_search_history)

    response = client.get("/history")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "HISTORY_FETCH_FAILED"


@pytest.mark.parametrize(
    "path",
    ["/history?verdict=maybe", "/history?status=running", "/history/export?sort=zzz"],
)
def test_historial_rejects_values_outside_the_contract(monkeypatch, path):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get(path)

    assert response.status_code == 422


def test_dashboard_summary_returns_summary(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    summary = types.SimpleNamespace(
        status="success",
        kpis=types.SimpleNamespace(
            total_analyses=23,
            reliable_rate=61.5,
            average_credibility=74.2,
            week_over_week_delta=15.0,
            active_alerts=7,
            average_evidence_coverage=61.0,
        ),
        verdict_distribution=types.SimpleNamespace(
            real=10,
            uncertain=6,
            mixed=2,
            fake=5,
        ),
        trend=[
            types.SimpleNamespace(
                date="2026-04-10",
                total=3,
                average_credibility=71.0,
            )
        ],
        source_breakdown=[
            types.SimpleNamespace(
                source_type="url",
                total=8,
                average_credibility=68.3,
            )
        ],
        domain_breakdown=[
            types.SimpleNamespace(
                domain="ejemplo.com",
                total=4,
                average_credibility=66.2,
            )
        ],
        alerts=[
            types.SimpleNamespace(
                id="11111111-1111-1111-1111-111111111111",
                title="Nota sobre vacunas",
                label="falsa",
                confidence=0.2,
                created_at="2026-04-10T12:00:00+00:00",
            )
        ],
    )

    async def fake_get_user_dashboard_summary(*, user_id, trend_days=14):
        assert user_id == "test-user"
        assert trend_days == 14
        return summary

    monkeypatch.setattr(
        "app.api.routes.dashboard.get_user_dashboard_summary",
        fake_get_user_dashboard_summary,
    )

    response = client.get("/dashboard/summary")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "success"
    assert body["kpis"]["total_analyses"] == 23
    assert body["kpis"]["active_alerts"] == 7
    assert body["kpis"]["average_evidence_coverage"] == 61.0
    assert body["verdict_distribution"] == {
        "real": 10,
        "uncertain": 6,
        "mixed": 2,
        "fake": 5,
    }
    assert body["trend"][0]["date"] == "2026-04-10"
    assert body["source_breakdown"][0]["source_type"] == "url"
    assert body["domain_breakdown"][0]["domain"] == "ejemplo.com"
    assert body["alerts"][0]["label"] == "falsa"


def test_historial_export_returns_csv(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    records = [
        types.SimpleNamespace(
            source_type="url",
            input_text=None,
            input_url="https://ejemplo.com/nota",
            title="Vacunas y autismo",
            label="falsa",
            verdict="fake",
            confidence=0.88,
            credibility=12,
            created_at="2026-04-10T12:00:00+00:00",
            completed_at="2026-04-10T12:04:00+00:00",
            evidence_coverage=0.75,
            analysis_id="id-uno",
        ),
        types.SimpleNamespace(
            source_type="text",
            input_text="Una afirmación médica",
            input_url=None,
            title=None,
            label="verdadera",
            verdict="real",
            confidence=0.9,
            credibility=90,
            created_at="2026-04-11T08:30:00+00:00",
            completed_at=None,
            evidence_coverage=None,
            analysis_id="id-dos",
        ),
    ]

    async def fake_export_history(*, user_id, query, visible_since):
        assert user_id == "test-user"
        # The Export receives the same query as the list, status included.
        assert query == HistoryQuery(
            search="vacuna",
            source_type="url",
            verdict="real",
            status="done",
            date_range="30d",
            sort="credibility_low",
        )
        return records

    monkeypatch.setattr(
        "app.api.routes.history.export_user_history", fake_export_history
    )
    monkeypatch.setattr(
        "app.core.report_url.get_settings",
        lambda: types.SimpleNamespace(app_base_url="https://veritrust.test"),
    )

    response = client.get(
        "/history/export?search=vacuna&source_type=url"
        "&verdict=real&status=done&date_range=30d&sort=credibility_low"
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"]
    assert "historial-veritrust.csv" in response.headers["content-disposition"]

    body = response.content.decode("utf-8-sig")
    lines = body.strip().splitlines()
    assert lines[0] == (
        "Fecha,Tipo,Entrada,Título,Veredicto,Credibilidad,"
        "Cobertura de evidencia (%),Duración (s),Informe"
    )
    assert "https://ejemplo.com/nota,Vacunas y autismo,Falso,12" in lines[1]
    # An Analysis without a title leaves its cell empty.
    assert "Una afirmación médica,,Verdadero,90" in lines[2]

    rows = list(csv.reader(io.StringIO(body)))
    # Coverage in %, duration in seconds and a direct link to the report.
    assert rows[1][6:] == [
        "75",
        "240",
        "https://veritrust.test/app/analisis/id-uno",
    ]
    # An Analysis without coverage or end timestamp leaves those cells empty.
    assert rows[2][6:] == [
        "",
        "",
        "https://veritrust.test/app/analisis/id-dos",
    ]


def test_historial_export_neutralizes_csv_formula(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    records = [
        types.SimpleNamespace(
            source_type="text",
            # Injection payload that Excel would run as a formula without the prefix.
            input_text="=cmd|'/c calc'!A1",
            input_url=None,
            # The title is model output steered by the input, so it gets the same guard.
            title="@SUM(1+1)",
            label="falsa",
            verdict="fake",
            confidence=0.5,
            credibility=10,
            created_at="2026-04-12T09:00:00+00:00",
            completed_at=None,
            evidence_coverage=None,
            analysis_id="id-formula",
        ),
    ]

    async def fake_export_history(**kwargs):
        return records

    monkeypatch.setattr(
        "app.api.routes.history.export_user_history", fake_export_history
    )

    response = client.get("/history/export")

    assert response.status_code == 200
    body = response.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(body)))
    # The "Entrada" cell (index 2) is inert with the prepended single quote.
    assert rows[1][2] == "'=cmd|'/c calc'!A1"
    assert rows[1][3] == "'@SUM(1+1)"


def test_historial_export_uses_the_file_name_as_entry(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    records = [
        types.SimpleNamespace(
            source_type="file",
            # The worker stores the extracted text here, and dumping it would make the cell unreadable.
            input_text="Texto larguísimo extraído del documento " * 10,
            input_url=None,
            file_filename="bulos-vitamina-d.pdf",
            title=None,
            label="falsa",
            verdict="fake",
            confidence=0.7,
            credibility=20,
            created_at="2026-04-13T10:00:00+00:00",
            completed_at=None,
            evidence_coverage=None,
            analysis_id="id-archivo",
        ),
    ]

    async def fake_export_history(**kwargs):
        return records

    monkeypatch.setattr(
        "app.api.routes.history.export_user_history", fake_export_history
    )

    response = client.get("/history/export")

    assert response.status_code == 200
    body = response.content.decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(body)))
    assert rows[1][2] == "bulos-vitamina-d.pdf"


def test_historial_export_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_export_history(**kwargs):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.history.export_user_history", fake_export_history
    )

    response = client.get("/history/export")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "HISTORY_FETCH_FAILED"


def test_dashboard_summary_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_user_dashboard_summary(*, user_id, trend_days=14):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.dashboard.get_user_dashboard_summary",
        fake_get_user_dashboard_summary,
    )

    response = client.get("/dashboard/summary")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "DASHBOARD_FETCH_FAILED"


def test_dashboard_summary_forwards_trend_days(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    received: dict = {}

    async def fake_get_user_dashboard_summary(*, user_id, trend_days=14):
        received["trend_days"] = trend_days
        return types.SimpleNamespace(
            status="success",
            kpis=types.SimpleNamespace(
                total_analyses=0,
                reliable_rate=0.0,
                average_credibility=0.0,
                week_over_week_delta=0.0,
                active_alerts=0,
                average_evidence_coverage=0.0,
            ),
            verdict_distribution=types.SimpleNamespace(
                real=0, uncertain=0, mixed=0, fake=0
            ),
            trend=[],
            source_breakdown=[],
            domain_breakdown=[],
            alerts=[],
        )

    monkeypatch.setattr(
        "app.api.routes.dashboard.get_user_dashboard_summary",
        fake_get_user_dashboard_summary,
    )

    response = client.get("/dashboard/summary", params={"trend_days": 30})

    assert response.status_code == 200
    assert received["trend_days"] == 30


def test_dashboard_summary_rejects_out_of_range_trend_days(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get("/dashboard/summary", params={"trend_days": 365})

    assert response.status_code == 422


_MINIMAL_PDF = b"%PDF-1.4 minimal content"


def test_get_file_returns_file(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_analysis_file(*, user_id, analysis_id, visible_since):
        assert user_id == "test-user"
        return (b"%PDF-1.4 data", "informe.pdf")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_file", fake_get_analysis_file
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/file")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content == b"%PDF-1.4 data"
    assert "informe.pdf" in response.headers["content-disposition"]


def test_get_file_handles_non_latin1_filename(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_analysis_file(*, user_id, analysis_id, visible_since):
        # An em dash and an emoji do not fit in latin-1 and used to break the response.
        return (b"%PDF-1.4 data", "informe—salud☕.pdf")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_file", fake_get_analysis_file
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/file")

    assert response.status_code == 200
    assert response.content == b"%PDF-1.4 data"
    disposition = response.headers["content-disposition"]
    # The real name travels percent-encoded in filename*, and the ASCII fallback does not break.
    assert "filename*=UTF-8''" in disposition
    assert "%E2%80%94" in disposition


def test_get_file_returns_404_when_missing(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_analysis_file(*, user_id, analysis_id, visible_since):
        return None

    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_file", fake_get_analysis_file
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/file")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


def test_get_file_returns_400_when_id_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.get("/analysis/not-a-uuid/file")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


_SHARE_ID = "11111111-1111-1111-1111-111111111111"


def test_share_creates_link_and_returns_token(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        assert user_id == "test-user"
        return _failed_record(status="done")

    async def fake_set(*, user_id, analysis_id):
        return "tok_abc123"

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.set_analysis_share_token", fake_set)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "shared"
    assert body["share_token"] == "tok_abc123"


def test_share_returns_409_when_not_done(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _failed_record(status="pending")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_SHAREABLE"


def test_share_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return None

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


def test_share_returns_409_when_set_loses_race(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _failed_record(status="done")

    async def fake_set(*, user_id, analysis_id):
        return None

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.set_analysis_share_token", fake_set)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_SHAREABLE"


def test_share_returns_400_when_id_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post("/analysis/not-a-uuid/share")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_unshare_returns_200_when_cleared(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_clear(*, user_id, analysis_id):
        assert user_id == "test-user"
        return True

    monkeypatch.setattr(
        "app.api.routes.analysis.clear_analysis_share_token", fake_clear
    )

    response = client.delete(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 200
    assert response.json()["status"] == "unshared"


def test_unshare_returns_404_when_not_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_clear(*, user_id, analysis_id):
        return False

    monkeypatch.setattr(
        "app.api.routes.analysis.clear_analysis_share_token", fake_clear
    )

    response = client.delete(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


_SHARED_REPORT = PublicAnalysisReport(
    source_type="text",
    input_text="Bleach cures COVID",
    title="Lejía y COVID",
    headline=None,
    searched_databases=None,
    label="falsa",
    confidence=0.9,
    explanation="Sin respaldo científico.",
    status="done",
    created_at="2026-06-01T00:00:00+00:00",
)


def _shared_by(monkeypatch, owner_subscription) -> list[str]:
    """Serve ``owner-1``'s shared report with the given Subscription and record who is looked up."""
    consulted: list[str] = []

    async def fake_get_shared(*, token):
        assert token == "tok_abc123"
        return "owner-1", _SHARED_REPORT

    async def fake_get_user_subscription(user_id):
        consulted.append(user_id)
        if isinstance(owner_subscription, Exception):
            raise owner_subscription
        return owner_subscription

    monkeypatch.setattr(
        "app.api.routes.share.get_shared_analysis_by_token", fake_get_shared
    )
    monkeypatch.setattr(
        "app.api.routes.share.get_user_subscription", fake_get_user_subscription
    )
    return consulted


def test_shared_report_returns_public_view_without_user_id(
    monkeypatch, stripe_settings
):
    server_module, _ = _load_server_module(monkeypatch)
    consulted = _shared_by(monkeypatch, make_subscription(user_id="owner-1"))

    response = TestClient(server_module.app).get("/shared/tok_abc123")

    assert response.status_code == 200
    body = response.json()
    assert "user_id" not in body
    assert "share_token" not in body
    assert body["verdict"] == "fake"
    assert body["confidence_level"] == "high"
    assert body["input_text"] == "Bleach cures COVID"
    # The owner's Plan decides, not the viewer's.
    assert consulted == ["owner-1"]


@pytest.mark.parametrize(
    ("owner_subscription", "status"),
    [
        (make_subscription(user_id="owner-1", status="past_due"), 200),
        (make_subscription(user_id="owner-1", status="canceled"), 404),
        (make_subscription(user_id="owner-1", price_id="price_other"), 404),
        (None, 404),
    ],
    ids=["past-due", "canceled", "other-price", "free"],
)
def test_a_shared_report_answers_only_while_its_owner_can_share(
    monkeypatch, stripe_settings, owner_subscription, status
):
    server_module, _ = _load_server_module(monkeypatch)
    _shared_by(monkeypatch, owner_subscription)

    response = TestClient(server_module.app).get("/shared/tok_abc123")

    assert response.status_code == status
    if status == 404:
        assert response.json()["detail"]["code"] == "SHARED_REPORT_NOT_FOUND"


def test_a_shared_report_answers_500_when_the_owners_plan_cannot_be_read(
    monkeypatch,
):
    server_module, _ = _load_server_module(monkeypatch)
    _shared_by(monkeypatch, DatabaseError("db down"))

    response = TestClient(server_module.app).get("/shared/tok_abc123")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_shared_report_returns_404_for_unknown_token(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_shared(*, token):
        return None

    monkeypatch.setattr(
        "app.api.routes.share.get_shared_analysis_by_token", fake_get_shared
    )

    response = client.get("/shared/unknown-token")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "SHARED_REPORT_NOT_FOUND"


def test_share_returns_500_when_fetch_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


def test_share_returns_500_when_set_token_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get(*, user_id, analysis_id, visible_since):
        return _failed_record(status="done")

    async def fake_set(*, user_id, analysis_id):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.get_user_analysis_by_id", fake_get)
    monkeypatch.setattr("app.api.routes.analysis.set_analysis_share_token", fake_set)

    response = client.post(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "SHARE_FAILED"


def test_unshare_returns_500_when_clear_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_clear(*, user_id, analysis_id):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.analysis.clear_analysis_share_token", fake_clear
    )

    response = client.delete(f"/analysis/{_SHARE_ID}/share")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "SHARE_FAILED"


@pytest.mark.parametrize(
    ("method", "pinned", "status"),
    [("put", True, "pinned"), ("delete", False, "unpinned")],
)
def test_pin_sets_the_own_analysis(monkeypatch, method, pinned, status):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)
    calls = []

    async def fake_set(*, user_id, analysis_id, pinned):
        calls.append((user_id, analysis_id, pinned))
        return True

    monkeypatch.setattr("app.api.routes.analysis.set_analysis_pinned", fake_set)

    response = client.request(method, f"/analysis/{_SHARE_ID}/pin")

    assert response.status_code == 200
    assert response.json()["status"] == status
    assert calls == [("test-user", _SHARE_ID, pinned)]


@pytest.mark.parametrize("method", ["put", "delete"])
def test_pin_returns_404_when_not_found(monkeypatch, method):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_set(*, user_id, analysis_id, pinned):
        return False

    monkeypatch.setattr("app.api.routes.analysis.set_analysis_pinned", fake_set)

    response = client.request(method, f"/analysis/{_SHARE_ID}/pin")

    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "ANALYSIS_NOT_FOUND"


@pytest.mark.parametrize("method", ["put", "delete"])
def test_pin_returns_500_when_the_update_fails(monkeypatch, method):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_set(*, user_id, analysis_id, pinned):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.analysis.set_analysis_pinned", fake_set)

    response = client.request(method, f"/analysis/{_SHARE_ID}/pin")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "PIN_FAILED"


@pytest.mark.parametrize("method", ["put", "delete"])
def test_pin_returns_400_when_id_invalid(monkeypatch, method):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.request(method, "/analysis/not-a-uuid/pin")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_unshare_returns_400_when_id_invalid(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.delete("/analysis/not-a-uuid/share")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"


def test_get_file_returns_500_when_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    async def fake_get_analysis_file(*, user_id, analysis_id, visible_since):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.routes.analysis.get_analysis_file", fake_get_analysis_file
    )

    response = client.get("/analysis/11111111-1111-1111-1111-111111111111/file")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"


async def test_lifespan_opens_and_closes_web_queue_resources(monkeypatch):
    """The web process lifespan opens the DB and the arq pool and closes them in reverse order."""
    server_module, _ = _load_server_module(monkeypatch)
    opened: list[str] = []
    closed: list[str] = []

    class _Pool:
        def register_script(self, script):
            return None

        async def close(self):
            closed.append("arq")

    class _Redis:
        async def aclose(self):
            closed.append("redis")

    async def fake_get_pool():
        opened.append("db")

    async def fake_create_pool(settings):
        opened.append("arq")
        return _Pool()

    async def fake_close_pool():
        closed.append("db")

    monkeypatch.setattr(server_module, "get_pool", fake_get_pool)
    monkeypatch.setattr(server_module, "create_pool", fake_create_pool)
    monkeypatch.setattr(server_module, "close_pool", fake_close_pool)
    monkeypatch.setattr(
        server_module,
        "aioredis",
        types.SimpleNamespace(from_url=lambda url: _Redis()),
    )
    monkeypatch.setattr(
        server_module,
        "get_settings",
        lambda: types.SimpleNamespace(
            redis_url="redis://localhost:6379",
            max_file_bytes=1024,
            validate_runtime=lambda: None,
        ),
    )

    class _SessionManager:
        @contextlib.asynccontextmanager
        async def run(self):
            opened.append("mcp")
            yield
            closed.append("mcp")

    built: dict = {}
    fake_server = types.SimpleNamespace(session_manager=_SessionManager())

    def fake_build_mcp_server(*, arq_pool, redis, analysis_intake):
        built["resources"] = (arq_pool, redis, analysis_intake)
        return fake_server

    monkeypatch.setattr(server_module, "build_mcp_server", fake_build_mcp_server)
    monkeypatch.setattr(
        server_module, "build_mcp_http_app", lambda server: ("http-app", server)
    )

    app_obj = types.SimpleNamespace(state=types.SimpleNamespace())
    async with server_module.lifespan(app_obj):
        assert opened == ["db", "arq", "mcp"]
        assert app_obj.state.arq_pool is not None
        assert app_obj.state.redis is not None
        assert isinstance(app_obj.state.analysis_intake, AnalysisIntake)
        # The MCP server receives the same queues and the same intake as the web routes.
        assert built["resources"] == (
            app_obj.state.arq_pool,
            app_obj.state.redis,
            app_obj.state.analysis_intake,
        )
        assert app_obj.state.mcp_http_app == ("http-app", fake_server)

    assert closed == ["mcp", "arq", "redis", "db"]


def test_mcp_routes_answer_503_until_the_lifespan_builds_the_server(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    assert client.post("/mcp", json={}).status_code == 503
    assert client.get("/.well-known/oauth-protected-resource/mcp").status_code == 503
    # The MCP routes do not catch the rest, so an unknown route still gets the API's 404.
    unknown = client.get("/no-existe")
    assert unknown.status_code == 404
    assert unknown.json() == {"detail": "Not Found"}


def test_config_publishes_the_limits_the_api_actually_enforces(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    # No Authorization header, since the form asks for it before there is a session.
    response = client.get("/config")

    assert response.status_code == 200
    # Compared against the live constants, not numbers repeated here.
    assert response.json() == {
        "max_file_bytes": get_settings().max_file_bytes,
        "allowed_file_suffixes": sorted(ALLOWED_FILE_SUFFIXES),
        "min_input_text_length": MIN_INPUT_TEXT_LENGTH,
        "max_input_text_length": MAX_INPUT_TEXT_LENGTH,
    }


def test_analysis_rejects_text_shorter_than_the_published_minimum(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    client = TestClient(server_module.app)

    response = client.post(
        "/analysis", json={"text": "a" * (MIN_INPUT_TEXT_LENGTH - 1)}
    )

    assert response.status_code == 422
    assert server_module.app.state.analysis_intake.calls == []


_WEB_SUBMITTER = Submitter(
    user_id="test-user",
    origin="web",
    limits=PRO,
    notify_email="test-user@example.com",
)

# Each route that opens an Analysis, with a request that passes body validation.
_OPENINGS = {
    "submit": ("/analysis", {"json": {"text": "Bleach cures COVID"}}),
    "submit_file": (
        "/analysis/file",
        {"files": {"file": ("informe.pdf", _MINIMAL_PDF, "application/pdf")}},
    ),
    "retry": (f"/analysis/{ANALYSIS_ID}/retry", {}),
    "reanalyze": (f"/analysis/{ANALYSIS_ID}/reanalyze", {}),
}


def test_analisis_opens_a_text_analysis_for_the_web_user(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    intake = server_module.app.state.analysis_intake

    response = TestClient(server_module.app).post(
        "/analysis", json={"text": "Bleach cures COVID"}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "pending"
    assert response.json()["analysis_id"] == ANALYSIS_ID
    [(kind, submitter, request)] = intake.calls
    assert (kind, submitter) == ("submit", _WEB_SUBMITTER)
    assert request.text == "Bleach cures COVID"


def test_analisis_opens_a_url_analysis(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    intake = server_module.app.state.analysis_intake

    response = TestClient(server_module.app).post(
        "/analysis", json={"url": "https://ejemplo.com/noticia", "source_type": "url"}
    )

    assert response.status_code == 200
    [(_, _, request)] = intake.calls
    assert str(request.url) == "https://ejemplo.com/noticia"


def test_analisis_file_hands_the_upload_to_the_intake(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    intake = server_module.app.state.analysis_intake

    response = TestClient(server_module.app).post(
        "/analysis/file",
        files={"file": ("informe.pdf", _MINIMAL_PDF, "application/pdf")},
    )

    assert response.status_code == 200
    assert response.json()["analysis_id"] == ANALYSIS_ID
    assert intake.calls == [
        ("submit_file", _WEB_SUBMITTER, "informe.pdf", _MINIMAL_PDF)
    ]


@pytest.mark.parametrize("opening", ["retry", "reanalyze"])
def test_reopening_routes_hand_the_id_to_the_intake(monkeypatch, opening):
    server_module, _ = _load_server_module(monkeypatch)
    intake = server_module.app.state.analysis_intake
    path, _ = _OPENINGS[opening]

    response = TestClient(server_module.app).post(path)

    assert response.status_code == 200
    assert response.json()["status"] == "pending"
    assert response.json()["analysis_id"] == ANALYSIS_ID
    assert intake.calls == [(opening, _WEB_SUBMITTER, ANALYSIS_ID)]


@pytest.mark.parametrize("opening", ["retry", "reanalyze"])
def test_reopening_routes_reject_an_invalid_id_before_the_intake(monkeypatch, opening):
    server_module, _ = _load_server_module(monkeypatch)

    response = TestClient(server_module.app).post(f"/analysis/no-es-uuid/{opening}")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "INVALID_ANALYSIS_ID"
    assert server_module.app.state.analysis_intake.calls == []


@pytest.mark.parametrize("opening", list(_OPENINGS))
@pytest.mark.parametrize(
    ("code", "status"),
    [
        (ErrorCode.ALLOWANCE_EXHAUSTED, 402),
        (ErrorCode.PLAN_REQUIRED, 403),
        (ErrorCode.ANALYSIS_NOT_FOUND, 404),
        (ErrorCode.ANALYSIS_NOT_RETRYABLE, 409),
        (ErrorCode.ANALYSIS_NOT_REANALYZABLE, 409),
        (ErrorCode.FILE_TOO_LARGE, 413),
        (ErrorCode.TEXT_TOO_LONG_FOR_PLAN, 413),
        (ErrorCode.INVALID_FILE, 415),
        (ErrorCode.ANALYSIS_SAVE_FAILED, 500),
        (ErrorCode.ANALYSIS_FETCH_FAILED, 500),
        (ErrorCode.ANALYSIS_RETRY_FAILED, 500),
        (ErrorCode.ANALYSIS_REANALYZE_FAILED, 500),
        (ErrorCode.SERVICE_UNAVAILABLE, 503),
    ],
)
def test_opening_refusals_follow_the_structured_error_contract(
    monkeypatch, opening, code, status
):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.state.analysis_intake = StubIntake(refuse=code)
    path, kwargs = _OPENINGS[opening]

    response = TestClient(server_module.app).post(path, **kwargs)

    assert response.status_code == status
    assert response.json() == {"detail": make_error_detail(code)}


def test_every_refusal_code_has_an_http_status():
    assert set(REFUSAL_HTTP_STATUS) == REFUSAL_CODES


@pytest.mark.parametrize("opening", list(_OPENINGS))
def test_opening_routes_answer_503_until_the_lifespan_builds_the_intake(
    monkeypatch, opening
):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.state.analysis_intake = None
    path, kwargs = _OPENINGS[opening]

    response = TestClient(server_module.app).post(path, **kwargs)

    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "SERVICE_UNAVAILABLE"


def test_body_validation_still_wins_over_a_missing_intake(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.state.analysis_intake = None

    response = TestClient(server_module.app).post("/analysis", json={})

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "VALIDATION"


_EMPTY_FACET = HistoryVerdictCounts(total=0, real=0, fake=0, mixed=0, uncertain=0)


def _within_thirty_days(visible_since) -> bool:
    age = datetime.now(UTC) - visible_since
    return timedelta(days=30) <= age < timedelta(days=30, minutes=1)


def test_free_history_pages_the_default_query_within_thirty_days(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    seen = []

    async def fake_search_history(*, query, visible_since, page, **kwargs):
        seen.append((query, visible_since, page))
        return HistoryPage(items=[], total=0, verdict_counts=_EMPTY_FACET)

    monkeypatch.setattr("app.api.routes.history.search_history", fake_search_history)

    response = TestClient(server_module.app).get("/history?page=2&page_size=10")

    assert response.status_code == 200
    [(query, visible_since, page)] = seen
    assert (query, page) == (HistoryQuery(), 2)
    assert _within_thirty_days(visible_since)


@pytest.mark.parametrize("pinned", ["pinned", "unpinned"])
def test_free_history_lists_pinned_and_unpinned_for_the_menu(monkeypatch, pinned):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    seen = []

    async def fake_search_history(*, query, **kwargs):
        seen.append(query)
        return HistoryPage(items=[], total=0, verdict_counts=_EMPTY_FACET)

    monkeypatch.setattr("app.api.routes.history.search_history", fake_search_history)

    response = TestClient(server_module.app).get(f"/history?pinned={pinned}")

    assert response.status_code == 200
    assert seen == [HistoryQuery(pinned=pinned)]


@pytest.mark.parametrize(
    "params",
    [
        "search=vacuna",
        "source_type=url",
        "verdict=fake",
        "status=done",
        "date_range=7d",
        "sort=oldest",
    ],
)
def test_free_history_refuses_search_filters_and_sort(monkeypatch, params):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)

    response = TestClient(server_module.app).get(f"/history?{params}")

    assert response.status_code == 403
    assert response.json() == {"detail": make_error_detail(ErrorCode.PLAN_REQUIRED)}


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", "/history/export"),
        ("get", "/dashboard/summary"),
        ("post", f"/analysis/{ANALYSIS_ID}/share"),
    ],
)
def test_pro_features_answer_403_to_free(monkeypatch, method, path):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)

    response = getattr(TestClient(server_module.app), method)(path)

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "PLAN_REQUIRED"


def test_free_can_still_turn_a_share_link_off(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)

    async def fake_clear(*, user_id, analysis_id):
        return True

    monkeypatch.setattr(
        "app.api.routes.analysis.clear_analysis_share_token", fake_clear
    )

    response = TestClient(server_module.app).delete(f"/analysis/{ANALYSIS_ID}/share")

    assert response.status_code == 200


@pytest.mark.parametrize(
    ("method", "path", "reader", "kwargs"),
    [
        ("get", f"/analysis/{ANALYSIS_ID}", "get_user_analysis_by_id", {}),
        ("get", f"/analysis/{ANALYSIS_ID}/status", "get_user_analysis_status", {}),
        ("get", f"/analysis/{ANALYSIS_ID}/file", "get_analysis_file", {}),
        (
            "post",
            f"/analysis/{ANALYSIS_ID}/feedback",
            "get_user_analysis_by_id",
            {"json": {"is_correct": True}},
        ),
    ],
    ids=["detail", "status", "file", "feedback"],
)
def test_an_analysis_outside_the_window_answers_403_for_the_upsell(
    monkeypatch, method, path, reader, kwargs
):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    floors = []

    async def hidden(*, user_id, analysis_id, visible_since):
        floors.append(visible_since)
        raise HiddenAnalysis(analysis_id)

    monkeypatch.setattr(f"app.api.routes.analysis.{reader}", hidden)

    response = getattr(TestClient(server_module.app), method)(path, **kwargs)

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "PLAN_REQUIRED"
    # The window floor travels to the query rather than being filtered in Python.
    assert _within_thirty_days(floors[0])


def test_free_openings_carry_the_free_plan_to_the_intake(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    intake = server_module.app.state.analysis_intake

    TestClient(server_module.app).post("/analysis", json={"text": "Bleach cures COVID"})

    [(_, submitter, _)] = intake.calls
    assert submitter.limits == FREE


def test_account_export_covers_every_done_analysis_on_any_plan(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    seen = []

    async def fake_export_history(*, user_id, query, visible_since):
        seen.append((user_id, query, visible_since))
        return []

    monkeypatch.setattr("app.api.routes.account.export_history", fake_export_history)

    response = TestClient(server_module.app).get("/account/export")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "veritrust-mis-datos.csv" in response.headers["content-disposition"]
    assert response.content.decode("utf-8-sig").startswith("Fecha,Tipo,Entrada")
    # Without a History query or window it also carries the hidden analyses (GDPR art. 20).
    assert seen == [("test-user", HistoryQuery(), None)]


def test_account_export_answers_500_when_the_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)

    async def fake_export_history(**kwargs):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.routes.account.export_history", fake_export_history)

    response = TestClient(server_module.app).get("/account/export")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "HISTORY_FETCH_FAILED"


def test_the_plan_is_read_from_the_subscription_on_each_request(
    monkeypatch, stripe_settings
):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.dependency_overrides.pop(current_plan)
    subscription = {"row": None}

    async def fake_get_user_subscription(user_id):
        assert user_id == "test-user"
        return subscription["row"]

    async def fake_summary(*, user_id, trend_days=14):
        raise DatabaseError("db down")

    monkeypatch.setattr(
        "app.api.dependencies.plan.get_user_subscription", fake_get_user_subscription
    )
    monkeypatch.setattr(
        "app.api.routes.dashboard.get_user_dashboard_summary", fake_summary
    )
    client = TestClient(server_module.app)

    assert client.get("/dashboard/summary").status_code == 403
    subscription["row"] = make_subscription(user_id="test-user")
    # Pro passes the restriction and reaches the dashboard query.
    assert client.get("/dashboard/summary").json()["detail"]["code"] == (
        "DASHBOARD_FETCH_FAILED"
    )


def test_a_plan_that_cannot_be_read_answers_500(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    server_module.app.dependency_overrides.pop(current_plan)

    async def fail(user_id):
        raise DatabaseError("db down")

    monkeypatch.setattr("app.api.dependencies.plan.get_user_subscription", fail)

    response = TestClient(server_module.app).get("/dashboard/summary")

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "BILLING_FETCH_FAILED"


def _stub_previous(monkeypatch, found):
    """Replace the search for a previous Analysis and return the calls it gets."""
    calls = []

    async def fake_find_previous_analysis(**kwargs):
        calls.append(kwargs)
        if isinstance(found, Exception):
            raise found
        return found

    monkeypatch.setattr(
        "app.api.routes.analysis.find_previous_analysis", fake_find_previous_analysis
    )
    return calls


def test_previous_analysis_answers_with_the_one_found(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _as_free(server_module)
    calls = _stub_previous(
        monkeypatch,
        PreviousAnalysis(
            analysis_id=ANALYSIS_ID,
            status="done",
            created_at=datetime(2026, 12, 12, 10, tzinfo=UTC),
        ),
    )

    response = TestClient(server_module.app).post(
        "/analysis/previous", json={"text": "  Bleach cures COVID  "}
    )

    assert response.status_code == 200
    assert response.json()["previous"]["analysis_id"] == ANALYSIS_ID
    assert calls[0]["user_id"] == "test-user"
    assert calls[0]["request"].text == "Bleach cures COVID"
    assert calls[0]["max_input_chars"] == FREE.max_input_chars
    # Free only looks inside its History window, since it could not open an older report.
    assert calls[0]["visible_since"] is not None


def test_previous_analysis_answers_null_when_there_is_none(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _stub_previous(monkeypatch, None)

    response = TestClient(server_module.app).post(
        "/analysis/previous",
        json={"url": "https://medio.es/a", "source_type": "url"},
    )

    assert response.json() == {"previous": None}


def test_previous_analysis_returns_500_when_the_database_fails(monkeypatch):
    server_module, _ = _load_server_module(monkeypatch)
    _stub_previous(monkeypatch, DatabaseError("db down"))

    response = TestClient(server_module.app).post(
        "/analysis/previous", json={"text": "Bleach cures COVID"}
    )

    assert response.status_code == 500
    assert response.json()["detail"]["code"] == "ANALYSIS_FETCH_FAILED"
