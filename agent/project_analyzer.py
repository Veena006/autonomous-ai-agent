"""Analyze an existing Python project."""

from pathlib import Path

from agent.project_scanner import scan_project
from agent.project_reader import read_python_file

from agent.dependency_detector import (
    read_requirements,
    map_imports_to_dependencies,
    analyze_docker_dependencies,
)


MAX_PYTHON_FILES = 50


def analyze_project(project_path: str, check_docker: bool = True) -> dict:
    """
    Scan a project and analyze its Python source files.
    """

    project = scan_project(project_path)

    root = Path(project["project_path"])

    packages = read_requirements(str(root))

    file_analyses = []
    errors = []

    python_files = project["python_files"]

    # Limit the number of files analyzed.
    selected_files = python_files[:MAX_PYTHON_FILES]

    for relative_path in selected_files:

        full_path = root / relative_path

        try:
            analysis = read_python_file(str(full_path))
            analysis["relative_path"] = relative_path

            file_analyses.append(analysis)

        except (ValueError, OSError) as exc:
            errors.append({
                "file": relative_path,
                "error": str(exc),
            })

    dependency_analysis = map_imports_to_dependencies(
         file_analyses,
         packages,
    )

    if check_docker:
        docker_dependencies = analyze_docker_dependencies(str(root))
    else:
        docker_dependencies = {"installed": [], "missing": []}

    return {
        "project_name": project["project_name"],
        "project_path": project["project_path"],
        "total_files": project["total_files"],
        "total_directories": project["total_directories"],
        "total_python_files": len(python_files),
        "analyzed_python_files": len(file_analyses),
        "dependency_files": project["dependency_files"],
        "packages": packages,
        "matched_dependencies": dependency_analysis["matched_dependencies"],
        "unused_dependencies": dependency_analysis["unused_dependencies"],
        "undeclared_imports": dependency_analysis["undeclared_imports"],
        "file_analyses": file_analyses,
        "errors": errors,
        "files_skipped": max(
            0,
            len(python_files) - len(selected_files),
        ),
        "docker_installed_dependencies": docker_dependencies["installed"],
        "docker_missing_dependencies": docker_dependencies["missing"],
    }
