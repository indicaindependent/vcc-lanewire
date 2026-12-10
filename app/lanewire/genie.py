"""Automation Genie: walks a beginner through a first automation with their Superagent.
Lanewire never runs the automation and never touches logins. It writes short prompts; the agent builds,
tests and reports with a plain-text card the user pastes back. Same rules as prompts.py: no secrets, fixed order."""
import re
from .prompts import FAIL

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
WHEN = {"schedule": "On a schedule", "event": "When something happens", "ask": "Only when I ask"}

def _clean(s, n=300):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s[:n] or "<not given>"

def capabilities():
    return f"""Goal: tell me what automations you can set up for me, so Lanewire's Automation Genie can plan one.

Steps:
1. Check, with your own tools, whether you can create scheduled or triggered workflows on my plan.
2. List the services I have connected to you, and say whether you can read my Base44 apps.
3. Don't create or change anything.

Reply with only this card, filled in:
LANEWIRE CAPABILITIES v1
workflows: yes or no
connected: <comma-separated service names, or none>
base44_apps: yes or no
{FAIL}"""

def parse_capabilities(text):
    t = str(text)
    if "LANEWIRE CAPABILITIES" not in t.upper() and "workflows:" not in t.lower():
        raise ValueError("this is not a Capabilities card. It starts with LANEWIRE CAPABILITIES v1")
    g = lambda k: (re.search(rf"{k}\s*:\s*([^\n]*)", t, re.I) or [None, ""])[1].strip()
    wf = g("workflows").lower().startswith("y")
    con = [c.strip() for c in g("connected").split(",") if c.strip() and c.strip().lower() != "none"][:30]
    return {"workflows": wf, "connected": con, "base44_apps": g("base44_apps").lower().startswith("y")}

def build(name, recipe, answers, when, schedule, lane, plan):
    r = RECIPES.get(recipe, RECIPES["custom"]); name = _clean(name, 60)
    src, what = _clean(answers.get("source")), _clean(answers.get("what"))
    if plan != "workflows" and when != "ask": when = "ask"
    run = {"schedule": f"Run it on a schedule: {_clean(schedule, 80)}. Create a scheduled workflow named \"Lanewire automation: {name}\" for it.",
           "event": f"Run it when this happens: {_clean(schedule, 120)}. Create a triggered workflow named \"Lanewire automation: {name}\" for it.",
           "ask": f"Don't create a workflow. Save it as a standing instruction named \"Lanewire automation: {name}\"; I'll run it with \"Run my Lanewire automation {name}\"."}[when]
    return f"""Goal: set up my first automation, "{name}" ({r['title'].lower()}), and post its results in my Lanewire lane "{lane}".

What I want: {what}
Where it comes from: {src}

Steps:
1. Check you can reach "{src}" with your own tools. If you need a connection or permission I haven't given, stop and tell me exactly what to connect in your settings.
2. {run}
3. Each run posts one short "update" in the lane "{lane}" as an LwOutbox record. If a run fails, post one "heads_up" there saying what failed.
4. Before spending money or sending anything to another person, post a "needs_you" question there with choices and wait.
5. Never put passwords, keys, card numbers or health records in a lane.
6. Run it once now as a test.

Check your work: the test run posted in "{lane}".

Reply with only this card, filled in:
LANEWIRE AUTOMATION CARD v1
name: {name}
runs: <schedule, trigger, or when I ask>
lane: {lane}
status: OK or PROBLEM
note: <one short line>
{FAIL}"""

def parse_card(text):
    t = str(text).replace("`", " ")
    g = lambda k: (re.search(rf"(?:^|\s){k}\s*:\s*([^\n]*?)(?=\s+(?:name|runs|lane|status|note)\s*:|$)", t, re.I | re.M) or [None, ""])[1].strip()
    name, lane = g("name"), g("lane")
    if not name or not lane:
        raise ValueError("this is not an Automation card. It should have name, runs, lane and status")
    st = g("status").upper()
    return {"name": name[:60], "runs": g("runs")[:120] or "unknown", "lane": lane[:60],
            "status": "OK" if st.startswith("OK") else "PROBLEM", "note": g("note")[:200]}

def action(kind, a, last_problem=""):
    n = a["name"]
    if kind == "run":     return f'Run my Lanewire automation "{n}" now and post the result in the lane "{a["lane"]}". Reply here in one line.'
    if kind == "explain": return f'In three short plain-English lines, explain what my Lanewire automation "{n}" does, when it runs and what it costs me in credits. Change nothing.'
    if kind == "pause":   return f'Pause my Lanewire automation "{n}": deactivate its workflow if it has one, or stop following its standing instruction. Delete nothing. Reply "Paused {n}".'
    if kind == "resume":  return f'Resume my Lanewire automation "{n}" exactly as it was. Reply "Resumed {n}".'
    if kind == "remove":  return f'Remove my Lanewire automation "{n}": archive its workflow if it has one and forget its standing instruction. Keep the lane and its messages. Reply "Removed {n}".'
    if kind == "fix":
        prob = f'\nThe last problem it posted: "{_clean(last_problem, 400)}"' if last_problem else "\nIt hasn't posted a problem; I just think it isn't working."
        return f"""Goal: fix my Lanewire automation "{n}".{prob}

Steps:
1. Find out why it fails, using its run history and your own tools.
2. Fix it if you can without new permissions. If you need a connection, tell me exactly what to connect.
3. Run it once to test.

Reply with an updated Automation card (LANEWIRE AUTOMATION CARD v1).
{FAIL}"""
    raise ValueError(kind)
