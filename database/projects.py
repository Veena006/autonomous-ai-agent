"""Persistent user-scoped uploaded project records, AI analysis, and chat."""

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
    analysis: dict | None = None,
) -> dict:
    """Save metadata and optional analysis for a user's uploaded project."""

    connection = get_database_connection()
    analysis_json = json.dumps(analysis) if analysis is not None else None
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
                files_json,
                analysis_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                user_id,
                name,
                description,
                entry_command,
                storage_rel_path,
                json.dumps(files),
                analysis_json,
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
    raw_analysis = data.pop("analysis_json", None)
    if raw_analysis:
        try:
            data["analysis"] = json.loads(raw_analysis)
        except json.JSONDecodeError:
            data["analysis"] = None
    else:
        data["analysis"] = None
    return data


def save_project_analysis(project_id: str, user_id: str, analysis: dict) -> bool:
    """Persist structured AI analysis for a user-owned project."""

    connection = get_database_connection()
    try:
        cursor = connection.execute(
            """
            UPDATE projects
            SET analysis_json = ?
            WHERE id = ? AND user_id = ?
            """,
            (json.dumps(analysis), project_id, user_id),
        )
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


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


def add_project_chat_message(
    project_id: str,
    user_id: str,
    role: str,
    content: str,
    selected_file: str | None = None,
) -> dict:
    """Persist a chat message for a user's project."""

    connection = get_database_connection()
    try:
        cursor = connection.execute(
            """
            INSERT INTO project_chats (project_id, user_id, role, content, selected_file)
            VALUES (?, ?, ?, ?, ?)
            """,
            (project_id, user_id, role, content, selected_file),
        )
        connection.commit()
        row = connection.execute(
            "SELECT * FROM project_chats WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        return dict(row)
    finally:
        connection.close()


def list_project_chat_messages(project_id: str, user_id: str, limit: int = 50) -> list[dict]:
    """Retrieve persistent chat messages for a user's project."""

    connection = get_database_connection()
    try:
        rows = connection.execute(
            """
            SELECT id, project_id, role, content, selected_file, created_at
            FROM project_chats
            WHERE project_id = ? AND user_id = ?
            ORDER BY id ASC
            LIMIT ?
            """,
            (project_id, user_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        connection.close()


def clear_project_chat_messages(project_id: str, user_id: str) -> None:
    """Clear chat history for a user's project."""

    connection = get_database_connection()
    try:
        connection.execute(
            "DELETE FROM project_chats WHERE project_id = ? AND user_id = ?",
            (project_id, user_id),
        )
        connection.commit()
    finally:
        connection.close()
