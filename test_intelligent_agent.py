from unittest.mock import patch
from agent.executor import generate_and_execute

requirement = """
Write a Python program that calculates the sum of
15 and 25 and prints the result.
"""

# This code executes successfully but gives the wrong answer.
incorrect_code = """
num1 = 15
num2 = 25
result = num1 - num2
print(result)
"""

with patch(
    "agent.executor.generate_python_code",
    return_value=incorrect_code,
):
    result = generate_and_execute(requirement)

print("\n========== FINAL TEST RESULT ==========")

if result.success and result.stdout.strip() == "40":
    print("PASS: Agent detected and repaired incorrect output!")
else:
    print("FAIL: Intelligent self-correction failed.")