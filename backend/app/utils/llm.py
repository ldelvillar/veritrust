"""Factory of the agents' chat models for the configured provider."""

import logging
import random
import time
from typing import Any, Self

import httpx
from langchain_core.callbacks import CallbackManagerForLLMRun
from langchain_core.language_models import BaseChatModel
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_groq import ChatGroq
from langchain_mistralai import ChatMistralAI
from langchain_nvidia_ai_endpoints import ChatNVIDIA
from langchain_ollama import ChatOllama
from pydantic import SecretStr, model_validator

from app.core.config import get_settings
from app.utils.ollama import ensure_ollama_available
from app.utils.pacing import RequestPacer

logger = logging.getLogger(__name__)


class LLMConfigurationError(RuntimeError):
    """The configured LLM provider is not usable."""


class LLMUnavailableError(RuntimeError):
    """The provider still answered 429 or 5xx after every retry, so it is down or limiting us."""


# Prefix of each role's Ollama settings (model, num_ctx and num_predict).
OLLAMA_PREFIX_BY_ROLE = {
    "extractor": "ollama_extractor",
    "translator": "ollama_translator",
    "health_expert": "ollama_health_expert",
    "judge": "ollama_judge",
}

MISTRAL_MODEL_ATTR_BY_ROLE = {
    "extractor": "mistral_extractor_model",
    "translator": "mistral_translator_model",
    "health_expert": "mistral_health_expert_model",
    "judge": "mistral_judge_model",
}

MISTRAL_MAX_TOKENS_ATTR_BY_ROLE = {
    "extractor": "mistral_extractor_max_tokens",
    "translator": "mistral_max_tokens",
    "health_expert": "mistral_health_expert_max_tokens",
    "judge": "mistral_max_tokens",
}

MISTRAL_TIMEOUT_ATTR_BY_ROLE = {
    "extractor": "mistral_long_answer_timeout_seconds",
    "translator": "mistral_request_timeout_seconds",
    "health_expert": "mistral_long_answer_timeout_seconds",
    "judge": "mistral_request_timeout_seconds",
}

GROQ_MODEL_ATTR_BY_ROLE = {
    "extractor": "groq_extractor_model",
    "translator": "groq_translator_model",
    "health_expert": "groq_health_expert_model",
    "judge": "groq_judge_model",
}


GOOGLE_MODEL_ATTR_BY_ROLE = {
    "extractor": "google_extractor_model",
    "translator": "google_translator_model",
    "health_expert": "google_health_expert_model",
    "judge": "google_judge_model",
}


MISTRAL_RETRY_MAX_WAIT_SECONDS = 16


def _is_transient(exc: httpx.HTTPStatusError) -> bool:
    """Tell whether an HTTP error is transient, a rate limit or a server failure."""
    status = exc.response.status_code
    return status == 429 or status >= 500


# Mistral counts the requests of the whole organization, so every client of the process shares one pacer.
_mistral_pacer = RequestPacer()


class _RetryingChatMistralAI(ChatMistralAI):
    """ChatMistralAI that paces its sync requests under the organization's limit and also retries 429 and 5xx, since the library only retries network failures."""

    requests_per_second: float
    # Takes the next free slot instead of queueing behind the requests already waiting.
    urgent: bool = False

    @model_validator(mode="after")
    def pace_every_request(self) -> Self:
        """Make every request of the sync client wait for its slot, the library's own network retries included."""
        self.client.event_hooks["request"].append(self._wait_for_slot)
        return self

    def _wait_for_slot(self, request: httpx.Request) -> None:
        """Wait until the organization's per-second limit lets the request start."""
        _mistral_pacer.wait(self.requests_per_second, urgent=self.urgent)

    def completion_with_retry(
        self, run_manager: CallbackManagerForLLMRun | None = None, **kwargs: Any
    ) -> Any:
        """Call the API with exponential backoff and jitter on transient HTTP errors."""
        attempt = 0
        while True:
            try:
                return super().completion_with_retry(run_manager=run_manager, **kwargs)
            except httpx.HTTPStatusError as exc:
                if not _is_transient(exc):
                    raise
                if attempt == self.max_retries:
                    raise LLMUnavailableError(str(exc)) from exc
                # Jitter spreads the retries of the processes that share the organization's limit.
                wait = min(MISTRAL_RETRY_MAX_WAIT_SECONDS, 2**attempt) + random.random()
                attempt += 1
                logger.warning(
                    "Mistral respondió %s; reintento %d/%d en %.1f s",
                    exc.response.status_code,
                    attempt,
                    self.max_retries,
                    wait,
                )
                time.sleep(wait)


# Nemotron reasons by default, with far more latency and tokens for the same output.
NVIDIA_THINKING_OFF = {"chat_template_kwargs": {"enable_thinking": False}}

NVIDIA_MODEL_ATTR_BY_ROLE = {
    "extractor": "nvidia_extractor_model",
    "translator": "nvidia_translator_model",
    "health_expert": "nvidia_health_expert_model",
    "judge": "nvidia_judge_model",
}

MODEL_ATTR_BY_PROVIDER = {
    "ollama": {
        role: f"{prefix}_model" for role, prefix in OLLAMA_PREFIX_BY_ROLE.items()
    },
    "mistral": MISTRAL_MODEL_ATTR_BY_ROLE,
    "groq": GROQ_MODEL_ATTR_BY_ROLE,
    "google": GOOGLE_MODEL_ATTR_BY_ROLE,
    "nvidia": NVIDIA_MODEL_ATTR_BY_ROLE,
}


def _mistral_api_key() -> str:
    """Return the Mistral api_key or fail with an actionable message."""
    api_key = (get_settings().mistral_api_key or "").strip()
    if not api_key:
        raise LLMConfigurationError(
            "MISTRAL_API_KEY no está configurada y LLM_PROVIDER=mistral la exige."
        )
    return api_key


def _groq_api_key() -> str:
    """Return the Groq api_key or fail with an actionable message."""
    api_key = (get_settings().groq_api_key or "").strip()
    if not api_key:
        raise LLMConfigurationError(
            "GROQ_API_KEY no está configurada y LLM_PROVIDER=groq la exige."
        )
    return api_key


def _google_api_key() -> str:
    """Return the Google api_key or fail with an actionable message."""
    api_key = (get_settings().google_api_key or "").strip()
    if not api_key:
        raise LLMConfigurationError(
            "GOOGLE_API_KEY no está configurada y LLM_PROVIDER=google la exige."
        )
    return api_key


def _nvidia_api_key() -> str:
    """Return the NVIDIA api_key or fail with an actionable message."""
    api_key = (get_settings().nvidia_api_key or "").strip()
    if not api_key:
        raise LLMConfigurationError(
            "NVIDIA_API_KEY no está configurada y LLM_PROVIDER=nvidia la exige."
        )
    return api_key


def build_chat_model(
    role: str,
    model: str | None = None,
    *,
    timeout: int | None = None,
    max_retries: int | None = None,
) -> BaseChatModel:
    """Build the chat model of the given role for the configured provider, with an optional tighter timeout and retry count."""
    if role not in OLLAMA_PREFIX_BY_ROLE:
        raise LLMConfigurationError(f"Rol de LLM desconocido: {role}")

    settings = get_settings()
    provider = settings.llm_provider_name()
    # The caller's tighter limits, else the provider's own; NVIDIA and Ollama take no retry count.
    timeout_attr = (
        MISTRAL_TIMEOUT_ATTR_BY_ROLE[role]
        if provider == "mistral"
        else f"{provider}_request_timeout_seconds"
    )
    limit: int = timeout if timeout is not None else getattr(settings, timeout_attr, 0)
    retries: int = (
        max_retries
        if max_retries is not None
        else getattr(settings, f"{provider}_max_retries", 0)
    )

    def _model_for(attr_by_role: dict[str, str]) -> str:
        # The override allows rotating models without touching the role's configuration.
        return model or str(getattr(settings, attr_by_role[role]))

    # Every model is named after its role, so traces show the agent instead of the class.
    if provider == "mistral":
        return _RetryingChatMistralAI(
            model_name=_model_for(MISTRAL_MODEL_ATTR_BY_ROLE),
            name=role,
            temperature=0,
            api_key=SecretStr(_mistral_api_key()),
            max_tokens=getattr(settings, MISTRAL_MAX_TOKENS_ATTR_BY_ROLE[role]),
            timeout=limit,
            max_retries=retries,
            requests_per_second=settings.mistral_requests_per_second,
            # The report is one call that runs beside up to 12 quoting ones, so behind them it would end the Run later.
            urgent=role == "health_expert",
        )

    if provider == "groq":
        return ChatGroq(
            model=_model_for(GROQ_MODEL_ATTR_BY_ROLE),
            name=role,
            temperature=0,
            api_key=SecretStr(_groq_api_key()),
            max_tokens=settings.groq_max_tokens,
            timeout=limit,
            max_retries=retries,
        )

    if provider == "google":
        return ChatGoogleGenerativeAI(
            model=_model_for(GOOGLE_MODEL_ATTR_BY_ROLE),
            name=role,
            temperature=0,
            api_key=SecretStr(_google_api_key()),
            max_tokens=settings.google_max_tokens,
            request_timeout=limit,
            retries=retries,
        )

    if provider == "nvidia":
        return ChatNVIDIA(
            model=_model_for(NVIDIA_MODEL_ATTR_BY_ROLE),
            name=role,
            temperature=0,
            api_key=_nvidia_api_key(),
            max_completion_tokens=settings.nvidia_max_tokens,
            timeout=limit,
            model_kwargs=NVIDIA_THINKING_OFF,
        )

    if provider != "ollama":
        raise LLMConfigurationError(
            f"LLM_PROVIDER no reconocido: '{settings.llm_provider}'. "
            "Usa 'ollama', 'mistral', 'groq', 'google' o 'nvidia'."
        )

    prefix = OLLAMA_PREFIX_BY_ROLE[role]
    return ChatOllama(
        model=model or str(getattr(settings, f"{prefix}_model")),
        name=role,
        temperature=0,
        base_url=settings.ollama_base_url,
        num_ctx=getattr(settings, f"{prefix}_num_ctx"),
        num_predict=getattr(settings, f"{prefix}_num_predict"),
        client_kwargs={"timeout": limit},
    )


def configured_models() -> dict[str, str]:
    """Return the configured model for each role of the active provider."""
    settings = get_settings()
    attrs = MODEL_ATTR_BY_PROVIDER.get(settings.llm_provider_name())
    if attrs is None:
        raise LLMConfigurationError(
            f"LLM_PROVIDER no reconocido: '{settings.llm_provider}'."
        )
    models = {role: str(getattr(settings, attr)) for role, attr in attrs.items()}
    # With rotation, Groq's judge alternates between several models, so they are all recorded.
    if settings.llm_provider_name() == "groq" and settings.groq_judge_models():
        models["judge"] = ",".join(settings.groq_judge_models())
    return models


def ensure_llm_available() -> None:
    """Verify that the configured LLM provider can serve requests."""
    settings = get_settings()
    provider = settings.llm_provider_name()

    if provider == "mistral":
        _mistral_api_key()
        logger.info("Proveedor de LLM: Mistral (%s)", settings.mistral_extractor_model)
        return

    if provider == "groq":
        _groq_api_key()
        logger.info("Proveedor de LLM: Groq (%s)", settings.groq_extractor_model)
        return

    if provider == "google":
        _google_api_key()
        logger.info("Proveedor de LLM: Google (%s)", settings.google_extractor_model)
        return

    if provider == "nvidia":
        _nvidia_api_key()
        logger.info("Proveedor de LLM: NVIDIA (%s)", settings.nvidia_extractor_model)
        return

    ensure_ollama_available()
