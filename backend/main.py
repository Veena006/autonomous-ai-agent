"""FastAPI backend for the Autonomous AI Coding Agent."""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from agent.executor import generate_and_execute
from agent.repair_workflow import (
    run_repair_workflow,
    approve_repair_proposal,
)
from database.history import get_execution_history

import logging

logger = logging.getLogger(__name__)


app = FastAPI(
    title="Autonomous AI Coding Agent",
    description=(
        "AI-powered code generation, project execution, "
        "and autonomous self-correction."
    ),
    version="1.1.0",
)


class CodeRequest(BaseModel):
    requirement: str = Field(
        min_length=1,
        description="Natural-language coding requirement.",
    )


class ProjectRepairRequest(BaseModel):
    project_path: str = Field(
        min_length=1,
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
    try:
        return run_repair_workflow(
            project_path=request.project_path,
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

@app.post("/project/repair/{proposal_id}/approve")
def approve_project_repair(proposal_id: str):
    try:
        return approve_repair_proposal(proposal_id)

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to process repair approval.",
        ) from exc


@app.get("/history")
def get_history():
    try:
        history = get_execution_history()

        return {
            "total": len(history),
            "executions": history,
        }

    except Exception as exc:
        logger.exception("Failed to retrieve execution history.")

        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve execution history.",
        ) from exc