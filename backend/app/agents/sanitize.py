"""User data markers and their neutralisation, shared by the agents."""

USER_INPUT_START = "<<USER_INPUT>>"
USER_INPUT_END = "<<END>>"


def neutralize_delimiters(text: str) -> str:
    """Stop user text from forging the data markers."""
    # Repeated until nothing changes, so a marker nested in another, as in "<<EN<<END>>D>>", cannot survive.
    while True:
        cleaned = text.replace(USER_INPUT_START, "").replace(USER_INPUT_END, "")
        if cleaned == text:
            return cleaned
        text = cleaned
