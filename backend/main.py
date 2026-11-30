"""FastAPI backend for the Autonomous AI Coding Agent."""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from agent.executor import generate_and_execute
from database.history import get_execution_history

app = FastAPI(
    title="Autonomous AI Coding Agent",
    description="AI-powered code generation, execution, and self-correction.",
    version="1.0.0",
)


class CodeRequest(BaseModel):
    requirement: str = Field(
        min_length=1,
        description="Natural-language coding requirement.",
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


@app.get("/history")
def get_history():
    try:
        history = get_execution_history()

        return {
            "total": len(history),
            "executions": history,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve execution history.",
        ) from exc