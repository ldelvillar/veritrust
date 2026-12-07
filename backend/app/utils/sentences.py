"""Split an abstract into whole sentences of plain text, so a quote is always one of them and never the model's copy."""

import html
import re

# Words a period follows without ending the sentence, besides dotted forms such as "U.S." or "i.v.".
_ABBREVIATIONS = frozenset(
    {
        "approx",
        "apr",
        "aug",
        "ca",
        "cf",
        "co",
        "corp",
        "dec",
        "dept",
        "eq",
        "eqs",
        "feb",
        "fig",
        "figs",
        "inc",
        "jan",
        "jul",
        "jun",
        "ltd",
        "mar",
        "no",
        "nos",
        "nov",
        "oct",
        "pts",
        "ref",
        "refs",
        "resp",
        "sep",
        "sept",
        "suppl",
        "tab",
        "vol",
        "vs",
    }
)

# Matched with their case, so a unit such as "10 ms." or aluminium's "Al." still ends a sentence.
_CASED = frozenset({"al", "Dr", "Jr", "Mr", "Mrs", "Ms", "Prof", "Sr", "St"})

# Dotted abbreviations such as "U.S", "i.v" or "e.g", which a number such as "0.99" never matches.
_DOTTED = re.compile(r"[A-Za-z]{1,3}(?:\.[A-Za-z]{1,3})+")

# Only a well-formed lowercase tag, so a comparison such as "grade <I and >III" is never taken for one.
_ATTRIBUTES = r"""(?:\s+[\w:-]+=(?:"[^"]*"|'[^']*'))*\s*/?"""
_SUPERSCRIPT = re.compile(rf"<sup{_ATTRIBUTES}>(.*?)</sup>", re.DOTALL)
# HTML tags, plus the JATS ones Europe PMC also sends (<bold>, <italic>, <title>, <sec>).
_INLINE_TAG = re.compile(
    rf"</?(?:i|b|em|strong|u|sub|sc|span|italic|bold|underline|monospace){_ATTRIBUTES}>"
)
_BLOCK_TAG = re.compile(
    rf"</?(?:p|br|div|h[1-6]|title|sec|abstract|list){_ATTRIBUTES}>"
)
# Any well-formed lowercase tag, for checking that none is left in text shown as plain.
MARKUP = re.compile(rf"</?[a-z][a-z0-9-]*{_ATTRIBUTES}>")
_EXPONENT = re.compile(r"[-+−]?\d+")


def superscript(before: str, text: str) -> str:
    """A superscript as plain text: an exponent after a digit as "^9", as in "10^9", anything else run in as "CD4+"."""
    return "^" + text if before[-1:].isdigit() and _EXPONENT.fullmatch(text) else text


# A sentence end: its punctuation, any closing marks, then the space or capital that starts the next one.
_END = re.compile(r"[.!?][\"'”»)\]]*(?=\s+[\"'“«(\[]?[A-Z0-9]|\s*$|[A-Z][a-z])")


def _plain(text: str) -> str:
    """Abstract markup as plain text: exponents after a ^, other inline tags dropped and block tags as line breaks."""
    # Inline tags go first, so "<i>10</i><sup>9</sup>" still shows its exponent after a digit.
    text = _INLINE_TAG.sub("", text)
    text = _SUPERSCRIPT.sub(
        lambda match: superscript(
            text[match.start() - 1 : match.start()], match.group(1)
        ),
        text,
    )
    return _BLOCK_TAG.sub("\n", text)


# A complete character reference, since html.unescape alone also reads "&para" in "Ibuprofen&paracetamol".
_ENTITY = re.compile(r"&(?:#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")


def plain_text(text: str) -> str:
    """Text with its entities decoded and well-formed tags removed, on one line, so "grade <I" is left as written."""
    text = _ENTITY.sub(lambda match: html.unescape(match.group(0)), text)
    return " ".join(MARKUP.sub(" ", _plain(text)).split())


def _ends_sentence(paragraph: str, end: int) -> bool:
    """Whether the period before ``end`` closes a sentence rather than an abbreviation."""
    # Markup can leave a period spaced off its word, so a bare "." closes the word in front.
    stripped = (
        token.rstrip(".!?\"'”»)]").lstrip("([\"'“«")
        for token in reversed(paragraph[:end].split())
    )
    word = next((token for token in stripped if token), "")
    if _DOTTED.fullmatch(word):
        return False
    # A lone capital may be a genus, as in "S. Typhimurium", and a clipped quote could reverse the paper, so two sentences merge instead.
    if len(word) == 1 and word.isupper():
        return False
    return bool(word) and word not in _CASED and word.lower() not in _ABBREVIATIONS


def abstract_sentences(text: str) -> list[str]:
    """The abstract's sentences in order, each on one line, splitting on paragraph breaks and real sentence ends."""
    sentences: list[str] = []
    for paragraph in _plain(text).split("\n"):
        paragraph = " ".join(paragraph.split())
        start = 0
        for match in _END.finditer(paragraph):
            if _ends_sentence(paragraph, match.start() + 1):
                sentences.append(paragraph[start : match.end()].strip())
                start = match.end()
        sentences.append(paragraph[start:].strip())
    return [sentence for sentence in sentences if sentence]
