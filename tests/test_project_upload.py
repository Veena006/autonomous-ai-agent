"""Secure ZIP upload: happy path and hostile archives."""

import io
import os
import stat
import zipfile

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from config.settings import get_settings


@pytest.fixture
def client(db_path, tmp_path, monkeypatch):
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    get_settings.cache_clear()
    with TestClient(app) as c:
        yield c
    get_settings.cache_clear()


def make_zip(entries, *, mutate=None) -> bytes:
    """entries: {name: bytes | str}. `mutate(info)` can tweak a ZipInfo."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, data in entries.items():
            info = zipfile.ZipInfo(name)
            info.compress_type = zipfile.ZIP_DEFLATED
            if mutate:
                mutate(info)
            zf.writestr(info, data)
    return buf.getvalue()


def upload(client, data: bytes, filename="project.zip"):
    return client.post("/projects", files={"file": (filename, data, "application/zip")})


PROJECT = {
    "MyProject/app.py": "print('hi')\n",
    "MyProject/requirements.txt": "flask==3.0.0\nrequests\n",
    "MyProject/README.md": "# demo\n",
    "MyProject/backend/util.py": "x = 1\n",
}


def test_happy_path_strips_wrapper_and_describes_project(client):
    r = upload(client, make_zip(PROJECT))
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "MyProject"
    assert body["project_id"].startswith("prj_")
    assert body["file_count"] == 4
    assert {"language": "Python", "files": 2} in body["languages"]
    assert body["dependency_files"] == ["requirements.txt"]
    assert body["packages"] == ["flask", "requests"]
    assert body["run_command_suggestions"] == [["python", "app.py"]]
    assert body["repair_supported"] is True
    paths = {e["path"] for e in body["tree"]}
    assert {"app.py", "backend", "backend/util.py"} <= paths
    assert "MyProject" not in paths


def test_macos_junk_is_ignored_and_wrapper_still_stripped(client):
    data = dict(PROJECT)
    data["__MACOSX/MyProject/._app.py"] = "junk"
    data["MyProject/.DS_Store"] = "junk"
    body = upload(client, make_zip(data)).json()
    assert body["file_count"] == 4 and body["name"] == "MyProject"


def test_get_and_delete(client):
    pid = upload(client, make_zip(PROJECT)).json()["project_id"]
    assert client.get(f"/projects/{pid}").json()["project_id"] == pid
    assert client.delete(f"/projects/{pid}").status_code == 204
    assert client.get(f"/projects/{pid}").status_code == 404
    assert client.get("/projects/not-a-real-id").status_code == 404
    assert client.get("/projects/prj_..%2F..%2Fetc").status_code == 404


@pytest.mark.parametrize(
    "name",
    ["../../evil.py", "a/../../evil.py", "/etc/evil.py", "C:/evil.py", "..\\..\\evil.py", "a\\..\\..\\evil.py"],
)
def test_path_traversal_and_absolute_paths_are_rejected(client, tmp_path, name):
    r = upload(client, make_zip({name: "boom", "ok.py": "x=1"}))
    assert r.status_code == 400
    assert not list(tmp_path.rglob("evil.py"))
    assert not (tmp_path / "evil.py").exists()


def test_symlink_entry_is_rejected(client):
    def as_symlink(info):
        info.external_attr = (stat.S_IFLNK | 0o777) << 16

    r = upload(client, make_zip({"link": "/etc/passwd", "a.py": "x"}, mutate=lambda i: as_symlink(i) if i.filename == "link" else None))
    assert r.status_code == 400 and "symbolic" in r.json()["detail"]


def set_encrypted_flag(data: bytes) -> bytes:
    """ZipFile resets flag bits on write, so patch the headers in the raw bytes."""
    raw = bytearray(data)
    for signature, offset in ((b"PK\x03\x04", 6), (b"PK\x01\x02", 8)):
        i = raw.find(signature)
        while i != -1:
            raw[i + offset] |= 0x01
            i = raw.find(signature, i + 1)
    return bytes(raw)


def test_encrypted_entries_are_rejected(client):
    r = upload(client, set_encrypted_flag(make_zip({"a.py": "x"})))
    assert r.status_code == 400 and "Encrypted" in r.json()["detail"]


def test_duplicate_names_including_case_only_are_rejected(client):
    assert upload(client, make_zip({"a/App.py": "1", "a/app.py": "2"})).status_code == 400


def test_file_and_folder_with_same_name_is_rejected(client):
    assert upload(client, make_zip({"a": "file", "a/b.py": "x"})).status_code == 400


def test_executable_bits_are_not_preserved(client, tmp_path):
    r = upload(client, make_zip({"run.sh": "echo hi"}, mutate=lambda i: setattr(i, "external_attr", (stat.S_IFREG | 0o4755) << 16)))
    assert r.status_code == 201
    for f in (tmp_path / "workspace").rglob("run.sh"):
        assert f.stat().st_mode & 0o7111 == 0


def test_too_many_entries_gives_413(client, monkeypatch):
    monkeypatch.setenv("UPLOAD_MAX_ENTRIES", "3")
    get_settings.cache_clear()
    assert upload(client, make_zip({f"f{i}.py": "x" for i in range(5)})).status_code == 413


def test_file_over_limit_gives_413(client):
    assert upload(client, make_zip({"big.txt": os.urandom(6 * 1024 * 1024)})).status_code == 413


def test_extreme_compression_ratio_is_treated_as_zip_bomb(client, monkeypatch):
    monkeypatch.setenv("UPLOAD_MAX_FILE_MB", "50")
    get_settings.cache_clear()
    r = upload(client, make_zip({"bomb.txt": b"\0" * (20 * 1024 * 1024)}))
    assert r.status_code == 400 and "zip bomb" in r.json()["detail"]


def test_total_extracted_size_limit_gives_413(client, monkeypatch):
    monkeypatch.setenv("UPLOAD_MAX_EXTRACTED_MB", "1")
    get_settings.cache_clear()
    r = upload(client, make_zip({f"f{i}.bin": os.urandom(400 * 1024) for i in range(4)}))
    assert r.status_code == 413


def test_archive_over_limit_is_stopped_while_streaming(client, monkeypatch, tmp_path):
    monkeypatch.setenv("UPLOAD_MAX_ARCHIVE_MB", "1")
    get_settings.cache_clear()
    assert upload(client, os.urandom(2 * 1024 * 1024)).status_code == 413
    assert not list((tmp_path / "workspace" / ".incoming").glob("*"))  # temp file removed


def test_too_deep_nesting_is_rejected(client):
    assert upload(client, make_zip({"/".join(["d"] * 25) + "/x.py": "x"})).status_code == 400


@pytest.mark.parametrize("data,name", [(b"not a zip at all", "p.zip"), (make_zip({"a.py": "x"}), "p.txt"), (b"", "p.zip")])
def test_invalid_uploads_are_rejected(client, data, name):
    assert upload(client, data, name).status_code == 400


def test_empty_zip_is_rejected(client):
    assert upload(client, make_zip({})).status_code == 400


def test_failed_upload_leaves_nothing_behind(client, tmp_path):
    upload(client, make_zip({"../evil.py": "x"}))
    leftovers = [p for p in (tmp_path / "workspace").iterdir() if p.name != ".incoming"]
    assert leftovers == []


def test_unsafe_requirements_produce_warnings(client):
    data = {"p/app.py": "x", "p/requirements.txt": "flask==3.0\n-e git+https://x/y.git#egg=y\n--index-url http://evil\nfoo @ https://x/f.whl\n"}
    warnings = upload(client, make_zip(data)).json()["warnings"]
    assert sum("requirements.txt line" in w for w in warnings) == 3


def test_non_python_project_warns_that_repair_is_unsupported(client):
    body = upload(client, make_zip({"site/index.html": "<p>hi</p>"})).json()
    assert body["repair_supported"] is False
    assert any("Python" in w for w in body["warnings"])
