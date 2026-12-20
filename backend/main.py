"""FastAPI backend for the Autonomous AI Coding Agent."""

import asyncio
from contextlib import asynccontextmanager
import logging
import re
import sqlite3
from typing import List, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from agent.comprehensive_analyzer import (
    analyze_uploaded_project,
    answer_project_question,
)
from sandbox.cloud import CloudError
from agent.executor import generate_and_execute
from agent.project_execution_workflow import run_project_workflow
from agent.repair_workflow import (
    approve_repair_proposal,
    run_repair_workflow,
)
from backend.studio import router as studio_router
from backend.auth import (
    get_bearer_token,
    get_current_user,
    hash_password,
    verify_password,
)
from backend.project_storage import (
    get_user_projects_with_files,
    remove_user_project,
    resolve_user_project_directory,
    store_uploaded_project,
    project_response,
)
from config.settings import get_settings
from database.db import get_database_connection, initialize_database
from database.history import get_execution_history
from database.projects import (
    add_project_chat_message,
    clear_project_chat_messages,
    get_user_project,
    list_project_chat_messages,
    save_project_analysis,
)
from database.users import (
    create_session,
    create_user,
    get_user_by_email,
    revoke_session,
)
from llm.gemini_provider import LLMServiceError

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)

EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="Autonomous AI Coding Agent",
    description=(
        "AI-powered code generation, project execution, "
        "and autonomous self-correction."
    ),
    version="1.2.0",
    lifespan=lifespan,
)

app.include_router(studio_router)

cors_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]
print("ACTIVE CORS ORIGINS:", cors_origins)
cors_origin_regex = settings.cors_origin_regex.strip() or None
if (
    cors_origin_regex is None
    and all("localhost" in o or "127.0.0.1" in o for o in cors_origins)
):
    cors_origin_regex = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"

class LargeProjectGate:
    """Avoid parsing concurrent large multipart/JSON requests on a small worker."""
    def __init__(self, app):
        self.app = app
        self.slot = asyncio.Lock()

    async def __call__(self, scope, receive, send):
        if (scope["type"] == "http" and scope["method"] == "POST"
                and scope["path"].rstrip("/") in {"/projects/upload", "/studio/test", "/studio/draft"}):
            length = dict(scope["headers"]).get(b"content-length", b"")
            if not length.isdigit() or int(length) >= 5_000_000 or scope["path"].startswith("/projects/"):
                async with self.slot:
                    return await self.app(scope, receive, send)
        return await self.app(scope, receive, send)


app.add_middleware(LargeProjectGate)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        clean = value.strip().lower()
        if not EMAIL_REGEX.match(clean):
            raise ValueError("Please enter a valid email address.")
        return clean

    @field_validator("name")
    @classmethod
    def _validate_name(cls, value: str) -> str:
        clean = value.strip()
        if len(clean) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return clean


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class CodeRequest(BaseModel):
    requirement: str = Field(
        min_length=1,
        max_length=8000,
        description="Natural-language coding requirement.",
    )

    @field_validator("requirement")
    @classmethod
    def _validate_requirement(cls, value: str) -> str:
        clean = value.strip()
        if not clean:
            raise ValueError("Please enter a non-empty instruction.")
        return clean


class ProjectRepairRequest(BaseModel):
    project_id: Optional[str] = Field(
        default=None,
        description="ID of an uploaded project owned by the current user.",
    )
    project_path: Optional[str] = Field(
        default=None,
        description="Authorized project directory path.",
    )
    command: List[str] = Field(
        min_length=1,
        description="Command used to execute the project.",
    )
    requirement: str = Field(
        min_length=1,
        max_length=8000,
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


class ProjectExecuteRequest(BaseModel):
    command: Optional[List[str]] = None
    dependency_approved: bool = False
    timeout: int = Field(default=30, ge=1, le=60)


class ProjectChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    selected_file: Optional[str] = Field(default=None, max_length=500)

    @field_validator("question")
    @classmethod
    def _validate_question(cls, value: str) -> str:
        clean = value.strip()
        if not clean:
            raise ValueError("Please enter a non-empty question.")
        return clean


@app.get("/")
def home():
    return {
        "message": "Autonomous AI Coding Agent API is running!",
        "status": "online",
    }


@app.get("/health")
def health_check():
    try:
        conn = get_database_connection()
        try:
            conn.execute("SELECT 1").fetchone()
        finally:
            conn.close()
        return {"status": "healthy"}
    except Exception as exc:
        logger.exception("Health check failed.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database health check failed.",
        ) from exc


@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest):
    if get_user_by_email(payload.email) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    try:
        password_hash = hash_password(payload.password)
        user = create_user(
            name=payload.name,
            email=payload.email,
            password_hash=password_hash,
        )
        token, expires_at = create_session(
            user["id"],
            ttl_hours=get_settings().auth_token_ttl_hours,
        )
        return {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at,
            "user": user,
        }
    except sqlite3.IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc


@app.post("/auth/login")
def login_user(payload: LoginRequest):
    user = get_user_by_email(payload.email)
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token, expires_at = create_session(
        user["id"],
        ttl_hours=get_settings().auth_token_ttl_hours,
    )
    public_user = {k: v for k, v in user.items() if k != "password_hash"}
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at,
        "user": public_user,
    }


@app.post("/auth/logout")
def logout_user(token: str = Depends(get_bearer_token)):
    revoke_session(token)
    return {"ok": True}


@app.get("/projects/{project_id}/analysis")
def get_project_analysis(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    analysis = project.get("analysis")
    if analysis is None:
        try:
            project_dir = resolve_user_project_directory(
                user_id=current_user["id"],
                project_id=project_id,
            )
            analysis = analyze_uploaded_project(
                project_dir=project_dir,
                project_name=project["name"],
                entry_command=project.get("entry_command", ""),
                allow_fallback=True,
            )
            save_project_analysis(project_id, current_user["id"], analysis)
        except Exception as exc:
            logger.exception("On-demand project analysis failed.")
            raise HTTPException(status_code=500, detail="Failed to analyze project.") from exc

    chat = list_project_chat_messages(project_id, current_user["id"])
    return {
        "project_id": project_id,
        "analysis": analysis,
        "chat": chat,
    }


@app.post("/projects/{project_id}/analyze")
def run_project_analysis(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=project_id,
        )
        analysis = analyze_uploaded_project(
            project_dir=project_dir,
            project_name=project["name"],
            entry_command=project.get("entry_command", ""),
            allow_fallback=False,
        )
        save_project_analysis(project_id, current_user["id"], analysis)
        return {
            "project_id": project_id,
            "analysis": analysis,
        }
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during project analysis (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("AI project analysis failed for project %s.", project_id)
        raise HTTPException(status_code=500, detail="AI project analysis failed.") from exc


@app.post("/projects/{project_id}/chat")
def chat_with_project(
    project_id: str,
    request: ProjectChatRequest,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=project_id,
        )
        history = list_project_chat_messages(project_id, current_user["id"])
        answer = answer_project_question(
            project_dir=project_dir,
            project_name=project["name"],
            question=request.question,
            stored_analysis=project.get("analysis"),
            selected_file=request.selected_file,
            chat_history=history,
        )
        add_project_chat_message(
            project_id=project_id,
            user_id=current_user["id"],
            role="user",
            content=request.question,
            selected_file=request.selected_file,
        )
        assistant_msg = add_project_chat_message(
            project_id=project_id,
            user_id=current_user["id"],
            role="assistant",
            content=answer,
            selected_file=request.selected_file,
        )
        updated_chat = list_project_chat_messages(project_id, current_user["id"])
        return {
            "answer": answer,
            "message": assistant_msg,
            "chat": updated_chat,
        }
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during project chat (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Project chat failed for project %s.", project_id)
        raise HTTPException(status_code=500, detail="Project chat request failed.") from exc


@app.delete("/projects/{project_id}/chat")
def clear_project_chat(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    clear_project_chat_messages(project_id, current_user["id"])
    return {"ok": True}


@app.get("/auth/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@app.post("/generate")
def generate_code(
    request: CodeRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        result = generate_and_execute(
            request.requirement,
            user_id=current_user["id"],
        )

        return {
            "success": result.success,
            "requirement": request.requirement,
            "understanding": result.understanding,
            "plan": result.plan,
            "files": result.files,
            "generated_code": result.generated_code,
            "final_code": result.final_code,
            "output": result.stdout,
            "error": result.stderr,
            "exit_code": result.exit_code,
            "timed_out": result.timed_out,
            "self_corrections": result.self_corrections,
            "validation_feedback": result.validation_feedback,
        }

    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning(
            "LLM service error for user %s (status %s): %s",
            current_user["id"],
            exc.status_code,
            str(exc),
        )
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("Code generation/execution failed for user %s.", current_user["id"])
        raise HTTPException(
            status_code=500,
            detail="Autonomous execution failed. Please check server logs or try again.",
        ) from exc


@app.get("/projects")
def list_projects(current_user: dict = Depends(get_current_user)):
    try:
        return project_response(get_user_projects_with_files(current_user["id"], stream=True))
    except Exception as exc:
        logger.exception("Failed to list user projects.")
        raise HTTPException(
            status_code=500,
            detail="Failed to list projects.",
        ) from exc


@app.post("/projects/upload", status_code=status.HTTP_201_CREATED)
async def upload_project(
    name: str = Form(...),
    description: str = Form(""),
    entry_command: str = Form("python main.py"),
    files: List[UploadFile] = File(...),
    current_user: dict = Depends(get_current_user),
):
    try:
        project = await store_uploaded_project(
            user_id=current_user["id"],
            name=name,
            description=description,
            entry_command=entry_command,
            uploads=files,
            stream=True,
        )
        return project
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Project upload failed for user %s.", current_user["id"])
        raise HTTPException(
            status_code=500,
            detail="Failed to upload project.",
        ) from exc


@app.delete("/projects/{project_id}")
def delete_project_endpoint(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    deleted = remove_user_project(current_user["id"], project_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )
    return {"ok": True}


@app.get("/projects/{project_id}/analysis")
def get_project_analysis(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    analysis = project.get("analysis")
    if analysis is None:
        try:
            project_dir = resolve_user_project_directory(
                user_id=current_user["id"],
                project_id=project_id,
            )
            analysis = analyze_uploaded_project(
                project_dir=project_dir,
                project_name=project["name"],
                entry_command=project.get("entry_command", ""),
                allow_fallback=True,
            )
            save_project_analysis(project_id, current_user["id"], analysis)
        except Exception as exc:
            logger.exception("On-demand project analysis failed.")
            raise HTTPException(status_code=500, detail="Failed to analyze project.") from exc

    chat = list_project_chat_messages(project_id, current_user["id"])
    return {
        "project_id": project_id,
        "analysis": analysis,
        "chat": chat,
    }


@app.post("/projects/{project_id}/analyze")
def run_project_analysis(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=project_id,
        )
        analysis = analyze_uploaded_project(
            project_dir=project_dir,
            project_name=project["name"],
            entry_command=project.get("entry_command", ""),
            allow_fallback=False,
        )
        save_project_analysis(project_id, current_user["id"], analysis)
        return {
            "project_id": project_id,
            "analysis": analysis,
        }
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during project analysis (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("AI project analysis failed for project %s.", project_id)
        raise HTTPException(status_code=500, detail="AI project analysis failed.") from exc


@app.post("/projects/{project_id}/chat")
def chat_with_project(
    project_id: str,
    request: ProjectChatRequest,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=project_id,
        )
        history = list_project_chat_messages(project_id, current_user["id"])
        answer = answer_project_question(
            project_dir=project_dir,
            project_name=project["name"],
            question=request.question,
            stored_analysis=project.get("analysis"),
            selected_file=request.selected_file,
            chat_history=history,
        )
        add_project_chat_message(
            project_id=project_id,
            user_id=current_user["id"],
            role="user",
            content=request.question,
            selected_file=request.selected_file,
        )
        assistant_msg = add_project_chat_message(
            project_id=project_id,
            user_id=current_user["id"],
            role="assistant",
            content=answer,
            selected_file=request.selected_file,
        )
        updated_chat = list_project_chat_messages(project_id, current_user["id"])
        return {
            "answer": answer,
            "message": assistant_msg,
            "chat": updated_chat,
        }
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during project chat (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Project chat failed for project %s.", project_id)
        raise HTTPException(status_code=500, detail="Project chat request failed.") from exc


@app.delete("/projects/{project_id}/chat")
def clear_project_chat(
    project_id: str,
    current_user: dict = Depends(get_current_user),
):
    project = get_user_project(project_id, current_user["id"])
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    clear_project_chat_messages(project_id, current_user["id"])
    return {"ok": True}


@app.post("/projects/{project_id}/execute")
def execute_uploaded_project(
    project_id: str,
    request: Optional[ProjectExecuteRequest] = None,
    current_user: dict = Depends(get_current_user),
):
    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=project_id,
        )
        proj_meta = get_user_project(project_id, current_user["id"])
        default_cmd = (proj_meta["entry_command"] if proj_meta else "python main.py").split()
        cmd = request.command if (request and request.command) else default_cmd
        approved = request.dependency_approved if request else False
        timeout = request.timeout if request else 30

        return run_project_workflow(
            project_path=str(project_dir),
            command=cmd,
            approved=approved,
            timeout=timeout,
        )
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during repair (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Project execution failed for user %s.", current_user["id"])
        raise HTTPException(
            status_code=500,
            detail="Project execution failed.",
        ) from exc


@app.post("/project/repair")
def repair_project(
    request: ProjectRepairRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        project_dir = resolve_user_project_directory(
            user_id=current_user["id"],
            project_id=request.project_id,
            project_path=request.project_path,
        )
        return run_repair_workflow(
            project_path=str(project_dir),
            command=request.command,
            original_requirement=request.requirement,
            dependency_approved=request.dependency_approved,
            timeout=request.timeout,
            user_id=current_user["id"],
        )
    except CloudError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMServiceError as exc:
        logger.warning("LLM service error during repair (status %s): %s", exc.status_code, str(exc))
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Project repair workflow failed.")
        raise HTTPException(
            status_code=500,
            detail="Project repair workflow failed.",
        ) from exc


@app.post("/project/repair/{proposal_id}/approve")
def approve_project_repair(
    proposal_id: str,
    current_user: dict = Depends(get_current_user),
):
    try:
        result = approve_repair_proposal(
            proposal_id,
            user_id=current_user["id"],
        )
        if result.get("status") == "forbidden":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=result.get("message", "Forbidden"),
            )
        return result
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to process repair approval.")
        raise HTTPException(
            status_code=500,
            detail="Failed to process repair approval.",
        ) from exc


@app.get("/history")
def get_history(current_user: dict = Depends(get_current_user)):
    try:
        history = get_execution_history(user_id=current_user["id"])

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
