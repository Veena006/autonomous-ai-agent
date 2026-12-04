"""Test repeated error tracking."""

from database.db import initialize_database
from database.repair_history import (
    save_repair_proposal,
    count_identical_errors,
)


def main():
    initialize_database()

    project = "test_repeated_error_project"
    error = "ZeroDivisionError: division by zero"

    # Save the first proposal.
    save_repair_proposal(
        project_path=project,
        relative_path="app.py",
        original_requirement="Fix division by zero.",
        error_message=error,
        original_content="print(10 / 0)",
        updated_content="print('Error handled')",
        diff="First repair",
        command=["python", "app.py"],
        attempt_number=1,
        max_attempts=3,
    )

    # Save another proposal with the same error.
    save_repair_proposal(
        project_path=project,
        relative_path="app.py",
        original_requirement="Fix division by zero.",
        error_message=error,
        original_content="print(10 / 0)",
        updated_content="try:\n    print(10 / 0)\nexcept ZeroDivisionError:\n    print('Handled')",
        diff="Second repair",
        command=["python", "app.py"],
        attempt_number=2,
        max_attempts=3,
    )

    count = count_identical_errors(project, error)

    print("Identical errors detected:", count)

    assert count == 2

    print("\nIDENTICAL ERROR TEST PASSED!")


if __name__ == "__main__":
    main()