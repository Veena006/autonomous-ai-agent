"""Store and manage persistent AI repair proposals."""

from __future__ import annotations

import json
import uuid

from database.db import get_database_connection


def save_repair_proposal(
    project_path: str,
    relative_path: str,
    original_requirement: str,
    error_message: str,
    original_content: str,
    updated_content: str,
    diff: str,
    command: list,
    attempt_number: int,
    max_attempts: int,
    timeout: int = 30,
    dependency_approved: bool = False,
    workflow_started_at: str | None = None,
    user_id: str | None = None,
) -> str:
    """Save a repair proposal and return its unique ID."""

    proposal_id = str(uuid.uuid4())

    connection = get_database_connection()

    try:
        connection.execute(
            """
            INSERT INTO repair_proposals (
                proposal_id,
                user_id,
                project_path,
                relative_path,
                original_requirement,
                error_message,
                original_content,
                updated_content,
                diff,
                command_json,
                attempt_number,
                max_attempts,
                timeout,
                dependency_approved,
                workflow_started_at
            )
            VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                COALESCE(?, CURRENT_TIMESTAMP)
            )
            """,
            (
                proposal_id,
                user_id,
                project_path,
                relative_path,
                original_requirement,
                error_message,
                original_content,
                updated_content,
                diff,
                json.dumps(command),
                attempt_number,
                max_attempts,
                timeout,
                dependency_approved,
                workflow_started_at,
            ),
        )

        connection.commit()

        return proposal_id

    finally:
        connection.close()


def get_repair_proposal(proposal_id: str) -> dict | None:
    """Retrieve a repair proposal using its unique ID."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            SELECT *
            FROM repair_proposals
            WHERE proposal_id = ?
            """,
            (proposal_id,),
        )

        row = cursor.fetchone()

        if row is None:
            return None

        proposal = dict(row)
        proposal["command"] = json.loads(
            proposal.pop("command_json")
        )

        return proposal

    finally:
        connection.close()


def get_pending_repair_proposals() -> list:
    """Retrieve all proposals awaiting approval."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            SELECT *
            FROM repair_proposals
            WHERE status = 'pending'
            ORDER BY created_at DESC
            """
        )

        proposals = []

        for row in cursor.fetchall():
            proposal = dict(row)

            proposal["command"] = json.loads(
                proposal.pop("command_json")
            )

            proposals.append(proposal)

        return proposals

    finally:
        connection.close()


def update_repair_proposal_status(
    proposal_id: str,
    new_status: str,
    expected_status: str = "pending",
) -> bool:
    """Update proposal status using an atomic status check."""

    allowed_transitions = {
        ("pending", "approved"),
        ("pending", "rejected"),
        ("pending", "failed"),
        ("approved", "applied"),
        ("approved", "failed"),
    }

    if (expected_status, new_status) not in allowed_transitions:
        raise ValueError("Invalid repair proposal status transition.")

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            UPDATE repair_proposals
            SET status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE proposal_id = ?
              AND status = ?
            """,
            (
                new_status,
                proposal_id,
                expected_status,
            ),
        )

        connection.commit()

        return cursor.rowcount == 1

    finally:
        connection.close()


def count_identical_errors(
    project_path: str,
    error_message: str,
    workflow_started_at: str,
) -> int:
    """Count identical errors only within the current repair workflow."""

    connection = get_database_connection()

    try:
        cursor = connection.execute(
            """
            SELECT COUNT(*)
            FROM repair_proposals
            WHERE project_path = ?
              AND error_message = ?
              AND workflow_started_at = ?
            """,
            (project_path, error_message, workflow_started_at),
        )

        return cursor.fetchone()[0]

    finally:
        connection.close()