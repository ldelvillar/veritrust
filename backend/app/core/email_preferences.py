"""What each account chose about its emails, read from the metadata the frontend saves in Clerk."""

import asyncio
from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.core.locales import Locale, known_locale

_REQUEST_TIMEOUT_SECONDS = 3
_RETRY_WAIT_SECONDS = 2
# For both tries together, as the worker's queue waits meanwhile and the email must leave within the job's grace.
_LOOKUP_TIMEOUT_SECONDS = 8


@dataclass(frozen=True)
class EmailPreferences:
    """Whether the account wants an email when an Analysis ends, and the language it uses the app in."""

    analysis_emails: bool
    locale: Locale


async def _ask_clerk(user_id: str) -> httpx.Response:
    """Request the user from Clerk's Backend API."""
    settings = get_settings()
    async with httpx.AsyncClient(timeout=_REQUEST_TIMEOUT_SECONDS) as client:
        return await client.get(
            f"{settings.clerk_api_base_url}/users/{user_id}",
            headers={"Authorization": f"Bearer {settings.clerk_secret_key}"},
        )


async def _ask_clerk_twice(user_id: str) -> httpx.Response:
    """Ask again once when Clerk is unreachable, failing or limiting us, or the user would lose their email."""
    try:
        response = await _ask_clerk(user_id)
        if response.status_code != 429 and response.status_code < 500:
            return response
    except httpx.TransportError:
        pass
    await asyncio.sleep(_RETRY_WAIT_SECONDS)
    return await _ask_clerk(user_id)


async def fetch_email_preferences(user_id: str) -> EmailPreferences:
    """Read the account's preferences from Clerk, where emails are off until the user turns them on."""
    async with asyncio.timeout(_LOOKUP_TIMEOUT_SECONDS):
        response = await _ask_clerk_twice(user_id)
    response.raise_for_status()
    # The user can write anything here, so only the exact values we save count.
    metadata = response.json()["unsafe_metadata"]
    return EmailPreferences(
        analysis_emails=metadata.get("analysisEmails") is True,
        # The page's language when the emails were turned on, for accounts that never chose one.
        locale=known_locale(metadata.get("language") or metadata.get("emailLanguage")),
    )
