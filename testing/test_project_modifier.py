from pathlib import Path

from agent.project_modifier import prepare_modification


print("\n========== PROJECT MODIFIER TEST ==========")

try:
    with open("testing/demo_calculator.py", "w", encoding="utf-8") as file:
        file.write(
            "def add(a, b):\n"
            "    return a + b\n"
        )

    original_path = Path("testing/demo_calculator.py").resolve()
    original_code = original_path.read_text(encoding="utf-8")

    proposal = prepare_modification(
        project_path=".",
        relative_path="testing/demo_calculator.py",
        user_requirement=(
            "Add a subtract(a, b) function that returns "
            "the difference between two numbers."
        )
    )

    print("\n========== PROPOSED CHANGES ==========")
    print(proposal["diff"])

    print("\n========== STATUS ==========")
    print(proposal["status"])

    # Confirm the original file was not modified.
    current_code = original_path.read_text(encoding="utf-8")

    assert current_code == original_code
    assert proposal["approved"] is False
    assert "def subtract" in proposal["updated_code"]

    print("\nOriginal file preserved:", current_code == original_code)
    print("PROJECT MODIFIER TEST PASSED!")

except Exception as error:
    print("\nPROJECT MODIFIER TEST FAILED:", error)


from agent.project_modifier import apply_modification


# TEST 2: Reject modification
print("\n========== TEST 2: REJECT MODIFICATION ==========")

result = apply_modification(
    project_path=".",
    relative_path="testing/demo_calculator.py",
    proposal=proposal,
    approved=False
)

print(result)
assert result["success"] is False

print("Rejection test passed!")


# TEST 3: Approve modification
print("\n========== TEST 3: APPROVE MODIFICATION ==========")

result = apply_modification(
    project_path=".",
    relative_path="testing/demo_calculator.py",
    proposal=proposal,
    approved=True
)

print(result)

assert result["success"] is True

updated_content = original_path.read_text(encoding="utf-8")

assert "def subtract" in updated_content

print("Updated file contains subtract():", "def subtract" in updated_content)
print("Approval test passed!")