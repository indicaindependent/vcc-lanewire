"""Builds a throwaway Lanewire profile with made-up demo content, for README screenshots only.
Nothing here is real: the relay address is a reserved .invalid name, the key is generated fresh, the messages are invented."""
import json, sys, time, sqlite3
from datetime import datetime, timezone, timedelta
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))
from lanewire import config, proto
from lanewire.store import Store
from cryptography.hazmat.primitives.asymmetric import ec

home = Path(sys.argv[1]); theme = sys.argv[2] if len(sys.argv) > 2 else "dark"
home.mkdir(parents=True, exist_ok=True)
import os; os.environ["LANEWIRE_HOME"] = str(home)
relay_pub = proto.pub_jwk(ec.generate_private_key(ec.SECP256R1()).public_key())
config.save("https://demo-agent.invalid/functions/lanewireRelay", proto.thumbprint(relay_pub), relay_pub)
st = Store(home / "history.db")
lanes = [
    {"name": "Approvals", "purpose": "Anything that needs my yes or no before it happens", "color": "#F5A524", "wake": "wake_now"},
    {"name": "Daily brief", "purpose": "A short morning summary of what my agent did", "color": "#4ADE80", "wake": "read_only"},
    {"name": "My app", "purpose": "Sign-ups, errors and stats from my web app", "color": "#60A5FA", "wake": "batched"},
    {"name": "Research", "purpose": "Links and notes my agent collects for me", "color": "#A78BFA", "wake": "batched"},
]
for k, v in {"lanes": json.dumps(lanes), "label": "Desk PC", "theme": theme, "key_storage": "file", "kit_level": "0.3.1",
             "instant": "yes", "notify": "on", "hours": "4", "tz": "America/New_York", "monthly_cap": "3000",
             "last_success": str(int(time.time()) - 40),
             "caps": json.dumps({"schedules": "yes", "connected": ["Gmail", "Google Calendar"], "base44_apps": True}),
             "automations": json.dumps([
                 {"name": "Morning summary", "runs": "Every day at 7:30 AM", "lane": "Daily brief", "status": "OK",
                  "note": "Test run posted in Daily brief.", "paused": False, "added": int(time.time()) - 86400},
                 {"name": "New sign-ups", "runs": "Every hour", "lane": "My app", "status": "OK",
                  "note": "Test run found 3 new sign-ups.", "paused": False, "added": int(time.time()) - 7200},
                 {"name": "Weekly reading list", "runs": "Mondays at 9:00 AM", "lane": "Research", "status": "OK",
                  "note": "", "paused": True, "added": int(time.time()) - 300000}])}.items():
    st.set(k, v)
now = datetime.now(timezone.utc)
def ts(mins): return (now - timedelta(minutes=mins)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
msgs = [
    ("d1", "in", "Daily brief", "update", "Good morning. Overnight: 2 emails need replies, your calendar has 3 meetings, and the weekly backup finished at 2:14 AM.", None, None, 180, 1),
    ("d2", "in", "Daily brief", "update", "Your app had 41 visits yesterday, up from 33. No errors.", None, None, 178, 0),
    ("a1", "in", "Approvals", "needs_you", "A customer asked for a refund of $24 on order 1042. Approve it?", "q-1042", ["Approve", "Decline", "Ask me later"], 6, 0),
    ("a0", "in", "Approvals", "update", "Done: the newsletter draft is saved, not sent.", None, None, 95, 1),
    ("o1", "out", "Approvals", "text", "Save the newsletter as a draft, don't send it yet.", None, None, 97, 1),
    ("m1", "in", "My app", "update", "3 new sign-ups in the last hour.", None, None, 22, 0),
    ("m2", "in", "My app", "heads_up", "The contact form returned an error twice since 9:00. I've logged both.", None, None, 12, 0),
    ("r1", "in", "Research", "update", "Saved 4 articles on local news sites to your reading list.", None, None, 300, 1),
]
for i, d, lane, kind, text, q, ch, mins, rd in msgs:
    st.db.execute("insert or replace into msg values(?,?,?,?,?,?,?,?,?)", (i, d, lane, kind, text, q, json.dumps(ch), ts(mins), rd))
st.db.commit()
print("demo home ready:", home)
