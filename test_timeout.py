from sandbox.runner import execute_python_code

result = execute_python_code(
    "while True: pass",
    timeout=3
)

print("Success:", result.success)
print("Timed out:", result.timed_out)
print("Exit code:", result.exit_code)
print("Error:", result.stderr)
