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

# Reference numbers alone or listed, as in "3", "3,4", "5–7", "[3]" or the ",4" of a split list.
_REFERENCES = re.compile(r"[\[(,;\s]*\d+(?:\s*[,;–-]\s*\d+)*[\]),;\s]*")
# A sign split from its number, as in "2" and "+", reads as one superscript with it.
_SPLIT_SIGN = re.compile(r"(?<=[-+−–])</sup><sup>|</sup><sup>(?=[-+−–])")
# What a superscript follows, always read from the end of the text before it.
_POWER_OF_TEN = re.compile(r"(?<![\d.,])10$")
_YEAR = re.compile(r"(?<![\d.,])(?:1[89]|20)\d\d$")
_WRITTEN_POWER = re.compile(r"\^[-+−–]?[\d.,–-]+$")
_METRES = re.compile(r"(?<![^\W\d_])[cdkmnµμ]?m[)\]]?$")
# Names that end in a digit, as in "COVID-19", "IL-6" or "B12", but not "x10".
_NUMBERED_NAME = re.compile(r"(?:[^\W\d_]{2,}-|(?<![^\W_])(?![xX]10$)[A-Z]+)\d+$")
# Words, acronyms and closing punctuation, which carry a reference; shorter tokens may be a symbol such as "Ca", "Ser" or "SpO".
_REFERENCED = re.compile(
    r"(?:[%.,;:!?)\]\"'”’»]"
    r"|(?<![^\W\d_])(?!(?i:chi|eta|tau|rho|phi|psi|log|min|sec|omega|delta|epsilon|iodine)$)"
    r"(?:[a-z]{3}|[A-Z]{3,}(?<!CO)|[^\W\d_]{4,}(?<!CO)|[A-Z]{2,}-[α-ω])"
    r"|[^\W\d_]{2,}-[a-z]{2,}|\bet al|[Vv]itamin [ACE]|[Hh]epatitis [A-E])$"
)
# What follows a superscript that is no reference: a mass number's element, a fraction's other half or a statistic's value.
_NUCLIDE = re.compile(
    r"(?:Ac|Bi|Cr|Cu|Ga|In|Lu|Ra|Rb|Re|Sm|Sr|Tc|Tl|Xe|Zr|[CFHINOPY])(?![A-Za-z])"
)
_FRACTION = re.compile(r"\s*[/⁄]\s*\d")
_VALUE = re.compile(r"\s*(?:[=>≤≥]|<(?!sup))")
# How much text around a superscript decides how it reads.
_CONTEXT_CHARS = 40


def _with_superscript(before: str, text: str, after: str) -> str:
    """``before`` with the superscript that follows it: "10^9", "m2" or "CD4+", and nothing for a reference number."""
    base = before.rstrip(" \t")
    tail = base[-_CONTEXT_CHARS:]
    spaced = base != before
    named = bool(_NUMBERED_NAME.search(tail))
    if _POWER_OF_TEN.search(tail) and not named and re.match(r"[-+−–]?\d", text):
        # "10 <sup>18</sup>F scans" counts scans, while "10 <sup>9</sup>/L" is a power.
        return (
            f"{before}{text}" if spaced and _NUCLIDE.match(after) else f"{base}^{text}"
        )
    if _METRES.search(tail) and re.match(r"[23](?!\d)", text):
        # Anything after the power, as in "m<sup>2,3</sup>", is a reference.
        return base + text[0]
    if _REFERENCES.fullmatch(text) and _is_reference(tail, text, after, spaced, named):
        return before
    # A figure and its superscript would otherwise read as one longer number.
    joined = before[-1:].isdigit() and re.match(r"[-+−–]?\d", text)
    return f"{before}^{text}" if joined else before + text


def _is_reference(tail: str, text: str, after: str, spaced: bool, named: bool) -> bool:
    """Whether a superscript number after ``tail`` cites a reference, which takes positive evidence, since dropping any other number changes what the paper says."""
    # Set in front of a word it belongs to that word, as in "<sup>131</sup>iodine".
    leads = spaced or not tail or tail[-1] in "\n([/-–"
    if (leads and after[:1].isalpha()) or _FRACTION.match(after):
        return False
    if tail[-1:].isalpha() and _NUCLIDE.match(after):
        return False
    if text in ("2", "3") and _VALUE.match(after):
        return False
    if leads or named or _WRITTEN_POWER.search(tail) or _YEAR.search(tail):
        return True
    # A list is no exponent, though one after "Δ" gives the positions of a double bond.
    return not text.isdigit() and tail[-1:] != "Δ" or bool(_REFERENCED.search(tail))


def write_superscripts(text: str) -> str:
    """Text with each <sup> written out as an exponent, run in, or dropped when it is a reference number."""
    text = _SPLIT_SIGN.sub("", text)
    plain, start = "", 0
    for match in _SUPERSCRIPT.finditer(text):
        end = match.end()
        plain = _with_superscript(
            plain + text[start : match.start()],
            match.group(1).strip(),
            text[end : end + _CONTEXT_CHARS],
        )
        start = end
    return plain + text[start:]


# A sentence end: its punctuation, any closing marks, then the space or capital that starts the next one.
_END = re.compile(r"[.!?][\"'”»)\]]*(?=\s+[\"'“«(\[]?[A-Z0-9]|\s*$|[A-Z][a-z])")


# A complete character reference, since html.unescape alone also reads "&para" in "Ibuprofen&paracetamol".
_ENTITY = re.compile(r"&(?:#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")


def _plain(text: str) -> str:
    """Abstract markup as plain text: entities decoded, superscripts written out, other inline tags dropped and block tags as line breaks."""
    text = _ENTITY.sub(lambda match: html.unescape(match.group(0)), text)
    # The other tags go first, so "<i>10</i><sup>9</sup>" still shows its exponent after a digit.
    return write_superscripts(_BLOCK_TAG.sub("\n", _INLINE_TAG.sub("", text)))


def plain_text(text: str) -> str:
    """Text with its entities decoded and well-formed tags removed, on one line, so "grade <I" is left as written."""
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
