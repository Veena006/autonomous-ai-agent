"""Test the total repair workflow time budget."""

import tempfile
from pathlib import Path
from unittest.mock import patch

from database.db import initialize_database
from database.repair_history import (
    save_repair_proposal,
    get_repair_proposal,
)
from agent.repair_workflow import approve_repair_proposal


def test_expired_proposal():
    """Verify expired proposals cannot be approved."""

    initialize_database()

    with tempfile.TemporaryDirectory() as temp_dir:
        project_path = Path(temp_dir)

        app_file = project_path / "app.py"
        original_content = "print(1 / 0)\n"

        app_file.write_text(original_content, encoding="utf-8")

        proposal_id = save_repair_proposal(
            project_path=str(project_path),
            relative_path="app.py",
            original_requirement="Fix division by zero",
            error_message="ZeroDivisionError",
            original_content=original_content,
            updated_content="print(0)\n",
            diff="Test repair diff",
            command=["python", "app.py"],
            attempt_number=1,
            max_attempts=3,
            timeout=10,
            dependency_approved=False,
            workflow_started_at="2000-01-01 00:00:00",
        )

        result = approve_repair_proposal(proposal_id)
        saved = get_repair_proposal(proposal_id)

        print("\n========== TIME BUDGET TEST ==========")
        print("Result:", result["status"])
        print("Proposal status:", saved["status"])

        assert result["status"] == "time_budget_exceeded"
        assert saved["status"] == "failed"
        assert app_file.read_text(encoding="utf-8") == original_content

        print("Expired proposal was rejected.")
        print("Original project remains unchanged.")
        print("\nTIME BUDGET TEST PASSED!")


def test_budget_expires_during_execution():
    """Verify time expiration is detected after re-execution."""

    initialize_database()

    with tempfile.TemporaryDirectory() as temp_dir:
        project_path = Path(temp_dir)

        app_file = project_path / "app.py"
        original_content = "print(1 / 0)\n"

        app_file.write_text(original_content, encoding="utf-8")

        proposal_id = save_repair_proposal(
            project_path=str(project_path),
            relative_path="app.py",
            original_requirement="Fix division by zero",
            error_message="ZeroDivisionError",
            original_content=original_content,
            updated_content="print(0)\n",
            diff="Test repair diff",
            command=["python", "app.py"],
            attempt_number=1,
            max_attempts=3,
            timeout=10,
            dependency_approved=False,
            workflow_started_at="2026-11-30T00:00:00+00:00",
        )

        failed_execution = {
            "success": False,
            "stderr": "ZeroDivisionError",
            "stdout": "",
            "exit_code": 1,
        }

        with patch(
            "agent.repair_workflow.is_time_budget_exceeded",
            side_effect=[False, True],
        ) as time_check, patch(
            "agent.repair_workflow.run_project_workflow",
            return_value=failed_execution,
        ) as execution_mock, patch(
            "agent.repair_workflow.apply_modification",
            return_value={
                "success": True,
                "backup": "test_backup.bak",
            },
        ):

            result = approve_repair_proposal(proposal_id)

        saved = get_repair_proposal(proposal_id)

        print("\n========== MID-EXECUTION TIME TEST ==========")
        print("Result:", result["status"])
        print("Proposal status:", saved["status"])

        assert result["status"] == "time_budget_exceeded"
        assert saved["status"] == "applied"

        # Verify both time checks were performed.
        assert time_check.call_count == 2

        # Verify the project was executed exactly once.
        assert execution_mock.call_count == 1

        # No next repair proposal should have been created.
        assert app_file.read_text(encoding="utf-8") == original_content

        print("Time expiration detected after execution.")
        print("No additional repair proposal was generated.")
        print("\nMID-EXECUTION TIME TEST PASSED!")


if __name__ == "__main__":
    test_expired_proposal()
    test_budget_expires_during_execution()

    print("\nALL TIME BUDGET TESTS PASSED!")