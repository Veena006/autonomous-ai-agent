"""Upload boundary checks, with no external model or sandbox calls."""
import asyncio
import io
import tarfile
import zipfile
from types import SimpleNamespace

import pytest
from fastapi import UploadFile

from backend import project_storage as storage
from sandbox.cloud import _archive


@pytest.fixture
def upload(monkeypatch, tmp_path):
    monkeypatch.setattr(storage, "get_settings", lambda: SimpleNamespace(projects_dir=tmp_path))
    monkeypatch.setattr(storage, "analyze_uploaded_project", lambda **kw: {})
    monkeypatch.setattr(storage, "create_project_record", lambda **kw: kw)

    def submit(entries=None, raw=None):
        data = io.BytesIO()
        if raw is None:
            with zipfile.ZipFile(data, "w", zipfile.ZIP_DEFLATED) as z:
                for name, size in entries:
                    z.writestr(name, b"a" * size)
        else:
            data.write(raw)
        data.seek(0)
        return asyncio.run(storage.store_uploaded_project(
            "tester", "demo", "", "", [UploadFile(data, filename="demo.zip")]))
    return submit


def test_exclusions_and_limits(upload):
    entries = [(f"src/{folder}/file.js", 1) for folder in
               ["Node_Modules", ".git", ".venv", "__pycache__", "dist", ".cache", "BUILD"]]
    result = upload(entries + [(".env", 12), (".env.example", 12), ("src/app.py", 1_000_000),
                               ("large.js", 1_000_001), ("../unsafe.py", 5)])
    assert [f["path"] for f in result["files"]] == [".env.example", "src/app.py"]
    assert any("large.js" in warning for warning in result["warnings"])


def test_file_count(upload):
    assert len(upload([(f"{i}.js", 1) for i in range(500)])["files"]) == 500
    with pytest.raises(ValueError, match="500 files"):
        upload([(f"{i}.js", 1) for i in range(501)])


def test_size_rejection(upload, tmp_path):
    with pytest.raises(ValueError, match="25 MB"):
        upload(raw=b"x" * 25_000_001)
    with pytest.raises(ValueError, match="50 MB"):
        upload([(f"{i}.txt", 1_000_000) for i in range(50)] + [("one.txt", 1)])
    assert not list((tmp_path / "tester").iterdir())


def test_large_sandbox_archive(tmp_path):
    for i in range(160):
        (tmp_path / f"{i}.txt").write_bytes(b"a" * 40_000)
    (tmp_path / "requirements.txt").write_bytes(b"requests")
    data, requirements = _archive(tmp_path, None)
    assert requirements == b"requests"
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        assert len(archive.getnames()) == 161
