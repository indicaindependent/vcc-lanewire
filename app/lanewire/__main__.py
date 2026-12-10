"""Lanewire (working name) command-line client.
  lanewire hello-agent            print the public key block to paste into your Superagent
  lanewire connect                paste the Connection card your agent replies with
  lanewire sync | watch           send queued replies, fetch new messages
  lanewire inbox                  show unread messages (and mark them read)
  lanewire send LANE TEXT [--reply-to QUESTION_ID]
  lanewire lanes | doctor | selftest LANE
"""
import argparse, json, sys, time
from pathlib import Path
from . import proto, card, config, selftest
from .keys import KeyStore
from .client import Client, RelayError
from .store import Store
from .sync import Syncer, BudgetExhausted

def main(argv=None):
    ap = argparse.ArgumentParser(prog="lanewire", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", nargs="?", default="gui", choices=["gui", "hello-agent", "connect", "sync", "watch", "inbox", "send", "lanes", "doctor", "selftest", "tzcheck"])
    ap.add_argument("args", nargs="*"); ap.add_argument("--reply-to"); ap.add_argument("--card-file", type=Path)
    ap.add_argument("--key-file", type=Path, help="tests only: keep the device key in a file instead of the keyring")
    a = ap.parse_args(argv)
    if a.cmd == "tzcheck":  # build smoke test: the zone database ships with the app
        from zoneinfo import ZoneInfo; from datetime import datetime
        print("tz ok", datetime.now(ZoneInfo("America/New_York")).isoformat()); return 0
    if a.cmd == "gui":
        from .gui import main as gui_main; gui_main(); return 0
    priv = KeyStore(file_path=a.key_file).load_or_create(); jwk = proto.pub_jwk(priv.public_key()); fp = proto.thumbprint(jwk)
    if a.cmd == "hello-agent":
        print(f"device_fp: {fp}\ndevice_jwk: {json.dumps(jwk, separators=(',', ':'))}\n(short: {proto.short_fp(fp)})"); return 0
    if a.cmd == "connect":
        text = a.card_file.read_text() if a.card_file else sys.stdin.read()
        f = card.parse(text)
        if f["device_fp"] != fp: print("STOP: the card names a different computer key than this one. Nothing was saved."); return 2
        c = Client(f["relay"], priv); h = c.hello()
        if h["relay_fp"] != f["relay_fp"]: print("STOP: the relay answering at that address is not the one on the card. Nothing was saved."); return 2
        c.relay_jwk = h["relay_jwk"]; lanes = c.call("lanes")
        config.save(f["relay"], f["relay_fp"], h["relay_jwk"])
        print(f"Connected. Relay {proto.short_fp(f['relay_fp'])}, this computer {proto.short_fp(fp)}. Lanes: {', '.join(l['name'] for l in lanes) or 'none yet'}"); return 0
    cfg = config.load(); c = Client(cfg["relay"], priv, cfg["relay_jwk"]); st = Store(config.home() / "history.db")
    sy = Syncer(c, st, int(cfg.get("monthly_cap", 3000)))
    try:
        if a.cmd == "send":
            if len(a.args) != 2: print("usage: lanewire send LANE TEXT"); return 2
            st.enqueue(a.args[0], a.args[1], a.reply_to); r = sy.run_once(manual=True)
            print(f"sent {r['sent']}, refused {r['failed']}, received {r['received']}"); return 0 if not r["failed"] else 1
        if a.cmd == "sync": print(json.dumps(sy.run_once(manual=True))); return 0
        if a.cmd == "watch":
            while True:
                r = sy.run_once(); wait = sy.next_interval(int(cfg.get("interval", 300)))
                if r["received"]: print(f"{r['received']} new; run `lanewire inbox`")
                time.sleep(wait)
        if a.cmd == "inbox":
            rows = st.unread()
            for i, lane, kind, text, qid, choices, created in rows:
                tag = {"needs_you": "NEEDS YOU", "heads_up": "HEADS-UP"}.get(kind, "UPDATE")
                ch = json.loads(choices or "null")
                print(f"[{lane}] {tag}  {created[:16]}\n  {text}" + (f"\n  answer: lanewire send {lane} \"<{' / '.join(ch)}>\" --reply-to {qid}" if qid else ""))
            st.mark_read([r[0] for r in rows]); print(f"{len(rows)} unread"); return 0
        if a.cmd == "lanes":
            st.count_call(); [print(f"{l['name']:<20} {l['wake']:<10} {l['purpose']}") for l in c.call("lanes")]; return 0
        if a.cmd == "doctor":
            checks = []; t0 = time.time(); st.count_call(); h = c.hello()
            checks.append(("relay reachable", True, f"{int((time.time()-t0)*1000)} ms"))
            checks.append(("relay key matches the pinned one", h["relay_fp"] == cfg["relay_fp"], proto.short_fp(h["relay_fp"])))
            skew = abs(h["ts"] - time.time()); checks.append(("clock within 5 minutes of the relay", skew < 240, f"{skew:.0f} s off"))
            used = st.calls_used(); checks.append(("monthly call budget", used < int(cfg.get('monthly_cap', 3000)), f"{used} of {cfg.get('monthly_cap', 3000)} used"))
            last = st.get("last_success"); checks.append(("last successful sync", bool(last), time.strftime('%Y-%m-%d %H:%M', time.localtime(int(last))) if last else "never"))
            for n, ok, note in checks: print(("OK   " if ok else "FAIL ") + f"{n}  [{note}]")
            return 0 if all(ok for _, ok, _ in checks) else 1
        if a.cmd == "selftest":
            res = selftest.run(c, a.args[0] if a.args else "")
            for n, ok, note in res: print(("PASS " if ok else "FAIL ") + n + "  [" + note + "]")
            print(f"{sum(ok for _, ok, _ in res)} of {len(res)}"); return 0 if all(ok for _, ok, _ in res) else 1
    except BudgetExhausted as e: print(f"Paused to stay under your monthly cap: {e}"); return 3
    except RelayError as e: print(f"The relay refused or could not be reached: {e}"); return 4

if __name__ == "__main__": sys.exit(main())
