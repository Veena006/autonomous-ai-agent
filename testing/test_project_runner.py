"""Tests for safely copying existing projects."""

import tempfile
from pathlib import Path

from sandbox.project_runner import create_project_copy
from sandbox.project_runner import cleanup_project_copy

def test_create_project_copy():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "sample_project"
        source.mkdir()

        (source / "app.py").write_text(
            "print('Hello')",
            encoding="utf-8",
        )

        (source / ".env").write_text(
            "API_KEY=secret",
            encoding="utf-8",
        )

        (source / ".git").mkdir()
        (source / ".venv").mkdir()
        (source / ".agent_backups").mkdir()

        project_copy = create_project_copy(str(source))

        assert project_copy.exists()
        assert (project_copy / "app.py").exists()
        assert not (project_copy / ".git").exists()
        assert not (project_copy / ".venv").exists()
        assert not (project_copy / ".agent_backups").exists()

        print("Project copy created successfully.")
        print("Ignored folders were excluded.")
        print("Copied project:", project_copy)


def test_env_file_is_excluded():
    import tempfile
    from pathlib import Path

    from sandbox.project_runner import create_project_copy

    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "sample"
        source.mkdir()

        # Secret files that must never enter the execution copy
        secret_files = [
            ".env",
            ".env.local",
            ".env.production",
            "private.pem",
            "private.key",
            "certificate.p12",
            "certificate.pfx",
            "database.secret",
            "credentials.json",
            "service-account.json",
        ]

        for filename in secret_files:
            (source / filename).write_text(
                "SECRET_DATA",
                encoding="utf-8",
            )

        # Normal project file should be copied
        (source / "app.py").write_text(
            "print('Hello')",
            encoding="utf-8",
        )

        copied = create_project_copy(str(source))

        # Verify every secret file is excluded
        for filename in secret_files:
            assert not (copied / filename).exists(), (
                f"Security failure: {filename} was copied!"
            )

        assert (copied / "app.py").exists()

        print("All secret files successfully excluded!")
        print("Normal project files successfully copied!")

def test_cleanup_project_copy():
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "sample_project"
        source.mkdir()

        (source / "app.py").write_text(
            "print('Hello')",
            encoding="utf-8",
        )

        copied = create_project_copy(str(source))
        temporary_directory = copied.parent

        assert copied.exists()

        cleanup_project_copy(copied)

        assert not temporary_directory.exists()

        print("Temporary project cleanup test passed!")



def test_symlink_is_rejected(tmp_path):
    import os
    import pytest

    from sandbox.project_runner import create_project_copy

    project = tmp_path / "project"
    project.mkdir()

    target = project / "original.txt"
    target.write_text("safe file")

    link = project / "linked.txt"

    try:
        os.symlink(target, link)
    except (OSError, NotImplementedError):
        pytest.skip("Symlinks are not supported on this system")

    with pytest.raises(ValueError, match="symlink"):
        create_project_copy(str(project))


if __name__ == "__main__":
    test_create_project_copy()
    test_env_file_is_excluded()
    test_cleanup_project_copy()
