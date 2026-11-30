"""Test project context preparation without calling Gemini."""

import tempfile
from pathlib import Path

from agent.project_analyzer import analyze_project
from agent.codebase_understanding import prepare_project_context


def test_context_preparation():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir) / "sample_project"
        project.mkdir()

        (project / "app.py").write_text(
            """
from database import connect_database

def main():
    connect_database()

if __name__ == "__main__":
    main()
""",
            encoding="utf-8",
        )

        (project / "database.py").write_text(
            """
import sqlite3

def connect_database():
    return sqlite3.connect("app.db")
""",
            encoding="utf-8",
        )

        (project / "requirements.txt").write_text(
            "fastapi\n",
            encoding="utf-8",
        )

        analysis = analyze_project(str(project))

        context = prepare_project_context(analysis)

        print("\n========== PROJECT CONTEXT ==========")
        print(context)

        assert "sample_project" in context
        assert "app.py" in context
        assert "database.py" in context
        assert "connect_database" in context
        assert "sqlite3" in context

        print("\nCONTEXT PREPARATION TEST PASSED!")


if __name__ == "__main__":
    test_context_preparation()