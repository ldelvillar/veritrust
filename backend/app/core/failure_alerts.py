"""Alerts to the operator when Runs fail because of our services and not of what the user sent."""

import logging
from collections.abc import Awaitable, Callable

from arq.connections import ArqRedis

from app.schemas.errors import ErrorCode

logger = logging.getLogger(__name__)

# A lone failure can be a passing glitch, so only a run of them is worth an email.
FAILURES_BEFORE_ALERT = 3
# While the same problem goes on, it is repeated once a day.
REPEAT_AFTER_SECONDS = 24 * 60 * 60

# Failures of our services, as opposed to a page or file we cannot read or a text without claims.
_SERVICE_FAILURES = frozenset(
    {ErrorCode.CONNECTION, ErrorCode.INTERNAL, ErrorCode.SERVICE_UNAVAILABLE}
)

_STREAK_KEY = "failure_alerts:streak"
_KEY_REJECTED = "key_rejected"
_NO_CREDIT = "no_credit"
_STREAK = "streak"
_REJECTION_BY_STATUS = {401: _KEY_REJECTED, 402: _NO_CREDIT, 403: _KEY_REJECTED}

_MESSAGES = {
    _KEY_REJECTED: (
        "El proveedor de LLM rechaza la clave",
        "El proveedor de LLM ha rechazado nuestra clave de API, así que ningún análisis puede terminar. "
        "Comprueba que la clave de backend/.env sigue activa.",
    ),
    _NO_CREDIT: (
        "El proveedor de LLM no tiene saldo",
        "El proveedor de LLM ha rechazado una petición por falta de pago, así que ningún análisis puede terminar. "
        "Revisa el saldo y el límite de gasto de la cuenta.",
    ),
    _STREAK: (
        "Los análisis están fallando",
        "Han fallado {failures} análisis seguidos por un problema de nuestros servicios. "
        "Revisa los logs del worker.",
    ),
}

SendAlert = Callable[[str, str], Awaitable[bool]]


def _sent_key(kind: str) -> str:
    """Key that remembers the alert of this kind was already sent."""
    return f"failure_alerts:sent:{kind}"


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
        """Forget the failures so far, so the next problem alerts again."""
        await self._redis.delete(_STREAK_KEY, *(_sent_key(kind) for kind in _MESSAGES))

    async def runs_failed(
        self, code: ErrorCode, *, cause: BaseException | None = None, count: int = 1
    ) -> None:
        """Count ``count`` more failures and alert at once on a rejected request, or after several in a row."""
        if code not in _SERVICE_FAILURES:
            return
        failures = await self._redis.incrby(_STREAK_KEY, count)
        status = _http_status(cause)
        kind = _REJECTION_BY_STATUS.get(status) if status else None
        if kind is None:
            if failures < FAILURES_BEFORE_ALERT:
                return
            kind = _STREAK

        key = _sent_key(kind)
        if not await self._redis.set(key, 1, nx=True, ex=REPEAT_AFTER_SECONDS):
            return
        subject, body = _MESSAGES[kind]
        detail = f"Último error: {code.value}" + (f", HTTP {status}" if status else "")
        if not await self._send(subject, f"{body.format(failures=failures)} {detail}."):
            # Not delivered, so the next failure tries again.
            await self._redis.delete(key)
            logger.warning("No se pudo enviar la alerta '%s'", subject)
