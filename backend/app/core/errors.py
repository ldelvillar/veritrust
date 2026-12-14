"""Localised messages and the structured detail factory for API errors."""

from typing import Any

from app.schemas.errors import ErrorCode, ErrorDetail

_MESSAGES: dict[ErrorCode, str] = {
    ErrorCode.CONNECTION: (
        "Los servidores están en mantenimiento o no responden. "
        "Por favor, inténtalo de nuevo más tarde. Si el problema persiste, "
        "contacta al soporte técnico para que pueda escalar el problema."
    ),
    ErrorCode.INTERNAL: (
        "Ocurrió un error interno durante el análisis de la noticia. "
        "Por favor, inténtalo de nuevo más tarde. Si el problema persiste, "
        "contacta al soporte técnico para que pueda escalar el problema."
    ),
    ErrorCode.NO_MEDICAL_CLAIMS: (
        "No se detectaron afirmaciones medicas verificables en el texto."
    ),
    ErrorCode.ANALYSIS_SAVE_FAILED: (
        "No se pudo registrar el análisis. "
        "Por favor, inténtalo de nuevo en unos momentos."
    ),
    ErrorCode.SERVICE_UNAVAILABLE: (
        "El servicio de análisis no está disponible temporalmente."
    ),
    ErrorCode.URL_EXTRACTION: (
        "No se pudo extraer el contenido de la URL proporcionada."
    ),
    ErrorCode.INVALID_FILE: "El archivo no es válido. Sube un PDF, TXT o MD.",
    ErrorCode.FILE_TOO_LARGE: "El archivo supera el tamaño máximo permitido (10 MB).",
    ErrorCode.FILE_EXTRACTION: (
        "No se pudo extraer texto del archivo. Puede estar protegido, dañado, vacío o "
        "ser un documento escaneado sin texto seleccionable."
    ),
    ErrorCode.INVALID_ANALYSIS_ID: "El id de análisis no es válido.",
    ErrorCode.ANALYSIS_NOT_FOUND: "Análisis no encontrado.",
    ErrorCode.EVIDENCE_SEARCH_NOT_FOUND: "Búsqueda de evidencia no encontrada o caducada.",
    ErrorCode.ANALYSIS_FETCH_FAILED: "No se pudo recuperar el análisis.",
    ErrorCode.ANALYSIS_DELETE_FAILED: "No se pudo eliminar el análisis.",
    ErrorCode.ANALYSIS_NOT_RETRYABLE: (
        "Solo se pueden reintentar los análisis que han fallado."
    ),
    ErrorCode.ANALYSIS_RETRY_FAILED: "No se pudo reintentar el análisis.",
    ErrorCode.ANALYSIS_NOT_REANALYZABLE: (
        "Solo se pueden volver a analizar los análisis completados."
    ),
    ErrorCode.ANALYSIS_REANALYZE_FAILED: "No se pudo volver a analizar el análisis.",
    ErrorCode.FEEDBACK_NOT_ALLOWED: "Solo se puede valorar un análisis completado.",
    ErrorCode.FEEDBACK_ALREADY_SUBMITTED: "Ya has valorado este resultado.",
    ErrorCode.FEEDBACK_SAVE_FAILED: "No se pudo guardar la valoración.",
    ErrorCode.ANALYSIS_NOT_SHAREABLE: (
        "Solo se pueden compartir los análisis completados."
    ),
    ErrorCode.SHARE_FAILED: "No se pudo actualizar el enlace para compartir.",
    ErrorCode.PIN_FAILED: "No se pudo fijar o desfijar el análisis.",
    ErrorCode.SHARED_REPORT_NOT_FOUND: (
        "Este informe compartido no existe o ya no está disponible."
    ),
    ErrorCode.HISTORY_FETCH_FAILED: "No se pudo recuperar el historial de análisis.",
    ErrorCode.HISTORY_DELETE_FAILED: "No se pudo eliminar el historial de análisis.",
    ErrorCode.DASHBOARD_FETCH_FAILED: "No se pudo recuperar el dashboard.",
    ErrorCode.CONTACT_SEND_FAILED: (
        "No se pudo enviar tu mensaje. Por favor, inténtalo de nuevo en unos momentos."
    ),
    ErrorCode.PLAN_REQUIRED: "Esta función está disponible en el plan Pro.",
    ErrorCode.ALLOWANCE_EXHAUSTED: (
        "Has usado todos los análisis de este mes. "
        "Se renuevan el día 1 o puedes pasarte a Pro."
    ),
    ErrorCode.TEXT_TOO_LONG_FOR_PLAN: "El texto supera el máximo de tu plan.",
    ErrorCode.ALREADY_SUBSCRIBED: "Ya tienes el plan Pro.",
    ErrorCode.BILLING_ACCOUNT_NOT_FOUND: "Todavía no tienes una suscripción.",
    ErrorCode.BILLING_UNAVAILABLE: (
        "No se pudo conectar con el sistema de pagos. Inténtalo de nuevo."
    ),
    ErrorCode.BILLING_FETCH_FAILED: "No se pudo recuperar tu plan.",
    ErrorCode.INVALID_WEBHOOK: "La firma del webhook no es válida.",
    ErrorCode.VALIDATION: "Los datos enviados no son válidos.",
    ErrorCode.RATE_LIMIT: (
        "Has superado el límite de peticiones. Intenta de nuevo en un minuto."
    ),
    ErrorCode.UNAUTHENTICATED: "Falta la cabecera de autenticación.",
    ErrorCode.INVALID_TOKEN: "El token de autenticación no es válido.",
    ErrorCode.EXPIRED_TOKEN: "El token de autenticación ha expirado.",
    ErrorCode.AUTH_MISCONFIGURED: (
        "El proveedor de autenticación no está configurado correctamente. "
        "Si el problema persiste, contacta al soporte técnico."
    ),
}


def make_error_detail(code: ErrorCode, message: str | None = None) -> dict[str, Any]:
    """Build a structured, JSON-ready detail for HTTPException, using the code's canonical message unless one is passed."""
    return ErrorDetail(code=code, message=message or _MESSAGES[code]).model_dump(
        mode="json"
    )
