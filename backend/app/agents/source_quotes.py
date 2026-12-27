"""Pick the sentence of each shown Source's abstract that states its main result, and translate it into Spanish."""

import logging
import re
from collections.abc import Sequence
from functools import lru_cache
from typing import Any

import groq
import httpx
import ollama
from langchain_core.exceptions import OutputParserException
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable
from langchain_core.runnables.config import ContextThreadPoolExecutor
from pydantic import BaseModel, Field, ValidationError

from app.agents.errors import PROVIDER_UNREACHABLE
from app.agents.numbered_answers import NumberedAnswers
from app.agents.relevance import next_judge_model
from app.agents.sanitize import neutralize_delimiters
from app.agents.state import AgentState
from app.core.claim import Claim, Evidence, Quote, source_records, with_quotes
from app.core.config import get_settings
from app.prompts.agents import Prompts, SourceQuotesPrompt
from app.utils.llm import build_chat_model
from app.utils.sentences import MARKUP, abstract_sentences

logger = logging.getLogger(__name__)


class SourceQuote(BaseModel):
    """Frase de una fuente y su traducción: la frase va antes para que la traducción salga solo de ella."""

    sentence: int = Field(
        description="Número de la frase del resumen con el resultado principal, o 0 si no recoge resultados."
    )
    quote_es: str = Field(
        description="Traducción fiel y completa de esa frase al español."
    )


# The numbered schema the prompt asks for, answered for one Source per call.
SOURCE_QUOTES = NumberedAnswers(
    name="SourceQuotes",
    field="source",
    answer=SourceQuote,
    description="Frase y traducción de la fuente {n}.",
)

# Abstracts with results; drug labels are trimmed section dumps whose cuts can fall mid-sentence.
_QUOTABLE = frozenset({"pubmed", "europepmc"})

# A quoted sentence short enough to read beside its translation and long enough to carry a result.
_MIN_QUOTE_WORDS = 5
_MAX_QUOTE_WORDS = 80

# Word counts a translation keeps to beside its sentence, so neither a summary nor an injected paragraph passes as one.
_MIN_TRANSLATION_RATIO = 0.6
_MAX_TRANSLATION_RATIO = 1.8

# What the model writes when an abstract reports no result: the prompt's "sin traducción", or a close variant.
_NO_TRANSLATION = frozenset(
    {
        "",
        "sin traducción",
        "sin traduccion",
        "sin hallazgo",
        "no translation",
        "no finding",
    }
)

# A link or an email, which no result sentence needs, anchored at a word's start so a long unspaced run scans once.
_LINK = re.compile(r"(?i:https?://|www\.)|(?<![\w.+-])[\w.+-]+@[\w-]+\.\w")

# A run of word characters, dots and hyphens, found in one linear scan, which a domain always sits in.
_DOTTED_RUN = re.compile(r"[\w.-]+")

# A dot joining a word to two or more letters, as in a domain of any case or script, while "2.ª" or "n.º" have one.
_DOMAIN_DOT = re.compile(r"[\w-]\.+[^\W\d_]{2,}")

# A Spanish ordinal such as "1.er" or "3.os", which a translation writes for "1st" or "3rd".
_ORDINAL = re.compile(r"\d+\.[^\W\d_]+")

# Spanish abbreviations a translation may write with a dot the English sentence lacks.
_SPANISH_DOTTED = frozenset({"ee.uu", "p.ej", "n.os"})

# Our own input marker, which the model's translation never needs, though a paper may write "P << .001".
_INPUT_MARKER = "<<"

# A whole number, decimals included, so "0.5" never vouches for a "5", and a bare ".001" read as "0.001".
_NUMBER = re.compile(r"(?<!\d)[.,]?\d+(?:[.,]\d+)*")

# An English thousands group, which a Spanish reader would take for a decimal if copied as written.
_THOUSANDS = re.compile(r"(?<![\d.,])\d{1,3}(?:,\d{3})+(?:\.\d+)?(?!\d|[.,]\d)")

# An English decimal with three places, such as "1.250", which a Spanish reader would take for a thousand if copied as written.
_THREE_PLACES = re.compile(r"(?<![\d.,])[1-9]\d*\.\d{3}(?!\d|[.,]\d)")

# The sentence number of the prompt, which a model sometimes echoes before its translation.
_SENTENCE_MARKER = re.compile(r"^\[(\d+)\][.:)\-]?\s*")

# Quoting only adds display text, so a slow provider gets a short timeout and an overloaded one a single retry.
_TIMEOUT_SECONDS = 30
_MAX_RETRIES = 1


def _provider_failed(exc: Exception) -> bool:
    """Whether the provider was down, slow or overloaded, rather than refusing a request we got wrong."""
    if isinstance(exc, PROVIDER_UNREACHABLE):
        return True
    status: int | None = None
    if isinstance(exc, httpx.HTTPStatusError):
        status = exc.response.status_code
    elif isinstance(exc, (groq.APIStatusError, ollama.ResponseError)):
        status = exc.status_code
    # Ollama reports an error inside a stream that had already started, such as a crashed runner, as status -1.
    return status is not None and (status in (-1, 429) or status >= 500)


def _numbers(text: str) -> list[str]:
    """The numbers in ``text`` in order, with a decimal comma read as a point and a leading point given its zero."""
    numbers = [number.replace(",", ".") for number in _NUMBER.findall(text)]
    return [f"0{number}" if number.startswith(".") else number for number in numbers]


def quote_prompt(system: str, user: str) -> ChatPromptTemplate:
    """The quoting prompt, whose user message fences the Sources as untrusted input."""
    return ChatPromptTemplate.from_messages([("system", system), ("user", user)])


@lru_cache(maxsize=64)
def get_quote_chain(
    system: str, user: str, model: str | None = None
) -> Runnable[dict[str, Any], Any]:
    """Return the quoting chain for one Source, cached by prompt and model."""
    # The judge's model already reads these abstracts, so quoting uses it too.
    hosted = get_settings().llm_provider_name() != "ollama"
    # Self-hosted Ollama queues calls behind other analyses, so it keeps its own timeout.
    llm = build_chat_model(
        "judge",
        model,
        timeout=_TIMEOUT_SECONDS if hosted else None,
        max_retries=_MAX_RETRIES,
    )
    return quote_prompt(system, user) | llm.with_structured_output(
        SOURCE_QUOTES.schema(1)
    )


def _format(item: Evidence, sentences: Sequence[str]) -> str:
    """The Source's title and its abstract's numbered sentences for the prompt."""
    lines = [f"Fuente 1: {neutralize_delimiters(item.title).strip()}"]
    lines += [
        f"[{n}] {neutralize_delimiters(sentence)}"
        for n, sentence in enumerate(sentences, start=1)
    ]
    return "\n".join(lines)


def _dotted_words(text: str) -> set[str]:
    """The text's words joined by a dot to two or more letters, other than Spanish ordinals, folded for comparison."""
    words = {run.strip(".-").casefold() for run in _DOTTED_RUN.findall(text)}
    return {
        word
        for word in words
        if _DOMAIN_DOT.search(word) and not _ORDINAL.fullmatch(word)
    }


def _adds_address(quote_es: str, quote: str) -> bool:
    """Whether the translation holds a dotted word, such as a domain, or an "@" its sentence lacks."""
    if quote_es.count("@") > quote.count("@"):
        return True
    return bool(_dotted_words(quote_es) - _dotted_words(quote) - _SPANISH_DOTTED)


def _words(text: str) -> str:
    """The text's letters and digits alone, so a copy differing only in punctuation compares equal."""
    return re.sub(r"\W+", "", text).casefold()


def _shown_translation(quote_es: str, quote: str) -> str | None:
    """The translation as shown, or ``None`` when it is unfit to sit beside its sentence, which then shows alone."""
    ratio = len(quote_es.split()) / len(quote.split())
    if not _MIN_TRANSLATION_RATIO <= ratio <= _MAX_TRANSLATION_RATIO:
        return None
    if (
        _LINK.search(quote_es)
        or _adds_address(quote_es, quote)
        or _INPUT_MARKER in quote_es
        or MARKUP.search(quote_es)
    ):
        return None
    # A sentence already in Spanish, or one the model left untranslated, has no translation to show.
    if _words(quote_es) == _words(quote):
        return None
    # A figure added, dropped or moved means the translation no longer says what the sentence does.
    if _numbers(quote_es) != _numbers(quote):
        return None
    copied = _THOUSANDS.findall(quote) + _THREE_PLACES.findall(quote)
    if any(
        re.search(rf"(?<![\d.,]){re.escape(number)}(?!\d|[.,]\d)", quote_es)
        for number in copied
    ):
        return None
    return quote_es


def verified_quote(answer: SourceQuote, sentences: Sequence[str]) -> Quote | None:
    """The chosen sentence as a Quote, with its translation only when that passes too, or ``None`` when the sentence is unfit or the answer does not back it."""
    if not 1 <= answer.sentence <= len(sentences):
        return None
    quote = sentences[answer.sentence - 1]
    quote_es = " ".join(answer.quote_es.split())
    marker = _SENTENCE_MARKER.match(quote_es)
    if marker:
        # An echoed number other than the chosen one means the model translated another sentence.
        if marker.group(1).lstrip("0") != str(answer.sentence):
            return None
        quote_es = quote_es[marker.end() :]
    # The model saying the abstract has no result outweighs the sentence number it gave.
    if quote_es.lower().strip(" \"'«»“”.") in _NO_TRANSLATION:
        return None
    if not _MIN_QUOTE_WORDS <= len(quote.split()) <= _MAX_QUOTE_WORDS:
        return None
    # A tag the splitter does not know, or a planted link, would show in what reads as the paper's words.
    if MARKUP.search(quote) or _LINK.search(quote):
        return None
    return Quote(quote=quote, quote_es=_shown_translation(quote_es, quote))


def _quote_one(
    prompt: SourceQuotesPrompt, item: Evidence, sentences: Sequence[str]
) -> Quote | None:
    """Quote one Source, alone in its call so its translation can only come from its own abstract, or ``None`` if the provider fails or the answer is unusable."""
    # Built outside the try, so a configuration error still fails the Run.
    chain = get_quote_chain(prompt.text, prompt.user_message, next_judge_model())
    try:
        answer = chain.invoke({"sources": _format(item, sentences), "count": 1})
    except (ValidationError, OutputParserException):
        answer = None
    except Exception as exc:
        if not _provider_failed(exc):
            raise
        # Quotes are only shown, and the Stances are already settled, so a provider failure is not worth the Run.
        logger.warning(
            "[Citas] Proveedor caído; la fuente queda sin cita", exc_info=True
        )
        return None
    # Structured output gives None when the model answers in prose or its tool call is malformed.
    if answer is None:
        logger.warning("[Citas] Respuesta inservible; la fuente queda sin cita")
        return None
    [written] = SOURCE_QUOTES.in_order(answer, 1)
    return verified_quote(written, sentences)


def quote_sources(prompt: SourceQuotesPrompt, claims: Sequence[Claim]) -> list[Claim]:
    """Quote each distinct Source the judge kept for a claim once, in parallel, and attach its Quote to every claim citing it."""
    # An unjudged claim still holds every raw result, including ones the judge would have dropped as unrelated.
    quotable: dict[str, tuple[Evidence, list[str]]] = {}
    for claim in claims:
        if claim.outcome != "judged":
            continue
        for item in claim.evidence:
            if (
                item.database in _QUOTABLE
                and item.abstract
                and item.url not in quotable
            ):
                quotable[item.url] = (item, abstract_sentences(item.abstract))
    pending = list(quotable.values())
    if not pending:
        return list(claims)
    with ContextThreadPoolExecutor(max_workers=len(pending)) as pool:
        answers = list(pool.map(lambda source: _quote_one(prompt, *source), pending))
    quotes = {item.url: quote for (item, _), quote in zip(pending, answers) if quote}
    return [with_quotes(claim, quotes) for claim in claims]


def source_quotes(state: AgentState, prompts: Prompts) -> AgentState:
    """Quote the Sources the report shows, beside the Health Expert since it never reads the Quotes."""
    shown = quote_sources(prompts.source_quotes, state.get("shown_claims", []))
    return {"sources": source_records(shown)}
