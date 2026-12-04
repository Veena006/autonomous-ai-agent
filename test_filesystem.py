from sandbox.runner import execute_python_code

result = execute_python_code(
    "open('/etc/hacked.txt', 'w').write('unauthorized')"
)

print("Success:", result.success)
print("Exit code:", result.exit_code)
print("Error:", result.stderr)