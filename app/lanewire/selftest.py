"""The pairing self-test: proves the relay the agent deployed enforces lw1, case by case. Run after every pairing."""
import json, time
from cryptography.hazmat.primitives.asymmetric import ec
from . import proto
from .client import Client, RelayError

CASES = 12

def run(c: Client, lane: str, pace: float = 2.0, progress=None) -> list[tuple[str, bool, str]]:
    out = []
    def case(name, fn):
        if progress: progress(len(out) + 1, CASES, name)
        if out: time.sleep(pace)  # Free plans throttle bursts; pacing keeps the test from tripping it
        try: ok, note = fn()
        except Exception as e: ok, note = False, f"error: {e}"
        out.append((name, ok, note))
    def raw(jws):
        st, d = c._post({"jws": jws}); return st, d
    def refused(jws, want="unauthorized"):
        st, d = raw(jws); return (st == 401 and d.get("error") == want), f"HTTP {st} {d.get('why', d.get('error', ''))}"
    h = c.hello()
    case("hello: relay key matches the pinned fingerprint", lambda: (proto.thumbprint(h["relay_jwk"]) == proto.thumbprint(c.relay_jwk), h["relay_fp"][:12]))
    case("unsigned request is refused", lambda: (lambda st_d: (st_d[0] == 401, f"HTTP {st_d[0]}"))(c._post({"act": "pull"})))
    stranger = ec.generate_private_key(ec.SECP256R1()); sk = proto.thumbprint(proto.pub_jwk(stranger.public_key()))
    case("unknown device is refused", lambda: refused(proto.request(stranger, sk, "pull")[0]))
    case("forged signature (other key, our id) is refused", lambda: refused(proto.request(stranger, c.kid, "pull")[0]))
    def tampered():
        j, _ = proto.request(c.priv, c.kid, "pull"); h_, p, s = j.split(".")
        pl = json.loads(proto.unb64u(p)); pl["act"] = "lanes"
        return refused(f"{h_}.{proto.b64u(json.dumps(pl, separators=(',', ':')).encode())}.{s}")
    case("tampered body is refused", tampered)
    case("request 10 minutes old is refused", lambda: refused(proto.request(c.priv, c.kid, "pull", ts=int(time.time()) - 600)[0]))
    case("request 10 minutes in the future is refused", lambda: refused(proto.request(c.priv, c.kid, "pull", ts=int(time.time()) + 600)[0]))
    def replay():
        j, _ = proto.request(c.priv, c.kid, "lanes"); st1, _d = raw(j); r2 = refused(j); return (st1 == 200 and r2[0]), f"first HTTP {st1}, repeat {r2[1]}"
    case("repeated request is refused", replay)
    case("wrong protocol version is refused", lambda: refused(proto.sign(c.priv, c.kid, {"v": 2, "dev": c.kid, "act": "pull", "ts": int(time.time()), "nonce": proto.b64u(__import__('os').urandom(16)), "body": {}})))
    case("body naming another device is refused", lambda: refused(proto.sign(c.priv, c.kid, {"v": 1, "dev": sk, "act": "pull", "ts": int(time.time()), "nonce": proto.b64u(__import__('os').urandom(16)), "body": {}})))
    def unknown_lane():
        try: c.call("push", {"lane": "no-such-lane-xyz", "text": "x"}); return False, "accepted"
        except RelayError as e: return str(e) == "unknown lane", str(e)
    case("message to a lane that does not exist is refused", unknown_lane)
    def roundtrip():
        r = c.call("push", {"lane": lane, "text": "self-test: please ignore"}); items = c.call("pull")
        return bool(r.get("id")) and isinstance(items, list), f"pushed {r.get('id','')[:8]}, pulled {len(items)}"
    case("signed message is accepted and the response is verified", roundtrip)
    return out
