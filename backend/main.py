"""FastAPI backend for the Autonomous AI Coding Agent."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator

from agent import project_store
from agent.executor import generate_and_execute
from agent.repair_workflow import (
    run_repair_workflow,
    approve_repair_proposal,
)
from database.db import initialize_database
from database.history import (
    count_executions,
    get_execution_by_id,
    get_execution_history,
)
from database.repair_history import (
    get_repair_proposal,
    list_repair_proposals,
    sanitize_proposal,
    update_repair_proposal_status,
)
from database.tasks import ensure_task_tables
from database.users import ensure_auth_tables
from config.settings import get_settings
from backend.routers.auth import router as auth_router
from backend.routers.projects import router as projects_router
from backend.routers.tasks import router as tasks_router

import logging

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Make sure every database table exists before serving requests."""
    initialize_database()
    ensure_auth_tables()
    ensure_task_tables()
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Autonomous AI Coding Agent",
    description=(
        "AI-powered code generation, project execution, "
        "and autonomous self-correction."
    ),
    version="1.2.0",
)

app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(tasks_router)

# Allow the web frontend (a different origin) to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Last-Event-ID"],
)


class CodeRequest(BaseModel):
    requirement: str = Field(
        min_length=1,
        description="Natural-language coding requirement.",
    )


class ProjectRepairRequest(BaseModel):
    project_id: str | None = Field(
        default=None,
        description="Uploaded project identifier (prj_...).",
    )

    project_path: str | None = Field(
        default=None,
        description="Path to the existing project.",
    )

    command: list[str] = Field(
        min_length=1,
        description="Command used to execute the project.",
    )

    requirement: str = Field(
        min_length=1,
        description="Requested project requirement.",
    )

    dependency_approved: bool = Field(
        default=False,
        description="Approval to install project dependencies.",
    )

    timeout: int = Field(
        default=30,
        ge=1,
        le=60,
        description="Project execution timeout in seconds.",
    )

    @model_validator(mode="after")
    def _require_project_ref(self):
        if not self.project_id and not self.project_path:
            raise ValueError("Provide either project_id or project_path.")
        return self


@app.get("/")
def home():
    return {
        "message": "Autonomous AI Coding Agent API is running!",
        "status": "online",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/generate")
def generate_code(request: CodeRequest):
    try:
        result = generate_and_execute(request.requirement)

        return {
            "success": result.success,
            "generated_code": result.generated_code,
            "final_code": result.final_code,
            "output": result.stdout,
            "error": result.stderr,
            "exit_code": result.exit_code,
            "timed_out": result.timed_out,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        ) from exc


@app.post("/project/repair")
def repair_project(request: ProjectRepairRequest):
    resolved_path = request.project_path
    if request.project_id:
        try:
            resolved_path = str(project_store.files_dir(request.project_id))
        except project_store.ProjectNotFound as exc:
            raise HTTPException(status_code=404, detail="Project not found.") from exc

    try:
        return run_repair_workflow(
            project_path=resolved_path,
            command=request.command,
            original_requirement=request.requirement,
            dependency_approved=request.dependency_approved,
            timeout=request.timeout,
        )

    except Exception as exc:
        logger.exception("Project repair workflow failed.")

        raise HTTPException(
            status_code=500,
            detail="Project repair workflow failed.",
        ) from exc


@app.get("/project/repair")
def list_repairs(
    status: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    return list_repair_proposals(status=status, limit=limit, offset=offset)


@app.get("/project/repair/{proposal_id}")
def get_repair_detail(proposal_id: str):
    proposal = get_repair_proposal(proposal_id)
    if proposal is None:
        raise HTTPException(status_code=404, detail="Repair proposal not found.")
    return sanitize_proposal(proposal, include_code=True)


@app.post("/project/repair/{proposal_id}/approve")
def approve_project_repair(proposal_id: str):
    try:
        return approve_repair_proposal(proposal_id)

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to process repair approval.",
        ) from exc


@app.post("/project/repair/{proposal_id}/reject")
def reject_project_repair(proposal_id: str):
    proposal = get_repair_proposal(proposal_id)
    if proposal is None:
        return {"success": False, "status": "not_found", "proposal_id": proposal_id}
    if proposal["status"] != "pending":
        return {"success": False, "status": "already_processed", "proposal_id": proposal_id}

    ok = update_repair_proposal_status(proposal_id, "rejected", expected_status="pending")
    return {
        "success": ok,
        "status": "rejected" if ok else "already_processed",
        "proposal_id": proposal_id,
    }


@app.get("/history")
def get_history(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    try:
        history = get_execution_history(limit=limit, offset=offset)
        total = count_executions()

        return {
            "total": total,
            "executions": history,
        }

    except Exception as exc:
        logger.exception("Failed to retrieve execution history.")

        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve execution history.",
        ) from exc


@app.get("/history/{execution_id}")
def get_history_item(execution_id: int):
    item = get_execution_by_id(execution_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Execution record not found.")
    return item