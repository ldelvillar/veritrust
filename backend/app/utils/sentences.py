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

# Reference numbers alone or listed, as in "3", "3,4", "5–7" or "[3]".
_REFERENCES = re.compile(r"[\[(]?\d+(?:\s*[,;–-]\s*\d+)*[\])]?[,;]?")
# A list or a signed number split over several superscripts, which reads as one.
_SPLIT = re.compile(r"(?<=\d)</sup><sup>(?=[,;–-])|(?<=[,;–-])</sup><sup>(?=\d)")
# References after a percentage or period set apart by a plain comma or dash, as in "3" and "5" around "–", which read as one list.
_SEPARATED = re.compile(r"(?<=[%.])<sup>\d+</sup>(?:[,;–-]<sup>\d+</sup>)+")
_AFTER_PUNCTUATION = re.compile(r"[.,;:!?\"”»]\Z")
# A bracket that closes on a letter may be squared or cubed, as in "[height (m)]", unlike an interval or a count.
_POWER_BRACKET = re.compile(r"[^\W\d_][)\]]+\Z")
# A number that belongs to the word before it: a power of a dimension or statistic, or an element's mass or amino acid's position.
_NUMBERED_WORD = re.compile(
    r"(?<![^\W\d_])(?:(?:omega|delta|sigma|epsilon|theta|lambda"
    r"|height|width|length|diameter|radius|inch(?:es)?|feet"
    r"|(?:centi|deci|kilo|micro|milli|nano)?met(?:er|re|ro)s?) [23]"
    r"|(?:iodine|carbon|lutetium|gallium|technetium|fluorine|radium|yttrium|cobalt"
    r"|serine|threonine|tyrosine|lysine|cysteine|arginine|histidine) \d{2,3})\Z"
)
# Only a plain lowercase word, since a shorter or mixed token may be a symbol such as "chi", "Ser" or "MgSO".
_AFTER_WORD = re.compile(r"(?:%|(?<![\d.,])(?:1[89]|20)\d\d|(?<![^\W\d_])[a-z]{4,})\Z")
# A mass number with its element, since a reference may also stand before a sentence such as "C-reactive protein rose".
_NUCLIDE = re.compile(
    r"(?:1[134]C|18F|6[478]Ga|6[47]Cu|89Zr|99Tc|12[345]I|131I|177Lu)(?![A-Za-z])"
)
_FRACTION = re.compile(r"\s*[/⁄]\s*\d")
# How much text around a superscript decides how it reads.
_CONTEXT_CHARS = 40


def _is_reference(tail: str, text: str, after: str) -> bool:
    """Whether a superscript plainly cites a reference, since dropping any other number changes what the paper says."""
    if not _REFERENCES.fullmatch(text):
        return False
    if _NUCLIDE.match(text + after):
        return False
    if _AFTER_PUNCTUATION.search(tail):
        return True
    if tail.endswith((")", "]")):
        power = text in ("2", "3") and _POWER_BRACKET.search(tail)
        return not power and not (tail.endswith("(10)") and after.startswith("/"))
    # Before a letter it may be a mass number, as in "with<sup>18</sup>F-FDG", and before "/2" a fraction.
    if after[:1].isalpha() or _FRACTION.match(after):
        return False
    return bool(
        _AFTER_WORD.search(tail) and not _NUMBERED_WORD.search(f"{tail} {text}")
    )


def write_superscripts(text: str) -> str:
    """Text with each <sup> run in as "CD4+", after a ^ when it would join a figure as in "10^9", or dropped when it cites a reference."""
    text = _SEPARATED.sub(
        lambda match: re.sub(r"(?<=\d)</sup>|<sup>(?=\d)", "", match[0]).join(
            ("<sup>", "</sup>")
        ),
        _SPLIT.sub("", text),
    )
    plain, start = "", 0
    for match in _SUPERSCRIPT.finditer(text):
        plain += text[start : match.start()]
        start = match.end()
        inner = match.group(1)
        number = inner.strip()
        # A space set inside the tag still separates the words around it.
        space = " " if inner[-1:].isspace() else ""
        after = space + text[start : start + _CONTEXT_CHARS]
        if _is_reference(plain[-_CONTEXT_CHARS:], number, after):
            # A comma set inside the tag belongs to the sentence.
            if number[-1] in ",;" and not _AFTER_PUNCTUATION.search(plain[-1:]):
                plain += number[-1]
            plain += space
        elif plain[-1:].isdigit() and re.match(r"[-+−–]?\d", number):
            plain += "^" + inner.lstrip()
        else:
            plain += inner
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
