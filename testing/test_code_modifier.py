from agent.code_modifier import generate_file_modification


# Sample existing code
current_code = """
def add(a, b):
    return a + b
"""


requirement = """
Add a function called subtract(a, b)
that returns the difference between two numbers.
"""


print("\n========== GENERATING CODE MODIFICATION ==========")

try:
    updated_code = generate_file_modification(
        file_path="calculator.py",
        current_code=current_code,
        user_requirement=requirement
    )

    print("\n========== GENERATED CODE ==========")
    print(updated_code)

    assert "def add" in updated_code
    assert "def subtract" in updated_code

    print("\nCODE MODIFIER TEST PASSED!")

except Exception as error:
    print("\nCODE MODIFIER TEST FAILED:", error)