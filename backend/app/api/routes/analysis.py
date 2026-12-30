"""Endpoints for analyses."""

from collections.abc import Awaitable
from datetime import datetime
from pathlib import Path
from typing import Protocol, TypeVar
from urllib.parse import quote

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Response,
    UploadFile,
)

from app.api.dependencies.analysis_intake import analysis_intake, web_submitter
from app.api.dependencies.get_current_user import get_current_user
from app.api.dependencies.plan import current_plan, history_window, require
from app.api.dependencies.valid_analysis_id import valid_analysis_id
from app.core.analysis_lifecycle import AnalysisIntake, Submitter
from app.core.errors import make_error_detail
from app.core.plans import PlanLimits
from app.db.feedback import create_analysis_feedback, get_analysis_feedback
from app.db.history import (
    clear_analysis_share_token,
    delete_user_analysis,
    find_previous_analysis,
    get_analysis_file,
    get_user_analysis_by_id,
    get_user_analysis_status,
    set_analysis_pinned,
    set_analysis_share_token,
)
from app.db.pool import DatabaseError
from app.schemas.analysis import (
    AnalysisRequest,
    AnalysisResponse,
    AnalysisStatusResponse,
    PreviousAnalysisResponse,
    ShareResponse,
)
from app.schemas.errors import ErrorCode, ErrorResponse
from app.schemas.feedback import FeedbackRequest, FeedbackResponse
from app.schemas.history import AnalysisHistoryItem

router = APIRouter()


_T = TypeVar("_T")
_T_co = TypeVar("_T_co", covariant=True)


class _OwnedLookup(Protocol[_T_co]):
    """A lookup of one of the user's own analyses, returning None when it does not exist."""

    def __call__(
        self, *, user_id: str, analysis_id: str, visible_since: datetime | None
    ) -> Awaitable[_T_co | None]: ...


async def _owned_analysis(
    read: _OwnedLookup[_T],
    user_id: str,
    analysis_id: str,
    visible_since: datetime | None,
) -> _T:
    """Read an own Analysis through ``read``, answering 500 when the database fails and 404 when it does not exist."""
    try:
        found = await read(
            user_id=user_id, analysis_id=analysis_id, visible_since=visible_since
        )
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.ANALYSIS_FETCH_FAILED),
        ) from e

    if found is None:
        raise HTTPException(
            status_code=404,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_FOUND),
        )
    return found


_POST_ERROR_RESPONSES: dict[int | str, dict] = {
    401: {"model": ErrorResponse},
    402: {"model": ErrorResponse},
    413: {"model": ErrorResponse},
    429: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
    503: {"model": ErrorResponse},
}

_POST_FILE_ERROR_RESPONSES: dict[int | str, dict] = {
    401: {"model": ErrorResponse},
    402: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    413: {"model": ErrorResponse},
    415: {"model": ErrorResponse},
    429: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
    503: {"model": ErrorResponse},
}

_PREVIOUS_ERROR_RESPONSES: dict[int | str, dict] = {
    401: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_GET_FILE_ERROR_RESPONSES: dict[int | str, dict] = {
    200: {
        "content": {"application/octet-stream": {}},
        "description": "Archivo original.",
    },
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_GET_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_DELETE_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_RETRY_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    402: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    429: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
    503: {"model": ErrorResponse},
}

_FEEDBACK_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_SHARE_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_UNSHARE_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}

_PIN_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse},
    401: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    500: {"model": ErrorResponse},
}


@router.post(
    "",
    response_model=AnalysisResponse,
    responses=_POST_ERROR_RESPONSES,
)
async def analyze_news(
    body: AnalysisRequest,
    submitter: Submitter = Depends(web_submitter),
    intake: AnalysisIntake = Depends(analysis_intake),
):
    """Encola el análisis de una noticia y devuelve su id en estado ``pending``."""
    analysis_id = await intake.submit(submitter, body)
    return {"status": "pending", "analysis_id": analysis_id}


@router.post(
    "/previous",
    response_model=PreviousAnalysisResponse,
    responses=_PREVIOUS_ERROR_RESPONSES,
)
async def previous_analysis(
    body: AnalysisRequest,
    user: dict = Depends(get_current_user),
    limits: PlanLimits = Depends(current_plan),
    visible_since: datetime | None = Depends(history_window),
):
    """Busca un análisis propio del mismo texto o enlace, sin crear ninguno."""
    try:
        previous = await find_previous_analysis(
            user_id=user["sub"],
            request=body,
            max_input_chars=limits.max_input_chars,
            visible_since=visible_since,
        )
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.ANALYSIS_FETCH_FAILED),
        ) from e
    return {"previous": previous}


@router.post(
    "/{analysis_id}/share",
    response_model=ShareResponse,
    responses=_SHARE_ERROR_RESPONSES,
    dependencies=[Depends(require("share"))],
)
async def share_analysis(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    visible_since: datetime | None = Depends(history_window),
):
    """Activa el enlace público de un análisis ``done`` propio y devuelve su token."""
    user_id = user["sub"]

    record = await _owned_analysis(
        get_user_analysis_by_id, user_id, analysis_id, visible_since
    )

    # Only a finished report is shared, since pending and failed have no result.
    if record.status != "done":
        raise HTTPException(
            status_code=409,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_SHAREABLE),
        )

    try:
        token = await set_analysis_share_token(user_id=user_id, analysis_id=analysis_id)
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.SHARE_FAILED),
        ) from e

    if token is None:
        # Lost the race because the status changed between the read and the update.
        raise HTTPException(
            status_code=409,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_SHAREABLE),
        )

    return {"status": "shared", "share_token": token}


@router.delete(
    "/{analysis_id}/share",
    response_model=AnalysisResponse,
    responses=_UNSHARE_ERROR_RESPONSES,
)
async def unshare_analysis(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
):
    """Desactiva el enlace público de un análisis propio."""
    user_id = user["sub"]

    try:
        cleared = await clear_analysis_share_token(
            user_id=user_id, analysis_id=analysis_id
        )
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.SHARE_FAILED),
        ) from e

    if not cleared:
        raise HTTPException(
            status_code=404,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_FOUND),
        )

    return {"status": "unshared", "analysis_id": analysis_id}


async def _set_pinned(user_id: str, analysis_id: str, pinned: bool) -> None:
    """Pin or unpin an own Analysis, answering 404 when it does not exist."""
    try:
        found = await set_analysis_pinned(
            user_id=user_id, analysis_id=analysis_id, pinned=pinned
        )
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.PIN_FAILED),
        ) from e

    if not found:
        raise HTTPException(
            status_code=404,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_FOUND),
        )


@router.put(
    "/{analysis_id}/pin",
    response_model=AnalysisResponse,
    responses=_PIN_ERROR_RESPONSES,
)
async def pin_analysis(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
):
    """Fija un análisis propio en el menú."""
    await _set_pinned(user["sub"], analysis_id, True)
    return {"status": "pinned", "analysis_id": analysis_id}


@router.delete(
    "/{analysis_id}/pin",
    response_model=AnalysisResponse,
    responses=_PIN_ERROR_RESPONSES,
)
async def unpin_analysis(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
):
    """Desfija un análisis propio del menú."""
    await _set_pinned(user["sub"], analysis_id, False)
    return {"status": "unpinned", "analysis_id": analysis_id}


@router.post(
    "/file",
    response_model=AnalysisResponse,
    responses=_POST_FILE_ERROR_RESPONSES,
)
async def analyze_file(
    file: UploadFile = File(...),
    submitter: Submitter = Depends(web_submitter),
    intake: AnalysisIntake = Depends(analysis_intake),
):
    """Sube un archivo (PDF/TXT/MD), guarda el binario y encola su análisis ``pending``."""
    analysis_id = await intake.submit_file(submitter, file)
    return {"status": "pending", "analysis_id": analysis_id}


@router.get(
    "/{analysis_id}",
    response_model=AnalysisHistoryItem,
    responses=_GET_ERROR_RESPONSES,
)
async def get_analysis_detail(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    visible_since: datetime | None = Depends(history_window),
):
    """Endpoint para obtener un análisis específico del usuario autenticado."""
    user_id = user["sub"]

    record = await _owned_analysis(
        get_user_analysis_by_id, user_id, analysis_id, visible_since
    )

    # Only a finished report can have feedback, so the pending poll skips the query.
    feedback = None
    if record.status == "done":
        try:
            feedback = await get_analysis_feedback(
                user_id=user_id, analysis_id=analysis_id
            )
        except DatabaseError as e:
            raise HTTPException(
                status_code=500,
                detail=make_error_detail(ErrorCode.ANALYSIS_FETCH_FAILED),
            ) from e

    return record.model_copy(update={"feedback": feedback})


@router.get(
    "/{analysis_id}/status",
    response_model=AnalysisStatusResponse,
    responses=_GET_ERROR_RESPONSES,
)
async def get_analysis_status(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    visible_since: datetime | None = Depends(history_window),
):
    """Endpoint ligero que devuelve solo el estado y la etapa para el sondeo del detalle."""
    return await _owned_analysis(
        get_user_analysis_status, user["sub"], analysis_id, visible_since
    )


_FILE_MEDIA_TYPES = {
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
}


def _content_disposition_inline(filename: str) -> str:
    """Build a safe inline Content-Disposition (RFC 6266) for non-ASCII names."""
    # Headers are latin-1, so the filename= fallback is plain ASCII while filename* carries the real name.
    ascii_fallback = (
        "".join(c for c in filename if 32 <= ord(c) < 127 and c not in '"\\')
        or "documento"
    )
    # surrogatepass avoids a UnicodeEncodeError when the name carries lone surrogates.
    encoded = quote(filename, safe="", errors="surrogatepass")
    return f"inline; filename=\"{ascii_fallback}\"; filename*=UTF-8''{encoded}"


@router.get("/{analysis_id}/file", responses=_GET_FILE_ERROR_RESPONSES)
async def get_analysis_file_content(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    visible_since: datetime | None = Depends(history_window),
):
    """Devuelve el archivo original de un análisis para mostrarlo en el informe."""
    user_id = user["sub"]

    data, filename = await _owned_analysis(
        get_analysis_file, user_id, analysis_id, visible_since
    )
    safe_name = filename or "documento"
    media_type = _FILE_MEDIA_TYPES.get(
        Path(safe_name).suffix.lower(), "application/octet-stream"
    )
    return Response(
        content=data,
        media_type=media_type,
        headers={"Content-Disposition": _content_disposition_inline(safe_name)},
    )


@router.delete(
    "/{analysis_id}",
    response_model=AnalysisResponse,
    responses=_DELETE_ERROR_RESPONSES,
)
async def delete_analysis_detail(
    user=Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    intake: AnalysisIntake = Depends(analysis_intake),
):
    """Elimina un análisis del usuario autenticado y aborta su Run si sigue en curso."""
    user_id = user["sub"]

    try:
        status = await delete_user_analysis(user_id=user_id, analysis_id=analysis_id)
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.ANALYSIS_DELETE_FAILED),
        ) from e

    if status is None:
        raise HTTPException(
            status_code=404,
            detail=make_error_detail(ErrorCode.ANALYSIS_NOT_FOUND),
        )

    if status == "pending":
        await intake.cancel_runs([analysis_id])
    return {"status": "deleted", "analysis_id": analysis_id}


@router.post(
    "/{analysis_id}/retry",
    response_model=AnalysisResponse,
    responses=_RETRY_ERROR_RESPONSES,
)
async def retry_analysis(
    submitter: Submitter = Depends(web_submitter),
    analysis_id: str = Depends(valid_analysis_id),
    intake: AnalysisIntake = Depends(analysis_intake),
):
    """Reabre un análisis ``failed`` propio y lo reencola reutilizando su entrada."""
    await intake.retry(submitter, analysis_id)
    return {"status": "pending", "analysis_id": analysis_id}


@router.post(
    "/{analysis_id}/feedback",
    response_model=FeedbackResponse,
    responses=_FEEDBACK_ERROR_RESPONSES,
)
async def submit_analysis_feedback(
    body: FeedbackRequest,
    user: dict = Depends(get_current_user),
    analysis_id: str = Depends(valid_analysis_id),
    visible_since: datetime | None = Depends(history_window),
):
    """Guarda la valoración del veredicto de un análisis ``done`` propio."""
    user_id = user["sub"]

    record = await _owned_analysis(
        get_user_analysis_by_id, user_id, analysis_id, visible_since
    )

    # Only an existing Verdict gets feedback.
    if record.status != "done":
        raise HTTPException(
            status_code=409,
            detail=make_error_detail(ErrorCode.FEEDBACK_NOT_ALLOWED),
        )

    try:
        feedback = await create_analysis_feedback(
            user_id=user_id,
            analysis_id=analysis_id,
            is_correct=body.is_correct,
            suggested_verdict=body.suggested_verdict,
            comment=body.comment,
        )
    except DatabaseError as e:
        raise HTTPException(
            status_code=500,
            detail=make_error_detail(ErrorCode.FEEDBACK_SAVE_FAILED),
        ) from e

    if feedback is None:
        raise HTTPException(
            status_code=409,
            detail=make_error_detail(ErrorCode.FEEDBACK_ALREADY_SUBMITTED),
        )

    return {"status": "saved", "feedback": feedback}


@router.post(
    "/{analysis_id}/reanalyze",
    response_model=AnalysisResponse,
    responses=_RETRY_ERROR_RESPONSES,
)
async def reanalyze_analysis(
    submitter: Submitter = Depends(web_submitter),
    analysis_id: str = Depends(valid_analysis_id),
    intake: AnalysisIntake = Depends(analysis_intake),
):
    """Reabre un análisis ``done`` propio y lo reencola con la misma entrada."""
    await intake.reanalyze(submitter, analysis_id)
    return {"status": "pending", "analysis_id": analysis_id}
