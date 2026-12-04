from unittest.mock import patch
from agent.executor import generate_and_execute

requirement = """
Write a Python program that calculates the sum of
15 and 25 and prints the result.
"""

# Deliberately broken code to test self-correction.
broken_code = """
num1 = 15
num2 = 25
result = num1 / 0
print(result)
"""

with patch(
    "agent.executor.generate_python_code",
    return_value=broken_code,
):
    result = generate_and_execute(requirement)

print("\n========== FINAL TEST RESULT ==========")

if result.success and "40" in result.stdout:
    print("PASS: Agent successfully repaired and executed the code!")
else:
    print("FAIL: Agent could not repair the code.")