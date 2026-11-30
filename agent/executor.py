"""Autonomous code generation, execution, validation, repair, and history."""

from dataclasses import dataclass

from agent.code_generator import generate_python_code
from agent.repair import repair_python_code
from agent.validator import validate_execution
from sandbox.runner import execute_python_code
from config.settings import get_settings

from database.db import initialize_database
from database.history import save_execution


@dataclass
class AgentResult:
    success: bool
    stdout: str
    stderr: str
    exit_code: int | None
    timed_out: bool
    generated_code: str
    final_code: str


def generate_and_execute(requirement: str):
    """Generate, execute, validate, repair, and save execution history."""

    settings = get_settings()
    max_attempts = settings.max_repair_attempts

    # Initialize database.
    initialize_database()

    print("\n========== GENERATING CODE ==========")

    generated_code = generate_python_code(requirement)

    # Preserve the original generated code.
    original_code = generated_code

    print("\nGenerated Code:\n")
    print(generated_code)

    result = None
    repair_attempts = 0

    for attempt in range(max_attempts + 1):

        print(f"\n========== EXECUTION ATTEMPT {attempt + 1} ==========")

        result = execute_python_code(generated_code)

        print("\nSuccess:", result.success)
        print("Output:", result.stdout)
        print("Error:", result.stderr)
        print("Exit Code:", result.exit_code)

        # Check successful execution.
        if result.success:

            print("\n========== OUTPUT VALIDATION ==========")

            validation = validate_execution(
                requirement=requirement,
                generated_code=generated_code,
                execution_output=result.stdout,
            )

            print("Correct:", validation["correct"])
            print("Feedback:", validation["feedback"])

            if validation["correct"]:

                print("\nSUCCESS: Code passed execution and validation!")

                execution_id = save_execution(
                    requirement=requirement,
                    generated_code=original_code,
                    final_code=generated_code,
                    stdout=result.stdout,
                    stderr=result.stderr,
                    exit_code=result.exit_code,
                    success=True,
                    repair_attempts=repair_attempts,
                )

                print("Execution saved with ID:", execution_id)

                return AgentResult(
                    success=True,
                    stdout=result.stdout,
                    stderr=result.stderr,
                    exit_code=result.exit_code,
                    timed_out=result.timed_out,
                    generated_code=original_code,
                    final_code=generated_code,
                )

            error_message = (
                "The code executed successfully but produced "
                "an incorrect result.\n"
                f"Actual output: {result.stdout}\n"
                f"Validation feedback: {validation['feedback']}"
            )

        else:

            error_message = (
                f"Standard output:\n{result.stdout}\n"
                f"Standard error:\n{result.stderr}\n"
                f"Exit code: {result.exit_code}\n"
                f"Timed out: {result.timed_out}"
            )

        # Stop if maximum repair attempts are reached.
        if attempt == max_attempts:

            print("\nFAILED: Maximum repair attempts reached.")

            execution_id = save_execution(
                requirement=requirement,
                generated_code=original_code,
                final_code=generated_code,
                stdout=result.stdout,
                stderr=result.stderr,
                exit_code=result.exit_code,
                success=False,
                repair_attempts=repair_attempts,
            )

            print("Execution saved with ID:", execution_id)

            return AgentResult(
                success=False,
                stdout=result.stdout,
                stderr=result.stderr,
                exit_code=result.exit_code,
                timed_out=result.timed_out,
                generated_code=original_code,
                final_code=generated_code,
            )

        print("\n========== SELF-CORRECTION ==========")
        print(f"Repair attempt {attempt + 1} of {max_attempts}")

        generated_code = repair_python_code(
            requirement=requirement,
            failed_code=generated_code,
            error_message=error_message,
        )

        repair_attempts += 1

        print("\n========== REPAIRED CODE ==========")
        print(generated_code)

    return AgentResult(
        success=result.success,
        stdout=result.stdout,
        stderr=result.stderr,
        exit_code=result.exit_code,
        timed_out=result.timed_out,
        generated_code=original_code,
        final_code=generated_code,
    )