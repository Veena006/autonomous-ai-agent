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
                repair_attempts
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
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
            ),
        )

        connection.commit()

        return cursor.lastrowid

    finally:
        connection.close()


def get_execution_history(limit: int = 20):
    """Return the most recent execution records."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            SELECT *
            FROM executions
            ORDER BY created_at DESC, id DESC
            LIMIT ?
            """,
            (limit,),
        )

        return [dict(row) for row in cursor.fetchall()]

    finally:
        connection.close()