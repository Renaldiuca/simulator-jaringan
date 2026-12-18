"""Pengujian pytest: autentikasi dan CRUD proyek (memakai MongoDB tiruan)."""
import pytest
from fastapi.testclient import TestClient
from mongomock_motor import AsyncMongoMockClient
from main import app, get_db


@pytest.fixture()
def client():
    db = AsyncMongoMockClient()["uji"]
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def daftar(c, email="a@b.com"):
    r = c.post("/api/auth/register", json={"email": email, "password": "rahasia1"})
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_register_dan_duplikat(client):
    daftar(client)
    r = client.post("/api/auth/register", json={"email": "a@b.com", "password": "rahasia1"})
    assert r.status_code == 400


def test_login_benar_dan_salah(client):
    daftar(client)
    assert client.post("/api/auth/login", json={"email": "a@b.com", "password": "rahasia1"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "a@b.com", "password": "salahsalah"}).status_code == 401


def test_password_terlalu_pendek(client):
    r = client.post("/api/auth/register", json={"email": "x@y.com", "password": "123"})
    assert r.status_code == 422


def test_proyek_tanpa_login_ditolak(client):
    assert client.get("/api/projects").status_code == 401


def test_crud_proyek(client):
    h = daftar(client)
    p = client.post("/api/projects", json={"nama": "Lab 1", "data": {"devices": []}}, headers=h).json()
    assert client.get("/api/projects", headers=h).json()[0]["nama"] == "Lab 1"
    assert client.put(f"/api/projects/{p['id']}", json={"nama": "Lab 2"}, headers=h).status_code == 200
    assert client.get(f"/api/projects/{p['id']}", headers=h).json()["nama"] == "Lab 2"
    assert client.delete(f"/api/projects/{p['id']}", headers=h).status_code == 200
    assert client.get(f"/api/projects/{p['id']}", headers=h).status_code == 404


def test_proyek_milik_orang_lain(client):
    h1, h2 = daftar(client, "a@b.com"), daftar(client, "c@d.com")
    p = client.post("/api/projects", json={"nama": "Rahasia"}, headers=h1).json()
    assert client.get(f"/api/projects/{p['id']}", headers=h2).status_code == 404
