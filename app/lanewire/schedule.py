"""Timing for automations and the lane check. The APP turns a picked schedule into a cron line, so the agent never
has to guess what "every day at 8" means. The agent stores the cron in its locked LwSchedule table and the kit's
"Lanewire clock" workflow (every 15 minutes) runs whatever is due. So a run lands within 15 minutes of its time."""
import re

KINDS = {"daily": "Every day", "weekdays": "Every weekday (Mon-Fri)", "weekly": "Once a week", "hours": "Every few hours"}
DAYS = ("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")
EVERY = (1, 2, 3, 4, 6, 8, 12)
CHECK_EVERY = (1, 2, 4, 6, 12, 24)  # "when something changes": how often the agent looks

def _hm(t):
    m = re.fullmatch(r"\s*(\d{1,2}):(\d{2})\s*", str(t or ""))
    if not m: raise ValueError("Pick a time, for example 08:00.")
    h, mi = int(m.group(1)), int(m.group(2))
    if h > 23 or mi > 59: raise ValueError("Pick a time, for example 08:00.")
    return h, mi

def _ampm(h, mi):
    return f"{(h % 12) or 12}:{mi:02d} {'AM' if h < 12 else 'PM'}"

def to_cron(spec: dict) -> tuple[str, str]:
    """spec: {kind, time, day, every}. Returns (cron, plain words). Raises ValueError with a user-facing message."""
    k = (spec or {}).get("kind")
    if k == "hours":
        n = int(spec.get("every") or 0)
        if n not in EVERY: raise ValueError("Pick how many hours apart.")
        return f"0 */{n} * * *", ("every hour" if n == 1 else f"every {n} hours")
    if k == "check":  # used for "when something happens"
        n = int(spec.get("every") or 0)
        if n not in CHECK_EVERY: raise ValueError("Pick how often your agent should check.")
        if n == 24: return "0 9 * * *", "checks once a day at 9:00 AM"
        return f"0 */{n} * * *", ("checks every hour" if n == 1 else f"checks every {n} hours")
    h, mi = _hm(spec.get("time"))
    if k == "daily": return f"{mi} {h} * * *", f"every day at {_ampm(h, mi)}"
    if k == "weekdays": return f"{mi} {h} * * 1-5", f"every weekday at {_ampm(h, mi)}"
    if k == "weekly":
        d = spec.get("day")
        if d not in DAYS: raise ValueError("Pick a day of the week.")
        return f"{mi} {h} * * {DAYS.index(d)}", f"every {d} at {_ampm(h, mi)}"
    raise ValueError("Pick when it should run.")

# The lane check ("Check every few hours" lanes). Same cron the kit's setup step writes.
HOURS = (1, 2, 3, 4, 6, 8, 12, 24)
def lane_cron(hours: int) -> str:
    h = hours if hours in HOURS else 4
    return "0 9 * * *" if h == 24 else f"0 */{h} * * *"

CRON_RE = re.compile(r"^(\*|\*/\d{1,2}|\d{1,2}(-\d{1,2})?(,\d{1,2}(-\d{1,2})?)*)( (\*|\*/\d{1,2}|\d{1,2}(-\d{1,2})?(,\d{1,2}(-\d{1,2})?)*)){4}$")
def valid_cron(c: str) -> bool: return bool(CRON_RE.match(str(c or "")))
