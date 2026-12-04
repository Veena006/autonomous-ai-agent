import tempfile
from pathlib import Path

from sandbox.project_runner import (
    build_project_image,
    create_project_copy,
    execute_project,
    cleanup_project_copy,
)


def test_dependency_aware_execution():
    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir)

        # Create project dependencies
        (project / "requirements.txt").write_text(
            "requests\n",
            encoding="utf-8",
        )

        # Create application
        (project / "app.py").write_text(
            "import requests\n"
            "print('Requests version:', requests.__version__)\n"
            "print('Dependency execution successful!')\n",
            encoding="utf-8",
        )

        # Build project-specific image
        build_result = build_project_image(
            str(project),
            approved=True,
        )

        assert build_result["success"] is True

        image = build_result["image"][0]

        # Create isolated project copy
        project_copy = create_project_copy(str(project))

        try:
            # Execute using the project-specific image
            result = execute_project(
                project_copy,
                ["python", "app.py"],
                image=image,
            )

            print("\n========== DEPENDENCY-AWARE EXECUTION ==========")
            print("Success:", result.success)
            print("Output:", result.stdout)
            print("Error:", result.stderr)
            print("Exit code:", result.exit_code)

            assert result.success is True
            assert "Dependency execution successful!" in result.stdout

            print("\nDEPENDENCY-AWARE EXECUTION TEST PASSED!")

        finally:
            cleanup_project_copy(project_copy)


if __name__ == "__main__":
    test_dependency_aware_execution()