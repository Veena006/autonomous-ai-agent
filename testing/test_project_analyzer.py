"""Test the project analyzer."""

import tempfile
from pathlib import Path

from agent.project_analyzer import analyze_project


def test_project_analyzer():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir) / "sample_project"
        project.mkdir()
        (project / "app.py").write_text(
            "import os\n"
            "import fastapi\n"
            "\ndef start_app():\n"
            "    pass\n",
            encoding="utf-8",
        )

        (project / "database.py").write_text(
            "import sqlite3\n\nclass Database:\n    pass\n",
            encoding="utf-8",
        )

        (project / "requirements.txt").write_text(
            "fastapi\n",
            encoding="utf-8",
        )

        result = analyze_project(str(project))

        print("\n========== PROJECT ANALYSIS ==========")

        print("Project:", result["project_name"])
        print("Total files:", result["total_files"])
        print("Python files:", result["total_python_files"])
        print("Analyzed files:", result["analyzed_python_files"])
        print("Dependency files:", result["dependency_files"])
        print("Packages:", result["packages"])
        print("Matched:", result["matched_dependencies"])
        print("Unused:", result["unused_dependencies"])
        print("Undeclared:", result["undeclared_imports"])
        print("Docker installed:", result["docker_installed_dependencies"])
        print("Docker missing:", result["docker_missing_dependencies"])

        for file in result["file_analyses"]:
            print(f"\nFile: {file['relative_path']}")
            print("Imports:", file["imports"])
            print("Functions:", file["functions"])
            print("Classes:", file["classes"])

        assert result["total_python_files"] == 2
        assert result["analyzed_python_files"] == 2
        assert len(result["errors"]) == 0

        print("\nPROJECT ANALYZER TEST PASSED!")

        assert "requirements.txt" in result["dependency_files"]
        assert "fastapi" in result["packages"]
        assert result["matched_dependencies"] == ["fastapi"]
        assert result["unused_dependencies"] == []
        assert result["undeclared_imports"] == []

if __name__ == "__main__":
    test_project_analyzer()