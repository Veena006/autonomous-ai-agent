"""Store and retrieve execution history."""

from __future__ import annotations

import json

from database.db import get_database_connection


def save_execution(
    requirement: str,
    generated_code: str,
    final_code: str,
    stdout: str,
    stderr: str,
    exit_code: int | None,
    success: bool,
    repair_attempts: int,
    user_id: str | None = None,
    metadata: dict | None = None,
) -> int:
    """Save an execution record and return its ID."""

    connection = get_database_connection()
    metadata_json = json.dumps(metadata) if metadata is not None else None

    try:
        cursor = connection.execute(
            """
            INSERT INTO executions (
                user_id,
                requirement,
                generated_code,
                final_code,
                stdout,
                stderr,
                exit_code,
                success,
                repair_attempts,
                metadata_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                requirement,
                generated_code,
                final_code,
                stdout,
                stderr,
                exit_code,
                success,
                repair_attempts,
                metadata_json,
            ),
        )

        connection.commit()

        return cursor.lastrowid

    finally:
        connection.close()


def get_execution_history(limit: int = 20, user_id: str | None = None):
    """Return the most recent execution records, optionally scoped to a user."""

    connection = get_database_connection()

    try:
        if user_id is not None:
            cursor = connection.execute(
                """
                SELECT *
                FROM executions
                WHERE user_id = ?
                ORDER BY created_at DESC, id DESC
                LIMIT ?
                """,
                (user_id, limit),
            )
        else:
            cursor = connection.execute(
                """
                SELECT *
                FROM executions
                ORDER BY created_at DESC, id DESC
                LIMIT ?
                """,
                (limit,),
            )

        records = []
        for row in cursor.fetchall():
            item = dict(row)
            raw_meta = item.pop("metadata_json", None)
            if raw_meta:
                try:
                    meta = json.loads(raw_meta)
                    if isinstance(meta, dict):
                        item.update(meta)
                except json.JSONDecodeError:
                    pass
            records.append(item)
        return records

    finally:
        connection.close()
