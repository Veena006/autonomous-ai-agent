"""Detect and read dependency files in an existing project."""

from pathlib import Path
import re
import sys

from sandbox.project_runner import check_docker_dependencies


DEPENDENCY_FILES = [
    "requirements.txt",
    "pyproject.toml",
    "Pipfile",
    "environment.yml",
    "setup.py",
]


# Python import names that differ from their package names.
PACKAGE_ALIASES = {
    "dotenv": "python_dotenv",
    "pil": "pillow",
    "cv2": "opencv_python",
    "yaml": "pyyaml",
    "sklearn": "scikit_learn",
    "bs4": "beautifulsoup4",
    "dateutil": "python_dateutil",
}


def _normalize(name: str) -> str:
    """Normalize package and module names for comparison."""
    return name.lower().replace("-", "_").replace(".", "_")


def detect_dependencies(project_path: str) -> dict:
    """Detect dependency files in a project."""

    project = Path(project_path).resolve()

    if not project.exists() or not project.is_dir():
        raise ValueError("Invalid project directory.")

    detected_files = [
        filename
        for filename in DEPENDENCY_FILES
        if (project / filename).is_file()
    ]

    return {
        "has_dependencies": bool(detected_files),
        "dependency_files": detected_files,
    }


def read_requirements(project_path: str) -> list:
    """Extract package names from requirements.txt."""

    requirements_file = Path(project_path) / "requirements.txt"

    if not requirements_file.is_file():
        return []

    packages = []

    with requirements_file.open("r", encoding="utf-8") as file:
        for line in file:
            line = line.strip()

            if not line or line.startswith("#"):
                continue

            if line.startswith(("-", "--")):
                continue

            match = re.match(
                r"^([A-Za-z0-9][A-Za-z0-9._-]*)",
                line,
            )

            if match:
                packages.append(match.group(1))

    return packages


def _is_test_file(relative_path: Path) -> bool:
    """Identify test files and test directories."""

    parts = {part.lower() for part in relative_path.parts}
    filename = relative_path.name.lower()

    return (
        filename.startswith("test")
        or filename.endswith("_test.py")
        or "tests" in parts
        or "test" in parts
    )


def map_imports_to_dependencies(
    file_analyses: list,
    declared_packages: list,
) -> dict:
    """
    Match application imports against declared dependencies.

    Excludes:
    - Python standard-library modules.
    - Local project modules and packages.
    - Test files and test-only imports.
    """

    imported_modules = set()
    local_modules = set()

    # Identify local modules from all analyzed project files.
    for file in file_analyses:
        relative_path = Path(file.get("relative_path", ""))

        if relative_path.suffix.lower() != ".py":
            continue

        if relative_path.name == "__init__.py":
            if relative_path.parent.name:
                local_modules.add(relative_path.parent.name)
        else:
            local_modules.add(relative_path.stem)

        # Include parent package directories.
        for part in relative_path.parts[:-1]:
            if part.isidentifier():
                local_modules.add(part)

    # Collect imports only from application files.
    for file in file_analyses:
        relative_path = Path(file.get("relative_path", ""))

        if _is_test_file(relative_path):
            continue

        for module in file.get("imports", []):
            if module:
                imported_modules.add(module.split(".")[0])

    declared = {
        _normalize(package)
        for package in declared_packages
    }

    local = {
        _normalize(module)
        for module in local_modules
    }

    standard_library = {
        _normalize(module)
        for module in sys.stdlib_module_names
    }

    matched = set()
    undeclared = set()

    for module in imported_modules:
        normalized = _normalize(module)

        # Ignore standard-library modules.
        if normalized in standard_library:
            continue

        # Ignore modules belonging to this project.
        if normalized in local:
            continue

        # Map import names to their actual package names.
        package_name = PACKAGE_ALIASES.get(
            normalized,
            normalized,
        )

        if package_name in declared:
            matched.add(package_name)
        else:
            undeclared.add(module)

    unused = declared - matched

    return {
        "matched_dependencies": sorted(matched),
        "unused_dependencies": sorted(unused),
        "undeclared_imports": sorted(undeclared),
    }


def analyze_docker_dependencies(project_path: str) -> dict:
    """
    Compare project dependencies with packages
    installed in the Docker sandbox.
    """

    required_packages = read_requirements(project_path)

    docker_result = check_docker_dependencies(
        required_packages
    )

    return {
        "required": required_packages,
        "installed": docker_result["installed"],
        "missing": docker_result["missing"],
    }