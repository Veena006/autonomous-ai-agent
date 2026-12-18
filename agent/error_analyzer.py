"""Analyze execution errors and identify the responsible file."""

from __future__ import annotations

import re
from pathlib import Path


def identify_failed_file(
    project_path: str,
    error_message: str
) -> str | None:
    """
    Identify the project file mentioned in a Python traceback.
    """

    if not error_message.strip():
        return None

    pattern = r'File "([^"]+\.py)"'

    matches = re.findall(pattern, error_message)

    project_root = Path(project_path).resolve()

    for match in reversed(matches):

        if not match.startswith("/workspace/project/"):
            continue

        relative_path = match.replace(
            "/workspace/project/",
            "",
            1
        )

        candidate = (project_root / relative_path).resolve()

        if (
            candidate.is_relative_to(project_root)
            and candidate.is_file()
            and not candidate.is_symlink()
        ):
            return relative_path

    return None