"""The copy-paste prompts. Short, fixed section order, never a secret, written in the user's own lane words."""
FAIL = "If a step fails, stop and tell me which one. Don't improvise. Never show me a secret."
# Internal mode ids never change (the relay and tables use them). What people see depends on the plan.
LABEL = {"workflows": {"wake_now": "Instant reply", "batched": "Scheduled check", "read_only": "Updates only"},
         "free": {"wake_now": "Answer when I ask", "batched": "Answer when I ask", "read_only": "Updates only"}}
HOURS = (1, 2, 3, 4, 6, 8, 12, 24)

def cron(hours: int) -> str:
    h = hours if hours in HOURS else 4
    return "0 9 * * *" if h == 24 else f"0 */{h} * * *"

def _lanes(lanes, plan):
    return "\n".join(f'- "{l["name"]}": {l["purpose"]} (colour {l["color"]}, {LABEL[plan][l["wake"]]})' for l in lanes)

def _plan_lines(plan, hours, tz):
    if plan == "workflows":
        return f"Plan: with workflows. Scheduled checks: cron {cron(hours)}, timezone {tz}."
    return "Plan: without workflows. I'll ask you to check my lanes; don't create workflows."

def connect(lanes, device_fp, device_jwk, label, skill_url, kit_sha, plan="free", hours=4, tz="America/New_York"):
    secs = "1 to 5 and 7" if plan == "workflows" else "1 to 5"
    return f"""Goal: connect Lanewire on my computer "{label}" to you, so we can talk in labelled lanes.

You'll need: your bash, table, backend function{' and workflow' if plan == 'workflows' else ''} tools.

Steps:
1. Download {skill_url} and check its SHA-256 is {kit_sha}. If it isn't, stop.
2. Follow that file's sections {secs} exactly, all in this one reply.
3. {_plan_lines(plan, hours, tz)}
4. My lanes:
{_lanes(lanes, plan)}
5. My computer's public key (not a secret):
device_fp: {device_fp}
device_jwk: {device_jwk}

Check your work: the table lock check passed and the relay answered hello.

Reply with only the Connection card.
{FAIL}"""

def change_setup(lanes, plan="free", hours=4, tz="America/New_York"):
    wf = ("\n3. Then follow Lanewire SKILL.md section 7 so the workflows match these lanes (create or archive)."
          if plan == "workflows" else "\n3. Archive any \"Lanewire instant reply\" or \"Lanewire scheduled check\" workflow.")
    return f"""Goal: update my Lanewire setup to exactly this.

{_plan_lines(plan, hours, tz)}
My lanes:
{_lanes(lanes, plan)}

Steps:
1. For each lane above, create or update its LwLane record by name (mode words as in SKILL.md section 4).
2. Delete any LwLane record whose name is not listed. Keep its old messages.{wf}

Check your work: read LwLane back and compare it with the list.

Reply with the lane names and their modes, one per line.
{FAIL}"""

def check_now():
    return "Check my Lanewire lanes now: handle every unhandled LwInbox message as SKILL.md section 6 says, answering in each message's own lane. Reply here in one line."

def teach(lane, what, when):
    return f"""Goal: learn what to post in my Lanewire lane "{lane['name']}".

What it's for: {lane['purpose']}
Post there: {what}
When: {when}

Steps:
1. Remember this as a standing instruction for that lane only.
2. Post one short "update" in the lane now, saying what you will send there, so I can check you understood.

Use "needs_you" with choices only when you need my answer. {FAIL}"""

def health():
    return f"""Goal: check my Lanewire connection.

Steps:
1. Call lanewireRelay with {{"act":"hello"}} and report relay_fp.
2. Read LwDevice, LwRelayState and LwNonce with your own read tool. Each must return no records.
3. Count LwInbox records where handled is false, per lane.
4. List LwLane names with their mode, and any Lanewire workflows with their status.

Reply in four short lines, one per step, each starting OK or PROBLEM.
{FAIL}"""

def revoke(device_fp, label):
    return f"""Goal: lock my computer "{label}" out of Lanewire. It may be lost or replaced.

Steps:
1. Create an LwRevocation record with device_fp {device_fp} and reason "revoked by owner".
2. Do not delete anything else.

Reply with "Revoked {label}" and the date.
{FAIL}"""

def all_prompts(lanes, device_fp, device_jwk, label, kit_url, kit_sha, teach_lane, plan="free", hours=4, tz="America/New_York"):
    return {"connect": connect(lanes, device_fp, device_jwk, label, kit_url + "SKILL.md", kit_sha, plan, hours, tz),
            "change_setup": change_setup(lanes, plan, hours, tz), "check_now": check_now(),
            "teach": teach(teach_lane, "<what you want here>", "<when>"), "health": health(), "revoke": revoke(device_fp, label)}
