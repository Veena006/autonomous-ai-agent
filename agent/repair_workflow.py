"""Coordinate persistent AI repair proposals and self-correction."""

from pathlib import Path
from datetime import datetime, timezone

from agent.project_execution_workflow import run_project_workflow
from agent.error_analyzer import identify_failed_file
from agent.project_modifier import (
    prepare_repair,
    apply_modification,
)
from agent.file_editor import validate_file_path

from database.repair_history import (
    save_repair_proposal,
    get_repair_proposal,
    update_repair_proposal_status,
    count_identical_errors,
)

from config.settings import get_settings


def is_time_budget_exceeded(
    workflow_started_at: str,
    time_budget_seconds: int,
) -> bool:
    """Check whether the repair workflow exceeded its time budget."""

    if not workflow_started_at:
        return True

    started_at = datetime.fromisoformat(workflow_started_at)

    if started_at.tzinfo is None:
        started_at = started_at.replace(tzinfo=timezone.utc)

    elapsed_seconds = (
        datetime.now(timezone.utc) - started_at
    ).total_seconds()

    return elapsed_seconds >= time_budget_seconds


def create_repair_proposal(
    project_path: str,
    relative_path: str,
    original_requirement: str,
    error_message: str,
    command: list,
    attempt_number: int,
    max_attempts: int,
    timeout: int,
    dependency_approved: bool,
    workflow_started_at: str | None = None,
) -> dict:
    """Generate and persist a new repair proposal."""

    proposal = prepare_repair(
        project_path=project_path,
        relative_path=relative_path,
        original_requirement=original_requirement,
        error_message=error_message,
    )

    proposal_id = save_repair_proposal(
        project_path=str(Path(project_path).resolve()),
        relative_path=relative_path,
        original_requirement=original_requirement,
        error_message=error_message,
        original_content=proposal["original_code"],
        updated_content=proposal["updated_code"],
        diff=proposal["diff"],
        command=command,
        attempt_number=attempt_number,
        max_attempts=max_attempts,
        timeout=timeout,
        dependency_approved=dependency_approved,
        workflow_started_at=workflow_started_at,
    )

    saved_proposal = get_repair_proposal(proposal_id)

    return {
        "proposal_id": proposal_id,
        "failed_file": relative_path,
        "repair_proposal": proposal,
        "attempt_number": attempt_number,
        "workflow_started_at": saved_proposal["workflow_started_at"],
        "repair_status": "awaiting_approval",
    }


def run_repair_workflow(
    project_path: str,
    command: list[str],
    original_requirement: str,
    dependency_approved: bool = False,
    timeout: int = 30,
) -> dict:
    """Execute a project and prepare a persistent repair proposal."""

    workflow_started_at = datetime.now(timezone.utc).isoformat()

    settings = get_settings()
    max_attempts = settings.max_repair_attempts

    project_key = str(Path(project_path).resolve())

    execution = run_project_workflow(
        project_path=project_path,
        command=command,
        approved=dependency_approved,
        timeout=timeout,
    )

    if execution["status"] not in (
        "completed",
        "execution_failed",
    ):
        return execution

    if execution["success"]:
        return {
            **execution,
            "repair_status": "not_needed",
            "repair_attempts": 0,
        }

    error_message = execution.get("stderr", "")

    failed_file = identify_failed_file(
        project_path,
        error_message,
    )

    if not failed_file:
        return {
            **execution,
            "repair_status": "failed",
            "message": "Could not identify the failed project file.",
        }

    identical_errors = count_identical_errors(
        project_key,
        error_message,
        workflow_started_at,
    )

    if identical_errors >= settings.max_identical_errors:
        return {
            **execution,
            "repair_status": "repeated_error_limit_reached",
            "identical_errors": identical_errors,
            "message": (
                "Repair stopped because the same error occurred too many times."
            ),
        }

    result = create_repair_proposal(
        project_path=project_path,
        relative_path=failed_file,
        original_requirement=original_requirement,
        error_message=error_message,
        command=command,
        attempt_number=1,
        max_attempts=max_attempts,
        timeout=timeout,
        dependency_approved=dependency_approved,
        workflow_started_at=workflow_started_at,
    )

    return {
        **execution,
        **result,
        "repair_attempts": 0,
        "max_repair_attempts": max_attempts,
        "message": "Repair proposal saved. Approval is required.",
    }


def approve_repair_proposal(proposal_id: str) -> dict:
    """Approve, apply, and execute a saved repair proposal."""

    settings = get_settings()

    # Step 1: Retrieve the saved proposal.
    saved = get_repair_proposal(proposal_id)

    if saved is None:
        return {
            "success": False,
            "status": "not_found",
            "message": "Repair proposal not found.",
        }

    if saved["status"] != "pending":
        return {
            "success": False,
            "status": "already_processed",
            "message": "This proposal has already been processed.",
        }

    project_key = str(Path(saved["project_path"]).resolve())

    # Step 2: Check the total time budget before approval.
    if is_time_budget_exceeded(
        saved["workflow_started_at"],
        settings.total_time_budget_seconds,
    ):
        update_repair_proposal_status(
            proposal_id,
            "failed",
            expected_status="pending",
        )

        return {
            "success": False,
            "status": "time_budget_exceeded",
            "repair_status": "time_budget_exceeded",
            "message": (
                "Repair stopped because the total time budget was exceeded."
            ),
        }

    # Step 3: Atomically approve the proposal.
    approved = update_repair_proposal_status(
        proposal_id,
        "approved",
        expected_status="pending",
    )

    if not approved:
        return {
            "success": False,
            "status": "already_processed",
            "message": "Proposal approval was already processed.",
        }

    # Step 4: Apply the saved proposal.
    try:
        file_path = validate_file_path(
            saved["project_path"],
            saved["relative_path"],
        )

        proposal = {
            "file": str(file_path),
            "original_code": saved["original_content"],
            "updated_code": saved["updated_content"],
            "diff": saved["diff"],
            "approved": False,
            "status": "awaiting_approval",
        }

        modification = apply_modification(
            project_path=saved["project_path"],
            relative_path=saved["relative_path"],
            proposal=proposal,
            approved=True,
        )

    except Exception as error:
        update_repair_proposal_status(
            proposal_id,
            "failed",
            expected_status="approved",
        )

        return {
            "success": False,
            "status": "application_failed",
            "message": str(error),
        }

    if not modification.get("success"):
        update_repair_proposal_status(
            proposal_id,
            "failed",
            expected_status="approved",
        )

        return {
            "success": False,
            "status": "application_failed",
            "message": modification.get("message"),
        }

    # Step 5: Execute the modified project (if a run command was configured).
    if not saved["command"]:
        update_repair_proposal_status(
            proposal_id,
            "applied",
            expected_status="approved",
        )
        return {
            "success": True,
            "status": "completed",
            "repair_status": "completed",
            "proposal_id": proposal_id,
            "backup": modification["backup"],
            "repair_attempts": saved["attempt_number"],
            "message": "Modification applied to the project.",
        }

    reexecution = run_project_workflow(
        project_path=saved["project_path"],
        command=saved["command"],
        approved=bool(saved["dependency_approved"]),
        timeout=saved["timeout"],
    )

    # Step 6: Mark the current proposal as applied.
    update_repair_proposal_status(
        proposal_id,
        "applied",
        expected_status="approved",
    )

    if reexecution["success"]:
        return {
            "success": True,
            "status": "completed",
            "repair_status": "completed",
            "proposal_id": proposal_id,
            "backup": modification["backup"],
            "repair_attempts": saved["attempt_number"],
            "reexecution": reexecution,
        }

    # Step 7: Check the total time budget again.
    if is_time_budget_exceeded(
        saved["workflow_started_at"],
        settings.total_time_budget_seconds,
    ):
        return {
            "success": False,
            "status": "time_budget_exceeded",
            "repair_status": "time_budget_exceeded",
            "proposal_id": proposal_id,
            "backup": modification["backup"],
            "repair_attempts": saved["attempt_number"],
            "reexecution": reexecution,
            "message": (
                "Repair stopped because the total time budget was exceeded."
            ),
        }

    # Step 8: Check the repair-attempt limit.
    next_attempt = saved["attempt_number"] + 1

    if next_attempt > settings.max_repair_attempts:
        return {
            "success": False,
            "status": "execution_failed",
            "repair_status": "limit_reached",
            "proposal_id": proposal_id,
            "backup": modification["backup"],
            "repair_attempts": saved["attempt_number"],
            "reexecution": reexecution,
            "message": "Maximum repair attempts reached.",
        }

    # Step 9: Identify the next failed file.
    error_message = reexecution.get("stderr", "")

    failed_file = identify_failed_file(
        saved["project_path"],
        error_message,
    )

    if not failed_file:
        return {
            "success": False,
            "status": "execution_failed",
            "repair_status": "failed",
            "message": "Could not identify the next failed file.",
            "reexecution": reexecution,
        }

    # Step 10: Check repeated errors within this workflow only.
    identical_errors = count_identical_errors(
        project_key,
        error_message,
        saved["workflow_started_at"],
    )

    if identical_errors >= settings.max_identical_errors:
        return {
            "success": False,
            "status": "execution_failed",
            "repair_status": "repeated_error_limit_reached",
            "identical_errors": identical_errors,
            "reexecution": reexecution,
        }

    # Step 11: Generate the next repair proposal.
    next_proposal = create_repair_proposal(
        project_path=saved["project_path"],
        relative_path=failed_file,
        original_requirement=saved["original_requirement"],
        error_message=error_message,
        command=saved["command"],
        attempt_number=next_attempt,
        max_attempts=settings.max_repair_attempts,
        timeout=saved["timeout"],
        dependency_approved=bool(saved["dependency_approved"]),
        workflow_started_at=saved["workflow_started_at"],
    )

    return {
        "success": False,
        "status": "awaiting_approval",
        "repair_status": "awaiting_approval",
        "previous_proposal_id": proposal_id,
        "backup": modification["backup"],
        "repair_attempts": saved["attempt_number"],
        "max_repair_attempts": settings.max_repair_attempts,
        "reexecution": reexecution,
        **next_proposal,
        "message": (
            "Another error was detected. A new repair proposal "
            "is waiting for approval."
        ),
    }