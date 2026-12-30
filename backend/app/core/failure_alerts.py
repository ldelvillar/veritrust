"""Alerts to the operator when Runs fail because of our services and not of what the user sent."""

import asyncio
import logging
from collections.abc import Awaitable, Callable

import psycopg
from arq.connections import ArqRedis

from app.schemas.errors import ErrorCode

logger = logging.getLogger(__name__)

# A lone failure can be a passing glitch, so only a run of them is worth an email.
FAILURES_BEFORE_ALERT = 3
# While the same problem goes on, it is repeated once a day.
REPEAT_AFTER_SECONDS = 24 * 60 * 60
# Shortest time between two emails about the same kind of problem, even if analyses finish in between.
MIN_GAP_SECONDS = 60 * 60
_SEND_EVERY_SECONDS = 15
# Longer than any send, and the wait before trying again an undelivered alert.
_CLAIM_SECONDS = 5 * 60

# Failures of our services, as opposed to a page or file we cannot read or a text without claims.
_SERVICE_FAILURES = frozenset(
    {ErrorCode.CONNECTION, ErrorCode.INTERNAL, ErrorCode.SERVICE_UNAVAILABLE}
)

_STREAK_KEY = "failure_alerts:streak"
_REFUSED_SAVES_KEY = "failure_alerts:refused_saves"
_KEY_REJECTED = "key_rejected"
_NO_CREDIT = "no_credit"
_STREAK = "streak"
_DATABASE = "database"
_REJECTION_BY_STATUS = {401: _KEY_REJECTED, 402: _NO_CREDIT, 403: _KEY_REJECTED}

_MESSAGES = {
    _KEY_REJECTED: (
        "El proveedor de LLM rechaza la clave",
        "El proveedor de LLM ha rechazado nuestra clave de API, así que los análisis fallan. "
        "Comprueba que la clave de backend/.env sigue activa.",
    ),
    _NO_CREDIT: (
        "El proveedor de LLM no tiene saldo",
        "El proveedor de LLM ha rechazado una petición por falta de pago, así que los análisis fallan. "
        "Revisa el saldo y el límite de gasto de la cuenta.",
    ),
    _STREAK: (
        "Los análisis están fallando",
        "Han fallado {failures} análisis seguidos por un problema de nuestros servicios. "
        "Revisa los logs del worker.",
    ),
    _DATABASE: (
        "La base de datos no guarda los análisis",
        "Postgres ha rechazado {failures} escrituras seguidas, así que los análisis no se pueden abrir o cerrar. "
        "Revisa el espacio en disco y los logs de postgres.",
    ),
}

SendAlert = Callable[[str, str], Awaitable[bool]]


def _sent_key(kind: str) -> str:
    """Key that remembers the alert of this kind was already sent."""
    return f"failure_alerts:sent:{kind}"


def _due_key(kind: str) -> str:
    """Key that holds the body of the alert of this kind until it is sent."""
    return f"failure_alerts:due:{kind}"


def _claim_key(kind: str) -> str:
    """Key that keeps the alert of this kind from being sent twice at once or tried again too soon."""
    return f"failure_alerts:claim:{kind}"


def _http_status(cause: BaseException | None) -> int | None:
    """Return the HTTP status that started the chain of errors, if any did."""
    while cause is not None:
        status = getattr(getattr(cause, "response", None), "status_code", None)
        if isinstance(status, int):
            return status
        cause = cause.__cause__
    return None


class FailureAlerts:
    """Count the Runs that fail in a row and email the operator once per problem."""

    def __init__(self, redis: ArqRedis, send: SendAlert) -> None:
        self._redis = redis
        self._send = send

    async def run_succeeded(self) -> None:
        """Forget the failures so far and their unsent alert, so the next problem alerts again without waiting a day."""
        # A rejected request stays due, since a Run that was past its last call says nothing about it.
        await self._redis.delete(
            _STREAK_KEY, _due_key(_STREAK), _REFUSED_SAVES_KEY, _due_key(_DATABASE)
        )
        for kind in _MESSAGES:
            # Shortened rather than deleted, so a problem that comes and goes cannot flood the inbox.
            await self._redis.expire(_sent_key(kind), MIN_GAP_SECONDS, lt=True)

    async def runs_failed(
        self, code: ErrorCode, *, cause: BaseException | None = None, count: int = 1
    ) -> None:
        """Count ``count`` more failures and leave an alert due on a rejected request, or after several in a row."""
        # Closing the Analysis as failed was itself an accepted write.
        await self._redis.delete(_REFUSED_SAVES_KEY, _due_key(_DATABASE))
        if code not in _SERVICE_FAILURES:
            return
        failures = await self._redis.incrby(_STREAK_KEY, count)
        status = _http_status(cause)
        kind = _REJECTION_BY_STATUS.get(status) if status else None
        if kind is None:
            if failures < FAILURES_BEFORE_ALERT:
                return
            kind = _STREAK
        await self._leave_due(
            kind, failures, code.value + (f", HTTP {status}" if status else "")
        )

    async def save_refused(self, cause: BaseException) -> None:
        """Count a write of an Analysis the database refused and leave an alert due after several in a row."""
        error = cause.__cause__ or cause
        # A value Postgres cannot store, such as a NUL, comes from what the user sent.
        if isinstance(error, psycopg.DataError):
            return
        failures = await self._redis.incr(_REFUSED_SAVES_KEY)
        if failures >= FAILURES_BEFORE_ALERT:
            await self._leave_due(_DATABASE, failures, type(error).__name__)

    async def _leave_due(self, kind: str, failures: int, last_error: str) -> None:
        """Leave the alert of this kind to be sent, unless it already was."""
        if await self._redis.exists(_sent_key(kind)):
            return
        _, body = _MESSAGES[kind]
        await self._redis.set(
            _due_key(kind),
            f"{body.format(failures=failures)} Último error: {last_error}.",
        )

    async def send_due(self) -> None:
        """Email the alerts that are due and keep the undelivered ones for the next time."""
        for kind, (subject, _) in _MESSAGES.items():
            body = await self._redis.get(_due_key(kind))
            if body is None or await self._redis.exists(_sent_key(kind)):
                continue
            # A short claim, so a send that fails or is cut halfway is tried again once it expires.
            claimed = await self._redis.set(
                _claim_key(kind), 1, nx=True, ex=_CLAIM_SECONDS
            )
            if claimed and await self._send(subject, body.decode()):
                await self._redis.set(_sent_key(kind), 1, ex=REPEAT_AFTER_SECONDS)
                await self._redis.delete(_due_key(kind))

    async def keep_sending(self) -> None:
        """Send the due alerts every few seconds until cancelled, outside the job queue so neither waits for the other."""
        while True:
            await asyncio.sleep(_SEND_EVERY_SECONDS)
            try:
                await self.send_due()
            except Exception:
                logger.exception("No se pudieron enviar las alertas de fallos")
