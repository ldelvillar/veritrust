"""Data schemas for the user's analysis History."""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from app.core.claim import Database, Stance, StudyType
from app.core.verdict import (
    ConfidenceLevel,
    VerdictKind,
    confidence_level_of,
    credibility_of,
    kind_of,
)
from app.schemas.analysis import (
    AnalysisOrigin,
    AnalysisStage,
    AnalysisStatus,
    SourceType,
)
from app.schemas.errors import ErrorCode
from app.schemas.feedback import AnalysisFeedback


class ClaimItem(BaseModel):
    """Veredicto de una afirmación concreta dentro de un análisis."""

    text: str
    excerpt: Optional[str] = Field(
        description="Fragmento literal del texto analizado que expresa la afirmación; null si no se localizó."
    )
    label: str
    confidence: float
    why: Optional[str] = Field(
        default=None,
        description="Por qué la afirmación recibe su veredicto, según las fuentes; null si no hay informe.",
    )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def verdict(self) -> VerdictKind:
        """Bucket del veredicto (`real`/`fake`/`mixed`/`uncertain`) derivado de la etiqueta."""
        return kind_of(self.label)


class SummaryPoint(BaseModel):
    """Punto del resumen del informe con las fuentes que lo respaldan."""

    text: str
    sources: List[int] = Field(
        description="Posiciones (desde 0) en `sources` de las fuentes que cita el punto."
    )


class StatementStance(BaseModel):
    """Afirmación enlazada a una fuente y la postura de la fuente sobre ella."""

    claim_index: int
    text: str
    stance: Optional[Stance] = None


class SourceItem(BaseModel):
    """Fuente de literatura biomédica recuperada para fundamentar el análisis."""

    title: str
    url: str
    database: Database = Field(description="Búsqueda en la que se encontró la fuente.")
    source: Optional[str] = None
    year: Optional[str] = None
    study_type: Optional[StudyType] = Field(
        default=None,
        description="Tipo de publicación según su base de datos, o 'animal' o 'in_vitro' si solo estudió animales o muestras de laboratorio; null si no se sabe.",
    )
    quote: Optional[str] = Field(
        description="Frase del resumen de la fuente con su resultado principal, en su idioma; null si no hay."
    )
    quote_es: Optional[str] = Field(
        description="Traducción automática al español de `quote`; null cuando no hay cita o no hay traducción.",
    )
    statements: Optional[List[StatementStance]] = None


class HistoryListItem(BaseModel):
    """Fila del listado de historial: lo que pinta la tabla, sin el cuerpo del informe."""

    # Enums validate the contract but are stored as str.
    model_config = ConfigDict(use_enum_values=True)

    analysis_id: str
    source_type: SourceType
    origin: AnalysisOrigin = "web"
    input_text: Optional[str] = None
    input_url: Optional[str] = None
    title: Optional[str] = None
    label: Optional[str] = None
    confidence: Optional[float] = None
    evidence_coverage: Optional[float] = None
    status: AnalysisStatus = "done"
    error_code: Optional[ErrorCode] = None
    created_at: str
    file_filename: Optional[str] = None
    share_token: Optional[str] = None
    stage: Optional[AnalysisStage] = None
    pinned: bool = False

    @computed_field  # type: ignore[prop-decorator]
    @property
    def verdict(self) -> VerdictKind:
        """Bucket del veredicto (`real`/`fake`/`mixed`/`uncertain`) derivado de la etiqueta."""
        return kind_of(self.label)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def credibility(self) -> Optional[int]:
        """Credibilidad [0, 100] derivada del veredicto y la confianza."""
        return credibility_of(self.verdict, self.confidence)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def confidence_level(self) -> Optional[ConfidenceLevel]:
        """Tramo de la confianza del veredicto (`high`/`medium`/`low`) para su etiqueta."""
        return confidence_level_of(self.confidence)


class HistoryExportItem(HistoryListItem):
    """CSV row, like the list one but with the full ``input_text`` and the end instant."""

    completed_at: Optional[str] = None


class AnalysisHistoryItem(HistoryListItem):
    """Modelo de datos para un ítem del historial de análisis, con el informe completo."""

    user_id: str
    explanation: Optional[str] = None
    # The Health Expert's band headline; None when it gave no usable one, and the page shows the Verdict's generic one.
    headline: Optional[str]
    summary: Optional[List[SummaryPoint]] = None
    completed_at: Optional[str] = None
    claims: Optional[List[ClaimItem]] = None
    sources: Optional[List[SourceItem]] = None
    # Literature sources that answered the Run's searches, with or without results; None until it is done.
    searched_databases: Optional[List[Database]]
    feedback: Optional[AnalysisFeedback] = None


class PublicAnalysisReport(BaseModel):
    """Vista pública de solo lectura de un informe compartido; sin datos de identidad."""

    # Enums validate the contract but are stored as str.
    model_config = ConfigDict(use_enum_values=True)

    source_type: SourceType
    input_text: Optional[str] = None
    input_url: Optional[str] = None
    title: str
    label: Optional[str] = None
    confidence: Optional[float] = None
    evidence_coverage: Optional[float] = None
    explanation: Optional[str] = None
    # The Health Expert's band headline; None when it gave no usable one, and the page shows the Verdict's generic one.
    headline: Optional[str]
    summary: Optional[List[SummaryPoint]] = None
    status: AnalysisStatus = "done"
    created_at: str
    completed_at: Optional[str] = None
    file_filename: Optional[str] = None
    claims: Optional[List[ClaimItem]] = None
    sources: Optional[List[SourceItem]] = None
    # Literature sources that answered the Run's searches, with or without results; None until it is done.
    searched_databases: Optional[List[Database]]

    @computed_field  # type: ignore[prop-decorator]
    @property
    def verdict(self) -> VerdictKind:
        """Bucket del veredicto (`real`/`fake`/`mixed`/`uncertain`) derivado de la etiqueta."""
        return kind_of(self.label)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def credibility(self) -> Optional[int]:
        """Credibilidad [0, 100] derivada del veredicto y la confianza."""
        return credibility_of(self.verdict, self.confidence)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def confidence_level(self) -> Optional[ConfidenceLevel]:
        """Tramo de la confianza del veredicto (`high`/`medium`/`low`) para su etiqueta."""
        return confidence_level_of(self.confidence)


class HistoryQuery(BaseModel):
    """Search, filters and sort the user queries their History with."""

    model_config = ConfigDict(frozen=True)

    search: Optional[str] = Field(default=None, max_length=200)
    source_type: Literal["all", "text", "file", "url"] = "all"
    verdict: Literal["all", VerdictKind] = "all"
    status: Literal["all", AnalysisStatus] = "all"
    date_range: Literal["all", "7d", "30d", "90d"] = "all"
    pinned: Literal["all", "pinned", "unpinned"] = "all"
    sort: Literal["recent", "oldest", "credibility_high", "credibility_low"] = "recent"

    @field_validator("search")
    @classmethod
    def _trim_search(cls, value: Optional[str]) -> Optional[str]:
        """Trim the search and treat a blank one as absent."""
        return (value or "").strip() or None


class PendingAnalysesSummary(BaseModel):
    """Análisis en curso del usuario, que el menú sigue para refrescar sus listas."""

    count: int
    newest_analysis_id: Optional[str] = None


class HistoryVerdictCounts(BaseModel):
    """Conteos globales por veredicto del historial filtrado, para las tarjetas."""

    total: int
    real: int
    fake: int
    mixed: int
    uncertain: int


class HistoryResponse(BaseModel):
    """Modelo de datos para la respuesta del endpoint de historial de análisis."""

    status: str
    items: List[HistoryListItem]
    count: int
    page: int
    page_size: int
    verdict_counts: HistoryVerdictCounts


class DeleteAllResponse(BaseModel):
    """Respuesta al eliminar todo el historial de análisis del usuario."""

    status: str
    deleted_count: int
