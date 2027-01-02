"""Tests of which claims the translator sends to the LLM, with the LLM mocked."""

from types import SimpleNamespace

from app.agents import translator as translator_module
from app.agents.investigator import EVIDENCE_MAX_STATEMENTS
from app.agents.translator import translator
from app.core.claim import Claim

_PROMPTS = SimpleNamespace(translator=SimpleNamespace(text="p"))


def _translating(monkeypatch) -> list[str]:
    """Translate each claim as its text plus "-en", and record what each call sent."""
    sent: list[str] = []

    class _Chain:
        def __init__(self, size):
            self._schema = translator_module.TRANSLATIONS.schema(size)

        def invoke(self, payload):
            sent.append(payload["statements"])
            texts = [
                line.split(". ", 1)[1] for line in payload["statements"].split("\n")
            ]
            return self._schema(
                **{f"translation_{n}": f"{t}-en" for n, t in enumerate(texts, start=1)}
            )

    monkeypatch.setattr(
        translator_module, "get_translator_chain", lambda prompt, size: _Chain(size)
    )
    return sent


def test_only_claims_whose_translation_is_read_are_sent(monkeypatch):
    sent = _translating(monkeypatch)
    last = EVIDENCE_MAX_STATEMENTS + 2
    # Those without a query need their translation, and one that stays blank would give its turn to the next claim.
    claims = [
        Claim(index=i, text=f"c{i}", query="" if i in (0, last) else "q")
        for i in range(last + 1)
    ]

    translated = translator({"claims": claims}, _PROMPTS)["claims"]

    read = [*range(EVIDENCE_MAX_STATEMENTS + 1), last]
    assert sent == ["\n".join(f"{n}. c{i}" for n, i in enumerate(read, start=1))]
    assert [claim.text_en for claim in translated] == [
        f"c{i}-en" if i in read else "" for i in range(last + 1)
    ]
    assert [claim.outcome for claim in translated] == ["unsearched"] * len(claims)
