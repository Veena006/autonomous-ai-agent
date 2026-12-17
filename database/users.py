"""Accounts and login sessions (SQLite). Tables are created by ensure_auth_tables()."""

import sqlite3
from datetime import datetime, timedelta, timezone

from database.db import get_database_connection

CHARACTERS = ("girl", "boy")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_auth_tables() -> None:
    connection = get_database_connection()
    try:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                display_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                character TEXT NOT NULL CHECK (character IN ('girl', 'boy')),
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """
        )
        connection.commit()
    finally:
        connection.close()


def _public(row) -> dict:
    return {
        "id": row["id"],
        "email": row["email"],
        "display_name": row["display_name"],
        "character": row["character"],
        "created_at": row["created_at"],
    }


def create_user(email: str, display_name: str, password_hash: str, character: str) -> dict:
    """Raises sqlite3.IntegrityError if the email is already registered."""
    connection = get_database_connection()
    try:
        cursor = connection.execute(
            "INSERT INTO users (email, display_name, password_hash, character, created_at) VALUES (?, ?, ?, ?, ?)",
            (email, display_name, password_hash, character, _now().isoformat()),
        )
        connection.commit()
        return get_user(cursor.lastrowid)
    finally:
        connection.close()


def get_user(user_id: int) -> dict | None:
    connection = get_database_connection()
    try:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return _public(row) if row else None
    finally:
        connection.close()


def get_user_with_hash(email: str) -> dict | None:
    connection = get_database_connection()
    try:
        row = connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        return {**_public(row), "password_hash": row["password_hash"]} if row else None
    finally:
        connection.close()


def update_user(user_id: int, display_name: str | None, character: str | None) -> dict | None:
    connection = get_database_connection()
    try:
        if display_name is not None:
            connection.execute("UPDATE users SET display_name = ? WHERE id = ?", (display_name, user_id))
        if character is not None:
            connection.execute("UPDATE users SET character = ? WHERE id = ?", (character, user_id))
        connection.commit()
    finally:
        connection.close()
    return get_user(user_id)


def create_session(token_hash: str, user_id: int, days: int) -> None:
    now = _now()
    connection = get_database_connection()
    try:
        connection.execute("DELETE FROM sessions WHERE expires_at < ?", (now.isoformat(),))  # tidy up
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (token_hash, user_id, now.isoformat(), (now + timedelta(days=days)).isoformat()),
        )
        connection.commit()
    finally:
        connection.close()


def get_session_user(token_hash: str) -> dict | None:
    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
            (token_hash, _now().isoformat()),
        ).fetchone()
        return _public(row) if row else None
    finally:
        connection.close()


def delete_session(token_hash: str) -> None:
    connection = get_database_connection()
    try:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
        connection.commit()
    finally:
        connection.close()
