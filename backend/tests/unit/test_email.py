"""Tests of email notifications through Resend with the network mocked."""

import types

import httpx
import pytest

from app.core import report_url
from app.core.email_preferences import EmailPreferences
from app.schemas.errors import ErrorCode
from app.utils import email

ANALYSIS_ID = "11111111-1111-1111-1111-111111111111"


class _FakeResponse:
    def __init__(self, *, raise_exc=None):
        self._raise_exc = raise_exc

    def raise_for_status(self):
        if self._raise_exc:
            raise self._raise_exc


class _FakeAsyncClient:
    def __init__(self, recorder, *, post_exc=None, response=None):
        self._recorder = recorder
        self._post_exc = post_exc
        self._response = response or _FakeResponse()

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def post(self, url, *, headers=None, json=None):
        self._recorder.append({"url": url, "headers": headers, "json": json})
        if self._post_exc:
            raise self._post_exc
        return self._response


def _configure(
    monkeypatch,
    *,
    api_key="test-key",
    from_email="VeriTrust <noreply@veritrust.test>",
    base_url="https://api.resend.com",
    app_base_url="https://veritrust.test",
):
    settings = types.SimpleNamespace(
        resend_api_key=api_key,
        resend_from_email=from_email,
        resend_base_url=base_url,
        app_base_url=app_base_url,
    )
    monkeypatch.setattr(email, "get_settings", lambda: settings)
    monkeypatch.setattr(report_url, "get_settings", lambda: settings)


def _patch_client(monkeypatch, recorder, *, post_exc=None, response=None):
    def factory(**kwargs):
        return _FakeAsyncClient(recorder, post_exc=post_exc, response=response)

    monkeypatch.setattr(email.httpx, "AsyncClient", factory)


async def _notify(monkeypatch, *, locale="es", wanted=True, error_code=None):
    async def preferences(user_id):
        assert user_id == "user_1"
        return EmailPreferences(analysis_emails=wanted, locale=locale)

    monkeypatch.setattr(email, "fetch_email_preferences", preferences)
    await email.ResendNotifier().finished(
        user_id="user_1",
        to="user@example.com",
        analysis_id=ANALYSIS_ID,
        error_code=error_code,
    )


async def test_notice_posts_to_resend_with_a_link_to_the_report(monkeypatch):
    _configure(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    await _notify(monkeypatch)

    [req] = recorder
    assert req["url"] == "https://api.resend.com/emails"
    assert req["headers"]["Authorization"] == "Bearer test-key"
    assert req["json"]["from"] == "VeriTrust <noreply@veritrust.test>"
    assert req["json"]["to"] == ["user@example.com"]
    report_url = f"https://veritrust.test/app/analisis/{ANALYSIS_ID}"
    assert f'href="{report_url}"' in req["json"]["html"]
    assert report_url in req["json"]["text"]


@pytest.mark.parametrize(
    ("locale", "error_code", "subject", "button"),
    [
        ("es", None, "Tu análisis de VeriTrust está listo", "Ver el informe"),
        (
            "es",
            ErrorCode.NO_MEDICAL_CLAIMS,
            "No encontramos afirmaciones médicas en tu contenido",
            "Ver el análisis",
        ),
        (
            "es",
            ErrorCode.CONNECTION,
            "Tu análisis de VeriTrust no pudo completarse",
            "Ver los detalles",
        ),
        ("de", None, "Ihre VeriTrust-Analyse ist fertig", "Bericht ansehen"),
        (
            "de",
            ErrorCode.SERVICE_UNAVAILABLE,
            "Ihre VeriTrust-Analyse konnte nicht abgeschlossen werden",
            "Details ansehen",
        ),
    ],
)
async def test_notice_fits_the_outcome_in_the_users_language(
    monkeypatch, locale, error_code, subject, button
):
    _configure(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    await _notify(monkeypatch, locale=locale, error_code=error_code)

    [req] = recorder
    assert req["json"]["subject"] == subject
    assert f">{button}</a>" in req["json"]["html"]
    assert f'lang="{locale}"' in req["json"]["html"]
    assert button in req["json"]["text"]


@pytest.mark.parametrize("error_code", [None, ErrorCode.CONNECTION])
async def test_no_send_unless_the_user_turned_the_emails_on(monkeypatch, error_code):
    _configure(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    await _notify(monkeypatch, wanted=False, error_code=error_code)

    assert recorder == []


async def test_no_send_without_api_key(monkeypatch):
    _configure(monkeypatch, api_key="")
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    await _notify(monkeypatch)

    assert recorder == []


async def test_send_swallows_http_errors(monkeypatch):
    _configure(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder, post_exc=httpx.ConnectError("boom"))

    # Must not propagate, since sending is best-effort and never breaks the Analysis.
    await _notify(monkeypatch)

    assert len(recorder) == 1


def _configure_contact(
    monkeypatch,
    *,
    api_key="test-key",
    from_email="VeriTrust <noreply@veritrust.test>",
    to_email="equipo@veritrust.test",
    base_url="https://api.resend.com",
):
    settings = types.SimpleNamespace(
        resend_api_key=api_key,
        resend_from_email=from_email,
        contact_to_email=to_email,
        resend_base_url=base_url,
    )
    monkeypatch.setattr(email, "get_settings", lambda: settings)


async def test_contact_email_posts_to_resend_with_reply_to(monkeypatch):
    _configure_contact(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    await email.send_contact_email(
        name="Ana <b>",
        email="ana@medio.es",
        subject="Solicitud de demo",
        message="Nos interesa la API.\nGracias.",
        metadata={"Organización": "Medio S.L."},
        contact_type="demo",
    )

    assert len(recorder) == 1
    req = recorder[0]
    assert req["url"] == "https://api.resend.com/emails"
    assert req["headers"]["Authorization"] == "Bearer test-key"
    assert req["json"]["to"] == ["equipo@veritrust.test"]
    assert req["json"]["reply_to"] == ["ana@medio.es"]
    assert "Nueva solicitud de demo" in req["json"]["subject"]
    html = req["json"]["html"]
    assert "Medio S.L." in html
    assert "Nos interesa la API." in html
    # The name is escaped so the user's HTML is not injected into the email.
    assert "Ana &lt;b&gt;" in html


async def test_contact_email_raises_when_unconfigured(monkeypatch):
    _configure_contact(monkeypatch, api_key="")
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    try:
        await email.send_contact_email(
            name="Ana",
            email="ana@medio.es",
            subject="Hola",
            message="Mensaje",
            metadata=None,
            contact_type="contact",
        )
        raise AssertionError("debía lanzar ContactEmailNotConfigured")
    except email.ContactEmailNotConfigured:
        pass

    assert recorder == []


async def test_contact_email_raises_on_transport_error(monkeypatch):
    _configure_contact(monkeypatch)
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder, post_exc=httpx.ConnectError("boom"))

    try:
        await email.send_contact_email(
            name="Ana",
            email="ana@medio.es",
            subject="Hola",
            message="Mensaje",
            metadata=None,
            contact_type="contact",
        )
        raise AssertionError("debía lanzar ContactEmailError")
    except email.ContactEmailError:
        pass


async def test_operator_alert_goes_to_the_team_inbox(monkeypatch):
    _configure(monkeypatch)
    email.get_settings().contact_to_email = "equipo@veritrust.test"
    recorder: list[dict] = []
    _patch_client(monkeypatch, recorder)

    assert await email.send_operator_alert("Sin saldo", "Revisa <la cuenta>")

    [request] = recorder
    assert request["json"]["to"] == ["equipo@veritrust.test"]
    assert request["json"]["subject"] == "[VeriTrust] Sin saldo"
    assert request["json"]["text"] == "Revisa <la cuenta>"
    assert "&lt;la cuenta&gt;" in request["json"]["html"]


async def test_operator_alert_reports_when_it_was_not_delivered(monkeypatch):
    _configure(monkeypatch)
    email.get_settings().contact_to_email = "equipo@veritrust.test"
    _patch_client(monkeypatch, [], post_exc=httpx.ConnectError("sin red"))

    assert not await email.send_operator_alert("Sin saldo", "Revisa la cuenta")
