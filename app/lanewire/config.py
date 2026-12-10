"""Linux config: a commented TOML file the user can read. Written by `connect`, never holds a secret."""
import json, os, tomllib
from pathlib import Path
def home() -> Path: return Path(os.environ.get("LANEWIRE_HOME") or Path.home() / ".config" / "lanewire")
TEMPLATE = """# Lanewire settings. Safe to read and share: nothing in here is secret.
# The device's private key is in your system keyring, not in this file.

# Your Superagent's relay, pinned when you pasted the Connection card. Do not edit by hand.
relay = "{relay}"
relay_fp = "{relay_fp}"
relay_jwk = '{relay_jwk}'

# Most calls this computer may make in one calendar month (UTC). Every call counts, including retries.
# Free plan: 100 integration credits a month is about 10,000 calls in total for your whole app.
monthly_cap = {cap}

# Seconds between checks while you are watching (`lanewire watch`). The app may wait longer to stay under the cap.
interval = {interval}
"""
def load() -> dict:
    f = home() / "config.toml"
    if not f.exists(): raise SystemExit("Not connected yet. Run: lanewire connect")
    c = tomllib.loads(f.read_text()); c["relay_jwk"] = json.loads(c["relay_jwk"]); return c
def save(relay, relay_fp, relay_jwk, cap=3000, interval=300):
    f = home() / "config.toml"; f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(TEMPLATE.format(relay=relay, relay_fp=relay_fp, relay_jwk=json.dumps(relay_jwk, separators=(",", ":")), cap=cap, interval=interval))
