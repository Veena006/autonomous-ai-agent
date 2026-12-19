"""Coordinate dependency-aware project execution."""

from config.settings import get_settings
from agent.project_analyzer import analyze_project

from sandbox.project_runner import (
    create_project_copy,
    cleanup_project_copy,
    build_project_image,
    execute_project,
)


def run_project_workflow(
    project_path: str,
    command: list[str],
    approved: bool = False,
    timeout: int = 30,
) -> dict:
    """
    Analyze dependencies, prepare the Docker image,
    and execute an existing project safely.
    """

    # Step 1: Analyze the project.
    analysis = analyze_project(project_path)

    missing_dependencies = analysis[
        "docker_missing_dependencies"
    ]

    # Step 2: Select the appropriate Docker image.
    cloud = get_settings().sandbox_provider == "e2b"
    image = "e2b" if cloud else "agent-sandbox:latest"

    if missing_dependencies:

        # Require approval before installing dependencies.
        if approved is not True:
            return {
                "success": False,
                "status": "awaiting_approval",
                "missing_dependencies": missing_dependencies,
                "message": (
                    "Project dependencies are missing. "
                    "Approval is required to install dependencies."
                ),
            }

        if cloud:
            # Install only inside this run's disposable sandbox.
            image = "e2b:approved"
        else:
            # Step 3: Build project-specific Docker image.
            build_result = build_project_image(
                project_path,
                approved=True,
            )

            if not build_result["success"]:
                return {
                    "success": False,
                    "status": "build_failed",
                    "error": build_result.get("error"),
                }

            image = build_result["image"][0]

    # Step 4: Create an isolated project copy.
    project_copy = create_project_copy(project_path)

    try:
        # Step 5: Execute inside Docker.
        execution = execute_project(
            project_copy=project_copy,
            command=command,
            timeout=timeout,
            image=image,
        )

        # Step 6: Return execution results.
        return {
            "success": execution.success,
            "status": (
                "completed" if execution.success else "execution_failed"
            ),
            "image": image,
            "stdout": execution.stdout,
            "stderr": execution.stderr,
            "exit_code": execution.exit_code,
            "timed_out": execution.timed_out,
            "missing_dependencies": missing_dependencies,
        }

    finally:
        # Step 7: Always clean up the temporary project copy.
        cleanup_project_copy(project_copy)