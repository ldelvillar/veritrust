"""Translator agent that turns the Spanish claims to investigate into clinical English in a single LLM call."""

import logging
import re
from collections.abc import Sequence
from dataclasses import replace
from functools import lru_cache
from typing import Any

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable

from app.agents.investigator import EVIDENCE_MAX_STATEMENTS
from app.agents.numbered_answers import NumberedAnswers
from app.agents.sanitize import neutralize_delimiters
from app.agents.state import ClaimsState
from app.core.claim import Claim
from app.prompts.agents import Prompts
from app.utils.llm import build_chat_model

logger = logging.getLogger(__name__)

# The input is numbered and the model sometimes returns the number glued to the translation.
_LEADING_NUMBER = re.compile(r"^\s*\d+\s*[.)-]\s+")


# One field per claim, so the translator cannot merge, drop or add translations.
TRANSLATIONS = NumberedAnswers(
    name="TranslatedStatements",
    field="translation",
    answer=str,
    description="Traducción al inglés clínico de la afirmación {n}.",
)


@lru_cache(maxsize=16)
def get_translator_chain(
    prompt_text: str, statements: int
) -> Runnable[dict[str, Any], Any]:
    """Return the translation chain for ``statements`` claims, cached by count."""
    llm = build_chat_model("translator")
    structured_llm = llm.with_structured_output(TRANSLATIONS.schema(statements))

    system_prompt = ChatPromptTemplate.from_messages(
        [
            ("system", prompt_text),
            (
                "user",
                "Afirmaciones a traducir (numeradas):\n"
                "<<USER_INPUT>>\n{statements}\n<<END>>",
            ),
        ]
    )
    return system_prompt | structured_llm


def _to_translate(claims: Sequence[Claim]) -> list[int]:
    """Positions of the claims whose translation is read, those the investigator may search and those without a query of their own."""
    queried = [p for p, claim in enumerate(claims) if claim.outcome == "unsearched"]
    # Past the cap a claim is never judged, while one without a query needs its translation to count as searchable.
    never_judged = set(queried[EVIDENCE_MAX_STATEMENTS:])
    return [p for p in range(len(claims)) if p not in never_judged]


def translator(state: ClaimsState, prompts: Prompts) -> ClaimsState:
    """Translate the Spanish claims something reads into clinical English in one LLM call, and return them all in order."""
    logger.info("[Traductor] Traduciendo afirmaciones al inglés")

    claims = state.get("claims", [])

    if not claims:
        return {"claims": []}

    positions = _to_translate(claims)
    numbered = "\n".join(
        f"{n}. {neutralize_delimiters(claims[position].text)}"
        for n, position in enumerate(positions, start=1)
    )

    translator_chain = get_translator_chain(prompts.translator.text, len(positions))
    result = translator_chain.invoke({"statements": numbered})

    translated = list(claims)
    answers = TRANSLATIONS.in_order(result, len(positions))
    for position, text_en in zip(positions, answers, strict=True):
        translated[position] = replace(
            claims[position], text_en=_LEADING_NUMBER.sub("", text_en).strip()
        )

    logger.info(
        "[Traductor] Traducción completada (%d de %d afirmaciones)",
        len(positions),
        len(claims),
    )

    return {"claims": translated}
