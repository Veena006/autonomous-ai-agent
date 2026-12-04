from database.history import get_execution_history

history = get_execution_history()

print("\n========== AUTONOMOUS AGENT HISTORY ==========")

for record in history:

    print("\nExecution ID:", record["id"])
    print("Requirement:", record["requirement"])
    print("Original Code:\n", record["generated_code"])
    print("Final Code:\n", record["final_code"])
    print("Output:", record["stdout"])
    print("Success:", record["success"])
    print("Repair Attempts:", record["repair_attempts"])
    print("Created At:", record["created_at"])

print("\nHISTORY RETRIEVAL COMPLETED!")