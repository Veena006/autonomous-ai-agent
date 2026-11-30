"""Test the project scanner."""

import tempfile
from pathlib import Path

from agent.project_scanner import scan_project


def test_project_scanner():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir) / "sample_project"
        project.mkdir()

        # Create sample project files.
        (project / "app.py").write_text(
            "print('Hello World')"
        )

        (project / "database.py").write_text(
            "import sqlite3"
        )

        (project / "requirements.txt").write_text(
            "fastapi\nuvicorn"
        )

        # Create a tests folder.
        tests_folder = project / "tests"
        tests_folder.mkdir()

        (tests_folder / "test_app.py").write_text(
            "def test_example():\n    assert True"
        )

        # Create an ignored virtual environment folder.
        venv_folder = project / ".venv"
        venv_folder.mkdir()

        (venv_folder / "ignored.py").write_text(
            "print('Should not be scanned')"
        )

        # Scan the sample project.
        result = scan_project(str(project))

        print("\n========== PROJECT SCAN RESULTS ==========")

        print("Project:", result["project_name"])
        print("Total files:", result["total_files"])
        print("Total directories:", result["total_directories"])

        print("\nPython files:")
        for file in result["python_files"]:
            print("-", file)

        print("\nDependency files:")
        for file in result["dependency_files"]:
            print("-", file)

        # Verify scanner results.
        assert result["total_files"] == 4
        assert len(result["python_files"]) == 3
        assert ".venv/ignored.py" not in result["files"]

        print("\nPROJECT SCANNER TEST PASSED!")


if __name__ == "__main__":
    test_project_scanner()