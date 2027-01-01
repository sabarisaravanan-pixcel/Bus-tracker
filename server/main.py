"""KovaiGo. Same-origin API for a local prototype, with sample crew IDs."""

from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
from threading import Lock
from typing import Literal

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
COOKIE = "kg_session"
TTL = 8 * 60 * 60
# Both identities are fictional. Demo access conveys no transport system privileges.
EXAMPLES = [
    ("passenger", "ride@example.com", "", "KovaiRide95"),
    ("conductor", "C095", "D095", "TripDemo95"),
]
SCHEMA = [
    """CREATE TABLE IF NOT EXISTS accounts (
        account_id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('passenger','conductor')),
        identifier TEXT NOT NULL, driver TEXT NOT NULL DEFAULT '',
        salt TEXT NOT NULL, pw_hash TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0,
        UNIQUE(role,identifier))""",
    """CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(account_id),
        expires BIGINT NOT NULL)""",
    "CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)",
    """CREATE TABLE IF NOT EXISTS fleet_control (
        fleet TEXT PRIMARY KEY, revision INTEGER NOT NULL, trip TEXT, updated BIGINT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS fleet_relays (
        lease TEXT PRIMARY KEY, trip TEXT NOT NULL, seen BIGINT NOT NULL)""",
]


@contextmanager
def db():
    url = os.getenv("DATABASE_URL", "")
    if url:
        if not url.startswith(("postgresql://", "postgres://")):
            raise ValueError("Set DATABASE_URL to a PostgreSQL URL or leave it unset.")
        import psycopg

        conn = psycopg.connect(url)
    else:
        conn = sqlite3.connect(os.environ.get("KOVAI_DB", ROOT / "kovai.sqlite3"), timeout=10)
        conn.execute("PRAGMA foreign_keys=ON")
    try:

        def query(sql, args=()):
            return conn.execute(sql.replace("?", "%s") if url else sql, args)

        yield query
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def derive(password, salt):
    return hashlib.scrypt(
        password.encode(),
        salt=bytes.fromhex(salt),
        n=2**15,
        r=8,
        p=3,
        dklen=32,
        maxmem=64 * 1024**2,
    ).hex()


def create_user(q, role, identifier, driver, password, demo=0):
    salt = secrets.token_hex(16)
    uid = secrets.token_hex(16)
    hashed = derive(password, salt)
    res = q(
        """INSERT INTO accounts(account_id,role,identifier,driver,salt,pw_hash,demo)
               VALUES (?,?,?,?,?,?,?) ON CONFLICT(role,identifier) DO NOTHING""",
        (uid, role, identifier, driver, salt, hashed, demo),
    )
    return uid if res.rowcount else None


@asynccontextmanager
async def lifespan(app):
    with db() as q:
        for statement in SCHEMA:
            q(statement)
        for record in EXAMPLES:
            if not q(
                "SELECT 1 FROM accounts WHERE role=? AND identifier=?", record[:2]
            ).fetchone():
                create_user(q, *record, demo=1)
        q("DELETE FROM sessions WHERE expires<=?", (int(time.time()),))
    app.state.limits = {}
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)
limit_lock = Lock()


@app.exception_handler(RequestValidationError)
async def invalid_fields(request: Request, exc: RequestValidationError):
    # Validation error payloads can include the submitted password.
    return JSONResponse({"detail": "Invalid sign-in fields"}, 422)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method == "POST":
        if (
            request.headers.get("x-kovai-client") != "1"
            or request.headers.get("sec-fetch-site") == "cross-site"
        ):
            return JSONResponse({"detail": "Same-origin request required"}, 403)
        if request.url.path in ("/api/register", "/api/login"):
            key = request.client.host if request.client else "-"
            minute = int(time.monotonic() // 60)
            with limit_lock:
                buckets = app.state.limits
                if buckets.get("_minute") != minute:
                    buckets.clear()
                    buckets["_minute"] = minute
                if buckets.get(key, 0) >= 20:
                    return JSONResponse({"detail": "Slow down"}, 429)
                buckets[key] = buckets.get(key, 0) + 1
    res = await call_next(request)
    if request.url.path.startswith("/api/"):
        res.headers["Cache-Control"] = "no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["Referrer-Policy"] = "no-referrer"
    return res


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["passenger", "conductor"]
    email: str = Field(default="", max_length=254)
    driver: str = Field(default="", max_length=24)
    conductor: str = Field(default="", max_length=24)
    password: str = Field(min_length=1, max_length=128)

    def identity(self):
        if self.role == "passenger":
            email = self.email.strip().lower()
            if (
                self.driver
                or self.conductor
                or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
            ):
                raise HTTPException(422)
            return email, ""
        if self.email or not all(
            re.fullmatch("[A-Za-z0-9-]{1,24}", s.strip()) for s in (self.driver, self.conductor)
        ):
            raise HTTPException(422)
        return self.conductor.strip().upper(), self.driver.strip().upper()


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def profile(row):
    role, user, driver, sample = row
    result = {"role": role, "demo": bool(sample)}
    if role == "passenger":
        result.update(email=user)
    else:
        result.update(conductor=user, driver=driver)
    return result


def new_session(request, response, q, uid):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    q(
        "DELETE FROM sessions WHERE expires<=? OR digest=?",
        (now, digest(request.cookies.get(COOKIE, ""))),
    )
    q(
        "INSERT INTO sessions (digest,account_id,expires) VALUES (?,?,?)",
        (digest(token), uid, now + TTL),
    )
    response.set_cookie(
        COOKIE,
        token,
        max_age=TTL,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="strict",
        path="/api",
    )
    return profile(
        q("SELECT role,identifier,driver,demo FROM accounts WHERE account_id=?", (uid,)).fetchone()
    )


@app.post("/api/register")
def register(data: Login, request: Request, response: Response):
    if data.role != "passenger" or len(data.password) < 10 or not data.password.strip():
        raise HTTPException(422)
    user, driver = data.identity()
    with db() as q:
        uid = create_user(q, data.role, user, driver, data.password)
        if not uid:
            raise HTTPException(409)
        return new_session(request, response, q, uid)


@app.post("/api/login")
def login(data: Login, request: Request, response: Response):
    user, driver = data.identity()
    with db() as q:
        row = q(
            "SELECT account_id,salt,pw_hash,driver FROM accounts WHERE role=? AND identifier=?",
            (data.role, user),
        ).fetchone()
        candidate = derive(data.password, row[1] if row else "00" * 16)
        if not row or not secrets.compare_digest(candidate, row[2]) or row[3] != driver:
            raise HTTPException(401)
        return new_session(request, response, q, row[0])


@app.get("/api/session")
def session(request: Request):
    with db() as q:
        row = q(
            """SELECT a.role,a.identifier,a.driver,a.demo FROM accounts a
                   JOIN sessions s ON s.account_id=a.account_id WHERE digest=? AND expires>?""",
            (digest(request.cookies.get(COOKIE, "")), int(time.time())),
        ).fetchone()
        if not row:
            raise HTTPException(401)
        return profile(row)


@app.post("/api/logout")
def logout(request: Request, response: Response):
    with db() as q:
        q("DELETE FROM sessions WHERE digest=?", (digest(request.cookies.get(COOKIE, "")),))
    response.delete_cookie(COOKIE, path="/api")
    return {"ok": True}


# The local API uses one shared fleet. The hosted demo isolates each visitor.
NETWORK = json.loads((ROOT / "src/transit/network.json").read_text(encoding="utf-8"))
LINES = {line["no"] + suffix for line in NETWORK["lines"] for suffix in ("-R", "-F")}
TRIP_TTL = 6 * 3600_000


class Trip(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-zA-Z0-9-]{1,50}$")
    line: str
    vehicle: int = Field(ge=0, lt=len(NETWORK["vehicles"]))
    mode: Literal["run", "hold", "wait"]
    started: int = Field(ge=0)
    anchor: int = Field(ge=0)
    elapsed: float = Field(ge=0, le=86400)
    speed: Literal[1, 10, 30]
    slow: bool
    depart: int = Field(ge=0)
    lost: int = Field(ge=0)
    completed: int = Field(ge=0, lt=10000)


class SetTrip(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["control"]
    revision: int = Field(ge=0)
    trip: Trip | None


class Relay(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["relay"]
    id: str = Field(pattern=r"^[a-zA-Z0-9-]{1,50}$")
    lease: str = Field(pattern=r"^[a-zA-Z0-9-]{8,50}$")
    on: bool


def snapshot(q, now):
    row = q("SELECT revision,trip,updated FROM fleet_control WHERE fleet=?", ("demo",)).fetchone()
    trip = json.loads(row[1]) if row and row[1] and row[2] > now - TRIP_TTL else None
    relay = None
    if trip:
        relay = q(
            """SELECT CASE WHEN MAX(seen)>? THEN MAX(seen) ELSE -MAX(ABS(seen)) END
               FROM fleet_relays WHERE trip=?""", (now - 22000, trip["id"])
        ).fetchone()[0]
    return {"now": now, "revision": row[0] if row else 0, "trip": trip, "relay": relay or 0}


@app.get("/api/fleet")
def fleet(request: Request):
    session(request)
    with db() as q:
        return snapshot(q, int(time.time()*1000))


@app.post("/api/fleet")
def dispatch(data: SetTrip | Relay, request: Request):
    role = session(request)["role"]
    now = int(time.time()*1000)
    with db() as q:
        if not os.getenv("DATABASE_URL"):
            q("BEGIN IMMEDIATE")
        current = snapshot(q, now)
        prior = current["trip"]
        if isinstance(data, SetTrip):
            if role != "conductor":
                raise HTTPException(403)
            if data.revision != current["revision"]:
                return JSONResponse(current, 409)
            t = data.trip
            if t and (t.line not in LINES or not now-TRIP_TTL <= t.anchor <= now+15000
                      or max(t.started, t.lost)>t.anchor or t.depart>now+601000):
                raise HTTPException(422)
            updated = q(
                """INSERT INTO fleet_control(fleet,revision,trip,updated) VALUES(?,?,?,?)
                   ON CONFLICT(fleet) DO UPDATE SET revision=excluded.revision,
                   trip=excluded.trip,updated=excluded.updated WHERE fleet_control.revision=?""",
                ("demo", data.revision+1, t.model_dump_json() if t else None, now, data.revision)
            )
            if updated.rowcount != 1:
                return JSONResponse(snapshot(q, now), 409)
            if prior and (not t or prior["id"] != t.id):
                q("DELETE FROM fleet_relays WHERE trip=?", (prior["id"],))
        else:
            if role != "passenger":
                raise HTTPException(403)
            if not prior or prior["id"] != data.id:
                return JSONResponse(current, 409)
            if data.on:
                q("""INSERT INTO fleet_relays(lease,trip,seen) VALUES(?,?,?)
                    ON CONFLICT(lease) DO UPDATE SET trip=excluded.trip, seen=excluded.seen""",
                  (data.lease, data.id, now))
            else:
                q("UPDATE fleet_relays SET seen=? WHERE lease=? AND trip=?", (-now,data.lease,data.id))
        return snapshot(q, now)


ui = ROOT / "dist" / "api-app"
if (ui / "index.html").is_file():
    app.mount("/", StaticFiles(directory=ui, html=True), name="ui")
