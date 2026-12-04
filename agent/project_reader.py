"""Read and analyze source files from an existing project."""

import ast
from pathlib import Path


MAX_FILE_SIZE = 100_000  # 100 KB


def read_python_file(file_path: str) -> dict:
    """
    Read a Python file and extract its structure.
    """

    path = Path(file_path).expanduser().resolve()

    if not path.exists():
        raise FileNotFoundError(f"File not found: {path}")

    if not path.is_file():
        raise ValueError(f"Expected a file: {path}")

    if path.suffix != ".py":
        raise ValueError("Only Python files are supported.")

    if path.is_symlink():
        raise ValueError("Symbolic links are not supported.")

    if path.stat().st_size > MAX_FILE_SIZE:
        raise ValueError("File exceeds the 100 KB size limit.")

    try:
        source_code = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise ValueError("File is not valid UTF-8 text.") from exc

    try:
        syntax_tree = ast.parse(source_code)
    except SyntaxError as exc:
        raise ValueError(
            f"Python syntax error: {exc}"
        ) from exc

    imports = []
    functions = []
    classes = []

    for node in ast.walk(syntax_tree):

        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(alias.name)

        elif isinstance(node, ast.ImportFrom):
            imports.append(node.module or "")

        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            functions.append(node.name)

        elif isinstance(node, ast.ClassDef):
            classes.append(node.name)

    return {
        "file_name": path.name,
        "file_path": str(path),
        "source_code": source_code,
        "imports": sorted(set(imports)),
        "functions": sorted(set(functions)),
        "classes": sorted(set(classes)),
        "lines": len(source_code.splitlines()),
    }