from database.db import initialize_database
from database.history import save_execution, get_execution_history

# Initialize database
initialize_database()

# Sample execution record
execution_id = save_execution(
    requirement="Calculate the sum of 15 and 25.",
    generated_code="result = 15 - 25\nprint(result)",
    final_code="result = 15 + 25\nprint(result)",
    stdout="40",
    stderr="",
    exit_code=0,
    success=True,
    repair_attempts=1,
)

print("\n========== SAVED EXECUTION ==========")
print("Execution ID:", execution_id)

# Retrieve history
history = get_execution_history()

print("\n========== EXECUTION HISTORY ==========")

for record in history:
    print("\nID:", record["id"])
    print("Requirement:", record["requirement"])
    print("Final Code:", record["final_code"])
    print("Output:", record["stdout"])
    print("Success:", record["success"])
    print("Repair Attempts:", record["repair_attempts"])

print("\nHISTORY TEST COMPLETED!")