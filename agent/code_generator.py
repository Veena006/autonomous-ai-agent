"""Generate dynamic plans, files, and executable code using the configured LLM."""

from __future__ import annotations

import json
from pathlib import PurePosixPath
import re

from llm.factory import get_llm


def _strip_code_fences(text: str) -> str:
    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.splitlines()
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        lines = lines[1:]
        return "\n".join(lines).strip()
    return stripped


def _safe_filename(raw_name: str, fallback: str = "solution.py") -> str:
    cleaned = (raw_name or "").replace("\\", "/").strip().lstrip("/")
    if not cleaned:
        return fallback
    posix = PurePosixPath(cleaned)
    parts = [p for p in posix.parts if p not in ("", ".", "..") and ":" not in p]
    if not parts:
        return fallback
    return str(PurePosixPath(*parts))


def _slug_filename(requirement: str) -> str:
    words = re.findall(r"[a-z0-9]+", requirement.lower())[:4]
    slug = "_".join(words) if words else "task"
    return f"{slug}.py"


def generate_python_code(requirement: str) -> str:
    """
    Convert a natural-language requirement into Python code.
    """

    if not requirement.strip():
        raise ValueError("Requirement cannot be empty.")

    llm = get_llm()

    prompt = f"""
You are an expert Python programmer.

Your task is to generate Python code based strictly on the user's requirement.

USER REQUIREMENT:
{requirement}

RULES:
1. Return only executable Python code.
2. Do not include explanations.
3. Do not use Markdown code fences.
4. Include necessary imports (standard library only).
5. Use only values, inputs, and logic derived from the user's requirement.
6. Do not attempt to access host files, secrets, or external networks.

Generate the Python code now.
"""

    response = llm.generate(prompt)
    code = _strip_code_fences(response)

    if not code:
        raise RuntimeError("The LLM generated empty code.")

    return code


def plan_and_generate_solution(requirement: str) -> dict:
    """
    Dynamically analyze the user's actual request, build an execution plan,
    decide required files and filenames, and produce executable code.
    """

    if not requirement.strip():
        raise ValueError("Requirement cannot be empty.")

    llm = get_llm()

    prompt = f"""
You are an autonomous software engineering agent operating inside an isolated Python 3.12 Docker sandbox (no network access, standard library only).

Analyze the USER REQUIREMENT below and produce a dynamic solution strictly tailored to what the user asked for.

USER REQUIREMENT:
{requirement}

Return ONLY valid JSON (no Markdown fences, no extra text) matching this schema:
{{
  "understanding": "Clear explanation of what the user is asking for.",
  "plan": [
    "Step 1 ...",
    "Step 2 ..."
  ],
  "entry_file": "appropriate_name.py",
  "files": [
    {{
      "filename": "appropriate_name.py",
      "content": "complete executable source code"
    }}
  ]
}}

RULES:
1. Never substitute the user's request or values with unrelated examples.
2. Choose meaningful, task-specific filename(s) (not generic placeholder names).
3. Include multiple files in "files" whenever the user's request calls for multiple files (for example a website with index.html/styles.css/app.js plus a Python verification/preview script as "entry_file", or modular Python files).
4. "entry_file" MUST be a valid Python (.py) file present in "files" that executes cleanly with Python 3.12 standard library only (no pip installs, no network, no external files outside the project directory) and prints clear verification output to stdout.
5. If the user asks for a non-Python language (e.g. Java/C++/HTML), include the requested source file(s) in "files" AND provide a Python "entry_file" that validates/writes or reports on those generated files without fabricating execution of another runtime.
6. Do not attempt to access host files, secrets, or external networks.
7. Return valid JSON only.
"""

    raw = _strip_code_fences(llm.generate(prompt))
    default_entry = _slug_filename(requirement)

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback if model returned raw Python code instead of JSON
        return {
            "understanding": f"Executing user requirement: {requirement.strip()}",
            "plan": [
                "Analyze user instruction",
                f"Generate {default_entry}",
                "Execute inside isolated Docker sandbox and validate output",
            ],
            "entry_file": default_entry,
            "files": [{"filename": default_entry, "content": raw}],
            "entry_code": raw,
        }

    if not isinstance(parsed, dict) or not isinstance(parsed.get("files"), list) or not parsed["files"]:
        code = generate_python_code(requirement)
        return {
            "understanding": f"Executing user requirement: {requirement.strip()}",
            "plan": [
                "Analyze user instruction",
                f"Generate {default_entry}",
                "Execute inside isolated Docker sandbox and validate output",
            ],
            "entry_file": default_entry,
            "files": [{"filename": default_entry, "content": code}],
            "entry_code": code,
        }

    files: list[dict] = []
    seen: set[str] = set()
    for item in parsed["files"]:
        if not isinstance(item, dict):
            continue
        content = item.get("content")
        if not isinstance(content, str) or not content.strip():
            continue
        fname = _safe_filename(str(item.get("filename", "")), fallback=default_entry)
        if fname in seen:
            continue
        seen.add(fname)
        files.append({"filename": fname, "content": content})

    if not files:
        code = generate_python_code(requirement)
        files = [{"filename": default_entry, "content": code}]

    entry_file = _safe_filename(str(parsed.get("entry_file", "")), fallback=files[0]["filename"])
    entry_match = next((f for f in files if f["filename"] == entry_file), None)
    if entry_match is None or not entry_file.endswith(".py"):
        py_file = next((f for f in files if f["filename"].endswith(".py")), None)
        if py_file is not None:
            entry_file = py_file["filename"]
            entry_match = py_file
        else:
            # Generate a Python verification/runner script alongside non-Python files
            entry_code = generate_python_code(requirement)
            entry_file = default_entry
            entry_match = {"filename": entry_file, "content": entry_code}
            files.insert(0, entry_match)

    understanding = str(parsed.get("understanding") or f"Implementing: {requirement.strip()}").strip()
    raw_plan = parsed.get("plan")
    plan = [str(step).strip() for step in raw_plan if str(step).strip()] if isinstance(raw_plan, list) else []
    if not plan:
        plan = [f"Create {', '.join(f['filename'] for f in files)}", f"Run {entry_file} in Docker sandbox"]

    return {
        "understanding": understanding,
        "plan": plan,
        "entry_file": entry_file,
        "files": files,
        "entry_code": entry_match["content"],
    }
