"""Test persistent repair proposal storage."""

from database.db import initialize_database
from database.repair_history import (
    save_repair_proposal,
    get_repair_proposal,
    get_pending_repair_proposals,
    update_repair_proposal_status,
)


def main():
    initialize_database()

    # Step 1: Save a repair proposal.
    proposal_id = save_repair_proposal(
        project_path="test_project",
        relative_path="app.py",
        original_requirement="Fix division by zero.",
        error_message="ZeroDivisionError",
        original_content="print(10 / 0)",
        updated_content="print('Cannot divide by zero')",
        diff="Proposed repair",
        command=["python", "app.py"],
        attempt_number=1,
        max_attempts=3,
    )

    print("Saved proposal:", proposal_id)

    # Step 2: Retrieve the proposal.
    proposal = get_repair_proposal(proposal_id)

    assert proposal is not None
    assert proposal["relative_path"] == "app.py"
    assert proposal["command"] == ["python", "app.py"]
    assert proposal["status"] == "pending"

    # Step 3: Check pending proposals.
    pending = get_pending_repair_proposals()

    assert any(
        item["proposal_id"] == proposal_id
        for item in pending
    )

    # Step 4: Approve the proposal.
    approved = update_repair_proposal_status(
        proposal_id,
        "approved",
    )

    assert approved is True

    # Step 5: Prevent duplicate approval.
    duplicate = update_repair_proposal_status(
        proposal_id,
        "approved",
    )

    assert duplicate is False

    # Step 6: Mark it as applied.
    applied = update_repair_proposal_status(
        proposal_id,
        "applied",
        expected_status="approved",
    )

    assert applied is True

    final_proposal = get_repair_proposal(proposal_id)

    assert final_proposal["status"] == "applied"

    print("Proposal retrieval successful.")
    print("Duplicate approval blocked.")
    print("Proposal status:", final_proposal["status"])
    print("\nREPAIR HISTORY TEST PASSED!")


if __name__ == "__main__":
    main()