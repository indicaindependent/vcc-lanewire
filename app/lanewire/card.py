"""The Connection card the agent replies with. Plain text, safe to paste: it carries only public values."""
import re
HEAD = "LANEWIRE CONNECTION CARD v1"
def parse(text: str) -> dict:
    if HEAD not in text: raise ValueError("this is not a Connection card")
    f = dict(re.findall(r"(?m)^\s*(relay|relay_fp|device_fp)\s*:\s*(\S+)\s*$", text))
    for k in ("relay", "relay_fp", "device_fp"):
        if k not in f: raise ValueError(f"the card is missing '{k}'")
    if not re.fullmatch(r"https://base44\.app/api/apps/[0-9a-f]{24}/functions/[A-Za-z0-9_]+", f["relay"]):
        raise ValueError("the relay address is not a Base44 function address")
    return f
