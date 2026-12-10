"""One sync: send queued replies in order, then pull and acknowledge. Paced against the monthly call cap."""
import time
from .client import RelayError, RelayBusy
from .store import seconds_left_in_month

class BudgetExhausted(Exception): pass

class Syncer:
    def __init__(self, client, store, monthly_cap: int, manual_reserve: int = 100, floor_s: int = 30):
        self.c, self.s, self.cap, self.reserve, self.floor = client, store, monthly_cap, manual_reserve, floor_s
    def _call(self, act, body=None, manual=False):
        used = self.s.calls_used(); limit = self.cap if manual else self.cap - self.reserve
        if used >= limit: raise BudgetExhausted(f"{used} of {self.cap} calls used this month; automatic sync stops at {limit}")
        self.s.count_call()  # counted before the call, so a crash or timeout can never under-count
        return self.c.call(act, body)
    def run_once(self, manual=False) -> dict:
        sent = failed = 0
        for seq, lane, text, rep in self.s.pending():
            try: r = self._call("push", {"lane": lane, "text": text, "in_reply_to": rep or None}, manual); self.s.mark_sent(seq, r["id"], lane, text); sent += 1
            except RelayError as e:
                if str(e) in ("unknown lane", "lane is read only", "bad text"): self.s.mark_failed(seq, str(e)); failed += 1
                else: raise  # network or auth trouble: keep it queued, in order, and stop
        items = self._call("pull", None, manual); new = self.s.add_incoming(items)
        if items: self._call("ack", {"through": items[-1]["created_date"]}, manual)
        self.s.set("last_success", str(int(time.time())))
        return {"sent": sent, "failed": failed, "received": new, "more": len(items) == 50}
    def run_safe(self, manual=False) -> dict:
        """For timers: never raises on busy; returns a status the window can show."""
        try: r = self.run_once(manual); self.s.set("busy_until", "0"); return {"ok": True, **r}
        except RelayBusy as e: self.s.set("busy_until", str(int(time.time()) + e.retry_after)); return {"ok": False, "busy": True, "retry_after": e.retry_after}
        except BudgetExhausted as e: return {"ok": False, "budget": True, "error": str(e)}
        except RelayError as e: return {"ok": False, "error": str(e)}
        except OSError as e: return {"ok": False, "offline": True, "error": "no connection"}
    def next_interval(self, base_s: int) -> int:
        busy = int(self.s.get("busy_until", "0") or 0) - int(time.time())
        if busy > 0: return max(busy, base_s)
        """Spread what is left of the automatic budget over what is left of the month; never faster than base."""
        left = max(0, self.cap - self.reserve - self.s.calls_used())
        if left <= 0: return seconds_left_in_month()
        return max(base_s, self.floor, int(seconds_left_in_month() / left))  # a quiet sync is one call (pull)
