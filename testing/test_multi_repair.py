"""Test whether the agent creates another proposal when the first repair fails."""

import tempfile
from pathlib import Path
from unittest.mock import patch

from database.db import initialize_database
from database.repair_history import (
    save_repair_proposal,
    get_repair_proposal,
)

from agent.repair_workflow import approve_repair_proposal


def test_multi_repair():
    initialize_database()

    with tempfile.TemporaryDirectory() as temp_dir:
        project_path = Path(temp_dir)

        # Create a Python file with an error.
        app_file = project_path / "app.py"

        original_code = "print(1 / 0)\n"
        first_repair = "print(2 / 0)\n"
        second_repair = 'print("Second repair successful")\n'

        app_file.write_text(original_code, encoding="utf-8")

        # Save the first repair proposal.
        proposal_id = save_repair_proposal(
            project_path=str(project_path),
            relative_path="app.py",
            original_requirement="Fix the Python application.",
            error_message="Original ZeroDivisionError",
            original_content=original_code,
            updated_content=first_repair,
            diff="First repair diff",
            command=["python", "app.py"],
            attempt_number=1,
            max_attempts=3,
            timeout=30,
            dependency_approved=False,
        )

        # Simulate the first repair failing during re-execution.
        failed_execution = {
            "success": False,
            "status": "execution_failed",
            "stdout": "",
            "stderr": "NameError: name 'missing' is not defined",
            "exit_code": 1,
            "timed_out": False,
        }

        # Simulate Gemini preparing another repair.
        next_repair = {
            "original_code": first_repair,
            "updated_code": second_repair,
            "diff": "Second repair diff",
        }

        with (
            patch(
                "agent.repair_workflow.run_project_workflow",
                return_value=failed_execution,
            ),
            patch(
                "agent.repair_workflow.identify_failed_file",
                return_value="app.py",
            ),
            patch(
                "agent.repair_workflow.prepare_repair",
                return_value=next_repair,
            ),
        ):
            result = approve_repair_proposal(proposal_id)

        print("\n========== MULTI-REPAIR RESULT ==========")
        print("Repair status:", result["repair_status"])
        print("New proposal ID:", result.get("proposal_id"))
        print("Message:", result["message"])

        # Confirm the first repair was applied.
        assert app_file.read_text(encoding="utf-8") == first_repair

        # Confirm a second proposal was created.
        assert result["repair_status"] == "awaiting_approval"

        second_proposal_id = result["proposal_id"]
        second_proposal = get_repair_proposal(second_proposal_id)

        assert second_proposal is not None
        assert second_proposal["status"] == "pending"

        # Confirm the second repair was NOT applied automatically.
        assert app_file.read_text(encoding="utf-8") != second_repair

        print("\nFirst repair applied successfully.")
        print("Second repair proposal saved in SQLite.")
        print("Second repair is waiting for approval.")
        print("Original project was not modified by the second proposal.")

        print("\nMULTI-REPAIR TEST PASSED!")


if __name__ == "__main__":
    test_multi_repair()