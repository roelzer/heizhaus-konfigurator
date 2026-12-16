"""Betrieb: Oberfläche ausliefern, Sicherheits-Kopfzeilen, Einstellungen aus der Umgebung."""
from __future__ import annotations

from dataclasses import replace
from pathlib import Path

import pytest
from hilfen import admin, app, einstellungen, konstruktion, neuer_client, uhr, vertrieb

from app.konfig import Einstellungen, Startfehler
from app.main import erstelle_app


def test_oberflaeche_wird_ausgeliefert(einstellungen, tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>Verteiler</title>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    c = neuer_client(erstelle_app(replace(einstellungen, oberflaeche_ordner=dist)))
    r = c.get("/")
    assert r.status_code == 200
    assert "<title>Verteiler</title>" in r.text
    assert c.get("/assets/app.js").text == "console.log(1)"
    assert c.get("/../konfig.py").status_code == 404
    r = c.get("/api/v1/gibt-es-nicht")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")


def test_ohne_gebaute_oberflaeche_404(app):
    assert neuer_client(app).get("/").status_code == 404


def test_sicherheits_kopfzeilen(app):
    r = neuer_client(app).get("/api/v1/auth/ich")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert r.headers["cache-control"] == "no-store"


def test_einstellungen_aus_umgebung(monkeypatch, tmp_path):
    monkeypatch.setenv("VERTEILER_UMGEBUNG", "produktion")
    monkeypatch.setenv("VERTEILER_GEHEIMNIS", "a" * 40)
    monkeypatch.setenv("VERTEILER_DATENBANK_URL", "sqlite:///" + str(tmp_path / "x.db"))
    monkeypatch.setenv("VERTEILER_ODA_KONVERTER", "/opt/oda/ODAFileConverter")
    monkeypatch.setenv("VERTEILER_DATEN_ORDNER", str(tmp_path))
    e = Einstellungen.aus_umgebung()
    assert (e.umgebung, e.geheimnis, e.oda_konverter) == ("produktion", "a" * 40, "/opt/oda/ODAFileConverter")
    assert e.db_url == "sqlite:///" + str(tmp_path / "x.db")
    assert e.daten_ordner == Path(tmp_path)


def test_standard_ist_sqlite_im_datenordner(tmp_path):
    e = Einstellungen(daten_ordner=tmp_path)
    assert e.db_url == f"sqlite:///{tmp_path / 'verteiler.db'}"
    erstelle_app(e)
    assert (tmp_path / "verteiler.db").is_file()


def test_unbekannte_umgebung_startet_nicht(tmp_path):
    with pytest.raises(Startfehler, match="VERTEILER_UMGEBUNG"):
        erstelle_app(Einstellungen(umgebung="test", daten_ordner=tmp_path))


def test_produktion_ohne_api_doku(tmp_path):
    e = Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="g" * 32,
                      admin_email="chef@firma.example", admin_passwort="Start-Passwort-2026")
    c = neuer_client(erstelle_app(e))
    assert c.get("/docs").status_code == 404
    assert c.get("/openapi.json").status_code == 404
