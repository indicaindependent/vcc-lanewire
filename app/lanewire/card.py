"""The Connection card the agent replies with. Plain text, safe to paste: it carries only public values.
Tolerant on purpose: chat apps often drop the first line, the labels' line breaks or the code-block formatting
when people copy, so the three values are found anywhere in the pasted text. Each is still strictly checked."""
import re
HEAD = "LANEWIRE CONNECTION CARD v1"
URL = r"https://base44\.app/api/apps/[0-9a-f]{24}/functions/[A-Za-z0-9_]+"
FP = r"[A-Za-z0-9_-]{43}"

def parse(text: str) -> dict:
    t = text.replace("`", " ")
    if "[OBFUSCATED]" in t.upper() or "***" in t:
        raise ValueError("part of the card was hidden. Nothing in it is secret: paste it exactly as your agent wrote it")
    relay = re.search(rf"(?:relay\s*:\s*)?({URL})", t)
    rfp = re.search(rf"relay_fp\s*:\s*({FP})(?![A-Za-z0-9_-])", t)
    dfp = re.search(rf"device_fp\s*:\s*({FP})(?![A-Za-z0-9_-])", t)
    if not (relay or rfp or dfp):
        raise ValueError("this is not a Connection card. It should contain relay, relay_fp and device_fp")
    for name, m in (("relay", relay), ("relay_fp", rfp), ("device_fp", dfp)):
        if not m: raise ValueError(f"the card is missing '{name}', or it was cut off when copied")
    kv = re.search(r"(?:^|\s)kit\s*:\s*(\d+\.\d+\.\d+)(?![\d.])", t)
    wf = re.search(r"workflows\s*:\s*instant\s+(on|off)\s*,?\s*(scheduled|clock)\s+(on|off)", t, re.I)
    return {"relay": relay.group(1), "relay_fp": rfp.group(1), "device_fp": dfp.group(1),
            "instant": (wf.group(1).lower() == "on") if wf else None, "scheduled": (wf.group(3).lower() == "on") if wf else None,
            "kit": kv.group(1) if kv else (("0.3.1" if wf.group(2).lower() == "clock" else "0.3") if wf else None)}
