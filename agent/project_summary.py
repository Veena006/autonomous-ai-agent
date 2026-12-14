"""Describe an extracted project without running it or needing Docker."""

from __future__ import annotations

import json
import os
from pathlib import Path

from agent.dependency_detector import read_requirements
from agent.project_scanner import IGNORED_DIRECTORIES
from agent.requirements_check import find_unsafe_requirements

TREE_LIMIT = 1000

LANGUAGES = {
    ".py": "Python", ".js": "JavaScript", ".jsx": "JavaScript", ".mjs": "JavaScript",
    ".ts": "TypeScript", ".tsx": "TypeScript", ".html": "HTML", ".css": "CSS",
    ".json": "JSON", ".md": "Markdown", ".java": "Java", ".c": "C", ".h": "C",
    ".cpp": "C++", ".go": "Go", ".rs": "Rust", ".rb": "Ruby", ".php": "PHP",
    ".sh": "Shell", ".yml": "YAML", ".yaml": "YAML", ".toml": "TOML",
    ".sql": "SQL", ".ipynb": "Jupyter Notebook",
}
DEPENDENCY_FILES = ["requirements.txt", "pyproject.toml", "setup.py", "Pipfile", "package.json", "environment.yml"]
ENTRY_POINTS = ["main.py", "app.py", "run.py", "__main__.py"]


def build_project_summary(project_id: str, name: str, created_at: str, files_dir: Path) -> dict:
    tree: list[dict] = []
    file_count = 0
    dir_count = 0
    language_counts: dict[str, int] = {}
    ignored_seen: set[str] = set()
    root = str(files_dir)

    for current, dirs, files in os.walk(root, followlinks=False):
        for d in list(dirs):
            if d in IGNORED_DIRECTORIES:
                ignored_seen.add(d)
                dirs.remove(d)
        dirs.sort()
        rel_dir = Path(current).relative_to(root)

        for d in dirs:
            dir_count += 1
            if len(tree) < TREE_LIMIT:
                tree.append({"path": (rel_dir / d).as_posix(), "type": "dir"})
        for f in sorted(files):
            full = Path(current) / f
            if full.is_symlink():
                continue
            file_count += 1
            language = LANGUAGES.get(Path(f).suffix.lower())
            if language:
                language_counts[language] = language_counts.get(language, 0) + 1
            if len(tree) < TREE_LIMIT:
                tree.append({"path": (rel_dir / f).as_posix(), "type": "file", "size": full.stat().st_size})

    tree.sort(key=lambda e: e["path"])
    root_files = {p.name for p in files_dir.iterdir() if p.is_file()}

    warnings: list[str] = []
    packages: list[str] = []
    if "requirements.txt" in root_files:
        packages = read_requirements(str(files_dir))
        try:
            text = (files_dir / "requirements.txt").read_text(encoding="utf-8")
            warnings += [f"{i} It will be rejected when dependencies are installed." for i in find_unsafe_requirements(text)]
        except (OSError, UnicodeDecodeError):
            warnings.append("requirements.txt could not be read as UTF-8 text.")
    if ignored_seen:
        warnings.append("Skipped folders: " + ", ".join(sorted(ignored_seen)) + ".")
    if len(tree) >= TREE_LIMIT and (file_count + dir_count) > TREE_LIMIT:
        warnings.append(f"The folder tree shows the first {TREE_LIMIT} entries only.")
    repair_supported = language_counts.get("Python", 0) > 0
    if not repair_supported:
        warnings.append("No Python files found. Repair and Execute currently support Python projects only.")

    return {
        "project_id": project_id,
        "name": name,
        "created_at": created_at,
        "file_count": file_count,
        "directory_count": dir_count,
        "languages": [
            {"language": lang, "files": n}
            for lang, n in sorted(language_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
        "dependency_files": [f for f in DEPENDENCY_FILES if f in root_files],
        "packages": packages,
        "run_command_suggestions": [["python", e] for e in ENTRY_POINTS if e in root_files],
        "tree": tree,
        "tree_truncated": file_count + dir_count > TREE_LIMIT,
        "repair_supported": repair_supported,
        "warnings": warnings,
    }


def load_package_json_dependencies(files_dir: Path) -> list[str]:
    """Names from package.json (not part of the summary yet; reserved for later phases)."""
    try:
        data = json.loads((files_dir / "package.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return sorted({*data.get("dependencies", {}), *data.get("devDependencies", {})})
