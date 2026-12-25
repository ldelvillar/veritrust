"""Extractor agent that pulls the medical claims out of a long text for the health expert to analyse."""

import logging
from functools import lru_cache
from typing import Any, List

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable
from pydantic import BaseModel, Field, field_validator, model_validator

from app.agents.state import ClaimsState
from app.core.claim import Claim, locate_excerpt
from app.prompts.agents import Prompts
from app.utils.llm import build_chat_model

logger = logging.getLogger(__name__)

# Same cap as the CHECK on analysis_history.title.
TITLE_MAX_CHARS = 120

# Opening and closing quotes the model may wrap a whole headline in.
_WRAPPING_QUOTES = {
    ('"', '"'),
    ("'", "'"),
    ("«", "»"),
    ("“", "”"),
    ("‘", "’"),
    ("„", "“"),
}


class ExtractedClaim(BaseModel):
    """Una afirmación extraída con todo lo que el modelo aporta para buscar su evidencia."""

    statement: str = Field(
        description=(
            "Afirmación médica, dietética o de salud del texto que requiere "
            "verificación científica, como oración corta y clara."
        )
    )
    excerpt: str = Field(
        description=(
            "Fragmento más corto del texto que expresa esta afirmación, copiado "
            "literalmente, sin reformular ni añadir comillas, o cadena vacía si no hay."
        )
    )

    @model_validator(mode="before")
    @classmethod
    def _missing_excerpt_is_blank(cls, data: Any) -> Any:
        """Read a null or missing excerpt as blank, so the Claim goes unmarked instead of failing the Run."""
        if isinstance(data, dict) and data.get("excerpt") is None:
            return {**data, "excerpt": ""}
        return data

    search_query: str = Field(
        description=(
            "Consulta de búsqueda en inglés para esta afirmación: sus conceptos "
            "centrales unidos por AND, cada uno entre paréntesis con sus sinónimos "
            "unidos por OR, sin comillas de ningún tipo. "
            "Ej.: (vitamin C OR ascorbic acid) AND (common cold)."
        )
    )
    drug_term: str = Field(
        description=(
            "Nombre del medicamento o principio activo que menciona esta afirmación "
            "(en español), también una familia de fármacos o una vitamina en dosis, "
            "o cadena vacía si no trata de ninguno. "
            "Ej.: 'ibuprofeno', 'antibióticos', ''."
        )
    )


class MedicalStatements(BaseModel):
    """Estructura de datos que devuelve el LLM."""

    # Before the claims: placed after them, Mistral nested it inside the claims list.
    title: str = Field(
        description=(
            "Titular breve en español (máximo 80 caracteres) que nombra el tema de "
            "salud del texto, sin juzgar su veracidad y sin comillas."
        )
    )
    claims: List[ExtractedClaim] = Field(
        description=(
            "Afirmaciones médicas, dietéticas o de salud extraídas del texto que "
            "requieren verificación científica."
        )
    )

    @field_validator("title", mode="before")
    @classmethod
    def _null_title_is_blank(cls, value: Any) -> Any:
        """Read a null headline as blank, so it takes the fallback instead of failing the Run."""
        return "" if value is None else value


def clean_title(raw: str | None) -> str | None:
    """Collapse the model's headline to one line of at most ``TITLE_MAX_CHARS``, or ``None`` if empty."""
    title = " ".join((raw or "").split())
    if len(title) >= 2 and (title[0], title[-1]) in _WRAPPING_QUOTES:
        title = title[1:-1].strip()
    if len(title) > TITLE_MAX_CHARS:
        cut = title[: TITLE_MAX_CHARS - 1]
        # Keep the last word when the cut falls right before a space.
        if title[TITLE_MAX_CHARS - 1] != " " and " " in cut:
            cut = cut.rsplit(" ", 1)[0]
        title = cut.rstrip(" ,.;:") + "…"
    return title or None


@lru_cache(maxsize=1)
def get_extractor_chain(prompt_text: str) -> Runnable[dict[str, Any], Any]:
    """Return the configured, cached extraction chain."""
    llm = build_chat_model("extractor")
    structured_llm = llm.with_structured_output(MedicalStatements)

    system_prompt = ChatPromptTemplate.from_messages(
        [
            ("system", prompt_text),
            ("user", "Texto a analizar:\n<<USER_INPUT>>\n{texto}\n<<END>>"),
        ]
    )
    return system_prompt | structured_llm


def extractor(state: ClaimsState, prompts: Prompts) -> ClaimsState:
    """Take the current state, run the extraction and return the updated state."""
    logger.info("[Extractor] Analizando el texto en busca de afirmaciones médicas")

    input_text = state.get("input_text", "")

    extractor_chain = get_extractor_chain(prompts.extractor.text)
    result = extractor_chain.invoke({"texto": input_text})

    claims = [
        Claim(
            index=index,
            text=item.statement,
            excerpt=locate_excerpt(input_text, item.excerpt),
            query=item.search_query,
            drug_term=item.drug_term.strip(),
        )
        for index, item in enumerate(result.claims)
    ]

    logger.info("[Extractor] Se extrajeron %d afirmaciones", len(claims))

    # A blank headline falls back to the first usable Claim, so a finished Analysis always has a title.
    title = clean_title(result.title) or next(
        (cleaned for claim in claims if (cleaned := clean_title(claim.text))), None
    )
    return {"claims": claims, "title": title}
