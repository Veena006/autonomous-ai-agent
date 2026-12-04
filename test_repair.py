from agent.repair import repair_python_code

requirement = "Write a Python program to calculate the sum of 15 and 25."

failed_code = """
num1 = 15
num2 = 25
result = num1 - num2
print(result)
"""

error_message = """
The program executed successfully but produced an incorrect result.
Expected output: 40
Actual output: -10
"""

repaired_code = repair_python_code(
    requirement=requirement,
    failed_code=failed_code,
    error_message=error_message,
)

print("\n========== REPAIRED CODE ==========")
print(repaired_code)