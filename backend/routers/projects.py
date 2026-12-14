"""Secure ZIP upload and project summaries (API contract v1: Projects)."""

import logging
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, Response, UploadFile

from agent import project_store
from agent.project_summary import build_project_summary
from agent.project_upload import (
    ArchiveTooLargeError,
    UnsafeArchiveError,
    UploadLimits,
    extract_zip_safely,
)
from config.settings import get_settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/projects", tags=["projects"])

CHUNK = 1024 * 1024


def _clean_name(raw: str) -> str:
    name = re.sub(r"[^A-Za-z0-9 ._-]", "_", raw).strip(" ._")[:80]
    return name or "project"


@router.post("", status_code=201)
def upload_project(file: UploadFile = File(...)):
    """Accept a .zip, extract it safely into an isolated folder and describe it."""
    limits = UploadLimits.from_settings(get_settings())
    original = file.filename or ""
    if not original.lower().endswith(".zip"):
        raise HTTPException(status_code=400, detail="Please upload a .zip file.")

    project_id = project_store.new_project_id()
    temp_zip = project_store.incoming_dir() / f"{project_id}.zip"
    project_root = project_store._workspace() / project_id

    try:
        # Stream to disk so a huge upload never sits in memory, and stop at the limit.
        size = 0
        with open(temp_zip, "wb") as out:
            while chunk := file.file.read(CHUNK):
                size += len(chunk)
                if size > limits.max_archive_bytes:
                    raise ArchiveTooLargeError(
                        f"The archive is larger than {limits.max_archive_bytes // (1024 * 1024)} MB."
                    )
                out.write(chunk)

        result = extract_zip_safely(temp_zip, project_root / "files", limits)
        name = _clean_name(result.root_name or Path(original).stem)
        created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        summary = build_project_summary(project_id, name, created_at, project_root / "files")
        project_store.save_summary(project_id, summary)
        return summary

    except ArchiveTooLargeError as exc:
        shutil.rmtree(project_root, ignore_errors=True)
        raise HTTPException(status_code=413, detail=str(exc)) from exc
    except UnsafeArchiveError as exc:
        shutil.rmtree(project_root, ignore_errors=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        shutil.rmtree(project_root, ignore_errors=True)
        logger.exception("Project upload failed.")
        raise HTTPException(status_code=500, detail="Project upload failed.") from exc
    finally:
        temp_zip.unlink(missing_ok=True)


@router.get("/{project_id}")
def get_project(project_id: str):
    try:
        return project_store.load_summary(project_id)
    except (project_store.ProjectNotFound, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail="Project not found.") from exc


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str):
    try:
        project_store.delete_project(project_id)
    except project_store.ProjectNotFound as exc:
        raise HTTPException(status_code=404, detail="Project not found.") from exc
    return Response(status_code=204)
