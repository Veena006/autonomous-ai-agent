"""Test the repeated-error stopping condition."""

import tempfile
from pathlib import Path

from database.db import initialize_database
from database.repair_history import (
    save_repair_proposal,
)
from agent.project_execution_workflow import run_project_workflow
from agent.repair_workflow import run_repair_workflow


def main():
    initialize_database()

    with tempfile.TemporaryDirectory() as temp_dir:

        project_path = Path(temp_dir)

        (project_path / "app.py").write_text(
            "num1 = 10\n"
            "num2 = 0\n"
            "print(num1 / num2)\n",
            encoding="utf-8",
        )

        command = ["python", "app.py"]

        # Get the exact error produced by Docker.
        execution = run_project_workflow(
            project_path=str(project_path),
            command=command,
        )

        assert execution["success"] is False

        error_message = execution["stderr"]

        # Simulate two previous proposals for this error.
        for attempt in range(1, 3):
            save_repair_proposal(
                project_path=str(project_path.resolve()),
                relative_path="app.py",
                original_requirement="Fix division by zero.",
                error_message=error_message,
                original_content="print(10 / 0)",
                updated_content="print('Handled')",
                diff="Test proposal",
                command=command,
                attempt_number=attempt,
                max_attempts=3,
            )

        # Run the repair workflow again.
        result = run_repair_workflow(
            project_path=str(project_path),
            command=command,
            original_requirement="Fix division by zero.",
        )

        print("\n========== REPAIR LIMIT TEST ==========")
        print("Repair status:", result["repair_status"])
        print("Identical errors:", result["identical_errors"])
        print("Message:", result["message"])

        assert result["repair_status"] == "repeated_error_limit_reached"
        assert result["identical_errors"] == 2

        print("\nREPEATED ERROR LIMIT TEST PASSED!")


if __name__ == "__main__":
    main()