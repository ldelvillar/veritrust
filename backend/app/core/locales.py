"""Languages of the app, the same ones ``frontend/src/i18n/locales.ts`` offers."""

from typing import Final, Literal, get_args

Locale = Literal["es", "en", "de", "fr", "it", "nl", "nb", "da", "sv", "pl"]

LOCALES: Final[tuple[Locale, ...]] = get_args(Locale)
DEFAULT_LOCALE: Final[Locale] = "es"


def known_locale(value: object) -> Locale:
    """Return the language ``value`` names exactly, or Spanish for anything else."""
    return next((locale for locale in LOCALES if locale == value), DEFAULT_LOCALE)
