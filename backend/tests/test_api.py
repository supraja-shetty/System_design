from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_project_create_and_list():
    response = client.post("/api/projects", json={"name": "Pytest Project", "description": "Test"})
    assert response.status_code == 201
    assert response.json()["name"] == "Pytest Project"
    listing = client.get("/api/projects")
    assert listing.status_code == 200
    assert any(p["name"] == "Pytest Project" for p in listing.json())
