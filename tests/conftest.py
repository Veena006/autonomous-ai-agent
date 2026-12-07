"""Shared fixtures: every test gets its own throw-away SQLite file."""

import pytest

from config.settings import get_settings


@pytest.fixture
def db_path(tmp_path, monkeypatch):
    path = tmp_path / "agent.db"
    monkeypatch.setenv("DATABASE_PATH", str(path))
    get_settings.cache_clear()
    yield path
    get_settings.cache_clear()
