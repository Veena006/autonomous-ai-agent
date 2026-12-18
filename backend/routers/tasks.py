"""Mission task creation, background execution, and real-time SSE progress."""

import asyncio
import json
import logging
import threading
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from agent import project_store
from agent.bug_finder import find_project_bugs
from agent.codebase_understanding import understand_codebase
from agent.executor import generate_and_execute
from agent.project_analyzer import analyze_project
from agent.project_execution_workflow import run_project_workflow
from agent.project_modifier import prepare_modification
from agent.repair_workflow import run_repair_workflow
from agent.task_planner import create_task_plan
from backend import auth as auth_utils
from database import history as history_db
from database import repair_history as repair_db
from database import tasks as tasks_db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/tasks", tags=["tasks"])

MissionType = Literal["analyze", "bugs", "repair", "feature", "generate", "execute"]


class CreateTaskRequest(BaseModel):
    project_id: str | None = None
    mission: MissionType
    instruction: str = Field(min_length=1, max_length=4000)
    command: list[str] | None = None
    dependency_approved: bool = False
    timeout: int = Field(default=30, ge=1, le=60)


def _emit(task_id: str, stage: str, state: str, message: str) -> None:
    tasks_db.append_task_event(task_id, stage, state, message)


def _save_mission_history(task: dict, *, success: bool, stdout: str = "", stderr: str = "", exit_code: int | None = None, code_preview: str = "") -> None:
    try:
        history_db.save_execution(
            requirement=task["instruction"],
            generated_code=code_preview,
            final_code=code_preview,
            stdout=stdout,
            stderr=stderr,
            exit_code=exit_code,
            success=success,
            repair_attempts=0,
            project_name=task.get("project_name"),
            mission=task["mission"],
            task_id=task["task_id"],
        )
    except Exception:
        logger.exception("Failed to record mission execution in history.")


def _fallback_analysis_markdown(analysis: dict, reason: str) -> str:
    files = ", ".join(f["relative_path"] for f in analysis.get("file_analyses", [])[:12]) or "None"
    pkgs = ", ".join(analysis.get("packages", [])) or "None declared"
    undeclared = ", ".join(analysis.get("undeclared_imports", [])) or "None"
    return (
        f"## Structural Analysis: {analysis.get('project_name', 'Project')}\n\n"
        f"- **Total files:** {analysis.get('total_files', 0)} ({analysis.get('total_python_files', 0)} Python files)\n"
        f"- **Analyzed Python files:** {files}\n"
        f"- **Declared packages:** {pkgs}\n"
        f"- **Undeclared imports:** {undeclared}\n\n"
        f"*AI architecture narration skipped ({reason}).*"
    )


def _run_task_worker(task_id: str) -> None:
    task = tasks_db.get_task(task_id)
    if not task or tasks_db.is_cancel_requested(task_id):
        tasks_db.update_task(task_id, status="cancelled", stage="cancelled")
        _emit(task_id, "cancelled", "completed", "Task cancelled.")
        return

    mission = task["mission"]
    project_id = task.get("project_id")
    instruction = task["instruction"]
    command = task.get("command") or []
    dependency_approved = bool(task.get("dependency_approved"))
    timeout = int(task.get("timeout") or 30)

    tasks_db.update_task(task_id, status="running", stage="received")

    try:
        project_path = str(project_store.files_dir(project_id)) if project_id else None

        if mission == "generate":
            _emit(task_id, "generating", "started", "Generating Python solution with the AI agent...")
            if tasks_db.is_cancel_requested(task_id):
                raise InterruptedError("Cancelled by user.")
            res = generate_and_execute(instruction)
            _emit(task_id, "executing", "completed", "Sandbox execution finished.")
            payload = {
                "success": res.success,
                "generated_code": res.generated_code,
                "final_code": res.final_code,
                "output": res.stdout,
                "error": res.stderr,
                "exit_code": res.exit_code,
                "timed_out": res.timed_out,
            }
            final_status = "completed" if res.success else "failed"
            tasks_db.update_task(
                task_id,
                status=final_status,
                stage=final_status,
                result=payload,
                error=None if res.success else (res.stderr or "Generated code failed."),
            )
            _emit(task_id, final_status, "completed", "Code generation task finished." if res.success else "Code generation finished with errors.")
            return

        if not project_path:
            raise ValueError("A project_id is required for this mission.")

        _emit(task_id, "project_scanned", "completed", f"Loaded project workspace ({task.get('project_name') or project_id}).")
        if tasks_db.is_cancel_requested(task_id):
            raise InterruptedError("Cancelled by user.")

        if mission == "analyze":
            _emit(task_id, "analyzing", "started", "Scanning source files, imports, and project architecture...")
            analysis = analyze_project(project_path, check_docker=False)
            ai_note = None
            try:
                explanation = understand_codebase(project_path)
            except Exception as exc:
                ai_note = str(exc)
                explanation = _fallback_analysis_markdown(analysis, ai_note)

            safe_files = [
                {
                    "relative_path": f["relative_path"],
                    "imports": f.get("imports", []),
                    "functions": f.get("functions", []),
                    "classes": f.get("classes", []),
                }
                for f in analysis.get("file_analyses", [])
            ]
            payload = {
                "explanation": explanation,
                "ai_note": ai_note,
                "summary": {
                    "project_name": analysis["project_name"],
                    "total_files": analysis["total_files"],
                    "total_directories": analysis["total_directories"],
                    "total_python_files": analysis["total_python_files"],
                    "packages": analysis["packages"],
                    "matched_dependencies": analysis["matched_dependencies"],
                    "unused_dependencies": analysis["unused_dependencies"],
                    "undeclared_imports": analysis["undeclared_imports"],
                    "docker_missing_dependencies": analysis["docker_missing_dependencies"],
                    "files": safe_files,
                },
            }
            tasks_db.update_task(task_id, status="completed", stage="completed", result=payload)
            _emit(task_id, "completed", "completed", "Project analysis ready.")
            _save_mission_history(task, success=True, stdout=explanation[:4000])
            return

        if mission == "bugs":
            _emit(task_id, "static_checks", "started", "Running Python AST syntax and dependency checks...")
            if tasks_db.is_cancel_requested(task_id):
                raise InterruptedError("Cancelled by user.")
            _emit(task_id, "ai_review", "started", "Inspecting source files for potential bugs and edge cases...")
            bug_report = find_project_bugs(project_path, instruction=instruction, include_ai=True)
            tasks_db.update_task(task_id, status="completed", stage="completed", result=bug_report)
            _emit(task_id, "completed", "completed", f"Found {len(bug_report['findings'])} issue(s).")
            summary_lines = [f"[{f['severity'].upper()}] {f['file']}:{f.get('line') or '-'} - {f['message']}" for f in bug_report["findings"]]
            _save_mission_history(task, success=True, stdout="\n".join(summary_lines) or "No bugs found.")
            return

        if mission == "execute":
            if not command:
                raise ValueError("A run command is required to execute the project.")
            _emit(task_id, "environment_ready", "started", "Checking sandbox dependencies and Docker image...")
            if tasks_db.is_cancel_requested(task_id):
                raise InterruptedError("Cancelled by user.")
            _emit(task_id, "executing", "started", f"Running `{' '.join(command)}` in sandbox...")
            exec_result = run_project_workflow(
                project_path=project_path,
                command=command,
                approved=dependency_approved,
                timeout=timeout,
            )
            if exec_result.get("status") == "awaiting_approval":
                tasks_db.update_task(task_id, status="awaiting_approval", stage="awaiting_approval", result=exec_result)
                _emit(task_id, "awaiting_approval", "started", exec_result.get("message") or "Dependency installation approval required.")
                return

            ok = bool(exec_result.get("success"))
            final_status = "completed" if ok else "failed"
            tasks_db.update_task(
                task_id,
                status=final_status,
                stage=final_status,
                result=exec_result,
                error=None if ok else (exec_result.get("stderr") or exec_result.get("error") or exec_result.get("message")),
            )
            _emit(task_id, final_status, "completed", "Execution succeeded." if ok else f"Execution finished with status: {exec_result.get('status')}.")
            _save_mission_history(
                task,
                success=ok,
                stdout=exec_result.get("stdout") or "",
                stderr=exec_result.get("stderr") or str(exec_result.get("error") or ""),
                exit_code=exec_result.get("exit_code"),
            )
            return

        if mission == "repair":
            if not command:
                raise ValueError("A run command is required to run and repair the project.")
            _emit(task_id, "environment_ready", "started", "Checking project dependencies...")
            _emit(task_id, "executing", "started", f"Executing `{' '.join(command)}` in sandbox to reproduce issues...")
            repair_result = run_repair_workflow(
                project_path=project_path,
                command=command,
                original_requirement=instruction,
                dependency_approved=dependency_approved,
                timeout=timeout,
            )
            # Strip server path from repair_proposal if present before storing in task result
            if isinstance(repair_result.get("repair_proposal"), dict):
                repair_result = {
                    **repair_result,
                    "repair_proposal": {
                        **repair_result["repair_proposal"],
                        "file": repair_result.get("failed_file") or repair_result["repair_proposal"].get("file", ""),
                    },
                }

            if repair_result.get("repair_status") == "awaiting_approval" or (
                repair_result.get("status") == "awaiting_approval" and repair_result.get("missing_dependencies")
            ):
                tasks_db.update_task(task_id, status="awaiting_approval", stage="awaiting_approval", result=repair_result)
                _emit(task_id, "awaiting_approval", "started", repair_result.get("message") or "Approval required before continuing.")
                return

            ok = bool(repair_result.get("success"))
            final_status = "completed" if ok else "failed"
            tasks_db.update_task(
                task_id,
                status=final_status,
                stage=final_status,
                result=repair_result,
                error=None if ok else (repair_result.get("message") or repair_result.get("stderr") or "Repair did not complete."),
            )
            _emit(task_id, final_status, "completed", repair_result.get("message") or ("Project ran cleanly without repairs needed." if ok else "Repair stopped."))
            _save_mission_history(
                task,
                success=ok,
                stdout=repair_result.get("stdout") or "",
                stderr=repair_result.get("stderr") or "",
                exit_code=repair_result.get("exit_code"),
            )
            return

        if mission == "feature":
            _emit(task_id, "planning", "started", "Analyzing project and planning feature implementation...")
            if tasks_db.is_cancel_requested(task_id):
                raise InterruptedError("Cancelled by user.")
            plan = create_task_plan(project_path, instruction)
            _emit(task_id, "proposal_generating", "started", "Generating code modification proposals for review...")

            proposals: list[dict] = []
            resolved_root = str(Path(project_path).resolve())
            for item in plan.get("files_to_modify", [])[:3]:
                rel = item.get("file")
                if not rel:
                    continue
                try:
                    mod = prepare_modification(project_path, rel, f"{instruction}\n\nPlan context: {item.get('reason', '')}")
                    proposal_id = repair_db.save_repair_proposal(
                        project_path=resolved_root,
                        relative_path=rel,
                        original_requirement=instruction,
                        error_message=f"Feature: {item.get('reason', instruction)}",
                        original_content=mod["original_code"],
                        updated_content=mod["updated_code"],
                        diff=mod["diff"],
                        command=command,
                        attempt_number=1,
                        max_attempts=1,
                        timeout=timeout,
                        dependency_approved=dependency_approved,
                    )
                    proposals.append({
                        "proposal_id": proposal_id,
                        "relative_path": rel,
                        "reason": item.get("reason", ""),
                        "diff": mod["diff"],
                        "original_content": mod["original_code"],
                        "updated_content": mod["updated_code"],
                        "status": "pending",
                    })
                except Exception as exc:
                    logger.warning("Skipping feature proposal for %s: %s", rel, exc)

            payload = {"plan": plan, "proposals": proposals}
            if proposals:
                tasks_db.update_task(task_id, status="awaiting_approval", stage="awaiting_approval", result=payload)
                _emit(task_id, "awaiting_approval", "started", f"Generated {len(proposals)} modification proposal(s) awaiting approval.")
            else:
                tasks_db.update_task(task_id, status="completed", stage="completed", result=payload)
                _emit(task_id, "completed", "completed", "Implementation plan generated.")
            _save_mission_history(task, success=True, stdout=plan.get("understanding", ""))
            return

    except InterruptedError:
        tasks_db.update_task(task_id, status="cancelled", stage="cancelled", error="Cancelled by user.")
        _emit(task_id, "cancelled", "completed", "Task cancelled.")
    except Exception as exc:
        logger.exception("Task %s (%s) failed.", task_id, mission)
        tasks_db.update_task(task_id, status="failed", stage="failed", error=str(exc))
        _emit(task_id, "failed", "failed", str(exc))
        _save_mission_history(task, success=False, stderr=str(exc))


@router.post("", status_code=202)
def create_task_endpoint(
    body: CreateTaskRequest,
    user: dict | None = Depends(auth_utils.current_user_optional),
):
    project_name: str | None = None
    if body.mission != "generate":
        if not body.project_id:
            raise HTTPException(status_code=422, detail="Select or upload a project first.")
        try:
            summary = project_store.load_summary(body.project_id)
            project_name = summary.get("name")
        except (project_store.ProjectNotFound, FileNotFoundError) as exc:
            raise HTTPException(status_code=404, detail="Project not found.") from exc

    if body.mission in ("repair", "execute") and not body.command:
        raise HTTPException(status_code=422, detail="Provide a command to run the project.")

    task = tasks_db.create_task(
        mission=body.mission,
        instruction=body.instruction,
        project_id=body.project_id,
        project_name=project_name,
        command=body.command,
        dependency_approved=body.dependency_approved,
        timeout=body.timeout,
        user_id=user["id"] if user else None,
    )

    worker = threading.Thread(target=_run_task_worker, args=(task["task_id"],), daemon=True)
    worker.start()

    return {"task_id": task["task_id"], "status": "queued"}


@router.get("")
def list_tasks_endpoint(limit: int = Query(default=20, ge=1, le=100), offset: int = Query(default=0, ge=0)):
    return {"tasks": tasks_db.list_tasks(limit=limit, offset=offset)}


@router.get("/{task_id}")
def get_task_endpoint(task_id: str):
    task = tasks_db.get_task(task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


@router.post("/{task_id}/cancel")
def cancel_task_endpoint(task_id: str):
    res = tasks_db.request_cancel_task(task_id)
    if res["status"] == "not_found":
        raise HTTPException(status_code=404, detail="Task not found.")
    return res


@router.get("/{task_id}/events")
async def stream_task_events(
    task_id: str,
    last_event_id: str | None = Header(default=None, alias="Last-Event-ID"),
):
    task = tasks_db.get_task(task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")

    try:
        start_seq = int(last_event_id) if last_event_id else 0
    except ValueError:
        start_seq = 0

    async def event_generator():
        last_seq = start_seq
        keepalive_counter = 0

        while True:
            events = tasks_db.get_task_events(task_id, after_seq=last_seq)
            for ev in events:
                last_seq = ev["seq"]
                yield f"id: {ev['seq']}\nevent: progress\ndata: {json.dumps(ev)}\n\n"
                keepalive_counter = 0

            current = tasks_db.get_task(task_id)
            if current and current["status"] in tasks_db.TERMINAL_STATUSES:
                # Flush any final event written between reads
                tail = tasks_db.get_task_events(task_id, after_seq=last_seq)
                for ev in tail:
                    last_seq = ev["seq"]
                    yield f"id: {ev['seq']}\nevent: progress\ndata: {json.dumps(ev)}\n\n"
                yield f"event: done\ndata: {json.dumps({'task_id': task_id, 'status': current['status'], 'stage': current['stage']})}\n\n"
                break

            await asyncio.sleep(0.35)
            keepalive_counter += 1
            if keepalive_counter >= 42:  # ~15s
                yield ": keep-alive\n\n"
                keepalive_counter = 0

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
