"""Sign up, log in, character choice and session handling."""

import sqlite3

import pytest
from fastapi.testclient import TestClient

from backend import auth
from backend.main import app
from config.settings import get_settings


@pytest.fixture
def client(db_path, tmp_path, monkeypatch):
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    get_settings.cache_clear()
    auth.reset_rate_limits()
    with TestClient(app) as c:
        yield c
    get_settings.cache_clear()


SIGNUP = {"email": "Ada@Example.com", "password": "correct horse", "display_name": "Ada", "character": "girl"}


def signup(client, **over):
    return client.post("/auth/signup", json={**SIGNUP, **over})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_signup_returns_token_and_profile_with_character(client):
    r = signup(client)
    assert r.status_code == 201
    body = r.json()
    assert body["user"]["character"] == "girl"
    assert body["user"]["email"] == "ada@example.com"  # normalised to lower case
    assert body["user"]["display_name"] == "Ada"
    assert "password" not in str(body).lower().replace("password_hash", "")
    assert "password_hash" not in body["user"] and len(body["token"]) >= 40


def test_login_restores_the_chosen_character(client):
    signup(client, email="bo@example.com", character="boy", display_name="Bo")
    r = client.post("/auth/login", json={"email": "BO@example.com", "password": "correct horse"})
    assert r.status_code == 200
    assert r.json()["user"]["character"] == "boy"
    me = client.get("/auth/me", headers=bearer(r.json()["token"]))
    assert me.status_code == 200 and me.json()["character"] == "boy"


def test_duplicate_email_is_rejected_case_insensitively(client):
    assert signup(client).status_code == 201
    assert signup(client, email="ADA@example.com").status_code == 409


@pytest.mark.parametrize("over", [
    {"email": "not-an-email"}, {"password": "short"}, {"character": "robot"}, {"display_name": "   "}, {"display_name": ""},
])
def test_invalid_signup_is_rejected(client, over):
    assert signup(client, **over).status_code == 422


def test_wrong_password_and_unknown_email_give_the_same_generic_error(client):
    signup(client)
    wrong = client.post("/auth/login", json={"email": "ada@example.com", "password": "nope nope"})
    unknown = client.post("/auth/login", json={"email": "ghost@example.com", "password": "nope nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"detail": "Incorrect email or password."}


def test_me_requires_a_valid_token(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers=bearer("garbage")).status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Basic abc"}).status_code == 401


def test_logout_invalidates_the_session(client):
    token = signup(client).json()["token"]
    assert client.post("/auth/logout", headers=bearer(token)).status_code == 204
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_expired_sessions_are_rejected(client, db_path):
    token = signup(client).json()["token"]
    with sqlite3.connect(db_path) as con:
        con.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00+00:00'")
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_user_can_change_character_and_name(client):
    token = signup(client).json()["token"]
    r = client.patch("/auth/me", json={"character": "boy", "display_name": "Ada L."}, headers=bearer(token))
    assert r.status_code == 200 and r.json()["character"] == "boy" and r.json()["display_name"] == "Ada L."
    assert client.patch("/auth/me", json={"character": "dog"}, headers=bearer(token)).status_code == 422
    assert client.get("/auth/me", headers=bearer(token)).json()["character"] == "boy"


def test_password_and_token_are_never_stored_in_plain_text(client, db_path):
    token = signup(client).json()["token"]
    with sqlite3.connect(db_path) as con:
        stored_hash = con.execute("SELECT password_hash FROM users").fetchone()[0]
        stored_token = con.execute("SELECT token_hash FROM sessions").fetchone()[0]
    assert stored_hash.startswith("scrypt$") and "correct horse" not in stored_hash
    assert stored_token != token and token not in stored_token


def test_repeated_failures_lock_the_account_for_a_while(client):
    signup(client)
    for _ in range(auth.MAX_FAILURES):
        assert client.post("/auth/login", json={"email": "ada@example.com", "password": "wrong wrong"}).status_code == 401
    locked = client.post("/auth/login", json={"email": "ada@example.com", "password": "correct horse"})
    assert locked.status_code == 429


def test_a_successful_login_resets_the_failure_counter(client):
    signup(client)
    for _ in range(auth.MAX_FAILURES - 1):
        client.post("/auth/login", json={"email": "ada@example.com", "password": "wrong wrong"})
    assert client.post("/auth/login", json={"email": "ada@example.com", "password": "correct horse"}).status_code == 200
    assert client.post("/auth/login", json={"email": "ada@example.com", "password": "wrong wrong"}).status_code == 401


def test_existing_routes_still_work_without_logging_in(client):
    assert client.get("/health").json() == {"status": "healthy"}
    assert client.get("/history").status_code == 200
