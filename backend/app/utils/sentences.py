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
# A minus split from its power of ten, or the sign split from a charge, reads as one superscript with it.
_SPLIT_SIGN = re.compile(r"(?<=10<sup>[-−–])</sup><sup>|(?<=\d)</sup><sup>(?=[-+−])")
# What a superscript follows, always read from the end of the text before it.
_TEN = re.compile(r"(?<![\d.,])10$")
_TIMES_TEN = re.compile(r"[xX×*·⋅∙]\s*10$")
_YEAR = re.compile(r"(?<![\d.,])(?:1[89]|20)\d\d$")
_WRITTEN_POWER = re.compile(r"\^[-+−–]?[\d.,–-]+$")
_METRES = re.compile(r"(?<![^\W\d_])[cdkmnµμ]?m[)\]]?$")
# Names that end in a digit, as in "COVID-19", "IL-6" or "B12", but not "x10", "mid-10" or "LOG10".
_NUMBERED_NAME = re.compile(
    r"(?<![^\W_])(?!(?i:x|log-?)10$)(?:[A-Z][A-Za-z]+-|[A-Z]+)\d+$"
)
# Words that may be raised to a power or carry a mass number, so a superscript after them stays.
_QUANTITY = (
    r"(?i:chi|eta|tau|rho|phi|psi|log|min|sec|sigma|omega|delta|epsilon"
    r"|height|met(?:er|re)s?|inch|iodine)$"
)
# Words, acronyms and closing punctuation, which carry a reference; other tokens may be a symbol such as "Ca", "Ser" or "MgSO".
_REFERENCED = re.compile(
    r"(?:[%.,;:!?\]\"'”’»]|(?<!\(OH)\)"
    rf"|(?<![^\W\d_])(?!{_QUANTITY})(?:[a-z]{{3,}}|[A-Z][a-z]{{4,}}|[A-Z]{{3,}}(?<!CO)|[A-Z]{{2,}}-[α-ω])"
    r"|[^\W\d_]{2,}-[a-z]{2,}|\bet al|[Vv]itamin [ACE]|[Hh]epatitis [A-E])$"
)
# What follows a superscript that is no reference: a mass number's element, a fraction's other half, a value or a charge sign.
_NUCLIDE = re.compile(
    r"(?:Ac|Bi|Cr|Cu|Ga|In|Lu|Ra|Rb|Re|Sm|Sr|Tc|Tl|Xe|Zr|[CFHINOPY])(?![A-Za-z])"
)
_FRACTION = re.compile(r"\s*[/⁄]\s*\d")
_VALUE = re.compile(r"\s*(?:[=>≤≥]|<(?!sup))")
_CHARGE = re.compile(r"[-+−](?!\w)")
# How much text around a superscript decides how it reads.
_CONTEXT_CHARS = 40


def _with_superscript(before: str, text: str, after: str) -> str:
    """``before`` with the superscript that follows it: "10^9", "m2" or "CD4+", and nothing for a reference number."""
    base = before.rstrip(" \t")
    tail = base[-_CONTEXT_CHARS:]
    spaced = base != before
    figure = re.match(r"[-+−–]?\d", text)
    if figure and _TEN.search(tail) and not _NUMBERED_NAME.search(tail):
        # A spaced "10 <sup>9</sup>" is a power beside "x" or "/L", and otherwise may be a count.
        if not spaced or _TIMES_TEN.search(tail) or after.startswith("/"):
            return f"{base}^{text}"
        return before + text
    if _REFERENCES.fullmatch(text):
        if _METRES.search(tail) and re.match(r"[23](?!\d)", text):
            # Anything after the power, as in "m<sup>2,3</sup>", is a reference.
            return base + text[0]
        if _is_reference(tail, text, after, spaced):
            # A comma set inside the superscript belongs to the sentence unless the list goes on.
            comma = text[-1] in ",;" and not after.startswith("<sup")
            return before + text[-1] if comma else before
    # A figure and its superscript would otherwise read as one longer number.
    return f"{before}^{text}" if figure and before[-1:].isdigit() else before + text


def _is_reference(tail: str, text: str, after: str, spaced: bool) -> bool:
    """Whether a superscript number after ``tail`` cites a reference, which takes positive evidence, since dropping any other number changes what the paper says."""
    # Set in front of a word it belongs to that word, as in "<sup>131</sup>iodine".
    leads = spaced or not tail or tail[-1] in "\n([/-–"
    if leads and (
        after[:1].isalpha() or (len(text) > 1 and _NUCLIDE.match(after.lstrip(" -")))
    ):
        return False
    if tail[-1:].isalnum() and _NUCLIDE.match(after):
        return False
    if _FRACTION.match(after) or _CHARGE.match(after):
        return False
    if text in ("2", "3") and _VALUE.match(after):
        return False
    if any(
        kind.search(tail)
        for kind in (_NUMBERED_NAME, _WRITTEN_POWER, _YEAR, _REFERENCED)
    ):
        return True
    # No power is set apart from its figure or listed, though a list after "Δ" gives the positions of a double bond.
    return (spaced and tail[-1:].isdigit()) or (
        not text.isdigit() and tail[-1:] not in ("Δ", "")
    )


def write_superscripts(text: str) -> str:
    """Text with each <sup> written out as an exponent, run in, or dropped when it is a reference number."""
    text = _SPLIT_SIGN.sub("", text)
    plain, start = "", 0
    for match in _SUPERSCRIPT.finditer(text):
        end = match.end()
        inner = match.group(1)
        plain = _with_superscript(
            plain + text[start : match.start()],
            inner.strip(),
            text[end : end + _CONTEXT_CHARS],
        )
        # A space set inside the tag still separates the words around it.
        plain += " " if inner[-1:].isspace() else ""
        start = end
    return plain + text[start:]


# A sentence end: its punctuation, any closing marks, then the space or capital that starts the next one.
_END = re.compile(r"[.!?][\"'”»)\]]*(?=\s+[\"'“«(\[]?[A-Z0-9]|\s*$|[A-Z][a-z])")


# A complete character reference, since html.unescape alone also reads "&para" in "Ibuprofen&paracetamol".
_ENTITY = re.compile(r"&(?:#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")


def _decoded(entity: re.Match[str]) -> str:
    """The character an entity stands for, with any whitespace as a space, so an encoded line feed starts no paragraph."""
    character = html.unescape(entity.group(0))
    return " " if character.isspace() else character


def _plain(text: str) -> str:
    """Abstract markup as plain text: entities decoded, superscripts written out, other inline tags dropped and block tags as line breaks."""
    text = _ENTITY.sub(_decoded, text)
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
