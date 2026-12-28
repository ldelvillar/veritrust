"""Unit tests for the agents' chat model factory."""

import threading

import httpx
import pytest
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_groq import ChatGroq
from langchain_mistralai import ChatMistralAI
from langchain_nvidia_ai_endpoints import ChatNVIDIA
from langchain_ollama import ChatOllama

from app.utils import llm as llm_module
from app.utils import pacing
from tests.support.mistral import mistral_client, mistral_reply

ROLES = ("extractor", "translator", "judge", "health_expert")


class _FakeSettings:
    """Minimal settings to build any of the providers."""

    def __init__(self, provider: str, api_key: str | None = None) -> None:
        self.llm_provider = provider
        self.mistral_api_key = api_key
        self.groq_api_key = api_key
        self.google_api_key = api_key
        self.nvidia_api_key = api_key

    ollama_base_url = "http://localhost:11434"
    ollama_request_timeout_seconds = 240
    ollama_extractor_model = "llama3"
    ollama_translator_model = "translategemma"
    ollama_health_expert_model = "llama3.2"
    ollama_judge_model = "llama3.2"
    ollama_extractor_num_ctx = 8192
    ollama_extractor_num_predict = 1024
    ollama_translator_num_ctx = 4096
    ollama_translator_num_predict = 2048
    ollama_health_expert_num_ctx = 8192
    ollama_health_expert_num_predict = 2048
    ollama_judge_num_ctx = 8192
    ollama_judge_num_predict = 512
    mistral_extractor_model = "mistral-small-latest"
    mistral_translator_model = "mistral-small-latest"
    mistral_health_expert_model = "mistral-small-latest"
    mistral_judge_model = "mistral-small-latest"
    mistral_max_tokens = 2048
    mistral_extractor_max_tokens = 4096
    mistral_health_expert_max_tokens = 4096
    mistral_request_timeout_seconds = 60
    mistral_long_answer_timeout_seconds = 120
    mistral_max_retries = 5
    mistral_requests_per_second = 1.25
    groq_extractor_model = "llama-3.3-70b-versatile"
    groq_translator_model = "llama-3.1-8b-instant"
    groq_health_expert_model = "llama-3.3-70b-versatile"
    groq_judge_model = "llama-3.3-70b-versatile"
    groq_max_tokens = 2048
    groq_request_timeout_seconds = 60
    groq_max_retries = 5
    google_extractor_model = "gemini-3.5-flash"
    google_translator_model = "gemini-3.5-flash-lite"
    google_health_expert_model = "gemini-3.5-flash"
    google_judge_model = "gemini-3.5-flash"
    google_max_tokens = 2048
    google_request_timeout_seconds = 60
    google_max_retries = 5
    nvidia_extractor_model = "nvidia/nemotron-3-super-120b-a12b"
    nvidia_translator_model = "minimaxai/minimax-m3"
    nvidia_health_expert_model = "nvidia/nemotron-3-super-120b-a12b"
    nvidia_judge_model = "nvidia/nemotron-3-super-120b-a12b"
    nvidia_max_tokens = 2048
    nvidia_request_timeout_seconds = 60
    groq_judge_model_rotation = ""

    def llm_provider_name(self) -> str:
        return self.llm_provider.strip().lower()

    def groq_judge_models(self) -> list[str]:
        return [
            m.strip() for m in self.groq_judge_model_rotation.split(",") if m.strip()
        ]


def _patch_settings(monkeypatch, settings) -> None:
    monkeypatch.setattr(llm_module, "get_settings", lambda: settings)


@pytest.fixture(autouse=True)
def clock(pacing_clock):
    """Every Mistral request here is paced on the fake clock."""
    return pacing_clock


@pytest.mark.parametrize("role", ROLES)
def test_build_chat_model_returns_ollama_for_every_role(monkeypatch, role) -> None:
    _patch_settings(monkeypatch, _FakeSettings("ollama"))

    model = llm_module.build_chat_model(role)

    assert isinstance(model, ChatOllama)
    assert model.name == role
    assert model.base_url == "http://localhost:11434"


@pytest.mark.parametrize("role", ROLES)
def test_build_chat_model_returns_mistral_for_every_role(monkeypatch, role) -> None:
    _patch_settings(monkeypatch, _FakeSettings("mistral", "clave-de-prueba"))

    model = llm_module.build_chat_model(role)

    assert isinstance(model, ChatMistralAI)
    assert model.name == role
    assert model.model == "mistral-small-latest"
    # The list of Claims and the report grow with the length of the text.
    assert (model.max_tokens, model.timeout) == (
        (4096, 120) if role in ("extractor", "health_expert") else (2048, 60)
    )
    assert model.max_retries == 5
    assert model.requests_per_second == 1.25
    # Only the report overtakes the quoting calls that run beside it.
    assert model.urgent == (role == "health_expert")


def test_build_chat_model_takes_a_tighter_timeout_and_retry_count(
    monkeypatch,
) -> None:
    _patch_settings(monkeypatch, _FakeSettings("mistral", "clave-de-prueba"))

    model = llm_module.build_chat_model("judge", timeout=30, max_retries=1)

    assert isinstance(model, ChatMistralAI)
    assert (model.timeout, model.max_retries) == (30, 1)


@pytest.mark.parametrize("role", ROLES)
def test_build_chat_model_returns_groq_for_every_role(monkeypatch, role) -> None:
    _patch_settings(monkeypatch, _FakeSettings("groq", "clave-de-prueba"))

    model = llm_module.build_chat_model(role)

    assert isinstance(model, ChatGroq)
    assert model.name == role
    assert model.max_tokens == 2048


def test_build_chat_model_maps_each_role_to_its_own_groq_model(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("groq", "clave-de-prueba"))

    assert (
        llm_module.build_chat_model("extractor").model_name == "llama-3.3-70b-versatile"
    )
    assert (
        llm_module.build_chat_model("translator").model_name == "llama-3.1-8b-instant"
    )


def test_build_chat_model_rejects_groq_without_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("groq", "   "))

    with pytest.raises(llm_module.LLMConfigurationError, match="GROQ_API_KEY"):
        llm_module.build_chat_model("extractor")


def test_build_chat_model_maps_each_role_to_its_own_ollama_model(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("ollama"))

    # The per-role prefix must resolve each agent's own model.
    assert llm_module.build_chat_model("extractor").model == "llama3"
    assert llm_module.build_chat_model("translator").model == "translategemma"


def test_build_chat_model_normalizes_provider_casing(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("  MISTRAL  ", "clave-de-prueba"))

    assert isinstance(llm_module.build_chat_model("judge"), ChatMistralAI)


def test_build_chat_model_rejects_mistral_without_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("mistral", "   "))

    with pytest.raises(llm_module.LLMConfigurationError, match="MISTRAL_API_KEY"):
        llm_module.build_chat_model("extractor")


def test_build_chat_model_rejects_unknown_provider(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("anthropic"))

    with pytest.raises(llm_module.LLMConfigurationError, match="LLM_PROVIDER"):
        llm_module.build_chat_model("extractor")


def test_build_chat_model_rejects_unknown_role(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("ollama"))

    with pytest.raises(llm_module.LLMConfigurationError, match="Rol de LLM"):
        llm_module.build_chat_model("investigador")


def test_ensure_llm_available_delegates_to_ollama(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("ollama"))
    calls: list[str] = []
    monkeypatch.setattr(
        llm_module, "ensure_ollama_available", lambda: calls.append("ollama")
    )

    llm_module.ensure_llm_available()

    assert calls == ["ollama"]


def test_ensure_llm_available_skips_ollama_for_mistral(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("mistral", "clave-de-prueba"))
    monkeypatch.setattr(
        llm_module,
        "ensure_ollama_available",
        lambda: pytest.fail("no debe consultarse Ollama con LLM_PROVIDER=mistral"),
    )

    llm_module.ensure_llm_available()


def test_ensure_llm_available_fails_fast_without_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("mistral", None))

    with pytest.raises(llm_module.LLMConfigurationError, match="MISTRAL_API_KEY"):
        llm_module.ensure_llm_available()


def test_ensure_llm_available_skips_ollama_for_groq(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("groq", "clave-de-prueba"))
    monkeypatch.setattr(
        llm_module,
        "ensure_ollama_available",
        lambda: pytest.fail("no debe consultarse Ollama con LLM_PROVIDER=groq"),
    )

    llm_module.ensure_llm_available()


def test_ensure_llm_available_fails_fast_without_groq_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("groq", None))

    with pytest.raises(llm_module.LLMConfigurationError, match="GROQ_API_KEY"):
        llm_module.ensure_llm_available()


@pytest.mark.parametrize("role", ROLES)
def test_build_chat_model_returns_google_for_every_role(monkeypatch, role) -> None:
    _patch_settings(monkeypatch, _FakeSettings("google", "clave-de-prueba"))

    model = llm_module.build_chat_model(role)

    assert isinstance(model, ChatGoogleGenerativeAI)
    assert model.name == role
    assert model.max_output_tokens == 2048


def test_build_chat_model_maps_each_role_to_its_own_google_model(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("google", "clave-de-prueba"))

    assert llm_module.build_chat_model("extractor").model == "gemini-3.5-flash"
    assert llm_module.build_chat_model("translator").model == "gemini-3.5-flash-lite"


def test_build_chat_model_rejects_google_without_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("google", "   "))

    with pytest.raises(llm_module.LLMConfigurationError, match="GOOGLE_API_KEY"):
        llm_module.build_chat_model("extractor")


def test_ensure_llm_available_skips_ollama_for_google(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("google", "clave-de-prueba"))
    monkeypatch.setattr(
        llm_module,
        "ensure_ollama_available",
        lambda: pytest.fail("no debe consultarse Ollama con LLM_PROVIDER=google"),
    )

    llm_module.ensure_llm_available()


def test_ensure_llm_available_fails_fast_without_google_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("google", None))

    with pytest.raises(llm_module.LLMConfigurationError, match="GOOGLE_API_KEY"):
        llm_module.ensure_llm_available()


@pytest.mark.parametrize("role", ROLES)
def test_build_chat_model_returns_nvidia_for_every_role(monkeypatch, role) -> None:
    _patch_settings(monkeypatch, _FakeSettings("nvidia", "clave-de-prueba"))

    model = llm_module.build_chat_model(role)

    assert isinstance(model, ChatNVIDIA)
    assert model.name == role
    assert model.model_kwargs == {"chat_template_kwargs": {"enable_thinking": False}}


def test_build_chat_model_maps_each_role_to_its_own_nvidia_model(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("nvidia", "clave-de-prueba"))

    assert (
        llm_module.build_chat_model("extractor").model
        == "nvidia/nemotron-3-super-120b-a12b"
    )
    assert llm_module.build_chat_model("translator").model == "minimaxai/minimax-m3"


def test_build_chat_model_rejects_nvidia_without_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("nvidia", "   "))

    with pytest.raises(llm_module.LLMConfigurationError, match="NVIDIA_API_KEY"):
        llm_module.build_chat_model("extractor")


def test_ensure_llm_available_fails_fast_without_nvidia_api_key(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("nvidia", None))

    with pytest.raises(llm_module.LLMConfigurationError, match="NVIDIA_API_KEY"):
        llm_module.ensure_llm_available()


def test_configured_models_maps_every_role_for_the_active_provider(
    monkeypatch,
) -> None:
    _patch_settings(monkeypatch, _FakeSettings("ollama"))

    assert llm_module.configured_models() == {
        "extractor": "llama3",
        "translator": "translategemma",
        "health_expert": "llama3.2",
        "judge": "llama3.2",
    }


def test_configured_models_records_the_groq_judge_rotation(monkeypatch) -> None:
    settings = _FakeSettings("groq", "clave-de-prueba")
    settings.groq_judge_model_rotation = "modelo-a, modelo-b"
    _patch_settings(monkeypatch, settings)

    models = llm_module.configured_models()

    assert models["judge"] == "modelo-a,modelo-b"
    assert models["translator"] == "llama-3.1-8b-instant"


def test_configured_models_rejects_unknown_provider(monkeypatch) -> None:
    _patch_settings(monkeypatch, _FakeSettings("desconocido"))

    with pytest.raises(llm_module.LLMConfigurationError, match="desconocido"):
        llm_module.configured_models()


def _mistral_response(status: int) -> httpx.Response:
    if status == 200:
        return mistral_reply()
    return httpx.Response(status, json={"message": "Rate limit exceeded"})


def _mistral_with_responses(monkeypatch, statuses: list[int]):
    """Return a Mistral client whose API answers with `statuses` in order, the waits it asked for and its calls."""
    calls: list[int] = []
    waits: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        status = statuses[len(calls)]
        calls.append(status)
        return _mistral_response(status)

    monkeypatch.setattr(llm_module.time, "sleep", waits.append)
    return mistral_client(handler), waits, calls


def test_every_mistral_request_starts_below_the_configured_rate(
    monkeypatch, clock
) -> None:
    # The judge's calls come from several clients, and Mistral counts the library's network retries and our 429 retries too.
    starts: list[float] = []
    replies: list[int | Exception] = [httpx.ConnectError("reset"), 429, 200, 200]

    def handler(request: httpx.Request) -> httpx.Response:
        reply = replies[len(starts)]
        starts.append(clock.now)
        if isinstance(reply, Exception):
            raise reply
        return _mistral_response(reply)

    # The backoffs do not move the fake clock, so only the pacing spaces the retries.
    monkeypatch.setattr(llm_module.time, "sleep", lambda seconds: None)
    for client in (mistral_client(handler), mistral_client(handler)):
        client.invoke("hola")

    assert len(starts) == 4
    assert min(later - earlier for earlier, later in zip(starts, starts[1:])) >= 1 / 2.0


def test_an_urgent_request_takes_the_slot_a_waiting_one_expected(
    monkeypatch, clock
) -> None:
    starts: list[tuple[str, float]] = []

    def client(name: str, **kwargs):
        def handler(request: httpx.Request) -> httpx.Response:
            starts.append((name, clock.now))
            return _mistral_response(200)

        return mistral_client(handler, **kwargs)

    urgent = threading.Thread(
        target=client("report", urgent=True).invoke, args=("hola",)
    )

    def sleep(seconds: float) -> None:
        # The report arrives while the second quote sleeps towards its slot.
        if urgent.ident is None:
            urgent.start()
            urgent.join(timeout=5)
        else:
            clock.sleep(seconds)

    monkeypatch.setattr(pacing, "sleep", sleep)
    quotes = client("quote")
    quotes.invoke("hola")
    quotes.invoke("hola")

    assert [name for name, _ in starts] == ["quote", "report", "quote"]
    times = [at for _, at in starts]
    assert min(later - earlier for earlier, later in zip(times, times[1:])) >= 1 / 2.0


def test_mistral_retries_a_rate_limit_and_then_answers(monkeypatch) -> None:
    model, waits, calls = _mistral_with_responses(monkeypatch, [429, 503, 200])

    assert model.invoke("hola").content == "hola"
    assert calls == [429, 503, 200]
    assert len(waits) == 2


def test_mistral_gives_up_after_max_retries(monkeypatch) -> None:
    model, waits, calls = _mistral_with_responses(monkeypatch, [429, 429, 429])

    # Out of retries the provider is down or limiting us, which the graph reports as CONNECTION.
    with pytest.raises(llm_module.LLMUnavailableError, match="429"):
        model.invoke("hola")
    assert len(calls) == 3
    assert len(waits) == 2


def test_mistral_does_not_retry_a_client_error(monkeypatch) -> None:
    model, waits, calls = _mistral_with_responses(monkeypatch, [400])

    with pytest.raises(httpx.HTTPStatusError, match="400"):
        model.invoke("hola")
    assert calls == [400]
    assert waits == []
