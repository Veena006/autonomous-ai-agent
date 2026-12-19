"""Coordinate safe modifications to existing projects."""

import ast
import difflib
import io
from pathlib import Path
import re
import tokenize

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


# A response may bundle multiple modules even when the request targets one.
_FILE_HEADER = re.compile(
    r"#\s*(?:file(?:name)?\s*:\s*)?([\w./ -]+\.py)\s*$", re.IGNORECASE
)


def _target_source(source: str, target: str) -> str:
    """Split only standalone top-level comments, never text inside strings."""
    lines = source.splitlines(keepends=True)
    headers = []
    try:
        for token in tokenize.generate_tokens(io.StringIO(source).readline):
            if token.type == tokenize.COMMENT and token.start[1] == 0:
                match = _FILE_HEADER.fullmatch(token.string)
                if match:
                    headers.append((token.start[0] - 1, Path(match[1]).as_posix()))
    except (tokenize.TokenError, IndentationError) as exc:
        raise ValueError("Incomplete Python repair. Request a new proposal.") from exc

    if headers:
        pieces = [
            "".join(lines[start + 1:end])
            for (start, name), (end, _) in zip(headers, headers[1:] + [(len(lines), "")])
            if name == target
        ]
        if len(pieces) != 1 or "".join(lines[:headers[0][0]]).strip():
            raise ValueError("Ambiguous repair. Request a new proposal for the failed file.")
        source = pieces[0].rstrip() + "\n"
    return source


def _self_imports(tree, module):
    for node in tree.body:
        if isinstance(node, ast.ImportFrom) and not node.level and node.module == module:
            yield ast.dump(node)
        elif isinstance(node, ast.Import) and any(a.name == module for a in node.names):
            yield ast.dump(node)


def _checked_repair(source: str, original: str, target: str) -> str:
    source = _target_source(source, target)
    try:
        tree = ast.parse(source)
    except SyntaxError as exc:
        raise ValueError("Invalid Python repair. Request a new proposal.") from exc
    if not tree.body:
        raise ValueError("The repair contains no Python statements.")

    # Catch an unlabelled caller pasted into the module it imports.
    module = target.removesuffix(".py").replace("/", ".")
    try:
        existing = set(_self_imports(ast.parse(original), module))
    except SyntaxError:
        existing = set()
    if set(_self_imports(tree, module)) - existing:
        raise ValueError("The repair imports itself. Request a new proposal.")
    return source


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

    target = file_path.relative_to(Path(project_path).expanduser().resolve()).as_posix()
    # The traceback includes callers, but the proposal replaces only this file.
    repaired_code = repair_python_code(
        requirement=(
            f"{original_requirement}\n\nRepair only {target}. Return its complete source "
            "without file headers. Preserve its interface and existing behavior. "
            "Do not copy caller code, example usage or other files into this file."
        ),
        failed_code=original_code,
        error_message=error_message
    )

    if target.endswith(".py"):
        repaired_code = _checked_repair(repaired_code, original_code, target)

    # Compare exactly what will be approved and written.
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