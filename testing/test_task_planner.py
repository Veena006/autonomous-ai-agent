"""Test the intelligent task planner."""

import tempfile
from pathlib import Path

from agent.task_planner import create_task_plan


def test_task_planner():

    with tempfile.TemporaryDirectory() as temp_dir:

        project = Path(temp_dir) / "task_manager"
        project.mkdir()

        (project / "app.py").write_text(
            """
from database import connect_database

def main():
    db = connect_database()
    print("Task Manager Started")

if __name__ == "__main__":
    main()
""",
            encoding="utf-8",
        )

        (project / "database.py").write_text(
            """
import sqlite3

def connect_database():
    return sqlite3.connect("tasks.db")
""",
            encoding="utf-8",
        )

        (project / "requirements.txt").write_text(
            "fastapi\n",
            encoding="utf-8",
        )

        requirement = (
            "Add a feature to mark tasks as completed "
            "in the existing Task Manager application."
        )

        print("\n========== GENERATING TASK PLAN ==========")

        plan = create_task_plan(
            str(project),
            requirement,
        )

        print("\n========== TASK PLAN ==========")

        print("\nUnderstanding:")
        print(plan["understanding"])

        print("\nFiles to modify:")
        for item in plan["files_to_modify"]:
            print(f"- {item['file']}: {item['reason']}")

        print("\nFiles to create:")
        for item in plan["files_to_create"]:
            print(f"- {item['file']}: {item['reason']}")

        print("\nImplementation steps:")
        for step in plan["implementation_steps"]:
            print("-", step)

        print("\nTesting plan:")
        for test in plan["testing_plan"]:
            print("-", test)

        print("\nRisks:")
        for risk in plan["risks"]:
            print("-", risk)

        assert len(plan["implementation_steps"]) > 0
        assert len(plan["testing_plan"]) > 0

        print("\nTASK PLANNER TEST PASSED!")


if __name__ == "__main__":
    test_task_planner()