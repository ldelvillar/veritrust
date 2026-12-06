"""The Health Expert's report: a short summary citing the shown Sources and why each claim got its Verdict."""

from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class SummaryPoint:
    """One point of the summary with the Sources that back it."""

    text: str
    # Positions in the Analysis's stored ``sources``, from 0.
    sources: tuple[int, ...]


@dataclass(frozen=True)
class Report:
    """Summary of the Analysis and the reason for each claim's Verdict."""

    summary: tuple[SummaryPoint, ...]
    # One per claim, in the order of the Verdict's claims; None when the model gave none.
    reasons: tuple[str | None, ...]

    def markdown(self, claims: Sequence[str]) -> str:
        """The report as Spanish Markdown, citing Sources as "(fuentes 1, 3)", a form a figure in the text cannot take."""
        sections = []
        if self.summary:
            points = [
                f"- {point.text}"
                + (
                    f" (fuentes {', '.join(str(index + 1) for index in point.sources)})"
                    if point.sources
                    else ""
                )
                for point in self.summary
            ]
            sections.append("\n".join(["**En resumen**", "", *points]))
        reasons = [
            f"- *{claim}*: {reason}"
            for claim, reason in zip(claims, self.reasons, strict=True)
            if reason
        ]
        if reasons:
            sections.append("\n".join(["**Por qué**", "", *reasons]))
        return "\n\n".join(sections)
