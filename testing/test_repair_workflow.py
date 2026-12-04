"""Test persistent repair proposal preparation."""

import tempfile
from pathlib import Path

from database.db import initialize_database
from database.repair_history import get_repair_proposal
from agent.repair_workflow import run_repair_workflow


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

        result = run_repair_workflow(
            project_path=str(project_path),
            command=["python", "app.py"],
            original_requirement=(
                "Handle division by zero and print "
                "'Cannot divide by zero'."
            ),
            timeout=30,
        )

        print("\n========== REPAIR PROPOSAL ==========")
        print("Repair status:", result["repair_status"])
        print("Proposal ID:", result.get("proposal_id"))
        print("Failed file:", result.get("failed_file"))

        # Confirm proposal was saved.
        proposal = get_repair_proposal(
            result["proposal_id"]
        )

        assert proposal is not None
        assert proposal["status"] == "pending"
        assert proposal["relative_path"] == "app.py"

        # Confirm original project remains unchanged.
        current_code = app_file.read_text(
            encoding="utf-8"
        )

        assert current_code == original_code

        print("\nProposal successfully saved in SQLite.")
        print("Original project remains unchanged.")
        print("\nPERSISTENT PROPOSAL TEST PASSED!")


if __name__ == "__main__":
    main()