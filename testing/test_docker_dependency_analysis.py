import tempfile
from pathlib import Path

from agent.dependency_detector import analyze_docker_dependencies


def test_docker_dependency_analysis():
    with tempfile.TemporaryDirectory() as temp_dir:
        requirements = Path(temp_dir) / "requirements.txt"

        requirements.write_text(
            "fastapi\nnumpy\n",
            encoding="utf-8",
        )

        result = analyze_docker_dependencies(temp_dir)

        print("\n========== PROJECT DOCKER DEPENDENCIES ==========")
        print("Required:", result["required"])
        print("Installed:", result["installed"])
        print("Missing:", result["missing"])

        assert result["required"] == ["fastapi", "numpy"]
        assert result["missing"] == ["fastapi", "numpy"]

        print("\nDEPENDENCY ANALYSIS TEST PASSED!")


if __name__ == "__main__":
    test_docker_dependency_analysis()