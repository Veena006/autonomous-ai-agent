from agent.validator import validate_execution

requirement = "Write a Python program to calculate the sum of 15 and 25."

generated_code = """
num1 = 15
num2 = 25
result = num1 - num2
print(result)
"""

execution_output = "-10"

result = validate_execution(
    requirement=requirement,
    generated_code=generated_code,
    execution_output=execution_output,
)

print("\n========== VALIDATION RESULT ==========")
print("Correct:", result["correct"])
print("Feedback:", result["feedback"])

if result["correct"] is False:
    print("\nPASS: Gemini detected the incorrect output!")
else:
    print("\nFAIL: Gemini did not detect the incorrect output.")