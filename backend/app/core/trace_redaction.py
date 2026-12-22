"""Exports Langfuse spans without the content users submit."""

import base64
from collections.abc import Sequence
from importlib.metadata import version

from opentelemetry.exporter.otlp.proto.http import Compression
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export import SpanExporter, SpanExportResult
from opentelemetry.trace import Status

# An allowlist, so an attribute a new SDK version adds is dropped until someone reviews it.
_KEPT_ATTRIBUTES = frozenset(
    {
        "session.id",
        "langfuse.environment",
        "langfuse.release",
        "langfuse.version",
        "langfuse.trace.name",
        "langfuse.observation.type",
        "langfuse.observation.level",
        "langfuse.observation.model.name",
        "langfuse.observation.model.parameters",
        "langfuse.observation.usage_details",
        "langfuse.observation.cost_details",
        "langfuse.observation.completion_start_time",
        "langfuse.internal.as_root",
        "langfuse.internal.is_app_root",
    }
)
# Evaluation experiments run on our own datasets, and Langfuse scores them from their content.
_EXPERIMENT_ID = "langfuse.experiment.id"


def _redact(span: ReadableSpan) -> ReadableSpan:
    attributes = span.attributes or {}
    if _EXPERIMENT_ID in attributes:
        return span
    # Events, links and the status description are left out, since exception messages can quote the input.
    return ReadableSpan(
        name=span.name,
        context=span.context,
        parent=span.parent,
        resource=span.resource,
        attributes={k: v for k, v in attributes.items() if k in _KEPT_ATTRIBUTES},
        kind=span.kind,
        status=Status(span.status.status_code),
        start_time=span.start_time,
        end_time=span.end_time,
        instrumentation_scope=span.instrumentation_scope,
    )


class RedactingSpanExporter(SpanExporter):
    """Strips content from every span before handing it to the wrapped exporter."""

    def __init__(self, exporter: SpanExporter) -> None:
        self._exporter = exporter

    def export(self, spans: Sequence[ReadableSpan]) -> SpanExportResult:
        return self._exporter.export([_redact(span) for span in spans])

    def shutdown(self) -> None:
        self._exporter.shutdown()

    def force_flush(self, timeout_millis: int = 30_000) -> bool:
        return self._exporter.force_flush(timeout_millis)


def redacting_exporter(
    base_url: str, public_key: str, secret_key: str
) -> RedactingSpanExporter:
    """Build the exporter for Langfuse's OTLP endpoint that sends no content."""
    token = base64.b64encode(f"{public_key}:{secret_key}".encode()).decode("ascii")
    return RedactingSpanExporter(
        OTLPSpanExporter(
            endpoint=f"{base_url.rstrip('/')}/api/public/otel/v1/traces",
            headers={
                "Authorization": f"Basic {token}",
                "x-langfuse-public-key": public_key,
                "x-langfuse-ingestion-version": "4",
                "x-langfuse-sdk-name": "python",
                "x-langfuse-sdk-version": version("langfuse"),
            },
            # The SDK gives a custom exporter none of its own defaults.
            timeout=5,
            compression=Compression.Gzip,
        )
    )
