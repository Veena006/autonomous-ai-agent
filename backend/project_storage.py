"""Safe user-scoped project upload validation and storage."""

from __future__ import annotations

import json
from starlette.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pathlib import Path, PurePosixPath
import shutil
import uuid
import zipfile

from fastapi import UploadFile

from agent.comprehensive_analyzer import analyze_uploaded_project
from config.settings import get_settings
from database.projects import (
    create_project_record,
    delete_user_project,
    get_user_project,
    list_user_projects,
)

from config.project_limits import (
    MAX_FILE_BYTES, MAX_PROJECT_BYTES, MAX_PROJECT_FILES, MAX_ZIP_BYTES, MAX_ZIP_ENTRIES,
)

ALLOWED_EXTENSIONS = {
    ".py",
    ".js",
    ".mjs",
    ".cjs",
    ".jsx",
    ".ts",
    ".tsx",
    ".html",
    ".htm",
    ".css",
    ".scss",
    ".java",
    ".c",
    ".h",
    ".cpp",
    ".cc",
    ".cxx",
    ".hpp",
    ".go",
    ".rs",
    ".sql",
    ".sh",
    ".txt",
    ".json",
    ".md",
    ".toml",
    ".yaml",
    ".yml",
    ".cfg",
    ".ini",
    ".xml",
    ".gradle",
    ".mod",
    ".sum",
    ".example",
}
ALLOWED_EXACT_FILENAMES = {
    "dockerfile",
    "makefile",
}
FORBIDDEN_PATH_PARTS = {
    ".git", ".ruff_cache", ".tox", ".cache", ".turbo", ".parcel-cache", "__macosx",
    "__pycache__",
    "node_modules",
    ".venv",
    "venv",
    ".pytest_cache",
    ".mypy_cache",
    ".agent_backups",
    "dist",
    "build",
    ".next",
    ".nuxt",
    "target",
    "coverage",
}
FORBIDDEN_FILENAMES = {
    ".env",
    "credentials.json",
    "service-account.json",
}
FORBIDDEN_SECRET_SUFFIXES = (
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".secret",
)


def _normalize_relative_path(raw_path: str) -> PurePosixPath | None:
    if not raw_path or "\x00" in raw_path:
        return None
    normalized = raw_path.replace("\\", "/").strip()
    if normalized.startswith("/") or ":" in normalized:
        return None

    posix = PurePosixPath(normalized)
    parts = [p for p in posix.parts if p not in ("", ".")]
    if not parts:
        return None
    if any(p == ".." or p.lower() in FORBIDDEN_PATH_PARTS for p in parts):
        return None

    filename = parts[-1].lower()
    if filename in FORBIDDEN_FILENAMES or (
        filename.startswith(".env.") and filename != ".env.example"
    ):
        return None
    if filename.endswith(FORBIDDEN_SECRET_SUFFIXES):
        return None

    return PurePosixPath(*parts)


def _is_allowed_extension(path: PurePosixPath) -> bool:
    return (
        path.suffix.lower() in ALLOWED_EXTENSIONS
        or path.name.lower() in ALLOWED_EXACT_FILENAMES
    )


async def store_uploaded_project(
    user_id: str,
    name: str,
    description: str,
    entry_command: str,
    uploads: list[UploadFile],
    stream: bool = False,
) -> dict:
    """Validate uploaded files/ZIP archives and persist them in a user-scoped directory."""

    clean_name = name.strip()
    if not clean_name:
        raise ValueError("Project name is required.")
    if not uploads:
        raise ValueError("At least one file or ZIP archive must be uploaded.")

    settings = get_settings()
    user_root = settings.projects_dir.resolve() / user_id
    user_root.mkdir(parents=True, exist_ok=True)

    project_id = f"proj-{uuid.uuid4().hex[:16]}"
    project_dir = (user_root / project_id).resolve()
    if not project_dir.is_relative_to(user_root):
        raise ValueError("Invalid user project storage path.")

    staged_files: dict[str, bytes] = {}
    warnings: list[str] = []
    total_bytes = 0

    for upload in uploads:
        raw_filename = (upload.filename or "").strip()
        if not raw_filename:
            continue

        if raw_filename.lower().endswith(".zip"):
            if any(part.lower() in FORBIDDEN_PATH_PARTS for part in
                   PurePosixPath(raw_filename.replace(chr(92), "/")).parts[:-1]):
                continue
            # Starlette already spools large uploads to disk. Reuse its seekable file.
            def open_zip():
                if upload.file.seek(0, 2) > MAX_ZIP_BYTES:
                    raise ValueError("ZIP archive exceeds 25 MB.")
                upload.file.seek(0)
                return zipfile.ZipFile(upload.file)

            try:
                zf = await run_in_threadpool(open_zip)
            except zipfile.BadZipFile as exc:
                raise ValueError(f"Invalid ZIP archive: {raw_filename}") from exc

            with zf:
                if len(zf.infolist()) > MAX_ZIP_ENTRIES:
                    raise ValueError("Too many ZIP entries. Remove dependency and build folders.")
                ignored = 0
                for info in zf.infolist():
                    if info.is_dir():
                        continue
                    # Reject symlinks stored in UNIX external_attr
                    mode = (info.external_attr >> 16) & 0o170000
                    if mode == 0o120000:
                        warnings.append(f"Rejected symlink in archive: {info.filename}")
                        continue

                    if any(part.lower() in FORBIDDEN_PATH_PARTS for part in
                           PurePosixPath(info.filename.replace(chr(92), "/")).parts[:-1]):
                        ignored += 1
                        continue
                    rel = _normalize_relative_path(info.filename)
                    if rel is None:
                        warnings.append(f"Rejected unsafe archive path: {info.filename}")
                        continue
                    if not _is_allowed_extension(rel):
                        warnings.append(f"Skipped unsupported file type: {info.filename}")
                        continue
                    if info.file_size > MAX_FILE_BYTES:
                        warnings.append(f"Rejected {info.filename} (exceeds 1 MB limit).")
                        continue

                    with zf.open(info, "r") as member:
                        file_bytes = member.read(MAX_FILE_BYTES + 1)
                    if len(file_bytes) > MAX_FILE_BYTES:
                        warnings.append(f"Rejected {info.filename} (exceeds 1 MB limit).")
                        continue

                    try:
                        file_bytes.decode("utf-8")
                    except UnicodeDecodeError:
                        warnings.append(f"Rejected non-UTF-8 file: {info.filename}")
                        continue

                    total_bytes += len(file_bytes)
                    if total_bytes > MAX_PROJECT_BYTES:
                        raise ValueError("Total project size exceeds the 50 MB limit.")
                    if len(staged_files) >= MAX_PROJECT_FILES:
                        raise ValueError(f"Project exceeds the maximum of {MAX_PROJECT_FILES} files.")

                    staged_files[str(rel)] = file_bytes
                if ignored:
                    warnings.append(f"Excluded {ignored} files in generated or ignored folders.")
        else:
            rel = _normalize_relative_path(raw_filename)
            if rel is None:
                warnings.append(f"Rejected unsafe filename: {raw_filename}")
                continue
            if not _is_allowed_extension(rel):
                warnings.append(f"Skipped unsupported file: {raw_filename}")
                continue
            content_bytes = await upload.read(MAX_FILE_BYTES + 1)
            if len(content_bytes) > MAX_FILE_BYTES:
                warnings.append(f"Rejected {raw_filename} (exceeds 1 MB limit).")
                continue
            try:
                content_bytes.decode("utf-8")
            except UnicodeDecodeError:
                warnings.append(f"Rejected non-UTF-8 file: {raw_filename}")
                continue

            total_bytes += len(content_bytes)
            if total_bytes > MAX_PROJECT_BYTES:
                raise ValueError("Total project size exceeds the 50 MB limit.")
            if len(staged_files) >= MAX_PROJECT_FILES:
                raise ValueError(f"Project exceeds the maximum of {MAX_PROJECT_FILES} files.")

            staged_files[str(rel)] = content_bytes

    if not staged_files:
        detail = warnings[0] if warnings else "No valid project files found in upload."
        raise ValueError(detail)

    project_dir.mkdir(parents=True, exist_ok=True)
    file_records: list[dict] = []

    try:
        for rel_str, data in staged_files.items():
            target = (project_dir / rel_str).resolve()
            if not target.is_relative_to(project_dir):
                raise ValueError(f"Path traversal blocked: {rel_str}")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            file_records.append(
                {
                    "path": rel_str,
                    "name": PurePosixPath(rel_str).name,
                    "size_bytes": len(data),
                    "content": target if stream else data.decode("utf-8"),
                }
            )

        staged_files.clear()
        analysis = await run_in_threadpool(
            analyze_uploaded_project,
            project_dir=project_dir,
            project_name=clean_name,
            entry_command=entry_command.strip(),
            allow_fallback=True,
        )

        storage_rel_path = f"{user_id}/{project_id}"
        record = create_project_record(
            project_id=project_id,
            user_id=user_id,
            name=clean_name,
            description=description.strip() or "Uploaded via AgentLab Project Intake.",
            entry_command=entry_command.strip() or "python main.py",
            storage_rel_path=storage_rel_path,
            files=[
                {
                    "path": item["path"],
                    "name": item["name"],
                    "size_bytes": item["size_bytes"],
                }
                for item in file_records
            ],
            analysis=analysis,
        )
        record["files"] = file_records
        record["warnings"] = warnings
        record.pop("storage_rel_path", None)
        return project_response([record], single=True) if stream else record
    except Exception:
        shutil.rmtree(project_dir, ignore_errors=True)
        raise


def get_user_projects_with_files(user_id: str, stream: bool = False) -> list[dict]:
    """Return user's projects with file contents read safely from disk."""

    settings = get_settings()
    projects_root = settings.projects_dir.resolve()
    records = list_user_projects(user_id)
    results: list[dict] = []

    for rec in records:
        project_dir = (projects_root / rec["storage_rel_path"]).resolve()
        files_out: list[dict] = []
        if project_dir.exists() and project_dir.is_relative_to(projects_root / user_id):
            for meta in rec["files"]:
                rel = _normalize_relative_path(meta["path"])
                if rel is None:
                    continue
                target = (project_dir / str(rel)).resolve()
                if not target.is_relative_to(project_dir) or not target.is_file() or target.is_symlink():
                    continue
                try:
                    content = target if stream else target.read_text(encoding="utf-8")
                except UnicodeDecodeError:
                    continue
                files_out.append(
                    {
                        "path": str(rel),
                        "name": rel.name,
                        "size_bytes": target.stat().st_size,
                        "content": content,
                    }
                )
        results.append(
            {
                "id": rec["id"],
                "name": rec["name"],
                "description": rec["description"],
                "entry_command": rec["entry_command"],
                "created_at": rec["created_at"],
                "files": files_out,
                "analysis": rec.get("analysis"),
            }
        )
    return results


def resolve_user_project_directory(
    user_id: str,
    project_id: str | None = None,
    project_path: str | None = None,
) -> Path:
    """Resolve and authorize the filesystem directory for sandbox execution/repair."""

    settings = get_settings()
    projects_root = settings.projects_dir.resolve()
    user_root = (projects_root / user_id).resolve()

    if project_id:
        record = get_user_project(project_id, user_id)
        if record is None:
            raise PermissionError("Project not found or access denied.")
        target = (projects_root / record["storage_rel_path"]).resolve()
        if not target.is_relative_to(user_root) or not target.is_dir():
            raise FileNotFoundError("Stored project directory is missing.")
        return target

    if not project_path:
        raise ValueError("Either project_id or project_path is required.")

    candidate = Path(project_path).expanduser().resolve()
    if candidate.is_relative_to(user_root):
        if not candidate.is_dir():
            raise FileNotFoundError("Project directory does not exist.")
        return candidate

    if settings.allow_host_project_paths:
        if not candidate.is_dir():
            raise FileNotFoundError("Project directory does not exist.")
        return candidate

    raise PermissionError(
        "Direct host filesystem paths are disabled. Upload the project or pass project_id."
    )


def remove_user_project(user_id: str, project_id: str) -> bool:
    """Delete a user's project metadata and on-disk directory."""

    deleted = delete_user_project(project_id, user_id)
    if deleted is None:
        return False

    settings = get_settings()
    projects_root = settings.projects_dir.resolve()
    user_root = (projects_root / user_id).resolve()
    target = (projects_root / deleted["storage_rel_path"]).resolve()
    if target.is_relative_to(user_root) and target.exists():
        shutil.rmtree(target, ignore_errors=True)
    return True

def project_response(projects, single=False):
    """Keep the existing JSON contract without buffering all users' source text."""
    def chunks():
        if not single:
            yield '{"total":' + str(len(projects)) + ',"projects":['
        for index, project in enumerate(projects):
            if index:
                yield ","
            metadata = {k: v for k, v in project.items() if k != "files"}
            yield json.dumps(metadata, ensure_ascii=False)[:-1] + ',"files":['
            comma = ""
            for item in project["files"]:
                path = item["content"]
                try:
                    if path.is_symlink() or path.stat().st_size > MAX_FILE_BYTES:
                        continue
                    data = path.read_bytes().decode("utf-8")
                except (OSError, UnicodeDecodeError):
                    continue
                if not single:
                    data = data.replace("\r\n", "\n").replace("\r", "\n")
                yield comma + json.dumps({**item, "content": data}, ensure_ascii=False)
                comma = ","
            yield "]}"
        if not single:
            yield "]}"
    return StreamingResponse(chunks(), status_code=201 if single else 200,
                             media_type="application/json")
