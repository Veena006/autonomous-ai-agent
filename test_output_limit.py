from sandbox.runner import execute_python_code

result = execute_python_code(
    "print('A' * 2000000)"
)

print("Success:", result.success)
print("Returned bytes:", len(result.stdout.encode("utf-8")))
print("Exit code:", result.exit_code)