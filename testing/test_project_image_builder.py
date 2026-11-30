import tempfile
from pathlib import Path

from sandbox.project_runner import (
    build_project_image,
    check_docker_dependencies,
)


def test_project_image_dependencies():
    with tempfile.TemporaryDirectory() as temp_dir:
        requirements = Path(temp_dir) / "requirements.txt"

        requirements.write_text(
            "requests\n",
            encoding="utf-8",
        )

        # Build project-specific image
        build_result = build_project_image(
            project_path=temp_dir,
            approved=True,
        )

        assert build_result["success"] is True

        image = build_result["image"][0]

        # Check installed dependencies
        dependency_result = check_docker_dependencies(
            ["requests", "numpy"],
            image=image,
        )

        print("\n========== IMAGE DEPENDENCY VERIFICATION ==========")
        print("Image:", image)
        print("Installed:", dependency_result["installed"])
        print("Missing:", dependency_result["missing"])

        assert "requests" in dependency_result["installed"]
        assert "numpy" in dependency_result["missing"]

        print("\nIMAGE DEPENDENCY VERIFICATION PASSED!")


if __name__ == "__main__":
    test_project_image_dependencies()