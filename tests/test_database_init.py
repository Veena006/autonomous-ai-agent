import sqlite3

from database.db import initialize_database

OLD_REPAIR_TABLE = """
CREATE TABLE repair_proposals (
    proposal_id TEXT PRIMARY KEY,
    project_path TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    original_requirement TEXT NOT NULL,
    error_message TEXT NOT NULL,
    original_content TEXT NOT NULL,
    updated_content TEXT NOT NULL,
    diff TEXT NOT NULL,
    command_json TEXT NOT NULL,
    attempt_number INTEGER NOT NULL,
    max_attempts INTEGER NOT NULL,
    timeout INTEGER NOT NULL DEFAULT 30,
    dependency_approved BOOLEAN NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
"""


def _columns(path, table):
    with sqlite3.connect(path) as con:
        return [row[1] for row in con.execute(f"PRAGMA table_info({table})")]


def test_fresh_database_gets_all_tables(db_path):
    initialize_database()
    assert "workflow_started_at" in _columns(db_path, "repair_proposals")
    assert "repair_attempts" in _columns(db_path, "executions")


def test_initialize_is_idempotent(db_path):
    initialize_database()
    initialize_database()
    assert "workflow_started_at" in _columns(db_path, "repair_proposals")


def test_old_database_is_migrated_without_losing_rows(db_path):
    with sqlite3.connect(db_path) as con:
        con.execute(OLD_REPAIR_TABLE)
        con.execute(
            "INSERT INTO repair_proposals (proposal_id, project_path, relative_path,"
            " original_requirement, error_message, original_content, updated_content,"
            " diff, command_json, attempt_number, max_attempts, created_at)"
            " VALUES ('p1','/p','a.py','r','e','o','u','d','[]',1,3,'2025-01-01 10:00:00')"
        )
    assert "workflow_started_at" not in _columns(db_path, "repair_proposals")

    initialize_database()

    with sqlite3.connect(db_path) as con:
        row = con.execute(
            "SELECT proposal_id, workflow_started_at FROM repair_proposals"
        ).fetchone()
    assert row == ("p1", "2025-01-01 10:00:00")
