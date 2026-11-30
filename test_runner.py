from sandbox.runner import execute_python_code


# TEST 1: Successful execution
print("\n========== TEST 1: SUCCESS ==========")

result = execute_python_code(
    "print('Hello from Autonomous AI Coding Agent!')"
)

print("Success:", result.success)
print("Output:", result.stdout)
print("Error:", result.stderr)
print("Exit code:", result.exit_code)


# TEST 2: Python error
print("\n========== TEST 2: ERROR ==========")

result = execute_python_code(
    "print(10 / 0)"
)

print("Success:", result.success)
print("Output:", result.stdout)
print("Error:", result.stderr)
print("Exit code:", result.exit_code)


# TEST 3: Separate stdout and stderr
print("\n========== TEST 3: OUTPUT STREAMS ==========")

result = execute_python_code(
    "import sys; print('This is stdout'); print('This is stderr', file=sys.stderr)"
)

print("Success:", result.success)
print("STDOUT:", result.stdout)
print("STDERR:", result.stderr)
print("Exit code:", result.exit_code)