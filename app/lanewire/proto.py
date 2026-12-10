"""lw1 wire format: compact JWS, ES256, kid = RFC 7638 thumbprint of the device's P-256 public key."""
import base64, hashlib, json, os, time
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.exceptions import InvalidSignature

def b64u(b: bytes) -> str: return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def unb64u(s: str) -> bytes: return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

def pub_jwk(pub: ec.EllipticCurvePublicKey) -> dict:
    n = pub.public_numbers()
    return {"kty": "EC", "crv": "P-256", "x": b64u(n.x.to_bytes(32, "big")), "y": b64u(n.y.to_bytes(32, "big"))}

def jwk_pub(j: dict) -> ec.EllipticCurvePublicKey:
    if j.get("kty") != "EC" or j.get("crv") != "P-256": raise ValueError("not a P-256 key")
    return ec.EllipticCurvePublicNumbers(int.from_bytes(unb64u(j["x"]), "big"), int.from_bytes(unb64u(j["y"]), "big"), ec.SECP256R1()).public_key()

def thumbprint(j: dict) -> str:
    canon = '{"crv":"P-256","kty":"EC","x":"%s","y":"%s"}' % (j["x"], j["y"])
    return b64u(hashlib.sha256(canon.encode()).digest())

def short_fp(fp: str) -> str:
    """Human-readable fingerprint: first 72 bits as 6 groups of 3 hex bytes... kept simple and unambiguous."""
    h = unb64u(fp)[:9].hex().upper()
    return "-".join(h[i:i + 3] for i in range(0, 18, 3))

def sign(priv: ec.EllipticCurvePrivateKey, kid: str, payload: dict) -> str:
    h = b64u(json.dumps({"alg": "ES256", "typ": "lw1+jws", "kid": kid}, separators=(",", ":")).encode())
    p = b64u(json.dumps(payload, separators=(",", ":")).encode())
    r, s = decode_dss_signature(priv.sign(f"{h}.{p}".encode(), ec.ECDSA(hashes.SHA256())))
    return f"{h}.{p}.{b64u(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}"

def verify(pub: ec.EllipticCurvePublicKey, jws: str, expect_kid: str) -> dict:
    h, p, s = jws.split(".")
    hdr = json.loads(unb64u(h))
    if hdr.get("alg") != "ES256" or hdr.get("typ") != "lw1+jws" or hdr.get("kid") != expect_kid: raise ValueError("bad header")
    sig = unb64u(s)
    if len(sig) != 64: raise ValueError("bad signature length")
    try: pub.verify(encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")), f"{h}.{p}".encode(), ec.ECDSA(hashes.SHA256()))
    except InvalidSignature: raise ValueError("bad signature")
    return json.loads(unb64u(p))

def request(priv, kid: str, act: str, body: dict | None = None, ts: int | None = None, nonce: str | None = None) -> tuple[str, str]:
    nonce = nonce or b64u(os.urandom(16))
    return sign(priv, kid, {"v": 1, "dev": kid, "act": act, "ts": int(time.time()) if ts is None else ts, "nonce": nonce, "body": body or {}}), nonce
