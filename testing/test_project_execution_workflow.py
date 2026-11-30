import tempfile
from pathlib import Path

from agent.project_execution_workflow import run_project_workflow


def test_full_project_workflow():
    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir)

        # Create dependency file
        (project / "requirements.txt").write_text(
            "fastapi\n",
            encoding="utf-8",
        )

        # Create application
        (project / "app.py").write_text(
            "import fastapi\n"
            "print('FastAPI version:', fastapi.__version__)\n"
            "print('Autonomous execution successful!')\n",
            encoding="utf-8",
        )

        # Run the complete workflow with approval
        result = run_project_workflow(
            project_path=str(project),
            command=["python", "app.py"],
            approved=True,
        )

        print("\n========== FULL PROJECT WORKFLOW ==========")
        print("Success:", result["success"])
        print("Status:", result["status"])
        print("Image:", result.get("image"))
        print("Output:", result.get("stdout"))
        print("Error:", result.get("stderr"))
        print("Exit code:", result.get("exit_code"))

        assert result["success"] is True
        assert "Autonomous execution successful!" in result["stdout"]

        print("\nFULL PROJECT WORKFLOW TEST PASSED!")


if __name__ == "__main__":
    test_full_project_workflow()