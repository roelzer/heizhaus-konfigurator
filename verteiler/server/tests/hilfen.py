"""Gemeinsame Test-Hilfen und Fixtures (von jedem Testmodul importiert): jede Test-App bekommt einen eigenen
Datenordner und eine steuerbare Uhr."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.konfig import Einstellungen
from app.main import erstelle_app

NEUES_PASSWORT = "Neues-Passwort-2026!"
#: Testwert für das Erst-Passwort der Demo-Nutzer (im Betrieb zufällig)
ERST_PASSWORT = "Test-Erstpasswort-0000"
ADMIN = "admin@verteiler.local"
KONSTRUKTION = "konstruktion@verteiler.local"
VERTRIEB = "vertrieb@verteiler.local"


class Uhr:
    """Feste, von Hand vorstellbare Zeit (kein echtes Datum in Tests)."""

    def __init__(self) -> None:
        self.jetzt = datetime(2026, 12, 1, 8, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.jetzt

    def vor(self, **kwargs: float) -> None:
        self.jetzt += timedelta(**kwargs)


@pytest.fixture
def uhr() -> Uhr:
    return Uhr()


@pytest.fixture
def einstellungen(tmp_path: Path) -> Einstellungen:
    return Einstellungen(daten_ordner=tmp_path / "daten", oberflaeche_ordner=tmp_path / "keine-oberflaeche",
                         erstes_passwort=ERST_PASSWORT)


@pytest.fixture
def app(einstellungen: Einstellungen, uhr: Uhr):
    a = erstelle_app(einstellungen, uhr=uhr)
    yield a
    a.state.engine.dispose()


def neuer_client(app) -> TestClient:
    return TestClient(app)


def anmelden(client: TestClient, email: str, passwort: str = ERST_PASSWORT):
    return client.post("/api/v1/auth/anmelden", json={"email": email, "passwort": passwort})


def csrf(client: TestClient) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("vk_csrf") or ""}


def angemeldet(app, email: str) -> TestClient:
    """Client, der angemeldet ist und das Erstpasswort bereits geändert hat."""
    c = neuer_client(app)
    r = anmelden(c, email)
    if r.status_code == 401:
        r = anmelden(c, email, NEUES_PASSWORT)
    assert r.status_code == 200, r.text
    if r.json()["muss_passwort_aendern"]:
        r = c.post("/api/v1/auth/passwort", json={"alt": ERST_PASSWORT, "neu": NEUES_PASSWORT}, headers=csrf(c))
        assert r.status_code == 200, r.text
    return c


@pytest.fixture
def admin(app) -> TestClient:
    return angemeldet(app, ADMIN)


@pytest.fixture
def konstruktion(app) -> TestClient:
    return angemeldet(app, KONSTRUKTION)


@pytest.fixture
def vertrieb(app) -> TestClient:
    return angemeldet(app, VERTRIEB)
