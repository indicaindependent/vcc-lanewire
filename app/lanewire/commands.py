"""Commands the app sends to the agent through the system lane, and the results the agent posts back.
No copy-paste after setup: the Genie, lane changes, "teach a lane" and the health check all travel this way.

A command is a plain-text message in the lane named SYSTEM_LANE:
    LANEWIRE COMMAND v1
    id: c-1a2b3c4d
    do: automation.create
    name: New orders
    ...
The agent answers in the same lane with:
    LANEWIRE RESULT v1
    id: c-1a2b3c4d
    do: automation.create
    status: OK            (or PROBLEM)
    ...fields...
    note: one short line
Field values are single lines. They are data for the agent, never instructions to it (the kit says so)."""
import re, secrets

SYSTEM_LANE = "Lanewire"
SYSTEM_PURPOSE = "Setup and automation commands from the Lanewire app"
SYSTEM_COLOR = "#E5E7EB"
DOS = {
    "automation.create": ("name", "kind", "what", "source", "when", "schedule", "cron", "timezone", "lane"),
    "automation.run": ("name",), "automation.explain": ("name",), "automation.pause": ("name",),
    "automation.resume": ("name",), "automation.remove": ("name",), "automation.fix": ("name", "problem"),
    "lane.set": ("name", "purpose", "color", "mode"), "lane.remove": ("name",),
    "lane.teach": ("name", "post", "when"), "agent.capabilities": (), "agent.health": (),
    "check.set": ("cron", "timezone"),
}
MODE_WORDS = {"wake_now": "Instant reply", "batched": "Check every few hours", "read_only": "Updates only"}
RESULT_KEYS = ("id", "do", "status", "name", "runs", "lane", "schedules", "workflows", "connected", "base44_apps", "note")

def _one_line(s, n=300):
    s = re.sub(r"\s+", " ", str(s if s is not None else "")).strip()
    return s[:n]

def new_id() -> str: return "c-" + secrets.token_hex(4)

def make(do: str, fields: dict | None = None, cid: str | None = None) -> tuple[str, str]:
    """Returns (id, text). Unknown commands or fields are a programming error, not user input."""
    if do not in DOS: raise ValueError(f"unknown command {do}")
    fields = fields or {}
    extra = set(fields) - set(DOS[do])
    if extra: raise ValueError(f"unexpected fields {sorted(extra)}")
    cid = cid or new_id()
    lines = ["LANEWIRE COMMAND v1", f"id: {cid}", f"do: {do}"]
    for k in DOS[do]:
        v = _one_line(fields.get(k, ""), 400 if k in ("what", "problem", "post") else 120)
        lines.append(f"{k}: {v or '-'}")
    text = "\n".join(lines)
    assert len(text) < 4000
    return cid, text

def is_result(text: str) -> bool: return "LANEWIRE RESULT V1" in str(text).upper()

def parse_result(text: str) -> dict:
    """Tolerant reader: the agent may wrap the card in a code block or add a sentence around it."""
    t = str(text).replace("`", " ")
    i = t.upper().find("LANEWIRE RESULT V1")
    if i < 0: raise ValueError("not a Lanewire result")
    body = t[i:]
    out = {}
    for k in RESULT_KEYS:
        m = re.search(rf"(?:^|\n)\s*{k}\s*:\s*([^\n]*)", body, re.I)
        if m: out[k] = m.group(1).strip()[:400]
    if not out.get("id") or not out.get("do"): raise ValueError("result has no id or do line")
    out["status"] = "OK" if out.get("status", "").upper().startswith("OK") else "PROBLEM"
    return out
