"""Test execution of an existing project inside Docker."""

import tempfile
from pathlib import Path

from sandbox.project_runner import (
    create_project_copy,
    cleanup_project_copy,
    execute_project,
)


def test_project_execution():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "sample_project"
        source.mkdir()

        (source / "app.py").write_text(
            "num1 = 15\n"
            "num2 = 25\n"
            "print('Result:', num1 + num2)\n",
            encoding="utf-8",
        )

        project_copy = create_project_copy(str(source))

        try:
            result = execute_project(
                project_copy,
                ["python", "-B", "app.py"],
                timeout=15,
            )

            print("\n========== PROJECT EXECUTION ==========")
            print("Success:", result.success)
            print("Output:", result.stdout)
            print("Error:", result.stderr)
            print("Exit code:", result.exit_code)

            assert result.success is True
            assert "Result: 40" in result.stdout
            assert result.exit_code == 0

            print("\nProject execution test passed!")

        finally:
            cleanup_project_copy(project_copy)

def test_project_error_detection():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "error_project"
        source.mkdir()

        (source / "app.py").write_text(
            "num1 = 10\n"
            "num2 = 0\n"
            "print(num1 / num2)\n",
            encoding="utf-8",
        )

        project_copy = create_project_copy(str(source))

        try:
            result = execute_project(
                project_copy,
                ["python", "-B", "app.py"],
                timeout=15,
            )

            print("\n========== ERROR DETECTION ==========")
            print("Success:", result.success)
            print("Error:", result.stderr)
            print("Exit code:", result.exit_code)

            assert result.success is False
            assert "ZeroDivisionError" in result.stderr
            assert result.exit_code != 0

            print("Error detection test passed!")

        finally:
            cleanup_project_copy(project_copy)


def test_project_timeout():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "timeout_project"
        source.mkdir()

        (source / "app.py").write_text(
            "import time\n"
            "time.sleep(10)\n"
            "print('Finished')\n",
            encoding="utf-8",
        )

        project_copy = create_project_copy(str(source))

        try:
            result = execute_project(
                project_copy,
                ["python", "-B", "app.py"],
                timeout=2,
            )

            print("\n========== TIMEOUT TEST ==========")
            print("Success:", result.success)
            print("Timed out:", result.timed_out)
            print("Error:", result.stderr)

            assert result.success is False
            assert result.timed_out is True

            print("Timeout test passed!")

        finally:
            cleanup_project_copy(project_copy)

def test_stdout_stderr_separation():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "stream_project"
        source.mkdir()

        (source / "app.py").write_text(
            "import sys\n"
            "print('Normal output')\n"
            "print('Error output', file=sys.stderr)\n",
            encoding="utf-8",
        )

        project_copy = create_project_copy(str(source))

        try:
            result = execute_project(
                project_copy,
                ["python", "-B", "app.py"],
                timeout=15,
            )

            print("\n========== STDOUT/STDERR TEST ==========")
            print("Success:", result.success)
            print("STDOUT:", result.stdout)
            print("STDERR:", result.stderr)

            assert result.success is True
            assert "Normal output" in result.stdout
            assert "Error output" in result.stderr
            assert "Error output" not in result.stdout
            assert "Normal output" not in result.stderr

            print("STDOUT/STDERR separation test passed!")

        finally:
            cleanup_project_copy(project_copy)


if __name__ == "__main__":
    test_project_execution()
    test_project_error_detection()
    test_stdout_stderr_separation()
    test_project_timeout()