"""Test safe repair proposal generation and application."""

import tempfile
from pathlib import Path

from agent.project_modifier import (
    prepare_repair,
    apply_modification,
)


def main():
    with tempfile.TemporaryDirectory() as temp_dir:

        project_path = Path(temp_dir)
        test_file = project_path / "calculator.py"

        original_code = """
num1 = 15
num2 = 25
result = num1 - num2
print(result)
"""

        test_file.write_text(
            original_code,
            encoding="utf-8"
        )

        # Step 1: Generate repair proposal.
        proposal = prepare_repair(
            project_path=str(project_path),
            relative_path="calculator.py",
            original_requirement=(
                "Calculate the sum of 15 and 25 "
                "and print the result."
            ),
            error_message=(
                "The program produced -10 instead of 40. "
                "The calculation uses subtraction instead of addition."
            )
        )

        print("\n========== REPAIR PROPOSAL ==========")
        print("Status:", proposal["status"])
        print(proposal["diff"])

        # Step 2: Verify original file is unchanged.
        current_code = test_file.read_text(encoding="utf-8")

        assert current_code == original_code
        assert proposal["status"] == "awaiting_approval"

        print("\nOriginal file remains unchanged.")

        # Step 3: Apply repair after approval.
        result = apply_modification(
            project_path=str(project_path),
            relative_path="calculator.py",
            proposal=proposal,
            approved=True
        )

        print("\n========== APPLY REPAIR ==========")
        print("Success:", result["success"])
        print("Backup:", result["backup"])

        # Step 4: Verify repaired file.
        repaired_file = test_file.read_text(encoding="utf-8")

        print("\nRepaired code:")
        print(repaired_file)

        assert "result = num1 + num2" in repaired_file
        assert Path(result["backup"]).is_file()
        assert proposal["status"] == "applied"

        # Step 5: Prevent duplicate application.
        try:
            apply_modification(
                project_path=str(project_path),
                relative_path="calculator.py",
                proposal=proposal,
                approved=True
            )
        except ValueError:
            print("\nDuplicate application blocked.")
        else:
            raise AssertionError(
                "Duplicate application was not blocked."
            )

        print("\nREPAIR APPLICATION TEST PASSED!")


if __name__ == "__main__":
    main()