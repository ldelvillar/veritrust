"""The app's languages match the frontend's, and every one has its emails."""

from pathlib import Path

import pytest

from app.core.locales import LOCALES, known_locale
from app.utils.email_texts import EMAIL_TEXTS

MESSAGES = Path(__file__).parents[3] / "frontend" / "messages"


def test_every_language_of_the_app_has_its_emails():
    offered = {path.stem for path in MESSAGES.glob("*.json")}

    assert set(LOCALES) == offered
    assert set(EMAIL_TEXTS) == offered


@pytest.mark.parametrize(
    ("value", "locale"),
    [
        ("de", "de"),
        ("es", "es"),
        (None, "es"),
        ("", "es"),
        ("pt", "es"),
        ("en-US,en;q=0.9", "es"),
    ],
)
def test_only_an_exact_language_of_the_app_is_known(value, locale):
    assert known_locale(value) == locale
