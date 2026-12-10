"""The only copy-paste prompts left: setup and setup changes. Everything after setup travels as a command
through the system lane (commands.py). Short, fixed section order, never a secret."""
from .commands import SYSTEM_LANE, SYSTEM_PURPOSE, SYSTEM_COLOR, MODE_WORDS
FAIL = "If a step fails, stop and tell me which one. Don't improvise. Never show me a secret."
LABEL = MODE_WORDS
HOURS = (1, 2, 3, 4, 6, 8, 12, 24)

def cron(hours: int) -> str:
    h = hours if hours in HOURS else 4
    return "0 9 * * *" if h == 24 else f"0 */{h} * * *"

def _lanes(lanes):
    return "\n".join(f'- "{l["name"]}": {l["purpose"]} (colour {l["color"]}, {LABEL[l["wake"]]})' for l in lanes)

def connect(lanes, device_fp, device_jwk, label, skill_url, kit_sha, hours=4, tz="America/New_York"):
    return f"""Goal: connect Lanewire on my computer "{label}" to you, so we can talk in labelled lanes without copy-pasting.

You'll need: your bash, table, backend function and workflow tools.

Steps:
1. Download {skill_url} and check its SHA-256 is {kit_sha}. If it isn't, stop.
2. Follow that file's sections 1 to 7 exactly, all in this one reply, and save it as your Lanewire skill as it says.
3. Scheduled checks: cron {cron(hours)}, timezone {tz}.
4. My lanes:
{_lanes(lanes)}
5. My computer's public key (not a secret):
device_fp: {device_fp}
device_jwk: {device_jwk}

Check your work: the table lock check passed, the relay answered hello, and the "{SYSTEM_LANE}" lane exists.

Reply with only the Connection card, including its workflows line.
{FAIL}"""

def change_setup(hours=4, tz="America/New_York"):
    """Setup modification only: the scheduled check's timing. Lanes change through commands, not this."""
    return f"""Goal: change when Lanewire's scheduled check runs.

Steps:
1. Update the "Lanewire scheduled check" workflow's schedule to cron {cron(hours)}, timezone {tz}. Change nothing else in it.
2. If that workflow doesn't exist, follow Lanewire SKILL.md section 7 to create it.

Check your work: read the workflow back.

Reply with one line: the new schedule.
{FAIL}"""

def revoke(device_fp, label):
    return f"""Goal: lock my computer "{label}" out of Lanewire. It may be lost or replaced.

Steps:
1. Create an LwRevocation record with device_fp {device_fp} and reason "revoked by owner".
2. Do not delete anything else.

Reply with "Revoked {label}" and the date.
{FAIL}"""

def all_prompts(lanes, device_fp, device_jwk, label, kit_url, kit_sha, hours=4, tz="America/New_York"):
    return {"connect": connect(lanes, device_fp, device_jwk, label, kit_url + "SKILL.md", kit_sha, hours, tz),
            "change_setup": change_setup(hours, tz), "revoke": revoke(device_fp, label)}
