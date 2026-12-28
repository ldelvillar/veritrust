"""The Health Expert's report: a short summary citing the shown Sources and why each claim got its Verdict."""

import re
from collections.abc import Sequence
from dataclasses import dataclass

# Characters that could start a Markdown link, image, autolink, tag, entity, code span, emphasis, strikethrough or heading.
_MARKDOWN_SYNTAX = re.compile(r"([\\\[\]()<>*_!`~&#])")


def _escaped(text: str) -> str:
    """Model text as literal Markdown, so nothing in it renders as a link, image, tag or emphasis."""
    return _MARKDOWN_SYNTAX.sub(r"\\\1", text)


@dataclass(frozen=True)
class SummaryPoint:
    """One point of the summary with the Sources that back it."""

    text: str
    # Positions in the Analysis's stored ``sources``, from 0.
    sources: tuple[int, ...]


@dataclass(frozen=True)
class Report:
    """Headline, summary of the Analysis and the reason for each claim's Verdict."""

    # None when the model gave no usable headline, so the page shows the Verdict's generic one.
    headline: str | None
    summary: tuple[SummaryPoint, ...]
    # One per claim, in the order of the Verdict's claims; None for a claim never searched or whose reason the model left out or misplaced.
    reasons: tuple[str | None, ...]

    def markdown(self, claims: Sequence[str]) -> str:
        """The report as Spanish Markdown, citing Sources as "(fuentes 1, 3)", a form a figure in the text cannot take."""
        sections = []
        if self.summary:
            points = [
                f"- {_escaped(point.text)}"
                + (
                    f" (fuentes {', '.join(str(index + 1) for index in point.sources)})"
                    if point.sources
                    else ""
                )
                for point in self.summary
            ]
            sections.append("\n".join(["**En resumen**", "", *points]))
        reasons = [
            f"- *{_escaped(claim)}*: {_escaped(reason)}"
            for claim, reason in zip(claims, self.reasons, strict=True)
            if reason
        ]
        if reasons:
            sections.append("\n".join(["**Por qué**", "", *reasons]))
        return "\n\n".join(sections)
