"""Where uploaded projects live on disk.

<workspace>/<project_id>/files/      the extracted project (never executed in place)
<workspace>/<project_id>/summary.json
Project ids are random and validated, so a client can never choose a path.
"""

import json
import re
import secrets
import shutil
from pathlib import Path

from config.settings import get_settings

ID_PATTERN = re.compile(r"^prj_[0-9a-f]{12}$")


class ProjectNotFound(LookupError):
    pass


def _workspace() -> Path:
    path = get_settings().workspace_path
    path.mkdir(parents=True, exist_ok=True)
    return path


def new_project_id() -> str:
    return "prj_" + secrets.token_hex(6)


def project_dir(project_id: str) -> Path:
    if not ID_PATTERN.fullmatch(project_id):
        raise ProjectNotFound(project_id)
    path = _workspace() / project_id
    if not path.is_dir():
        raise ProjectNotFound(project_id)
    return path


def files_dir(project_id: str) -> Path:
    """Server path of an uploaded project's files (for the analysis and repair steps)."""
    return project_dir(project_id) / "files"


def incoming_dir() -> Path:
    path = _workspace() / ".incoming"
    path.mkdir(exist_ok=True)
    return path


def save_summary(project_id: str, summary: dict) -> None:
    (project_dir(project_id) / "summary.json").write_text(json.dumps(summary), encoding="utf-8")


def load_summary(project_id: str) -> dict:
    return json.loads((project_dir(project_id) / "summary.json").read_text(encoding="utf-8"))


def delete_project(project_id: str) -> None:
    shutil.rmtree(project_dir(project_id))


def list_summaries() -> list[dict]:
    """Return saved project summaries sorted newest first."""
    workspace = _workspace()
    summaries: list[dict] = []
    for entry in workspace.iterdir():
        if not entry.is_dir() or not ID_PATTERN.fullmatch(entry.name):
            continue
        summary_file = entry / "summary.json"
        if not summary_file.is_file():
            continue
        try:
            summaries.append(json.loads(summary_file.read_text(encoding="utf-8")))
        except (OSError, json.JSONDecodeError):
            continue
    summaries.sort(key=lambda item: item.get("created_at", ""), reverse=True)
    return summaries
