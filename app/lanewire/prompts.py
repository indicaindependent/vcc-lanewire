"""The five copy-paste prompts. Short, fixed section order, never a secret, written in the user's own lane words."""
import json
FAIL = "If a step fails, stop and tell me which one. Don't improvise. Never show me a secret."
WAKE = {"wake_now": "wake now", "batched": "batched", "read_only": "read only"}

def _lanes(lanes):
    return "\n".join(f'- "{l["name"]}": {l["purpose"]} (colour {l["color"]}, {WAKE[l["wake"]]})' for l in lanes)

def connect(lanes, device_fp, device_jwk, label, skill_url, kit_sha):
    return f"""Goal: connect Lanewire on my computer "{label}" to you, so we can talk in labelled lanes.

You'll need: your bash tool, your table tools and your backend function tool.

Steps:
1. Download {skill_url} and check its SHA-256 is {kit_sha}. If it isn't, stop.
2. Follow SKILL.md sections 1 to 5 exactly.
3. My lanes:
{_lanes(lanes)}
4. My computer's public key (not a secret):
device_fp: {device_fp}
device_jwk: {device_jwk}

Check your work: SKILL.md step 2 lock check passed, and the relay answered hello.

Reply with only the Connection card from SKILL.md section 5.
{FAIL}"""

def change_lanes(lanes):
    return f"""Goal: update my Lanewire lanes to exactly this list.

Steps:
1. For each lane below, create or update its LwLane record by name.
2. Delete any LwLane record whose name is not in the list. Keep its old messages.
{_lanes(lanes)}

Check your work: read LwLane back and compare it with the list.

Reply with the lane names you now have, one per line.
{FAIL}"""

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
4. List LwLane names.

Reply in four short lines, one per step, each starting OK or PROBLEM.
{FAIL}"""

def revoke(device_fp, label):
    return f"""Goal: lock my computer "{label}" out of Lanewire. It may be lost or replaced.

Steps:
1. Create an LwRevocation record with device_fp {device_fp} and reason "revoked by owner".
2. Do not delete anything else.

Reply with "Revoked {label}" and the date.
{FAIL}"""

def all_prompts(lanes, device_fp, device_jwk, label, kit_url, kit_sha, teach_lane):
    return {"connect": connect(lanes, device_fp, device_jwk, label, kit_url + "SKILL.md", kit_sha), "change_lanes": change_lanes(lanes),
            "teach": teach(teach_lane, "<what you want here>", "<when>"), "health": health(), "revoke": revoke(device_fp, label)}
