"""Test AI-powered codebase understanding."""

import tempfile
from pathlib import Path

from agent.codebase_understanding import understand_codebase


def test_ai_understanding():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir) / "task_manager"
        project.mkdir()

        (project / "app.py").write_text(
            """
from database import connect_database

def main():
    db = connect_database()
    print("Task Manager Started")

if __name__ == "__main__":
    main()
""",
            encoding="utf-8",
        )

        (project / "database.py").write_text(
            """
import sqlite3

def connect_database():
    return sqlite3.connect("tasks.db")
""",
            encoding="utf-8",
        )

        print("\n========== ASKING GEMINI ==========")

        result = understand_codebase(str(project))

        print("\n========== AI PROJECT UNDERSTANDING ==========")
        print(result)

        assert len(result.strip()) > 0

        print("\nAI UNDERSTANDING TEST PASSED!")


if __name__ == "__main__":
    test_ai_understanding()