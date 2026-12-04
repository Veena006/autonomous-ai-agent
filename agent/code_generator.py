"""Generate Python code using the configured LLM."""

from llm.factory import get_llm


def generate_python_code(requirement: str) -> str:
    """
    Convert a natural-language requirement into Python code.
    """

    if not requirement.strip():
        raise ValueError("Requirement cannot be empty.")

    llm = get_llm()

    prompt = f"""
You are an expert Python programmer.

Your task is to generate Python code based on the user's requirement.

USER REQUIREMENT:
{requirement}

RULES:
1. Return only executable Python code.
2. Do not include explanations.
3. Do not use Markdown code fences.
4. Include necessary imports.
5. Make the code clear and readable.
6. Do not attempt to access host files, secrets, or external networks.

Generate the Python code now.
"""

    response = llm.generate(prompt)

    code = response.strip()

    # Remove Markdown code fences if the model includes them.
    if code.startswith("```"):
        lines = code.splitlines()

        if lines[-1].strip() == "```":
            lines = lines[:-1]

        lines = lines[1:]
        code = "\n".join(lines).strip()

    if not code:
        raise RuntimeError("The LLM generated empty code.")

    return code
