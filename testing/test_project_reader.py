"""Test the project file reader."""

import tempfile
from pathlib import Path

from agent.project_reader import read_python_file


def test_project_reader():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir)

        sample_file = project / "app.py"

        sample_file.write_text(
            """
import sqlite3
import os

def connect_database():
    pass

def close_database():
    pass

class DatabaseManager:
    pass
""",
            encoding="utf-8",
        )

        result = read_python_file(str(sample_file))

        print("\n========== PROJECT READER RESULTS ==========")

        print("File:", result["file_name"])
        print("Lines:", result["lines"])

        print("\nImports:")
        for item in result["imports"]:
            print("-", item)

        print("\nFunctions:")
        for item in result["functions"]:
            print("-", item)

        print("\nClasses:")
        for item in result["classes"]:
            print("-", item)

        assert result["imports"] == ["os", "sqlite3"]
        assert result["functions"] == [
            "close_database",
            "connect_database",
        ]
        assert result["classes"] == ["DatabaseManager"]

        print("\nPROJECT READER TEST PASSED!")


if __name__ == "__main__":
    test_project_reader()