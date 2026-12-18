"""Tests for mission tasks, SSE progress, project listing, and proposal rejection."""

import io
import time
import zipfile

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from config.settings import get_settings


@pytest.fixture
def client(db_path, tmp_path, monkeypatch):
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    monkeypatch.setenv("EXTERNAL_LLM_API_KEY", "")
    get_settings.cache_clear()
    with TestClient(app) as c:
        yield c
    get_settings.cache_clear()


def _make_sample_zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("demo/main.py", "def add(a, b):\n    return a + b\n\nprint(add(2, 3))\n")
        zf.writestr("demo/broken.py", "def oops()\n    pass\n")
    return buf.getvalue()


def test_project_list_and_file_preview(client):
    r = client.post(
        "/projects",
        files={"file": ("demo.zip", _make_sample_zip(), "application/zip")},
    )
    assert r.status_code == 201
    project_id = r.json()["project_id"]

    listed = client.get("/projects")
    assert listed.status_code == 200
    assert any(p["project_id"] == project_id for p in listed.json()["projects"])

    file_res = client.get(f"/projects/{project_id}/file", params={"path": "main.py"})
    assert file_res.status_code == 200
    assert "def add(a, b):" in file_res.json()["content"]

    traversal = client.get(f"/projects/{project_id}/file", params={"path": "../summary.json"})
    assert traversal.status_code == 400


def test_analyze_and_bugs_tasks_and_sse(client):
    up = client.post(
        "/projects",
        files={"file": ("demo.zip", _make_sample_zip(), "application/zip")},
    )
    project_id = up.json()["project_id"]

    bugs = client.post(
        "/tasks",
        json={"project_id": project_id, "mission": "bugs", "instruction": "Check syntax"},
    )
    assert bugs.status_code == 202
    task_id = bugs.json()["task_id"]

    # Wait briefly for background thread to complete static checks
    for _ in range(40):
        detail = client.get(f"/tasks/{task_id}").json()
        if detail["status"] in ("completed", "failed"):
            break
        time.sleep(0.1)

    assert detail["status"] == "completed"
    findings = detail["result"]["findings"]
    assert any(f["file"] == "broken.py" and f["severity"] == "error" for f in findings)

    # SSE replay returns stored events + done event
    sse = client.get(f"/tasks/{task_id}/events")
    assert sse.status_code == 200
    assert "event: progress" in sse.text
    assert "event: done" in sse.text


def test_cors_allows_authorization_and_patch(client):
    res = client.options(
        "/auth/me",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )
    assert res.status_code == 200
    assert "authorization" in res.headers.get("access-control-allow-headers", "").lower()
    assert "PATCH" in res.headers.get("access-control-allow-methods", "")
