"""Detect and read dependency files in an existing project."""

from pathlib import Path
import pkgutil
import re
import sys
import sysconfig

from sandbox.project_runner import check_docker_dependencies


DEPENDENCY_FILES = [
    "requirements.txt",
    "pyproject.toml",
    "Pipfile",
    "environment.yml",
    "setup.py",
]


def detect_dependencies(project_path: str) -> dict:
    """Detect dependency files in a project."""

    project = Path(project_path).resolve()

    if not project.exists() or not project.is_dir():
        raise ValueError("Invalid project directory.")

    detected_files = []

    for filename in DEPENDENCY_FILES:
        dependency_file = project / filename

        if dependency_file.is_file():
            detected_files.append(filename)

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

    with requirements_file.open(
        "r",
        encoding="utf-8",
    ) as file:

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

def _get_stdlib_module_names() -> set[str]:
    if hasattr(sys, "stdlib_module_names"):
        return set(sys.stdlib_module_names)
    names = set(sys.builtin_module_names)
    stdlib_path = sysconfig.get_paths().get("stdlib")
    if stdlib_path:
        for mod in pkgutil.iter_modules([stdlib_path]):
            names.add(mod.name)
    return names


def map_imports_to_dependencies(
    file_analyses: list,
    declared_packages: list,
) -> dict:
    """
    Match Python imports against declared dependencies.
    Exclude Python standard-library modules.
    """

    imported_modules = set()

    for file in file_analyses:
        for module in file["imports"]:
            if module:
                imported_modules.add(module.split(".")[0])

    declared = {
        package.lower().replace("-", "_").replace(".", "_")
        for package in declared_packages
    }

    imported = {
        module.lower().replace("-", "_").replace(".", "_")
        for module in imported_modules
    }

    standard_library = _get_stdlib_module_names()

    matched = sorted(imported & declared)
    unused = sorted(declared - imported)

    undeclared = sorted(
        imported - declared - standard_library
    )

    return {
        "matched_dependencies": matched,
        "unused_dependencies": unused,
        "undeclared_imports": undeclared,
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