"""Scan existing projects and identify their structure."""

from pathlib import Path
from agent.dependency_detector import detect_dependencies


IGNORED_DIRECTORIES = {
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    "node_modules",
    ".pytest_cache",
    ".mypy_cache",
}


def scan_project(project_path: str) -> dict:
    """
    Scan a project directory and collect its structure.

    Args:
        project_path: Path to the existing project.

    Returns:
        A dictionary containing project information.
    """

    root = Path(project_path).expanduser().resolve()

    if not root.exists():
        raise FileNotFoundError(
            f"Project directory does not exist: {root}"
        )

    if not root.is_dir():
        raise NotADirectoryError(
            f"Expected a project directory: {root}"
        )

    files = []
    directories = []

    for path in root.rglob("*"):

        relative_path = path.relative_to(root)

        if any(
            part in IGNORED_DIRECTORIES
            for part in relative_path.parts
        ):
            continue

        if path.is_symlink():
            continue

        if path.is_dir():
            directories.append(str(relative_path))

        elif path.is_file():
            files.append(str(relative_path))

    python_files = [
        file for file in files
        if file.endswith(".py")
    ]

    dependency_info = detect_dependencies(str(root))
    dependency_files = dependency_info["dependency_files"]

    return {
        "project_name": root.name,
        "project_path": str(root),
        "total_files": len(files),
        "total_directories": len(directories),
        "python_files": python_files,
        "dependency_files": dependency_files,
        "directories": directories,
        "files": files,
    }