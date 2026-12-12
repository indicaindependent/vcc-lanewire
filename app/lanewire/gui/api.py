"""Everything the window can ask for. Each public method is called from JavaScript and returns plain JSON data.
Nothing here ever returns the private key or any secret."""
import json, os, time, threading
from pathlib import Path
from .. import proto, card, config, prompts, selftest, genie, commands, APP_NAME, __version__
from ..commands import SYSTEM_LANE
from ..keys import KeyStore, keyring_available
from ..client import Client, RelayError, RelayBusy
from ..store import Store
from ..sync import Syncer

STARTERS = [
    {"name": "Daily brief", "purpose": "One short summary each morning", "color": "#4ADE80", "wake": "read_only"},
    {"name": "Approvals", "purpose": "Ask me before you spend or send anything", "color": "#F5A524", "wake": "wake_now"},
    {"name": "My app", "purpose": "Builds, errors and deploys", "color": "#60A5FA", "wake": "batched"},
    {"name": "Errands", "purpose": "Things you are doing for me, and when they are done", "color": "#C084FC", "wake": "batched"},
]
COLORS = ["#4ADE80", "#F5A524", "#60A5FA", "#C084FC", "#FB7185", "#2DD4BF", "#E5E7EB"]

KIT_LEVEL = "0.3.3"  # the kit whose Connection card says "kit: 0.3.3"; older agents are asked for one setup-update paste

def _kit(st=None):
    """Where the agent downloads the setup kit. Settings > Advanced can point at a test copy (address + SHA-256)."""
    k = json.loads((Path(__file__).resolve().parents[1] / "kit.json").read_text())
    url = (st.get("kit_url") if st else None) or os.environ.get("LANEWIRE_KIT_URL") or k["skill_url"]
    sha = (st.get("kit_sha") if st else None) or os.environ.get("LANEWIRE_KIT_SHA") or k["skill_sha256"]
    return url, sha

def tz_valid(tz: str) -> bool:
    """True for a real IANA zone name. Windows has no built-in zone database, so the app ships `tzdata`;
    if that is ever missing, fall back to the shape of a zone name rather than refusing every zone."""
    import re
    from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
    try:
        ZoneInfo(tz); return True
    except ZoneInfoNotFoundError:
        try:
            ZoneInfo("America/New_York")  # the database works, so this name really is unknown
            return False
        except ZoneInfoNotFoundError:
            return bool(re.fullmatch(r"UTC|[A-Z][A-Za-z_]+(/[A-Za-z0-9_+\-]+){1,2}", tz))
    except Exception:
        return False

def _local_tz():
    try:
        import tzlocal; return str(tzlocal.get_localzone())
    except Exception:
        pass
    try:
        p = Path("/etc/timezone")
        if p.exists(): return p.read_text().strip()
        link = os.path.realpath("/etc/localtime")
        if "zoneinfo/" in link: return link.split("zoneinfo/", 1)[1]
    except Exception:
        pass
    return ""

class Api:
    def __init__(self, home: Path | None = None):
        if home: os.environ["LANEWIRE_HOME"] = str(home)
        self.home = config.home(); self.home.mkdir(parents=True, exist_ok=True)
        self.st = Store(self.home / "history.db"); self._lock = threading.Lock(); self._focused = True
        self._priv = None; self._client = None; self._sync = None

    # ---- key and connection
    def _key(self):
        if self._priv is None:
            use_file = self.st.get("key_storage") == "file" or not keyring_available()
            self._priv = KeyStore(file_path=(self.home / "device.key") if use_file else None).load_or_create()
            self.st.set("key_storage", "file" if use_file else "keyring")
        return self._priv
    def _connected(self):
        if self._client is None and (self.home / "config.toml").exists():
            cfg = config.load(); self._cfg = cfg
            self._client = Client(cfg["relay"], self._key(), cfg["relay_jwk"])
            self._sync = Syncer(self._client, self.st, int(self.st.get("monthly_cap", cfg.get("monthly_cap", 3000))))
        return self._client

    # ---- read
    def status(self):
        c = self._connected(); jwk = proto.pub_jwk(self._key().public_key()); fp = proto.thumbprint(jwk)
        lanes = json.loads(self.st.get("lanes", "[]"))
        unread = {l: n for l, n in self.st.db.execute("select lane, count(*) from msg where dir='in' and read=0 group by lane").fetchall()}
        need = {l: n for l, n in self.st.db.execute("select lane, count(*) from msg where dir='in' and read=0 and kind='needs_you' group by lane").fetchall()}
        last = self.st.get("last_success")
        return {"app": APP_NAME, "connected": bool(c), "label": self.st.get("label", ""), "device_short": proto.short_fp(fp),
                "relay_short": proto.short_fp(self._cfg["relay_fp"]) if c else "", "lanes": lanes,
                "unread": unread, "needs_you": need, "calls_used": self.st.calls_used(),
                "monthly_cap": int(self.st.get("monthly_cap", 3000)), "interval": int(self.st.get("interval", 300)),
                "last_sync": int(last) if last else None, "busy_until": int(self.st.get("busy_until", "0") or 0),
                "theme": self.st.get("theme", "dark"), "key_storage": self.st.get("key_storage", "keyring"),
                "notify": self.st.get("notify", "off"), "instant": self.st.get("instant", "unknown"),
                "needs_upgrade": bool(c) and self.st.get("kit_level", "") != KIT_LEVEL,
                "hours": int(self.st.get("hours", 4)), "tz": self.st.get("tz", "") or _local_tz(),
                "kit_custom": bool(self.st.get("kit_url")),
                "agent_log": self._log_count()}
    def messages(self, lane):
        rows = self.st.db.execute("select id,dir,kind,text,question_id,choices,created,read from msg where lane=? order by created", (lane,)).fetchall()
        answered = {r[0] for r in self.st.db.execute("select in_reply_to from queue where in_reply_to != ''").fetchall()}
        out = [{"id": i, "dir": d, "kind": k, "text": t, "question_id": q, "choices": json.loads(c or "null"), "created": cr,
                "answered": bool(q and q in answered)} for i, d, k, t, q, c, cr, rd in rows]
        self.st.db.execute("update msg set read=1 where lane=? and dir='in'", (lane,)); self.st.db.commit()
        return out

    def summaries(self):
        out = {}
        for lane, kind, text, created in self.st.db.execute("select lane, kind, text, created from msg m where created = (select max(created) from msg where lane=m.lane)").fetchall():
            out[lane] = {"kind": kind, "text": text[:140], "created": created}
        return out

    # ---- wizard
    def wizard_starters(self): return {"starters": STARTERS, "colors": COLORS, "keyring": keyring_available(),
                                       "hours": int(self.st.get("hours", 4)),
                                       "tz": self.st.get("tz", "") or _local_tz() or "America/New_York"}
    def _clean_lanes(self, lanes):
        clean = []
        for l in lanes[:8]:
            name = str(l.get("name", "")).strip()[:40]; purpose = str(l.get("purpose", "")).strip()[:120]
            if not name or not purpose: return None, "Every lane needs a name and a one-line purpose."
            if name.lower() == SYSTEM_LANE.lower(): return None, f'"{SYSTEM_LANE}" is reserved for the app itself. Pick another name.'
            if any(x["name"].lower() == name.lower() for x in clean): return None, f'Two lanes are called "{name}".'
            clean.append({"name": name, "purpose": purpose, "color": l.get("color") if l.get("color") in COLORS else COLORS[0],
                          "wake": l.get("wake") if l.get("wake") in ("wake_now", "batched", "read_only") else "batched"})
        if not clean: return None, "Add at least one lane."
        return clean, ""
    def wizard_save(self, lanes, label, hours=4, tz=""):
        clean, err = self._clean_lanes(lanes)
        if err: return {"ok": False, "error": err}
        label = (str(label).strip() or "My computer")[:40]
        r = self._set_schedule(hours, tz)
        if not r["ok"]: return r
        self.st.set("lanes", json.dumps(clean)); self.st.set("label", label)
        return {"ok": True, "prompt": self.prompt("connect")}
    def _set_schedule(self, hours, tz):
        from ..prompts import HOURS
        try: hours = int(hours)
        except Exception: hours = 4
        if hours not in HOURS: return {"ok": False, "error": "Pick how often the scheduled check runs."}
        tz = (str(tz).strip() or _local_tz() or "America/New_York")[:64]
        if not tz_valid(tz):
            return {"ok": False, "error": f'"{tz}" is not a time zone name, for example America/New_York.'}
        changed = (str(hours) != self.st.get("hours", "4")) or (tz != self.st.get("tz", ""))
        self.st.set("hours", str(hours)); self.st.set("tz", tz)
        return {"ok": True, "changed": changed}
    def lanes_save(self, lanes):
        """Settings: lane changes go to the agent as commands through the system lane. No prompt to paste."""
        clean, err = self._clean_lanes(lanes)
        if err: return {"ok": False, "error": err}
        if not self._connected(): self.st.set("lanes", json.dumps(clean)); return {"ok": True, "sent": 0}
        old = {l["name"]: l for l in json.loads(self.st.get("lanes", "[]"))}
        new = {l["name"]: l for l in clean}
        changes = [("lane_set", {"name": n, "purpose": l["purpose"], "color": l["color"], "wake": l["wake"]})
                   for n, l in new.items() if old.get(n) != l] + [("lane_remove", {"name": n}) for n in old if n not in new]
        sent = direct = 0
        for act, body in changes:
            # Kit 0.3.2+: the relay applies lane changes itself, instantly and without waking the agent.
            try: self._client.call(act, body); direct += 1; continue
            except RelayError as e:
                if str(e) != "unknown action": return {"ok": False, "error": f'Your agent\'s relay refused the change to "{body["name"]}": {e}'}
            except OSError as e: return {"ok": False, "error": f"Could not reach your agent's relay: {e}"}
            if act == "lane_set":   # older relay: ask the agent, as 0.3.1 did
                self._command("lane.set", {"name": body["name"], "purpose": body["purpose"], "color": body["color"], "mode": commands.MODE_WORDS[body["wake"]]}, body["name"])
            else:
                self._command("lane.remove", {"name": body["name"]}, body["name"])
            sent += 1
        self.st.set("lanes", json.dumps(clean))
        r = self.sync_now() if sent else {"ok": True}
        return {"ok": True, "sent": sent, "applied": direct, "sync": r}
    def schedule_save(self, hours, tz):
        """The lane check's timing is data in the agent's LwSchedule table (kit 0.3.1), so a change is a command, not a paste."""
        r = self._set_schedule(hours, tz)
        if not r["ok"]: return r
        if not (r["changed"] and self._connected()): return {"ok": True, "sent": 0}
        from ..schedule import lane_cron
        self._command("check.set", {"cron": lane_cron(int(self.st.get("hours", 4))), "timezone": self.st.get("tz")}, "lane check")
        return {"ok": True, "sent": 1, "sync": self.sync_now()}
    def open_agent(self):
        """Opens the owner's Superagent chat in their browser. The address comes from the relay on the card."""
        import re, webbrowser
        if not self._connected(): return {"ok": False, "error": "Not connected yet."}
        m = re.match(r"https://base44\.app/api/apps/([0-9a-f]{24})/functions/", self._cfg["relay"])
        if not m: return {"ok": False, "error": "Could not work out your agent's address."}
        webbrowser.open("https://app.base44.com/superagent/" + m.group(1)); return {"ok": True}
    # ---- about
    ABOUT_LINKS = ("https://github.com/indicaindependent",)
    def about(self):
        return {"version": __version__, "badge": "https://badge.osintnet.uk/badge.svg?dynamic", "github": self.ABOUT_LINKS[0]}
    def open_url(self, url):
        import webbrowser
        if url not in self.ABOUT_LINKS: return {"ok": False}
        webbrowser.open(url); return {"ok": True}

    # ---- commands through the system lane (no copy-paste after setup)
    def _cmds(self): return json.loads(self.st.get("cmds", "[]"))
    def _save_cmds(self, c): self.st.set("cmds", json.dumps(c[-60:]))
    def _command(self, do, fields=None, subject="", made=None, request=None):
        cid, text = made if made else commands.make(do, fields or {})
        self.st.enqueue(SYSTEM_LANE, text, None)
        c = self._cmds(); rec = {"id": cid, "do": do, "subject": subject, "sent": int(time.time()), "status": "waiting", "note": ""}
        if request: rec["request"] = request  # kept on this computer only, so "Help me fix" can refill the Genie
        c.append(rec); self._save_cmds(c)
        return cid
    def _process_results(self):
        """Reads result cards the agent posted in the system lane and applies them. Safe to run repeatedly."""
        done = set(json.loads(self.st.get("results_seen", "[]")))
        rows = self.st.db.execute("select id, text from msg where lane=? and dir='in' order by created", (SYSTEM_LANE,)).fetchall()
        cmds, autos, changed = self._cmds(), self._autos(), False
        for mid, text in rows:
            if mid in done or not commands.is_result(text): continue
            done.add(mid); changed = True
            try: r = commands.parse_result(text)
            except ValueError: continue
            mine = next((c for c in cmds if c["id"] == r["id"]), None)
            if not mine: continue  # only results for commands this computer sent
            mine["status"], mine["note"] = r["status"], r.get("note", "")
            do = mine["do"]
            if do in ("automation.create", "automation.fix") and r.get("name"):
                a = {"name": r["name"][:60], "runs": r.get("runs", "")[:120] or "unknown", "lane": r.get("lane", "")[:60],
                     "status": r["status"], "note": r.get("note", "")[:200], "paused": False, "added": int(time.time())}
                prev = next((x for x in autos if x["name"].lower() == a["name"].lower()), None)
                if prev: a["paused"] = prev.get("paused", False); a["added"] = prev.get("added", a["added"])
                autos = [x for x in autos if x["name"].lower() != a["name"].lower()] + [a]
            elif do in ("automation.pause", "automation.resume") and r["status"] == "OK":
                for x in autos:
                    if x["name"] == mine["subject"]: x["paused"] = do.endswith("pause")
            elif do == "automation.remove" and r["status"] == "OK":
                autos = [x for x in autos if x["name"] != mine["subject"]]
            elif do == "automation.run":
                for x in autos:
                    if x["name"] == mine["subject"]: x["status"], x["note"] = r["status"], r.get("note", "")[:200]
            if do in ("automation.run", "automation.explain", "automation.pause", "automation.resume") and r.get("runs"):
                for x in autos:  # 0.3.3 kits report the current schedule, so a card never shows a stale one
                    if x["name"] == mine["subject"]: x["runs"] = r["runs"][:120]
            elif do == "agent.capabilities":
                sv = (r.get("schedules") or r.get("workflows") or "unknown").lower()
                self.st.set("caps", json.dumps({"schedules": "yes" if sv.startswith("y") else "no" if sv.startswith("n") else "unknown",
                    "connected": [s.strip() for s in r.get("connected", "").split(",") if s.strip() and s.strip().lower() not in ("none", "-")][:30],
                    "base44_apps": r.get("base44_apps", "").lower().startswith("y")}))
        import re as _re
        for text, err in self.st.db.execute("select text, error from queue where lane=? and error is not null", (SYSTEM_LANE,)).fetchall():
            m = _re.search(r"^id: (c-[0-9a-f]{8})$", text, _re.M)
            c = next((x for x in cmds if m and x["id"] == m.group(1) and x["status"] == "waiting"), None)
            if c:
                c["status"] = "PROBLEM"; changed = True
                c["note"] = ("Your agent's Lanewire setup is older than this app. Settings > Update my agent's setup fixes it (one paste)."
                             if err == "unknown lane" else f"The relay refused it: {err}")
        if changed:
            self.st.set("results_seen", json.dumps(sorted(done)[-500:])); self._save_cmds(cmds); self._save_autos(autos)
        return changed
    def _log_count(self):
        return self.st.db.execute("select count(*) from msg where lane=? and dir='in' and read=0", (SYSTEM_LANE,)).fetchone()[0]

    # ---- automation genie
    def _autos(self): return json.loads(self.st.get("automations", "[]"))
    def _save_autos(self, a): self.st.set("automations", json.dumps(a))
    def genie_info(self):
        self._process_results()
        caps = json.loads(self.st.get("caps", "null") or "null")
        now = int(time.time())
        cmds = [dict(c, age=now - c["sent"]) for c in self._cmds()][-12:]
        return {"recipes": genie.RECIPES, "when": genie.WHEN, "caps": caps, "automations": self._autos(),
                "commands": cmds, "instant": self.st.get("instant", "unknown"), "connected": bool(self._connected())}
    def genie_caps(self):
        if not self._connected(): return {"ok": False, "error": "Connect to your agent first."}
        self._command("agent.capabilities", made=genie.capabilities()); return {"ok": True, "sync": self.sync_now()}
    def genie_create(self, name, recipe, answers, when, spec, lane):
        if not self._connected(): return {"ok": False, "error": "Connect to your agent first."}
        if not str(name).strip(): return {"ok": False, "error": "Give it a short name first."}
        lanes = [l["name"] for l in json.loads(self.st.get("lanes", "[]"))]
        if lane not in lanes: return {"ok": False, "error": "Pick one of your lanes."}
        tz = self.st.get("tz", "") or _local_tz() or "America/New_York"
        try: made = genie.create(name, recipe, answers or {}, when, spec if isinstance(spec, dict) else {}, lane, tz)
        except (ValueError, TypeError) as e: return {"ok": False, "error": str(e) or "Pick when it should run."}
        req = {"name": str(name).strip()[:60], "recipe": recipe, "answers": answers or {}, "when": when,
               "spec": spec if isinstance(spec, dict) else {}, "lane": lane}
        cid = self._command("automation.create", subject=req["name"], made=made, request=req)
        return {"ok": True, "id": cid, "sync": self.sync_now()}
    def genie_action(self, kind, name):
        if not self._connected(): return {"ok": False, "error": "Connect to your agent first."}
        a = next((x for x in self._autos() if x["name"] == name), None)
        if not a: return {"ok": False, "error": "That automation isn't on this computer."}
        last = ""
        if kind == "fix":
            r = self.st.db.execute("select text from msg where lane=? and dir='in' and kind='heads_up' order by created desc limit 1", (a["lane"],)).fetchone()
            last = r[0] if r else ""
        try: made = genie.action(kind, a, last)
        except ValueError: return {"ok": False, "error": "Unknown action."}
        cid = self._command("automation." + kind, subject=name, made=made)
        return {"ok": True, "id": cid, "sync": self.sync_now()}
    def teach(self, lane, post, when):
        if not self._connected(): return {"ok": False, "error": "Connect to your agent first."}
        if lane not in [l["name"] for l in json.loads(self.st.get("lanes", "[]"))]: return {"ok": False, "error": "Pick one of your lanes."}
        if not str(post).strip(): return {"ok": False, "error": "Say what your agent should post there."}
        self._command("lane.teach", {"name": lane, "post": post, "when": when or "when it has something"}, lane)
        return {"ok": True, "sync": self.sync_now()}
    def agent_health(self):
        if not self._connected(): return {"ok": False, "error": "Connect to your agent first."}
        self._command("agent.health"); return {"ok": True, "sync": self.sync_now()}
    def selftest_progress(self):
        """Polled by the window while connect() runs, so the 12 checks never look frozen."""
        return getattr(self, "_progress", None) or {}
    def connect(self, card_text):
        try: f = card.parse(card_text)
        except ValueError as e: return {"ok": False, "error": str(e)}
        jwk = proto.pub_jwk(self._key().public_key()); fp = proto.thumbprint(jwk)
        if f["device_fp"] != fp: return {"ok": False, "error": "This card was made for a different computer. Paste the card your agent wrote for this one."}
        c = Client(f["relay"], self._key())
        try: h = c.hello()
        except (RelayError, OSError) as e: return {"ok": False, "error": f"Could not reach your agent's relay: {e}"}
        if h["relay_fp"] != f["relay_fp"]: return {"ok": False, "error": "The relay at that address is not the one on the card. Nothing was saved."}
        c.relay_jwk = h["relay_jwk"]
        writable = [l["name"] for l in json.loads(self.st.get("lanes", "[]")) if l["wake"] != "read_only"]
        self._progress = {"i": 0, "n": selftest.CASES, "name": "Starting"}
        res = selftest.run(c, writable[0] if writable else "", progress=lambda i, n, name: self._progress.update(i=i, n=n, name=name))
        self._progress = None
        ok = all(r[1] for r in res)
        if ok:
            config.save(f["relay"], f["relay_fp"], h["relay_jwk"], int(self.st.get("monthly_cap", 3000)), int(self.st.get("interval", 300)))
            if f.get("instant") is not None:
                self.st.set("instant", "on" if f["instant"] else "off")
            self.st.set("kit_level", f.get("kit") or "0.2")
            self._client = None; self._connected()
        return {"ok": ok, "results": [{"name": n, "ok": o, "note": note} for n, o, note in res],
                "error": "" if ok else "Some checks failed, so nothing was saved. Run the Health prompt in your agent and try again."}

    # ---- talk
    def send(self, lane, text, reply_to=None):
        text = str(text).strip()
        if not text: return {"ok": False, "error": "Write something first."}
        if len(text) > 4000: return {"ok": False, "error": "That is over 4,000 characters."}
        self.st.enqueue(lane, text, reply_to); return self.sync_now()
    def sync_now(self):
        if not self._connected(): return {"ok": False, "error": "Not connected yet."}
        with self._lock: r = self._sync.run_safe(manual=True)
        if r.get("received"): self._process_results()
        return r
    def tick(self, focused):
        """Called by the window every 15 s. Decides itself whether a network call is due."""
        if not self._connected(): return {"ok": True, "skipped": True}
        base = 30 if focused else max(300, int(self.st.get("interval", 300)))
        last = int(self.st.get("last_attempt", "0") or 0)
        if time.time() - last < self._sync.next_interval(base): return {"ok": True, "skipped": True}
        self.st.set("last_attempt", str(int(time.time())))
        before = self._need_counts()
        with self._lock: r = self._sync.run_safe()
        if r.get("received") and self._process_results(): r["results"] = True
        after = self._need_counts()
        grew = [l for l, n in after.items() if n > before.get(l, 0)]
        total = sum(after.values()); self._title(total)
        if grew and self.st.get("notify", "off") == "needs_you":
            from .notify import attention; r["attention"] = attention(grew)
        r["needs_you_total"] = total
        return r
    def _need_counts(self):
        return {l: n for l, n in self.st.db.execute("select lane, count(*) from msg where dir='in' and read=0 and kind='needs_you' group by lane").fetchall()}
    def _title(self, n):
        try:
            import webview
            if webview.windows: webview.windows[0].set_title(f"({n}) Lanewire" if n else "Lanewire")
        except Exception:
            pass

    # ---- prompts, doctor, settings
    def prompt(self, kind):
        lanes = json.loads(self.st.get("lanes", "[]")); label = self.st.get("label", "My computer")
        jwk = proto.pub_jwk(self._key().public_key()); fp = proto.thumbprint(jwk); url, sha = _kit(self.st)
        hours, tz = int(self.st.get("hours", 4)), self.st.get("tz", "") or _local_tz() or "America/New_York"
        if kind == "connect": return prompts.connect(lanes, fp, json.dumps(jwk, separators=(",", ":")), label, url, sha, hours, tz)
        if kind == "revoke": return prompts.revoke(fp, label)
        return ""
    def doctor(self):
        if not self._connected(): return {"checks": [{"name": "connected", "ok": False, "note": "run the setup wizard"}]}
        out = []; t0 = time.time()
        try:
            self.st.count_call(); h = self._client.hello()
            out.append({"name": "Relay reachable", "ok": True, "note": f"{int((time.time()-t0)*1000)} ms"})
            out.append({"name": "Relay key matches the one pinned at setup", "ok": h["relay_fp"] == self._cfg["relay_fp"], "note": proto.short_fp(h["relay_fp"])})
            skew = abs(h["ts"] - time.time()); out.append({"name": "Clock within 4 minutes of the relay", "ok": skew < 240, "note": f"{skew:.0f} s off"})
        except RelayBusy as e: out.append({"name": "Relay reachable", "ok": False, "note": f"busy, try again in {e.retry_after} s"})
        except (RelayError, OSError) as e: out.append({"name": "Relay reachable", "ok": False, "note": str(e)[:120]})
        used, cap = self.st.calls_used(), int(self.st.get("monthly_cap", 3000))
        out.append({"name": "Monthly call budget", "ok": used < cap, "note": f"{used} of {cap} used"})
        q = len(self.st.pending()); out.append({"name": "Messages waiting to send", "ok": q == 0, "note": str(q)})
        out.append({"name": "Key storage", "ok": True, "note": "system keyring" if self.st.get("key_storage") == "keyring" else "file only you can read (no keyring found)"})
        return {"checks": out}
    def settings_set(self, key, value):
        allowed = {"theme": ("dark", "light"), "notify": ("off", "needs_you")}
        if key in allowed and value in allowed[key]: self.st.set(key, value)
        elif key == "monthly_cap" and str(value).isdigit() and 100 <= int(value) <= 100000: self.st.set(key, str(int(value))); self._client = None
        elif key == "interval" and str(value).isdigit() and 60 <= int(value) <= 3600: self.st.set(key, str(int(value)))
        elif key == "kit":  # Advanced: a test copy of the setup kit, "<https address> <sha256>", or "" to reset
            v = str(value).strip()
            if not v: self.st.set("kit_url", ""); self.st.set("kit_sha", "")
            else:
                parts = v.split()
                import re
                if len(parts) != 2 or not parts[0].startswith("https://") or not re.fullmatch(r"[0-9a-f]{64}", parts[1]):
                    return {"ok": False, "error": "Paste the kit address, a space, then its 64-character SHA-256."}
                self.st.set("kit_url", parts[0]); self.st.set("kit_sha", parts[1])
        else: return {"ok": False, "error": "Not a valid setting."}
        return {"ok": True}
