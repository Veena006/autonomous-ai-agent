
"""Coordinate safe modifications to existing projects."""

import difflib

from agent.file_editor import (
    validate_file_path,
    read_file,
    write_file,
)

from agent.code_modifier import generate_file_modification
from agent.repair import repair_python_code


def prepare_modification(
    project_path: str,
    relative_path: str,
    user_requirement: str
) -> dict:
    """
    Generate a proposed modification without changing the original file.
    """

    if not user_requirement.strip():
        raise ValueError("User requirement cannot be empty.")

    # Step 1: Validate the target file path.
    file_path = validate_file_path(
        project_path,
        relative_path
    )

    # Step 2: Read the existing source code.
    original_code = read_file(file_path)

    # Step 3: Ask Gemini to generate updated code.
    updated_code = generate_file_modification(
        file_path=relative_path,
        current_code=original_code,
        user_requirement=user_requirement
    )

    # Step 4: Generate a comparison.
    diff = difflib.unified_diff(
        original_code.splitlines(),
        updated_code.splitlines(),
        fromfile="Original",
        tofile="Proposed",
        lineterm=""
    )

    return {
        "file": str(file_path),
        "original_code": original_code,
        "updated_code": updated_code,
        "diff": "\n".join(diff),
        "approved": False,
        "status": "awaiting_approval"
    }


def prepare_repair(
    project_path: str,
    relative_path: str,
    original_requirement: str,
    error_message: str
) -> dict:
    """
    Generate a proposed repair without changing the original file.
    """

    if not error_message.strip():
        raise ValueError("Error message cannot be empty.")

    # Step 1: Validate the target file.
    file_path = validate_file_path(
        project_path,
        relative_path
    )

    # Step 2: Read the failed source code.
    original_code = read_file(file_path)

    # Step 3: Ask Gemini to repair the code.
    repaired_code = repair_python_code(
        requirement=original_requirement,
        failed_code=original_code,
        error_message=error_message
    )

    # Step 4: Generate a comparison.
    diff = difflib.unified_diff(
        original_code.splitlines(),
        repaired_code.splitlines(),
        fromfile="Original",
        tofile="Proposed Repair",
        lineterm=""
    )

    return {
        "file": str(file_path),
        "original_code": original_code,
        "updated_code": repaired_code,
        "diff": "\n".join(diff),
        "approved": False,
        "status": "awaiting_approval"
    }

def apply_modification(
    project_path: str,
    relative_path: str,
    proposal: dict,
    approved: bool
) -> dict:
    """
    Apply a proposed modification only after user approval.
    """

    if approved is not True:
        return {
            "success": False,
            "message": "Modification rejected by user."
        }

    if proposal.get("status") != "awaiting_approval":
        raise ValueError("Invalid or already processed proposal.")

    # Step 1: Validate the target file.
    file_path = validate_file_path(
        project_path,
        relative_path
    )

    # Step 2: Ensure proposal belongs to this file.
    if str(file_path) != proposal.get("file"):
        raise ValueError(
            "Proposal does not match the target file."
        )

    # Step 3: Apply modification and create backup.
    backup_path = write_file(
        file_path=file_path,
        new_content=proposal["updated_code"],
        expected_content=proposal["original_code"]
    )

    # Step 4: Mark proposal as processed.
    proposal["status"] = "applied"

    return {
        "success": True,
        "message": "File modified successfully.",
        "file": str(file_path),
        "backup": str(backup_path)
    }