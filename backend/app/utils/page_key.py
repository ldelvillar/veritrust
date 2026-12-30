"""Comparison key of a web page, so two links to the same page match."""

from urllib.parse import urlsplit

# Parameters that only say where the visit came from, which social networks add to shared links.
_TRACKING_PREFIXES = ("utm_",)
_TRACKING_PARAMS = frozenset(
    {"fbclid", "gclid", "dclid", "msclkid", "igshid", "igsh", "mc_cid", "mc_eid"}
)


def _is_tracking(param: str) -> bool:
    """Tell whether a raw ``name=value`` parameter only tracks the visit."""
    lowered = param.partition("=")[0].lower()
    return lowered in _TRACKING_PARAMS or lowered.startswith(_TRACKING_PREFIXES)


def page_key(url: str) -> str:
    """Reduce a link to its page, without scheme, ``www.``, final slash, fragment or tracking parameters."""
    parts = urlsplit(url)
    host = parts.netloc.lower().removeprefix("www.")
    # Kept as written, since decoding would merge parameters that are not valid UTF-8.
    query = "&".join(p for p in parts.query.split("&") if p and not _is_tracking(p))
    return f"{host}{parts.path.rstrip('/')}?{query}"
