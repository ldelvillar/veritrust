"""Tests of the email preferences read from Clerk with the network mocked."""

import types

import httpx
import pytest

from app.core import email_preferences
from app.core.email_preferences import EmailPreferences, fetch_email_preferences


def _clerk_answers(monkeypatch, *answers):
    """Answer each request in turn with a user's metadata, an error status or a lost connection."""
    requests: list[httpx.Request] = []

    def handle(request):
        requests.append(request)
        answer = answers[len(requests) - 1]
        if isinstance(answer, Exception):
            raise answer
        if isinstance(answer, int):
            return httpx.Response(answer)
        return httpx.Response(200, json={"unsafe_metadata": answer})

    client = httpx.AsyncClient
    monkeypatch.setattr(
        email_preferences.httpx,
        "AsyncClient",
        lambda **kwargs: client(transport=httpx.MockTransport(handle), **kwargs),
    )
    settings = types.SimpleNamespace(
        clerk_api_base_url="https://clerk.test/v1", clerk_secret_key="test-key"
    )
    monkeypatch.setattr(email_preferences, "get_settings", lambda: settings)
    monkeypatch.setattr(email_preferences, "_RETRY_WAIT_SECONDS", 0)
    return requests


@pytest.mark.parametrize(
    ("metadata", "expected"),
    [
        ({}, EmailPreferences(False, "es")),
        ({"language": "de"}, EmailPreferences(False, "de")),
        ({"analysisEmails": True, "language": "pl"}, EmailPreferences(True, "pl")),
        ({"analysisEmails": True, "emailLanguage": "de"}, EmailPreferences(True, "de")),
        (
            {"analysisEmails": True, "language": "pl", "emailLanguage": "de"},
            EmailPreferences(True, "pl"),
        ),
        ({"analysisEmails": False}, EmailPreferences(False, "es")),
        ({"analysisEmails": "false"}, EmailPreferences(False, "es")),
        ({"analysisEmails": True, "language": ["de"]}, EmailPreferences(True, "es")),
    ],
)
async def test_emails_are_off_until_the_account_says_otherwise(
    monkeypatch, metadata, expected
):
    requests = _clerk_answers(monkeypatch, metadata)

    assert await fetch_email_preferences("user_1") == expected

    [request] = requests
    assert str(request.url) == "https://clerk.test/v1/users/user_1"
    assert request.headers["Authorization"] == "Bearer test-key"


@pytest.mark.parametrize("failure", [429, 503, httpx.ConnectError("boom")])
async def test_a_passing_clerk_failure_does_not_lose_the_choice(monkeypatch, failure):
    _clerk_answers(monkeypatch, failure, {"analysisEmails": True})

    assert await fetch_email_preferences("user_1") == EmailPreferences(True, "es")


@pytest.mark.parametrize("failures", [(404,), (429, 429)])
async def test_a_lasting_clerk_failure_is_not_read_as_a_choice(monkeypatch, failures):
    requests = _clerk_answers(monkeypatch, *failures)

    with pytest.raises(httpx.HTTPStatusError):
        await fetch_email_preferences("user_1")

    assert len(requests) == len(failures)
