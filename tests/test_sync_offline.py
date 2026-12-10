"""Offline checks for the send queue and the call budget (no network)."""
import sys, tempfile, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "app"))
from lanewire.store import Store
from lanewire.sync import Syncer, BudgetExhausted
from lanewire.client import RelayError

class Fake:
    def __init__(s, fail_push=False): s.calls, s.fail = [], fail_push
    def call(s, act, body=None):
        s.calls.append(act)
        if act == "push":
            if s.fail: raise RelayError("503: no answer")
            return {"id": f"m{len(s.calls)}"}
        if act == "pull": return []
        return {}

def st(): return Store(pathlib.Path(tempfile.mkdtemp()) / "h.db")
def test_queue_kept_in_order_when_offline():
    s = st(); s.enqueue("a", "one"); s.enqueue("a", "two")
    try: Syncer(Fake(fail_push=True), s, 3000).run_once(); assert False
    except RelayError: pass
    assert [r[2] for r in s.pending()] == ["one", "two"]  # nothing marked sent, order kept
    r = Syncer(Fake(), s, 3000).run_once(); assert r["sent"] == 2 and not s.pending()
def test_cap_stops_automatic_calls_but_keeps_manual_reserve():
    s = st(); f = Fake(); sy = Syncer(f, s, monthly_cap=5, manual_reserve=2)
    sy.run_once(); sy.run_once(); sy.run_once()  # 3 automatic pulls = 3 calls
    try: sy.run_once(); assert False
    except BudgetExhausted: pass
    sy.run_once(manual=True); sy.run_once(manual=True)
    try: sy.run_once(manual=True); assert False
    except BudgetExhausted: pass
    assert len(f.calls) == 5  # never one call over the cap
def test_budget_survives_restart():
    p = pathlib.Path(tempfile.mkdtemp()) / "h.db"; s = Store(p); s.count_call(); s.count_call()
    assert Store(p).calls_used() == 2
def test_interval_spreads_budget():
    s = st(); sy = Syncer(Fake(), s, monthly_cap=3000, manual_reserve=100)
    assert sy.next_interval(30) >= 30
def test_busy_keeps_queue_and_backs_off():
    from lanewire.client import RelayBusy
    class Busy(Fake):
        def call(s, act, body=None): raise RelayBusy(60)
    s = st(); s.enqueue("a", "one"); sy = Syncer(Busy(), s, 3000)
    r = sy.run_safe(); assert r["busy"] and len(s.pending()) == 1 and sy.next_interval(30) >= 55
def test_store_threads():
    import threading
    s = st(); ts = [threading.Thread(target=lambda: [s.count_call() for _ in range(50)]) for _ in range(4)]
    [t.start() for t in ts]; [t.join() for t in ts]; assert s.calls_used() == 200
if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"): f(); print("PASS", n)
