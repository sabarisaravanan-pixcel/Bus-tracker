"""Tests use a fresh SQLite file or an explicitly designated disposable PostgreSQL DB."""

import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from server.main import COOKIE, app, db

PASSENGER = {"role": "passenger", "email": "ride@example.com", "password": "KovaiRide95"}
CREW = {"role": "conductor", "driver": "D095", "conductor": "C095", "password": "TripDemo95"}


class AuthTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(
            patch.dict(
                os.environ,
                {
                    "DATABASE_URL": os.environ.get("KOVAI_TEST_POSTGRES", ""),
                    "KOVAI_DB": folder.name + "/test.sqlite3",
                },
            )
        )
        self.client = self.enterContext(TestClient(app, base_url="https://test.local"))
        self.client.headers.update({"X-Kovai-Client": "1"})

    def test_fleet_between_crew_and_rider(self):
        import time
        import uuid

        c = self.client
        self.assertEqual(c.get("/api/fleet").status_code, 401)
        c.post("/api/login", json=CREW)
        now = int(time.time() * 1000)
        trip = dict(id=uuid.uuid4().hex, line="95-F", vehicle=0, mode="run",
                    started=now, anchor=now, elapsed=0, speed=1, slow=False,
                    depart=0, lost=0, completed=0)
        rev = c.get("/api/fleet").json()["revision"]
        command = dict(kind="control", revision=rev, trip=trip)
        self.assertEqual(c.post("/api/fleet",json=command).status_code, 200)
        self.assertEqual(c.post("/api/fleet",json=command).status_code, 409)
        relay = dict(kind="relay", id=trip["id"], lease=uuid.uuid4().hex, on=True)
        self.assertEqual(c.post("/api/fleet",json=relay).status_code, 403)
        c.post("/api/login", json=PASSENGER)
        self.assertEqual(c.get("/api/fleet").json()["trip"], trip)
        self.assertEqual(c.post("/api/fleet",json=command).status_code, 403)
        self.assertGreater(c.post("/api/fleet",json=relay).json()["relay"], 0)
        self.assertLess(c.post("/api/fleet",json=relay | {"on": False}).json()["relay"], 0)
        c.post("/api/login", json=CREW)
        self.assertEqual(c.post("/api/fleet",json=command | {"revision":rev+1,"trip":None}).status_code, 200)
        self.assertIsNone(c.get("/api/fleet").json()["trip"])

    def test_login_logout(self):
        c = self.client
        self.assertEqual(c.get("/api/session").status_code, 401)
        self.assertEqual(c.post("/api/login", json=PASSENGER).status_code, 200)
        token = c.cookies.get(COOKIE)
        self.assertTrue(token)
        self.assertEqual(
            c.get("/api/session").json(),
            {"role": "passenger", "email": "ride@example.com", "demo": True},
        )
        c.post("/api/logout", json={})
        self.assertEqual(
            c.get("/api/session", headers={"Cookie": COOKIE + "=" + token}).status_code, 401
        )

    def test_crew(self):
        c = self.client
        for change in [{"driver": "D001"}, {"conductor": "C001"}, {"password": "incorrect"}]:
            self.assertEqual(c.post("/api/login", json=CREW | change).status_code, 401)
        self.assertEqual(c.post("/api/register", json=CREW).status_code, 422)
        self.assertEqual(
            c.post("/api/login", json=CREW).json(),
            {"role": "conductor", "driver": "D095", "conductor": "C095", "demo": True},
        )

    def test_registration(self):
        c = self.client
        import uuid

        reg = {
            "role": "passenger",
            "email": f"{uuid.uuid4()}@example.org",
            "password": "demo-unique-test",
        }
        self.assertEqual(c.post("/api/register", json=reg | {"password": "123"}).status_code, 422)
        self.assertFalse(c.post("/api/register", json=reg).json()["demo"])
        self.assertEqual(c.post("/api/register", json=reg).status_code, 409)
        self.assertEqual(c.post("/api/logout", json={}).status_code, 200)
        self.assertEqual(
            c.post("/api/login", json=reg | {"email": reg["email"].upper()}).status_code, 200
        )
        with db() as q:
            self.assertNotEqual(
                q("SELECT pw_hash FROM accounts WHERE identifier=?", (reg["email"],)).fetchone()[
                    0
                ],
                reg["password"],
            )

    def test_cross_site_and_limit(self):
        self.assertEqual(
            self.client.post(
                "/api/login", json=CREW, headers={"Sec-Fetch-Site": "cross-site"}
            ).status_code,
            403,
        )
        for _ in range(20):
            self.assertEqual(self.client.post("/api/login", json={}).status_code, 422)
        self.assertEqual(self.client.post("/api/login", json={}).status_code, 429)

    def test_malformed_request_does_not_reflect_password(self):
        marker = "private-field" * 12
        response = self.client.post("/api/login", json=PASSENGER | {"password": marker})
        self.assertEqual(response.status_code, 422)
        self.assertNotIn(marker, response.text)

    def test_expiry(self):
        c = self.client
        c.post("/api/login", json=CREW)
        with db() as q:
            q("UPDATE sessions SET expires=0")
        self.assertEqual(c.get("/api/session").status_code, 401)
