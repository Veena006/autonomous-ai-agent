"""Store and retrieve execution history."""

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
    project_name: str | None = None,
    mission: str | None = None,
    task_id: str | None = None,
) -> int:
    """Save an execution record and return its ID."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            INSERT INTO executions (
                requirement,
                generated_code,
                final_code,
                stdout,
                stderr,
                exit_code,
                success,
                repair_attempts,
                project_name,
                mission,
                task_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                requirement,
                generated_code,
                final_code,
                stdout,
                stderr,
                exit_code,
                success,
                repair_attempts,
                project_name,
                mission,
                task_id,
            ),
        )

        connection.commit()

        return cursor.lastrowid

    finally:
        connection.close()


def count_executions() -> int:
    """Return the total number of execution records."""
    connection = get_database_connection()
    try:
        row = connection.execute("SELECT COUNT(*) FROM executions").fetchone()
        return int(row[0]) if row else 0
    finally:
        connection.close()


def get_execution_history(limit: int = 20, offset: int = 0):
    """Return the most recent execution records."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            SELECT *
            FROM executions
            ORDER BY created_at DESC, id DESC
            LIMIT ? OFFSET ?
            """,
            (limit, offset),
        )

        return [dict(row) for row in cursor.fetchall()]

    finally:
        connection.close()


def get_execution_by_id(execution_id: int) -> dict | None:
    """Return a single execution record by ID."""
    connection = get_database_connection()
    try:
        row = connection.execute("SELECT * FROM executions WHERE id = ?", (execution_id,)).fetchone()
        return dict(row) if row else None
    finally:
        connection.close()