import tempfile
from pathlib import Path

from agent.dependency_detector import detect_dependencies


def test_detect_requirements():
    with tempfile.TemporaryDirectory() as temp:
        project = Path(temp)

        (project / "requirements.txt").write_text(
            "numpy\npandas\n",
            encoding="utf-8",
        )

        result = detect_dependencies(str(project))

        print("\n========== DEPENDENCY DETECTION ==========")
        print("Dependencies found:", result["has_dependencies"])
        print("Files:", result["dependency_files"])

        assert result["has_dependencies"] is True
        assert "requirements.txt" in result["dependency_files"]

        print("Dependency detection test passed!")


def test_no_dependencies():
    with tempfile.TemporaryDirectory() as temp:
        result = detect_dependencies(temp)

        assert result["has_dependencies"] is False
        assert result["dependency_files"] == []

        print("No-dependency test passed!")


if __name__ == "__main__":
    test_detect_requirements()
    test_no_dependencies()