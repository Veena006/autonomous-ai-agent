"""SQLite database connection and initialization."""

import sqlite3

from config.settings import get_settings


def get_database_connection():
    """Create and return a SQLite database connection."""

    settings = get_settings()
    database_path = settings.database_file

    # Create the data directory if it doesn't exist.
    database_path.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():
    """Create execution history and repair proposal tables.

    Safe to call many times and on any database:
    - a brand-new file gets every table;
    - a database created by an older version is migrated in place.
    """

    connection = get_database_connection()

    try:
        # Execution history.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS executions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                requirement TEXT NOT NULL,
                generated_code TEXT,
                final_code TEXT,
                stdout TEXT,
                stderr TEXT,
                exit_code INTEGER,
                success BOOLEAN NOT NULL DEFAULT 0,
                repair_attempts INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        # Persistent repair proposals.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS repair_proposals (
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
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK (
                        status IN (
                            'pending',
                            'approved',
                            'rejected',
                            'applied',
                            'failed'
                        )
                    ),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                workflow_started_at TEXT
            )
            """
        )

        # Migration: databases created by older versions have no
        # workflow_started_at column. This must run AFTER the table exists.
        columns = connection.execute(
            "PRAGMA table_info(repair_proposals)"
        ).fetchall()

        column_names = [column["name"] for column in columns]

        if "workflow_started_at" not in column_names:
            connection.execute(
                """
                ALTER TABLE repair_proposals
                ADD COLUMN workflow_started_at TEXT
                """
            )

        # Preserve a start time for older proposals.
        connection.execute(
            """
            UPDATE repair_proposals
            SET workflow_started_at = created_at
            WHERE workflow_started_at IS NULL
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS
            idx_repair_proposals_status
            ON repair_proposals(status)
            """
        )

        exec_columns = {
            col["name"]
            for col in connection.execute("PRAGMA table_info(executions)").fetchall()
        }
        for col_name in ("project_name", "mission", "task_id"):
            if col_name not in exec_columns:
                connection.execute(f"ALTER TABLE executions ADD COLUMN {col_name} TEXT")

        connection.commit()

        print("Database initialized successfully!")

    finally:
        connection.close()
