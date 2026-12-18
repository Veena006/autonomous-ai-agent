"""Persistent task state and ordered progress events (SQLite)."""

import json
import secrets
from datetime import datetime, timezone

from database.db import get_database_connection

MISSIONS = ("analyze", "bugs", "repair", "feature", "generate", "execute")
TERMINAL_STATUSES = {"completed", "failed", "cancelled", "awaiting_approval"}


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def ensure_task_tables() -> None:
    connection = get_database_connection()
    try:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS tasks (
                task_id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                project_id TEXT,
                project_name TEXT,
                mission TEXT NOT NULL CHECK (mission IN ('analyze', 'bugs', 'repair', 'feature', 'generate', 'execute')),
                instruction TEXT NOT NULL,
                command_json TEXT,
                dependency_approved INTEGER NOT NULL DEFAULT 0,
                timeout INTEGER NOT NULL DEFAULT 30,
                status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'awaiting_approval', 'completed', 'failed', 'cancelled')),
                stage TEXT NOT NULL DEFAULT 'received',
                result_json TEXT,
                error TEXT,
                cancel_requested INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS task_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id TEXT NOT NULL REFERENCES tasks(task_id) ON DELETE CASCADE,
                seq INTEGER NOT NULL,
                ts TEXT NOT NULL,
                stage TEXT NOT NULL,
                state TEXT NOT NULL,
                message TEXT NOT NULL,
                UNIQUE(task_id, seq)
            )
            """
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_task_events_task_seq ON task_events(task_id, seq)"
        )
        connection.commit()
    finally:
        connection.close()


def new_task_id() -> str:
    return "tsk_" + secrets.token_hex(6)


def _format_task(row) -> dict | None:
    if row is None:
        return None
    data = dict(row)
    cmd = data.pop("command_json", None)
    res = data.pop("result_json", None)
    data["command"] = json.loads(cmd) if cmd else None
    data["result"] = json.loads(res) if res else None
    data["dependency_approved"] = bool(data.get("dependency_approved"))
    data["cancel_requested"] = bool(data.get("cancel_requested"))
    return data


def create_task(
    *,
    mission: str,
    instruction: str,
    project_id: str | None = None,
    project_name: str | None = None,
    command: list[str] | None = None,
    dependency_approved: bool = False,
    timeout: int = 30,
    user_id: int | None = None,
) -> dict:
    task_id = new_task_id()
    now = _now_iso()
    connection = get_database_connection()
    try:
        connection.execute(
            """
            INSERT INTO tasks (
                task_id, user_id, project_id, project_name, mission, instruction,
                command_json, dependency_approved, timeout, status, stage, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', 'received', ?, ?)
            """,
            (
                task_id,
                user_id,
                project_id,
                project_name,
                mission,
                instruction,
                json.dumps(command) if command else None,
                1 if dependency_approved else 0,
                timeout,
                now,
                now,
            ),
        )
        connection.execute(
            """
            INSERT INTO task_events (task_id, seq, ts, stage, state, message)
            VALUES (?, 1, ?, 'received', 'completed', ?)
            """,
            (task_id, now, f"Task queued for mission: {mission}"),
        )
        connection.commit()
    finally:
        connection.close()
    return get_task(task_id)


def get_task(task_id: str) -> dict | None:
    connection = get_database_connection()
    try:
        row = connection.execute("SELECT * FROM tasks WHERE task_id = ?", (task_id,)).fetchone()
        return _format_task(row)
    finally:
        connection.close()


def list_tasks(limit: int = 20, offset: int = 0) -> list[dict]:
    connection = get_database_connection()
    try:
        rows = connection.execute(
            "SELECT * FROM tasks ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        return [_format_task(row) for row in rows]
    finally:
        connection.close()


def update_task(
    task_id: str,
    *,
    status: str | None = None,
    stage: str | None = None,
    result: dict | None = None,
    error: str | None = None,
) -> dict | None:
    sets: list[str] = ["updated_at = ?"]
    params: list[object] = [_now_iso()]
    if status is not None:
        sets.append("status = ?")
        params.append(status)
    if stage is not None:
        sets.append("stage = ?")
        params.append(stage)
    if result is not None:
        sets.append("result_json = ?")
        params.append(json.dumps(result))
    if error is not None:
        sets.append("error = ?")
        params.append(error)
    params.append(task_id)

    connection = get_database_connection()
    try:
        connection.execute(f"UPDATE tasks SET {', '.join(sets)} WHERE task_id = ?", params)
        connection.commit()
    finally:
        connection.close()
    return get_task(task_id)


def append_task_event(task_id: str, stage: str, state: str, message: str) -> dict:
    now = _now_iso()
    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT COALESCE(MAX(seq), 0) FROM task_events WHERE task_id = ?",
            (task_id,),
        ).fetchone()
        next_seq = int(row[0]) + 1 if row else 1
        connection.execute(
            """
            INSERT INTO task_events (task_id, seq, ts, stage, state, message)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (task_id, next_seq, now, stage, state, message),
        )
        connection.execute(
            "UPDATE tasks SET stage = ?, updated_at = ? WHERE task_id = ?",
            (stage, now, task_id),
        )
        connection.commit()
    finally:
        connection.close()
    return {"task_id": task_id, "seq": next_seq, "ts": now, "stage": stage, "state": state, "message": message}


def get_task_events(task_id: str, after_seq: int = 0) -> list[dict]:
    connection = get_database_connection()
    try:
        rows = connection.execute(
            """
            SELECT task_id, seq, ts, stage, state, message
            FROM task_events
            WHERE task_id = ? AND seq > ?
            ORDER BY seq ASC
            """,
            (task_id, after_seq),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        connection.close()


def is_cancel_requested(task_id: str) -> bool:
    connection = get_database_connection()
    try:
        row = connection.execute(
            "SELECT cancel_requested, status FROM tasks WHERE task_id = ?",
            (task_id,),
        ).fetchone()
        return bool(row and (row["cancel_requested"] or row["status"] == "cancelled"))
    finally:
        connection.close()


def request_cancel_task(task_id: str) -> dict:
    task = get_task(task_id)
    if task is None:
        return {"success": False, "status": "not_found"}
    if task["status"] in ("completed", "failed", "cancelled"):
        return {"success": False, "status": task["status"]}

    now = _now_iso()
    connection = get_database_connection()
    try:
        if task["status"] == "queued":
            connection.execute(
                "UPDATE tasks SET cancel_requested = 1, status = 'cancelled', stage = 'cancelled', updated_at = ? WHERE task_id = ?",
                (now, task_id),
            )
            connection.commit()
            append_task_event(task_id, "cancelled", "completed", "Task cancelled before execution started.")
            return {"success": True, "status": "cancelled"}

        connection.execute(
            "UPDATE tasks SET cancel_requested = 1, updated_at = ? WHERE task_id = ?",
            (now, task_id),
        )
        connection.commit()
    finally:
        connection.close()
    append_task_event(task_id, task["stage"], "cancelling", "Cancellation requested by user.")
    return {"success": True, "status": "cancelling"}
