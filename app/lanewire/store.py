"""Local history, send queue and call budget, in one SQLite file. Nothing here is secret: keys live in the OS store."""
import sqlite3, time, json, threading
from datetime import datetime, timezone
from pathlib import Path
SCHEMA = """
create table if not exists msg(id text primary key, dir text, lane text, kind text, text text, question_id text,
  choices text, created text, read integer default 0);
create table if not exists queue(seq integer primary key autoincrement, lane text, text text, in_reply_to text,
  queued real, sent_id text, error text);
create table if not exists calls(month text primary key, n integer);
create table if not exists kv(k text primary key, v text);
"""
def month_key(now=None): return datetime.fromtimestamp(now or time.time(), timezone.utc).strftime("%Y-%m")
def seconds_left_in_month(now=None):
    d = datetime.fromtimestamp(now or time.time(), timezone.utc)
    end = datetime(d.year + (d.month == 12), d.month % 12 + 1, 1, tzinfo=timezone.utc)
    return max(1, int((end - d).total_seconds()))

class _Locked:
    def __init__(self, con): self.con, self.lock = con, threading.RLock()
    def __getattr__(self, name):
        f = getattr(self.con, name)
        if not callable(f): return f
        def g(*a, **k):
            with self.lock: return f(*a, **k)
        return g
    def execute(self, *a):
        with self.lock:
            cur = self.con.execute(*a); return _Rows(cur.fetchall(), cur.rowcount)
class _Rows:
    def __init__(self, rows, rowcount): self.rows, self.rowcount = rows, rowcount
    def fetchone(self): return self.rows[0] if self.rows else None
    def fetchall(self): return self.rows

class Store:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        # The window calls in from worker threads: one connection, guarded by a lock.
        self.db = _Locked(sqlite3.connect(path, check_same_thread=False)); self.db.executescript(SCHEMA)
    # budget: every network call counts, retries and manual syncs included
    def calls_used(self, now=None):
        r = self.db.execute("select n from calls where month=?", (month_key(now),)).fetchone(); return r[0] if r else 0
    def count_call(self, now=None):
        self.db.execute("insert into calls values(?,1) on conflict(month) do update set n=n+1", (month_key(now),)); self.db.commit()
    def add_incoming(self, items):
        new = 0
        for m in items:
            cur = self.db.execute("insert or ignore into msg values(?,?,?,?,?,?,?,?,0)", (m["id"], "in", m["lane"], m["kind"], m["text"],
                m.get("question_id"), json.dumps(m.get("choices")), m["created_date"])); new += cur.rowcount
        self.db.commit(); return new
    def enqueue(self, lane, text, in_reply_to=None):
        self.db.execute("insert into queue(lane,text,in_reply_to,queued) values(?,?,?,?)", (lane, text, in_reply_to or "", time.time())); self.db.commit()
    def pending(self): return self.db.execute("select seq,lane,text,in_reply_to from queue where sent_id is null and error is null order by seq").fetchall()
    def mark_sent(self, seq, sent_id, lane, text):
        self.db.execute("update queue set sent_id=? where seq=?", (sent_id, seq))
        self.db.execute("insert or ignore into msg values(?,?,?,?,?,?,?,?,1)", (sent_id, "out", lane, "reply", text, None, "null", datetime.now(timezone.utc).isoformat()))
        self.db.commit()
    def mark_failed(self, seq, err): self.db.execute("update queue set error=? where seq=?", (err, seq)); self.db.commit()
    def unread(self): return self.db.execute("select id,lane,kind,text,question_id,choices,created from msg where dir='in' and read=0 order by created").fetchall()
    def mark_read(self, ids): self.db.executemany("update msg set read=1 where id=?", [(i,) for i in ids]); self.db.commit()
    def get(self, k, d=None):
        r = self.db.execute("select v from kv where k=?", (k,)).fetchone(); return r[0] if r else d
    def set(self, k, v): self.db.execute("insert into kv values(?,?) on conflict(k) do update set v=excluded.v", (k, v)); self.db.commit()
