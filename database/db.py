"""SQLite database connection and initialization."""

import sqlite3

from config.settings import get_settings


def get_database_connection():
    """Create and return a SQLite database connection."""

    settings = get_settings()
    database_path = settings.database_file

    # Create the data directory if it doesn't exist.
    database_path.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(database_path, timeout=15.0)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 5000")

    return connection


def initialize_database():
    """Create execution history, auth, project, and repair proposal tables."""

    connection = get_database_connection()

    try:
        connection.execute("PRAGMA journal_mode = WAL")

        # Users & auth sessions.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Lab Researcher',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at TEXT NOT NULL,
                revoked INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_sessions_user_id
            ON sessions(user_id)
            """
        )

        # Uploaded user projects.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                entry_command TEXT NOT NULL DEFAULT 'python main.py',
                storage_rel_path TEXT NOT NULL,
                files_json TEXT NOT NULL,
                analysis_json TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        proj_columns = [
            col["name"]
            for col in connection.execute("PRAGMA table_info(projects)").fetchall()
        ]
        if "analysis_json" not in proj_columns:
            connection.execute("ALTER TABLE projects ADD COLUMN analysis_json TEXT")

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_projects_user_id
            ON projects(user_id)
            """
        )

        # Interactive AI project chat history.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS project_chats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                selected_file TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_project_chats_project_user
            ON project_chats(project_id, user_id, id)
            """
        )

        # Execution history.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS executions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                requirement TEXT NOT NULL,
                generated_code TEXT,
                final_code TEXT,
                stdout TEXT,
                stderr TEXT,
                exit_code INTEGER,
                success BOOLEAN NOT NULL DEFAULT 0,
                repair_attempts INTEGER NOT NULL DEFAULT 0,
                metadata_json TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        exec_columns = [
            col["name"]
            for col in connection.execute("PRAGMA table_info(executions)").fetchall()
        ]
        if "user_id" not in exec_columns:
            connection.execute("ALTER TABLE executions ADD COLUMN user_id TEXT")
        if "metadata_json" not in exec_columns:
            connection.execute("ALTER TABLE executions ADD COLUMN metadata_json TEXT")

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_executions_user_id
            ON executions(user_id, created_at DESC, id DESC)
            """
        )

        # Persistent repair proposals.
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS repair_proposals (
                proposal_id TEXT PRIMARY KEY,
                user_id TEXT,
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
                workflow_started_at TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        # Add workflow start time and user_id to existing databases.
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

        if "user_id" not in column_names:
            connection.execute(
                """
                ALTER TABLE repair_proposals
                ADD COLUMN user_id TEXT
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

        connection.commit()

        print("Database initialized successfully!")

    finally:
        connection.close()