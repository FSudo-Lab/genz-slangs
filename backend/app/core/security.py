"""Temporary local password hashing and HMAC bearer token utilities.

When Supabase Auth is enabled later, replace token verification with Supabase JWT validation.
"""

import base64
import hashlib
import hmac
import json
import secrets
import time


def hash_password(password: str, salt: str | None = None) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 using a per-user random salt."""
    used_salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), used_salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${used_salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash."""
    parts = stored_hash.split("$", 2)
    if len(parts) != 3 or parts[0] != "pbkdf2_sha256":
        return False
    _, salt, expected_hex = parts
    candidate = hash_password(password, salt=salt).split("$", 2)[2]
    return hmac.compare_digest(candidate, expected_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(raw: str) -> bytes:
    padding = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + padding)


def create_access_token(user_id: str, role: str, secret: str, ttl_seconds: int) -> str:
    """Create a compact HMAC-SHA256 signed token containing user_id, role, and expiry."""
    payload = {
        "sub": user_id,
        "role": role,
        "exp": int(time.time()) + ttl_seconds,
    }
    header_b64 = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str, secret: str) -> dict | None:
    """Verify signature and expiration of a signed bearer token; return payload or None."""
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception:
        return None
    if not hmac.compare_digest(actual_sig, expected_sig):
        return None
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        return None
    if not isinstance(payload, dict) or not payload.get("sub"):
        return None
    exp = payload.get("exp")
    if not isinstance(exp, int) or exp < int(time.time()):
        return None
    return payload


# ---------- password reset links (local mode only; Supabase Auth issues its own in Supabase mode) ----------

def _reset_secret(secret: str) -> str:
    # A separate key, so a reset token can never be used as a login token (and vice versa).
    return f"{secret}:password-reset"


def password_fingerprint(password_hash: str) -> str:
    """Short digest of the current password hash. Changing the password changes it."""
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()[:16]


def create_reset_token(user_id: str, password_hash: str, secret: str, ttl_seconds: int = 3600) -> str:
    """Signed, expiring reset token. It stops working once the password changes, so each link works once."""
    payload = {
        "sub": user_id,
        "purpose": "password-reset",
        "pwf": password_fingerprint(password_hash),
        "exp": int(time.time()) + ttl_seconds,
    }
    header_b64 = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(_reset_secret(secret).encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_reset_token(token: str, secret: str) -> dict | None:
    """Verify a reset token's signature, purpose and expiry. The caller checks the fingerprint."""
    payload = decode_access_token(token, _reset_secret(secret))
    if not payload or payload.get("purpose") != "password-reset" or not payload.get("pwf"):
        return None
    return payload
