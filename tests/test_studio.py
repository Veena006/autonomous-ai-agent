"""Run with pytest. Model and sandbox calls are mocked unless explicitly enabled."""
import json
import os
from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import studio
from sandbox.project_runner import ProjectExecutionResult

SOURCE = {"path": "calc.py", "content": "def add(a,b): return a+b"}
BODY = {"files": [SOURCE], "goal": "Add two numbers", "focus": "calc.py"}


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(studio.router)
    app.dependency_overrides[studio.get_current_user] = lambda: {"id": "tester"}
    return TestClient(app)


@pytest.fixture
def model(monkeypatch):
    llm = Mock()
    monkeypatch.setattr(studio, "get_llm", lambda: llm)
    return llm.generate


def test_requires_login():
    app = FastAPI()
    app.include_router(studio.router)
    for operation in ("test", "draft"):
        assert TestClient(app).post("/studio/" + operation, json=BODY).status_code == 401


@pytest.mark.parametrize("path", ["../secret.py", "/tmp/a.py", ".env", "credentials.json",
                                  "pkg/.git/x.py", "a\\file.py", "a//file.py"])
def test_reject_paths(client, model, path):
    r = client.post("/studio/test", json={"files": [dict(SOURCE, path=path)]})
    assert r.status_code == 422
    model.assert_not_called()


def test_no_side_effects_on_draft(client, model):
    page = {"path": "signup.html", "content": "<form><input type=email required></form>"}
    model.return_value = json.dumps({"summary": "New signup", "changes": [page]})
    r = client.post("/studio/draft", json=BODY)
    assert r.json()["changes"] == [page]
    assert BODY["files"] == [SOURCE]
    assert "Add two numbers" in model.call_args.args[0]


def test_duplicate_proposal(client, model):
    model.return_value = json.dumps({"summary": "Duplicate", "changes": [SOURCE, SOURCE]})
    assert client.post("/studio/draft", json=BODY).status_code == 422


def test_no_overwrite_of_partial_file(client, model):
    model.return_value = json.dumps({"summary": "Shortened", "changes": [SOURCE]})
    r = client.post("/studio/draft", json=dict(BODY, files=[dict(SOURCE, content="x"*31000)]))
    assert r.status_code == 422


def test_web_checks_are_declarative(client, model):
    model.return_value = json.dumps({"cases": [
        dict(name="Missing email", selector="input", check="invalid", value="")
    ]})
    body = {"files": [dict(path="index.html", content="<input required>")], "focus": "index.html"}
    assert client.post("/studio/test", json=body).json()["kind"] == "html"


def test_no_assert_no_execution(client, model, monkeypatch):
    runner = Mock()
    monkeypatch.setattr(studio, "execute_project", runner)
    model.return_value = json.dumps({"cases": [{"name": "Fake", "code": "print('passed')"}]})
    assert client.post("/studio/test", json=BODY).status_code == 502
    runner.assert_not_called()


def test_incomplete_timeout_and_cleanup(client, model, monkeypatch):
    paths = []
    def run(folder, command, **kwargs):
        paths.append(folder)
        assert (folder / "calc.py").read_text() == SOURCE["content"]
        assert command[:2] == ["python", "-c"]
        assert kwargs["timeout"] <= 10
        if len(paths) == 1:
            return ProjectExecutionResult(True, "", "", 0)
        return ProjectExecutionResult(False, "", "timeout", None, True)
    monkeypatch.setattr(studio, "execute_project", run)
    model.return_value = json.dumps({"cases": [
        {"name": "Exit", "code": "quit()\nassert 1==2"},
        {"name": "Timeout", "code": "assert 2==2"}
    ]})
    cases = client.post("/studio/test", json=BODY).json()["cases"]
    assert [c["status"] for c in cases] == ["incomplete", "timeout"]
    assert all(not path.exists() for path in paths)


@pytest.mark.skipif(os.getenv("RUN_STUDIO_SANDBOX") != "yes", reason="Requires configured sandbox")
def test_real_sandbox(client, model):
    model.return_value = json.dumps({"cases": [
        {"name": "Sum", "code": "from calc import add\nassert add(1,2)==3"},
        {"name": "Fail", "code": "from calc import add\nassert add(0,0)==1"},
    ]})
    cases = client.post("/studio/test", json=BODY).json()["cases"]
    assert [c["status"] for c in cases] == ["passed", "failed"]
    assert "AssertionError" in cases[1]["detail"]


def test_uploaded_template_omitted_and_windows_newlines_normalized():
    payload = studio.Snapshot.model_validate({
        "focus": ".env.example",
        "files": [
            {"path": ".env.example", "content": "EXAMPLE=placeholder"},
            {"path": "app.py", "content": "x=1\r\n" * 6100},
        ],
    })
    assert payload.focus == ""
    assert len(payload.files) == 1
    assert "placeholder" not in payload.context()
    assert not json.loads(payload.context())["files"]["app.py"]["partial"]
    with pytest.raises(studio.ValidationError):
        studio.Source(path=".env.example", content="changed")
