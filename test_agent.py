from agent.executor import generate_and_execute

requirement = """
Write a Python program that calculates the sum of
15 and 25 and prints the result.
"""

result = generate_and_execute(requirement)

if result.success:
    print("\nSUCCESS: AI-generated code executed correctly!")
else:
    print("\nFAILED: Code execution encountered an error.")