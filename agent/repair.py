"""Repair generated Python code using the LLM."""

from llm.factory import get_llm


def repair_python_code(
    requirement: str,
    failed_code: str,
    error_message: str,
) -> str:
    """
    Ask the LLM to fix Python code that failed during execution.
    """

    if not error_message.strip():
        raise ValueError("Error message cannot be empty.")

    llm = get_llm()

    prompt = f"""
You are an expert Python debugging engineer.

The following Python code failed during execution.

USER REQUIREMENT:
{requirement}

FAILED CODE:
{failed_code}

EXECUTION ERROR:
{error_message}

YOUR TASK:
Fix the code so that it correctly satisfies the original requirement.

RULES:
1. Return only executable Python code.
2. Do not include explanations.
3. Do not use Markdown code fences.
4. Preserve the original requirement.
5. Do not attempt to access host files, secrets, or external networks.

Return the corrected Python code.
"""

    response = llm.generate(prompt)

    repaired_code = response.strip()

    # Remove Markdown code fences if present.
    if repaired_code.startswith("```"):
        lines = repaired_code.splitlines()

        if lines[-1].strip() == "```":
            lines = lines[:-1]

        lines = lines[1:]
        repaired_code = "\n".join(lines).strip()

    if not repaired_code:
        raise RuntimeError("The LLM returned empty repaired code.")

    return repaired_code