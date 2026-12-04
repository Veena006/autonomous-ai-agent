"""Test execution error analysis."""

import tempfile
from pathlib import Path

from agent.error_analyzer import identify_failed_file


def main():
    with tempfile.TemporaryDirectory() as temp_dir:

        project_path = Path(temp_dir)

        app_file = project_path / "app.py"
        app_file.write_text(
            "result = 10 / 0",
            encoding="utf-8"
        )

        error_message = """
Traceback (most recent call last):
  File "/workspace/project/app.py", line 1, in <module>
    result = 10 / 0
ZeroDivisionError: division by zero
"""

        failed_file = identify_failed_file(
            str(project_path),
            error_message
        )

        print("Identified file:", failed_file)

        assert failed_file == "app.py"

        print("\nERROR ANALYZER TEST PASSED!")


if __name__ == "__main__":
    main()