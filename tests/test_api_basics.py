from fastapi.testclient import TestClient

from backend.main import app

EXISTING_ROUTES = {
    ("GET", "/"),
    ("GET", "/health"),
    ("POST", "/generate"),
    ("POST", "/project/repair"),
    ("POST", "/project/repair/{proposal_id}/approve"),
    ("GET", "/history"),
}


def test_all_existing_routes_still_registered():
    registered = {
        (method, route.path)
        for route in app.routes
        for method in getattr(route, "methods", set())
    }
    assert EXISTING_ROUTES <= registered


def test_health(db_path):
    with TestClient(app) as client:
        assert client.get("/health").json() == {"status": "healthy"}


def test_history_works_on_a_brand_new_database(db_path):
    # Before the startup fix this returned 500 ("no such table: executions").
    with TestClient(app) as client:
        response = client.get("/history")
    assert response.status_code == 200
    assert response.json() == {"total": 0, "executions": []}


def test_cors_allows_the_vite_dev_origin(db_path):
    with TestClient(app) as client:
        ok = client.options(
            "/health",
            headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
        )
        other = client.options(
            "/health",
            headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "GET"},
        )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in other.headers
