"""What leaves the server in a Langfuse trace."""

from uuid import uuid4

import pytest
from langfuse import Langfuse, propagate_attributes
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from app.core import tracing
from app.core.config import Settings
from app.core.trace_redaction import RedactingSpanExporter

SECRET = "texto-que-envia-el-usuario"


@pytest.fixture
def traced(monkeypatch):
    monkeypatch.setenv("LANGFUSE_TRACING_ENABLED", "true")
    sink = InMemorySpanExporter()
    client = Langfuse(
        public_key=f"pk-lf-{uuid4()}",
        secret_key="sk-lf-dummy",
        base_url="http://localhost:9",
        span_exporter=RedactingSpanExporter(sink),
    )
    yield client, sink
    client.shutdown()


def _exported(sink) -> str:
    return " ".join(span.to_json() for span in sink.get_finished_spans())


def test_exports_operational_data_without_content(traced):
    client, sink = traced

    with pytest.raises(ValueError):
        with propagate_attributes(session_id="analysis-1", metadata={"m": SECRET}):
            with client.start_as_current_observation(
                name="judge",
                as_type="generation",
                input=SECRET,
                model="mistral-small-latest",
                usage_details={"input": 12},
            ) as generation:
                generation.update(output=SECRET, metadata={"m": SECRET})
                generation.update(level="ERROR", status_message=SECRET)
                raise ValueError(SECRET)
    client.flush()

    (span,) = sink.get_finished_spans()
    assert SECRET not in _exported(sink)
    assert span.name == "judge"
    assert span.attributes["session.id"] == "analysis-1"
    assert span.attributes["langfuse.observation.model.name"] == "mistral-small-latest"
    assert span.attributes["langfuse.observation.level"] == "ERROR"
    assert "langfuse.observation.usage_details" in span.attributes
    assert not span.status.is_ok


def test_keeps_the_content_of_evaluation_experiments(traced):
    client, sink = traced

    client.run_experiment(
        name="eval",
        data=[{"input": SECRET}],
        task=lambda *, item, **_: item["input"],
    )
    client.flush()

    assert SECRET in _exported(sink)


@pytest.mark.parametrize(
    ("environment", "redacted"), [("production", True), ("development", False)]
)
def test_only_development_sends_content(monkeypatch, environment, redacted):
    built = {}
    # setenv first, so monkeypatch restores the variable that get_langfuse overwrites.
    monkeypatch.setenv("LANGFUSE_MEDIA_UPLOAD_ENABLED", "True")
    settings = Settings(
        environment=environment,
        langfuse_public_key="pk-lf-dummy",
        langfuse_secret_key="sk-lf-dummy",
    )
    monkeypatch.setattr(tracing, "get_settings", lambda: settings)
    monkeypatch.setattr(tracing, "Langfuse", lambda **kwargs: built.update(kwargs))
    for cached in (tracing.tracing_enabled, tracing._public_key):
        cached.cache_clear()
    try:
        tracing.get_langfuse.__wrapped__()
    finally:
        for cached in (tracing.tracing_enabled, tracing._public_key):
            cached.cache_clear()

    assert isinstance(built["span_exporter"], RedactingSpanExporter) is redacted


def test_uploads_no_media_found_in_content_outside_development(monkeypatch):
    monkeypatch.setenv("LANGFUSE_TRACING_ENABLED", "true")
    # setenv first, so monkeypatch restores the variable that get_langfuse overwrites.
    monkeypatch.setenv("LANGFUSE_MEDIA_UPLOAD_ENABLED", "True")
    settings = Settings(
        environment="production",
        langfuse_public_key=f"pk-lf-{uuid4()}",
        langfuse_secret_key="sk-lf-dummy",
        langfuse_base_url="http://localhost:9",
    )
    monkeypatch.setattr(tracing, "get_settings", lambda: settings)
    sink = RedactingSpanExporter(InMemorySpanExporter())
    monkeypatch.setattr(tracing, "redacting_exporter", lambda *_: sink)
    for cached in (tracing.tracing_enabled, tracing._public_key):
        cached.cache_clear()
    try:
        client = tracing.get_langfuse.__wrapped__()
        with client.start_as_current_observation(
            name="judge", input="data:application/pdf;base64,JVBERi0xLjQK"
        ):
            pass
        # State rather than the queue length, which a consumer thread drains.
        assert not client._resources._media_manager._enabled
    finally:
        client.shutdown()
        for cached in (tracing.tracing_enabled, tracing._public_key):
            cached.cache_clear()
