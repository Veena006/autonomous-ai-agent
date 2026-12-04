"""Test approval of a persistent repair proposal."""

import tempfile
from pathlib import Path

from database.db import initialize_database
from database.repair_history import get_repair_proposal
from agent.repair_workflow import (
    run_repair_workflow,
    approve_repair_proposal,
)


def main():
    initialize_database()

    with tempfile.TemporaryDirectory() as temp_dir:

        project_path = Path(temp_dir)
        app_file = project_path / "app.py"

        original_code = (
            "num1 = 15\n"
            "num2 = 0\n"
            "result = num1 / num2\n"
            "print(result)\n"
        )

        app_file.write_text(
            original_code,
            encoding="utf-8",
        )

        # Stage 1: Generate and save a proposal.
        prepared = run_repair_workflow(
            project_path=str(project_path),
            command=["python", "app.py"],
            original_requirement=(
                "Handle division by zero and print "
                "'Cannot divide by zero'."
            ),
            timeout=30,
        )

        assert prepared["repair_status"] == "awaiting_approval"

        proposal_id = prepared["proposal_id"]

        # Confirm the original file remains unchanged.
        assert app_file.read_text(encoding="utf-8") == original_code

        # Stage 2: Approve the saved proposal.
        result = approve_repair_proposal(proposal_id)

        print("\n========== APPROVAL RESULT ==========")
        print("Success:", result["success"])
        print("Repair status:", result["repair_status"])
        print("Backup:", result.get("backup"))

        print("\nRe-execution output:")
        print(result["reexecution"]["stdout"])

        # Verify successful repair.
        assert result["success"] is True
        assert result["repair_status"] == "completed"
        assert "Cannot divide by zero" in result["reexecution"]["stdout"]
        assert Path(result["backup"]).is_file()

        # Verify persistent status.
        saved = get_repair_proposal(proposal_id)
        assert saved["status"] == "applied"

        # Verify duplicate approval is blocked.
        duplicate = approve_repair_proposal(proposal_id)
        assert duplicate["status"] == "already_processed"

        print("Proposal status:", saved["status"])
        print("Duplicate approval blocked.")
        print("\nREPAIR APPROVAL TEST PASSED!")


if __name__ == "__main__":
    main()