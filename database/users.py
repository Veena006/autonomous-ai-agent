"""User accounts and revocable session token persistence."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import sqlite3
import uuid

from database.db import get_database_connection


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _public_user(row: sqlite3.Row | dict) -> dict:
    data = dict(row)
    data.pop("password_hash", None)
    return data


def create_user(
    name: str,
    email: str,
    password_hash: str,
    role: str = "Lab Researcher",
) -> dict:
    """Persist a new user account and return its public fields."""

    user_id = f"usr-{uuid.uuid4().hex[:16]}"
    clean_email = email.strip().lower()
    clean_name = name.strip()

    connection = get_database_connection()
    try:
        connection.execute(
            """
            INSERT INTO users (id, name, email, password_hash, role)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, clean_name, clean_email, password_hash, role),
        )
        connection.commit()

        row = connection.execute(
            "SELECT id, name, email, role, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        return _public_user(row)
    finally:
        connection.close()


def get_user_by_email(email: str) -> dict | None:
    """Fetch a full user record (including password_hash) by email."""

    clean_email = email.strip().lower()
    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()
        return dict(row) if row is not None else None
    finally:
        connection.close()


def get_user_by_id(user_id: str) -> dict | None:
    """Fetch a public user record by ID."""

    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT id, name, email, role, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        return _public_user(row) if row is not None else None
    finally:
        connection.close()


def create_session(user_id: str, ttl_hours: int = 168) -> tuple[str, str]:
    """Issue a cryptographically random bearer token and store its SHA-256 hash."""

    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    expires_at = (
        datetime.now(timezone.utc) + timedelta(hours=ttl_hours)
    ).isoformat()

    connection = get_database_connection()
    try:
        connection.execute(
            """
            INSERT INTO sessions (token_hash, user_id, expires_at, revoked)
            VALUES (?, ?, ?, 0)
            """,
            (token_hash, user_id, expires_at),
        )
        connection.commit()
        return raw_token, expires_at
    finally:
        connection.close()


def get_user_by_token(raw_token: str) -> dict | None:
    """Resolve an active, unrevoked, unexpired bearer token to its user."""

    if not raw_token:
        return None

    token_hash = _hash_token(raw_token)
    connection = get_database_connection()
    try:
        row = connection.execute(
            """
            SELECT
                u.id,
                u.name,
                u.email,
                u.role,
                u.created_at,
                s.expires_at,
                s.revoked
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()

        if row is None or row["revoked"]:
            return None

        expires_at = datetime.fromisoformat(row["expires_at"])
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) >= expires_at:
            return None

        return {
            "id": row["id"],
            "name": row["name"],
            "email": row["email"],
            "role": row["role"],
            "created_at": row["created_at"],
        }
    finally:
        connection.close()


def revoke_session(raw_token: str) -> bool:
    """Revoke a bearer session token on logout."""

    if not raw_token:
        return False

    token_hash = _hash_token(raw_token)
    connection = get_database_connection()
    try:
        cursor = connection.execute(
            "UPDATE sessions SET revoked = 1 WHERE token_hash = ? AND revoked = 0",
            (token_hash,),
        )
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()
