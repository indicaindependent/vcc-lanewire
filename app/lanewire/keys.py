"""Device key storage. Default: the OS credential store via keyring. The private key never leaves this process."""
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization
from pathlib import Path
SERVICE = "vcc002-lanewire"

def _load_pem(pem: bytes): return serialization.load_pem_private_key(pem, None)
def _pem(k) -> bytes: return k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())

def keyring_available() -> bool:
    try:
        import keyring
        from keyring.backends import fail
        return not isinstance(keyring.get_keyring(), fail.Keyring)
    except Exception:
        return False

class KeyStore:
    def __init__(self, profile: str = "default", file_path: Path | None = None):
        self.profile, self.file_path = profile, file_path  # file_path: tests and headless Linux only, opt-in, chmod 600
    def load_or_create(self) -> ec.EllipticCurvePrivateKey:
        if self.file_path:
            if self.file_path.exists(): return _load_pem(self.file_path.read_bytes())
            k = ec.generate_private_key(ec.SECP256R1()); self.file_path.parent.mkdir(parents=True, exist_ok=True)
            self.file_path.touch(mode=0o600); self.file_path.write_bytes(_pem(k)); return k
        import keyring
        pem = keyring.get_password(SERVICE, self.profile)
        if pem: return _load_pem(pem.encode())
        k = ec.generate_private_key(ec.SECP256R1()); keyring.set_password(SERVICE, self.profile, _pem(k).decode()); return k
