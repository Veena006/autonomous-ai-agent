"""Validate whether generated code satisfies the user requirement."""

import json

from llm.factory import get_llm


def validate_execution(
    requirement: str,
    generated_code: str,
    execution_output: str,
) -> dict:
    """
    Ask the LLM to evaluate whether the execution output
    satisfies the original requirement.
    """

    llm = get_llm()

    prompt = f"""
You are a strict Python program output evaluator.

USER REQUIREMENT:
{requirement}

GENERATED CODE:
{generated_code}

ACTUAL EXECUTION OUTPUT:
{execution_output}

Evaluate whether the program correctly satisfies the requirement.

Return ONLY valid JSON in this exact format:

{{
    "correct": true,
    "feedback": "The output is correct."
}}

If the output is incorrect, return:

{{
    "correct": false,
    "feedback": "Explain what is incorrect and what the expected behavior should be."
}}

Rules:
1. Check the actual output against the requirement.
2. Do not assume the code is correct just because it executed.
3. Be strict about incorrect calculations and missing results.
4. Return only JSON. Do not use Markdown code fences.
"""

    response = llm.generate(prompt).strip()

    # Remove Markdown code fences if present.
    if response.startswith("```"):
        lines = response.splitlines()

        if lines[-1].strip() == "```":
            lines = lines[:-1]

        response = "\n".join(lines[1:]).strip()

    try:
        result = json.loads(response)
    except json.JSONDecodeError as exc:
        raise RuntimeError(
            "The LLM returned an invalid validation response."
        ) from exc

    if not isinstance(result, dict):
        raise RuntimeError("Invalid validation response format.")

    if not isinstance(result.get("correct"), bool):
        raise RuntimeError("Validation response is missing a boolean 'correct' field.")

    if not isinstance(result.get("feedback"), str):
        raise RuntimeError("Validation response is missing feedback.")

    return result