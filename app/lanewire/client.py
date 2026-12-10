"""Talks to the relay. Pins the relay key on pairing; refuses any response not signed by it or not answering our nonce."""
import json, time, urllib.request, urllib.error
from . import proto

class RelayError(Exception): pass
class RelayBusy(RelayError):
    """The relay (or the platform under it) asked us to slow down. Transient: keep the queue, wait, retry."""
    def __init__(self, retry_after=60): super().__init__(f"relay busy, retry in {retry_after} s"); self.retry_after = retry_after

class Client:
    def __init__(self, url: str, priv, relay_jwk: dict | None = None, timeout: int = 40):
        self.url, self.priv, self.timeout = url, priv, timeout
        self.jwk = proto.pub_jwk(priv.public_key()); self.kid = proto.thumbprint(self.jwk)
        self.relay_jwk = relay_jwk
    def _post(self, obj: dict) -> tuple[int, dict]:
        req = urllib.request.Request(self.url, json.dumps(obj).encode(), {"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r: return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            try: return e.code, json.loads(e.read())
            except Exception: return e.code, {}
    def hello(self) -> dict:
        st, d = self._post({"act": "hello"})
        if st != 200 or not d.get("ok"): raise RelayError(f"hello failed ({st})")
        if proto.thumbprint(d["relay_jwk"]) != d["relay_fp"]: raise RelayError("relay fingerprint does not match its key")
        info = proto.verify(proto.jwk_pub(d["relay_jwk"]), d["jws"], d["relay_fp"])
        if info["relay_fp"] != d["relay_fp"]: raise RelayError("hello signature mismatch")
        return d
    def call(self, act: str, body: dict | None = None, **over) -> dict:
        if not self.relay_jwk: raise RelayError("not paired: no pinned relay key")
        jws, nonce = proto.request(self.priv, self.kid, act, body, **over)
        st, d = self._post({"jws": jws})
        if st in (429, 503) or d.get("error") == "busy": raise RelayBusy(int(d.get("retry_after") or 60))
        if "jws" not in d: raise RelayError(f"{st}: {d.get('why') or d.get('error') or 'no answer'}")
        r = proto.verify(proto.jwk_pub(self.relay_jwk), d["jws"], proto.thumbprint(self.relay_jwk))
        if r.get("re") != nonce: raise RelayError("response does not answer this request")
        if abs(time.time() - r.get("ts", 0)) > 300: raise RelayError("stale response")
        if not r.get("ok"): raise RelayError(r.get("error", "refused"))
        return r["result"]
