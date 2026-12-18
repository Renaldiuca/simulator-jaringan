"""Backend Simulator Jaringan (FastAPI + MongoDB)."""
import os, secrets, hashlib
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "simulator_jaringan")

app = FastAPI(title="Simulator Jaringan API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
_db = AsyncIOMotorClient(MONGO_URL)[DB_NAME]


def get_db():
    return _db


class Akun(BaseModel):
    email: str
    password: str = Field(min_length=6)


class Proyek(BaseModel):
    nama: str = Field(min_length=1)
    data: dict = {}


def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(8)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${h}"


def cek_pw(pw, tersimpan):
    return secrets.compare_digest(hash_pw(pw, tersimpan.split("$")[0]), tersimpan)


async def pengguna(authorization: str = Header(default=""), db=Depends(get_db)):
    token = authorization.removeprefix("Bearer ").strip()
    sesi = await db.sessions.find_one({"token": token}) if token else None
    if not sesi:
        raise HTTPException(401, "Belum login")
    return sesi["user_id"]


async def buat_token(db, user_id):
    token = secrets.token_hex(24)
    await db.sessions.insert_one({"token": token, "user_id": user_id})
    return {"token": token}


def keluaran(p):
    return {"id": str(p["_id"]), "nama": p["nama"], "data": p["data"], "diubah": p["diubah"]}


def oid(pid):
    try:
        return ObjectId(pid)
    except Exception:
        raise HTTPException(404, "Proyek tidak ditemukan")


@app.post("/api/auth/register")
async def register(a: Akun, db=Depends(get_db)):
    email = a.email.strip().lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email sudah terdaftar")
    r = await db.users.insert_one({"email": email, "password": hash_pw(a.password)})
    return await buat_token(db, str(r.inserted_id))


@app.post("/api/auth/login")
async def login(a: Akun, db=Depends(get_db)):
    u = await db.users.find_one({"email": a.email.strip().lower()})
    if not u or not cek_pw(a.password, u["password"]):
        raise HTTPException(401, "Email atau password salah")
    return await buat_token(db, str(u["_id"]))


@app.post("/api/projects")
async def buat_proyek(p: Proyek, uid=Depends(pengguna), db=Depends(get_db)):
    doc = {"user_id": uid, "nama": p.nama, "data": p.data, "diubah": datetime.now(timezone.utc).isoformat()}
    r = await db.projects.insert_one(doc)
    doc["_id"] = r.inserted_id
    return keluaran(doc)


@app.get("/api/projects")
async def daftar_proyek(uid=Depends(pengguna), db=Depends(get_db)):
    return [keluaran(p) async for p in db.projects.find({"user_id": uid})]


@app.get("/api/projects/{pid}")
async def ambil_proyek(pid: str, uid=Depends(pengguna), db=Depends(get_db)):
    p = await db.projects.find_one({"_id": oid(pid), "user_id": uid})
    if not p:
        raise HTTPException(404, "Proyek tidak ditemukan")
    return keluaran(p)


@app.put("/api/projects/{pid}")
async def ubah_proyek(pid: str, p: Proyek, uid=Depends(pengguna), db=Depends(get_db)):
    baru = {"nama": p.nama, "data": p.data, "diubah": datetime.now(timezone.utc).isoformat()}
    r = await db.projects.update_one({"_id": oid(pid), "user_id": uid}, {"$set": baru})
    if r.matched_count == 0:
        raise HTTPException(404, "Proyek tidak ditemukan")
    return {"id": pid, **baru}


@app.delete("/api/projects/{pid}")
async def hapus_proyek(pid: str, uid=Depends(pengguna), db=Depends(get_db)):
    r = await db.projects.delete_one({"_id": oid(pid), "user_id": uid})
    if r.deleted_count == 0:
        raise HTTPException(404, "Proyek tidak ditemukan")
    return {"dihapus": True}
