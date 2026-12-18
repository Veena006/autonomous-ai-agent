"""Persistent user-scoped uploaded project records."""

from __future__ import annotations

import json

from database.db import get_database_connection


def create_project_record(
    project_id: str,
    user_id: str,
    name: str,
    description: str,
    entry_command: str,
    storage_rel_path: str,
    files: list[dict],
) -> dict:
    """Save metadata for a user's uploaded project."""

    connection = get_database_connection()
    try:
        connection.execute(
            """
            INSERT INTO projects (
                id,
                user_id,
                name,
                description,
                entry_command,
                storage_rel_path,
                files_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                user_id,
                name,
                description,
                entry_command,
                storage_rel_path,
                json.dumps(files),
            ),
        )
        connection.commit()

        row = connection.execute(
            "SELECT * FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        ).fetchone()
        return _row_to_project(row)
    finally:
        connection.close()


def _row_to_project(row) -> dict:
    data = dict(row)
    data["files"] = json.loads(data.pop("files_json"))
    return data


def list_user_projects(user_id: str) -> list[dict]:
    """List all uploaded projects belonging to a specific user."""

    connection = get_database_connection()
    try:
        rows = connection.execute(
            """
            SELECT *
            FROM projects
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (user_id,),
        ).fetchall()
        return [_row_to_project(r) for r in rows]
    finally:
        connection.close()


def get_user_project(project_id: str, user_id: str) -> dict | None:
    """Retrieve a single project owned by user_id."""

    connection = get_database_connection()
    try:
        row = connection.execute(
            """
            SELECT *
            FROM projects
            WHERE id = ? AND user_id = ?
            """,
            (project_id, user_id),
        ).fetchone()
        return _row_to_project(row) if row is not None else None
    finally:
        connection.close()


def delete_user_project(project_id: str, user_id: str) -> dict | None:
    """Delete a user-owned project record and return the deleted record."""

    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT * FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        ).fetchone()
        if row is None:
            return None

        connection.execute(
            "DELETE FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        )
        connection.commit()
        return _row_to_project(row)
    finally:
        connection.close()
