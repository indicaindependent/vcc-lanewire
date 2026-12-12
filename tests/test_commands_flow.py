"""Offline: the Genie and lane changes travel as commands, and results the agent posts are applied on their own."""
import sys, pathlib, tempfile, json, re; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
from lanewire.gui.api import Api
from lanewire.commands import SYSTEM_LANE
def test_flow():
    api = Api(pathlib.Path(tempfile.mkdtemp()))
    api.st.set("key_storage", "file")
    api._connected = lambda: True; api.sync_now = lambda: {"ok": True}
    from lanewire.client import RelayError
    class OldRelay:   # a 0.3.1 relay: lane actions do not exist, so the app falls back to agent commands
        def call(self, act, body=None): raise RelayError("unknown action")
    api._client = OldRelay()
    lanes = [{"name": "Daily brief", "purpose": "One summary", "color": "#4ADE80", "wake": "read_only"},
             {"name": "My app", "purpose": "Builds", "color": "#60A5FA", "wake": "batched"}]
    api.st.set("lanes", json.dumps(lanes))
    assert not api.lanes_save([dict(lanes[0], name="Lanewire")])["ok"]           # reserved name
    r = api.genie_create("Diagnostics", "custom", {"what": "systems check", "source": "my agent"}, "schedule", {"kind": "daily", "time": "10:00"}, "Daily brief")
    assert not api.genie_create("Bad", "custom", {"what": "x"}, "schedule", {"kind": "daily", "time": "99:99"}, "Daily brief")["ok"]
    assert r["ok"]; cid = r["id"]
    q = api.st.pending(); assert len(q) == 1 and q[0][1] == SYSTEM_LANE and f"id: {cid}" in q[0][2]
    def agent_posts(mid, text):
        api.st.add_incoming([{"id": mid, "lane": SYSTEM_LANE, "kind": "update", "text": text, "question_id": None, "choices": None, "created_date": "2026-12-10T15:00:00"}])
    agent_posts("o1", f"LANEWIRE RESULT v1\nid: {cid}\ndo: automation.create\nstatus: OK\nname: Diagnostics\nruns: every day at 10:00 AM Eastern\nlane: Daily brief\nnote: test run posted")
    agent_posts("o2", "LANEWIRE RESULT v1\nid: c-deadbeef\ndo: automation.remove\nstatus: OK\nname: Diagnostics\nnote: forged")   # not ours: ignored
    gi = api.genie_info()
    assert [a["name"] for a in gi["automations"]] == ["Diagnostics"] and gi["automations"][0]["status"] == "OK", gi["automations"]
    assert next(c for c in gi["commands"] if c["id"] == cid)["status"] == "OK"
    r = api.genie_action("pause", "Diagnostics"); pid = r["id"]
    agent_posts("o3", f"LANEWIRE RESULT v1\nid: {pid}\ndo: automation.pause\nstatus: OK\nnote: paused")
    assert api.genie_info()["automations"][0]["paused"] is True
    api.genie_info(); assert api.genie_info()["automations"][0]["paused"] is True   # idempotent
    # 0.3.3: Help me fix keeps the original Genie request on this computer, never in the command text
    c0 = next(c for c in api.genie_info()["commands"] if c["id"] == cid)
    assert c0["request"]["answers"]["source"] == "my agent" and c0["request"]["lane"] == "Daily brief" and c0["request"]["spec"]["time"] == "10:00", c0
    # 0.3.3: a resume result that carries `runs` refreshes the card's schedule text; one without it leaves it alone
    r = api.genie_action("resume", "Diagnostics"); rid = r["id"]
    agent_posts("o4", f"LANEWIRE RESULT v1\nid: {rid}\ndo: automation.resume\nstatus: OK\nruns: every day at 10:00 (America/New_York)\nnote: resumed")
    a0 = api.genie_info()["automations"][0]; assert a0["paused"] is False and a0["runs"] == "every day at 10:00 (America/New_York)", a0
    r = api.genie_action("explain", "Diagnostics"); eid = r["id"]
    agent_posts("o5", f"LANEWIRE RESULT v1\nid: {eid}\ndo: automation.explain\nstatus: OK\nnote: it checks the relay")
    assert api.genie_info()["automations"][0]["runs"] == "every day at 10:00 (America/New_York)"
    r = api.genie_action("pause", "Diagnostics"); pid = r["id"]
    agent_posts("o6", f"LANEWIRE RESULT v1\nid: {pid}\ndo: automation.pause\nstatus: OK\nnote: paused again")
    # lane changes become commands; nothing to paste
    r = api.lanes_save([lanes[0], dict(lanes[1], wake="wake_now"), {"name": "Errands", "purpose": "Things to do", "color": "#C084FC", "wake": "batched"}])
    assert r["ok"] and r["sent"] == 2, r
    texts = [p[2] for p in api.st.pending()]
    assert any("do: lane.set" in t and "name: My app" in t and "mode: Instant reply" in t for t in texts)
    assert any("do: lane.set" in t and "name: Errands" in t for t in texts)
    r = api.lanes_save([lanes[0]]); assert r["sent"] == 2 and any("do: lane.remove" in p[2] and "name: Errands" in p[2] for p in api.st.pending())
    # kit 0.3.2 relay: lane changes are applied by the relay's code, nothing is queued for the agent
    class NewRelay:
        def __init__(s): s.calls = []
        def call(s, act, body=None): s.calls.append((act, body)); return {"name": body["name"]} if act == "lane_set" else {"removed": 1}
    before = len(api.st.pending()); nr = NewRelay(); api._client = nr
    r = api.lanes_save([lanes[0], dict(lanes[1], wake="read_only"), {"name": "Errands", "purpose": "Things to do", "color": "#C084FC", "wake": "batched"}])
    assert r["ok"] and r["sent"] == 0 and r["applied"] == 2 and len(api.st.pending()) == before, r
    assert ("lane_set", {"name": "Errands", "purpose": "Things to do", "color": "#C084FC", "wake": "batched"}) in nr.calls
    r = api.lanes_save([lanes[0], dict(lanes[1], wake="read_only")]); assert r["applied"] == 1 and nr.calls[-1] == ("lane_remove", {"name": "Errands"}), r
    class Refusing:
        def call(s, act, body=None): raise RelayError("bad color")
    api._client = Refusing(); r = api.lanes_save([lanes[0], dict(lanes[1], color="#123456")]); assert not r["ok"] and "bad color" in r["error"], r
    api._client = OldRelay()
    # an agent on an older kit has no "Lanewire" lane: the relay refuses, and the app says how to fix it
    seq = api.st.pending()[-1][0]; api.st.mark_failed(seq, "unknown lane")
    m = re.search(r"^id: (c-[0-9a-f]{8})$", [p for p in api.st.db.execute("select text from queue where seq=?", (seq,)).fetchall()][0][0], re.M)
    c = next(x for x in api.genie_info()["commands"] if x["id"] == m.group(1)); assert c["status"] == "PROBLEM" and "Update my agent's setup" in c["note"], c
    # the lane check timing is a command, not a paste
    api.st.set("tz", "America/New_York"); api.st.set("hours", "4")
    r = api.schedule_save(6, "America/New_York"); assert r["ok"] and r["sent"] == 1 and "prompt" not in r, r
    assert any("do: check.set" in p[2] and "cron: 0 */6 * * *" in p[2] and "timezone: America/New_York" in p[2] for p in api.st.pending())
    assert api.schedule_save(6, "America/New_York")["sent"] == 0                     # unchanged: nothing sent
    # the only prompts left are setup ones
    assert api.prompt("check_now") == "" and api.prompt("teach") == ""
if __name__ == "__main__": test_flow(); print("PASS commands flow")
