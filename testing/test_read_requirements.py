import tempfile
from pathlib import Path

from agent.dependency_detector import read_requirements


def test_read_requirements():
    with tempfile.TemporaryDirectory() as temp:
        project = Path(temp)

        requirements = project / "requirements.txt"

        requirements.write_text(
            "numpy\n"
            "pandas>=2.0\n"
            "flask==3.0.0\n"
            "requests\n"
            "# This is a comment\n",
            encoding="utf-8",
        )

        packages = read_requirements(str(project))

        print("\n========== REQUIREMENTS READING ==========")
        print("Packages:", packages)

        assert packages == [
            "numpy",
            "pandas",
            "flask",
            "requests",
        ]

        print("Requirements reading test passed!")


def test_missing_requirements():
    with tempfile.TemporaryDirectory() as temp:
        packages = read_requirements(temp)

        assert packages == []

        print("Missing requirements test passed!")


if __name__ == "__main__":
    test_read_requirements()
    test_missing_requirements()