from agent.code_generator import generate_python_code

requirement = """
Write a Python program that asks the user for two numbers
and prints their sum.
"""

print("\n========== CODE GENERATION TEST ==========")

generated_code = generate_python_code(requirement)

print("\nGenerated Python Code:\n")
print(generated_code)