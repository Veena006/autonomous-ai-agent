from agent.bug_finder import find_project_bugs


def test_bug_finder_rejects_invalid_ai_findings(tmp_path, monkeypatch):
    project = tmp_path / "sample_project"
    project.mkdir()

    (project / "app.py").write_text(
        "def send_answer():\n"
        "    result = 10\n"
        "    return result\n",
        encoding="utf-8",
    )

    fake_findings = [
        {
            "file": "missing.py",
            "line": 1,
            "severity": "error",
            "message": "Syntax error detected.",
        },
        {
            "file": "app.py",
            "line": 100,
            "severity": "error",
            "message": "Syntax error detected.",
        },
        {
            "file": "app.py",
            "line": 1,
            "severity": "error",
            "message": "Function definition is truncated and has invalid syntax.",
        },
        {
            "file": "app.py",
            "line": 2,
            "severity": "warning",
            "message": "Potential logical issue: result may be incorrect.",
        },
    ]

    monkeypatch.setattr(
        "agent.bug_finder._ai_findings",
        lambda analysis, instruction: (fake_findings, None),
    )

    result = find_project_bugs(
        str(project),
        include_ai=True,
    )

    ai_messages = [
        finding["message"]
        for finding in result["findings"]
        if finding["source"] == "ai"
    ]

    assert len(ai_messages) == 1
    assert "Potential logical issue" in ai_messages[0]