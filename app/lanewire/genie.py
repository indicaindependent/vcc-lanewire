"""Automation Genie: walks a beginner through a first automation with their Superagent.
Lanewire never runs the automation and never touches logins. It sends a command through the system lane;
the agent builds, tests and posts a result card back, which the app reads on its own. No copy-paste."""
import re
from . import commands, schedule as sched

RECIPES = {
    "app_data": {"title": "Get data from an app I use", "blurb": "Pull numbers, new records or a list from an app and post it in a lane.",
                 "fields": [("source", "Which app or service?", "e.g. my Base44 shop app, Google Sheets, Notion"),
                            ("what", "What do you want from it?", "e.g. new orders since yesterday, with totals")]},
    "summary":  {"title": "A morning summary", "blurb": "One short message a day about the things you care about.",
                 "fields": [("what", "What should it cover?", "e.g. my calendar, new emails from clients, app errors"),
                            ("source", "Where should it look?", "e.g. Google Calendar and Gmail")]},
    "watch":    {"title": "Tell me when something changes", "blurb": "Your agent checks something and only speaks up when it changes.",
                 "fields": [("source", "What should it watch?", "e.g. a web page, a price, my app's error log"),
                            ("what", "What counts as a change worth telling you?", "e.g. price drops below $50")]},
    "custom":   {"title": "Something else", "blurb": "Describe it in your own words. The Genie still keeps it safe and testable.",
                 "fields": [("what", "What should happen?", "e.g. every Friday, list the week's new sign-ups"),
                            ("source", "Where does the information come from?", "e.g. my Base44 app")]},
}
WHEN = {"schedule": "On a schedule", "event": "When something happens", "ask": "Only when I press Run now"}

def _clean(s, n=300):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s[:n] or "<not given>"

def create(name, recipe, answers, when, spec, lane, tz):
    """Returns (command id, text). `spec` is the picked schedule; the app computes the cron (schedule.py).
    Raises ValueError with a user-facing message if the schedule is incomplete."""
    r = RECIPES.get(recipe, RECIPES["custom"])
    when = when if when in WHEN else "ask"
    cron, words, zone = "-", "when I press Run now", "-"
    if when != "ask":
        cron, words = sched.to_cron(spec if when == "schedule" else {"kind": "check", "every": (spec or {}).get("every")})
        zone = tz
    return commands.make("automation.create", {
        "name": _clean(name, 60), "kind": r["title"], "what": _clean(answers.get("what")), "source": _clean(answers.get("source")),
        "when": when, "schedule": words, "cron": cron, "timezone": zone, "lane": lane})

ACTIONS = ("run", "explain", "fix", "pause", "resume", "remove")
def action(kind, a, last_problem=""):
    if kind not in ACTIONS: raise ValueError(kind)
    f = {"name": a["name"]}
    if kind == "fix": f["problem"] = _clean(last_problem, 400) if last_problem else "no problem posted; I think it isn't working"
    return commands.make("automation." + kind, f)

def capabilities(): return commands.make("agent.capabilities")
