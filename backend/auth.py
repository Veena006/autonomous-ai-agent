"""Password hashing, session tokens and the current-user dependencies."""

import base64
import hashlib
import hmac
import os
import re
import secrets
import time
from collections import defaultdict

from fastapi import Header, HTTPException

from database import users

N, R, P = 2**14, 8, 1  # scrypt cost (about 16 MB of memory, tens of milliseconds)
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalise_email(email: str) -> str:
    email = email.strip().lower()
    if len(email) > 254 or not EMAIL_PATTERN.match(email):
        raise ValueError("Enter a valid email address.")
    return email


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def _scrypt(password: str, salt: bytes, n: int, r: int, p: int) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, dklen=32, maxmem=128 * 1024 * 1024)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    return f"scrypt${N}${R}${P}${_b64(salt)}${_b64(_scrypt(password, salt, N, R, P))}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        expected = base64.b64decode(digest)
        actual = _scrypt(password, base64.b64decode(salt), int(n), int(r), int(p))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


_DUMMY_HASH = hash_password("not-a-real-password")  # used so unknown emails cost the same time


def burn_time(password: str) -> None:
    verify_password(password, _DUMMY_HASH)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    """Only this hash is stored, so a leaked database cannot be used to log in."""
    return hashlib.sha256(token.encode()).hexdigest()


# ---- brute-force protection (in memory: per server process) ----
MAX_FAILURES, WINDOW_SECONDS = 5, 15 * 60
_failures: dict[str, list[float]] = defaultdict(list)


def check_not_locked(key: str) -> None:
    now = time.time()
    _failures[key] = [t for t in _failures[key] if now - t < WINDOW_SECONDS]
    if len(_failures[key]) >= MAX_FAILURES:
        raise HTTPException(status_code=429, detail="Too many failed attempts. Please try again in a few minutes.")


def record_failure(key: str) -> None:
    _failures[key].append(time.time())


def clear_failures(key: str) -> None:
    _failures.pop(key, None)


def reset_rate_limits() -> None:
    _failures.clear()


# ---- dependencies ----
def _bearer(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return None


def current_user_optional(authorization: str | None = Header(default=None)) -> dict | None:
    token = _bearer(authorization)
    return users.get_session_user(token_hash(token)) if token else None


def current_user(authorization: str | None = Header(default=None)) -> dict:
    user = current_user_optional(authorization)
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in.", headers={"WWW-Authenticate": "Bearer"})
    return user
