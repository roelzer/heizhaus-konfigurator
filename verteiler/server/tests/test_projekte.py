"""Projekte, optimistische Sperre (409) und Versionsstände."""
from __future__ import annotations

from datetime import UTC, datetime

import pytest
from hilfen import admin, app, csrf, einstellungen, konstruktion, uhr, vertrieb

from app.modelle import Projekt

API = "/api/v1"
VERTEILER = {"name": "V1", "sammler": {"profil": "rund"}, "abgaenge": [{"id": "a1"}]}


def neu(c, **felder):
    daten = {"name": "Heizhaus Nord", "verteiler": VERTEILER} | felder
    r = c.post(f"{API}/projekte", json=daten, headers=csrf(c))
    assert r.status_code == 201, r.text
    return r.json()


def test_anlegen_liefert_projekt_mit_version_1(konstruktion):
    p = neu(konstruktion, kunde="Stadtwerke", ort="Ulm", notiz="Eilt")
    assert p["version"] == 1
    assert p["verteiler"] == VERTEILER
    assert (p["name"], p["kunde"], p["ort"], p["notiz"]) == ("Heizhaus Nord", "Stadtwerke", "Ulm", "Eilt")
    assert p["geaendert_von"] == "Konstruktion (Demo)"
    assert p["geaendert_am"] == "2026-12-01T08:00:00Z"
    assert set(p) == {"id", "name", "kunde", "ort", "notiz", "verteiler", "version", "geaendert_am", "geaendert_von"}


def test_anlegen_ohne_optionale_felder(konstruktion):
    p = neu(konstruktion)
    assert (p["kunde"], p["ort"], p["notiz"]) == ("", "", "")


@pytest.mark.parametrize("daten", [
    {"name": "", "verteiler": {}},
    {"name": "   ", "verteiler": {}},
    {"name": "P", "verteiler": [1, 2]},
    {"name": "P", "verteiler": "text"},
    {"name": "P"},
    {"name": "x" * 201, "verteiler": {}},
])
def test_anlegen_ungueltig_422(konstruktion, daten):
    r = konstruktion.post(f"{API}/projekte", json=daten, headers=csrf(konstruktion))
    assert r.status_code == 422


def test_liste_ohne_verteiler_und_suche(konstruktion, vertrieb):
    neu(konstruktion, name="Heizhaus Nord", kunde="Stadtwerke Ulm")
    neu(konstruktion, name="Schule Süd", ort="Biberach")
    liste = vertrieb.get(f"{API}/projekte").json()
    assert len(liste) == 2
    assert all("verteiler" not in p for p in liste)
    assert [p["name"] for p in vertrieb.get(f"{API}/projekte", params={"suche": "ulm"}).json()] == ["Heizhaus Nord"]
    assert [p["name"] for p in vertrieb.get(f"{API}/projekte", params={"suche": "BIBER"}).json()] == ["Schule Süd"]
    assert vertrieb.get(f"{API}/projekte", params={"suche": "%"}).json() == []
    assert vertrieb.get(f"{API}/projekte", params={"suche": "_"}).json() == []


def test_liste_hoechstens_500(app, konstruktion):
    with app.state.sitzungsfabrik() as db:
        for i in range(501):
            db.add(Projekt(name=f"P{i}", verteiler={}, version=1, geaendert_am=datetime(2026, 1, 1, tzinfo=UTC)))
        db.commit()
    assert len(konstruktion.get(f"{API}/projekte").json()) == 500


def test_lesen_und_404(konstruktion, vertrieb):
    p = neu(konstruktion)
    assert vertrieb.get(f"{API}/projekte/{p['id']}").json()["verteiler"] == VERTEILER
    r = vertrieb.get(f"{API}/projekte/999999")
    assert r.status_code == 404
    assert r.json() == {"detail": "Projekt nicht gefunden."}


def aendern(c, p, **felder):
    daten = {"name": p["name"], "kunde": p["kunde"], "ort": p["ort"], "notiz": p["notiz"],
             "verteiler": p["verteiler"], "version": p["version"]} | felder
    return c.put(f"{API}/projekte/{p['id']}", json=daten, headers=csrf(c))


def test_aendern_erhoeht_version_und_merkt_bearbeiter(konstruktion, admin, uhr):
    p = neu(konstruktion)
    uhr.vor(hours=1)
    r = aendern(admin, p, verteiler={"name": "V2"}, notiz="neu")
    assert r.status_code == 200
    q = r.json()
    assert q["version"] == 2
    assert q["verteiler"] == {"name": "V2"}
    assert q["geaendert_von"] == "Administrator"
    assert q["geaendert_am"] == "2026-12-01T09:00:00Z"


def test_veraltete_version_ist_409_mit_name(konstruktion, admin):
    p = neu(konstruktion)
    assert aendern(admin, p, notiz="Admin war schneller").status_code == 200
    r = aendern(konstruktion, p, notiz="mein Stand")
    assert r.status_code == 409
    assert r.json() == {"detail": "Inzwischen von Administrator geändert."}
    aktuell = konstruktion.get(f"{API}/projekte/{p['id']}").json()
    assert aktuell["notiz"] == "Admin war schneller"
    assert aktuell["version"] == 2


def test_zukuenftige_version_ist_auch_409(konstruktion):
    p = neu(konstruktion)
    assert aendern(konstruktion, p, version=5).status_code == 409


def test_aendern_ohne_version_422(konstruktion):
    p = neu(konstruktion)
    daten = {"name": "X", "kunde": "", "ort": "", "notiz": "", "verteiler": {}}
    assert konstruktion.put(f"{API}/projekte/{p['id']}", json=daten, headers=csrf(konstruktion)).status_code == 422


def test_aendern_unbekanntes_projekt_404(konstruktion):
    p = {"id": 4242, "name": "X", "kunde": "", "ort": "", "notiz": "", "verteiler": {}, "version": 1}
    assert aendern(konstruktion, p).status_code == 404


def test_loeschen(admin, konstruktion):
    p = neu(konstruktion)
    assert admin.delete(f"{API}/projekte/{p['id']}", headers=csrf(admin)).status_code == 204
    assert admin.get(f"{API}/projekte/{p['id']}").status_code == 404
    assert admin.delete(f"{API}/projekte/{p['id']}", headers=csrf(admin)).status_code == 404


# --- Versionsstände ---

def test_staende_sichern_und_lesen(konstruktion, vertrieb, admin, uhr):
    p = neu(konstruktion)
    r = konstruktion.post(f"{API}/projekte/{p['id']}/staende", json={"titel": "Angebot"}, headers=csrf(konstruktion))
    assert r.status_code == 201
    s1 = r.json()
    assert (s1["nummer"], s1["titel"], s1["erstellt_von"]) == (1, "Angebot", "Konstruktion (Demo)")
    assert s1["erstellt_am"] == "2026-12-01T08:00:00Z"
    aendern(konstruktion, p, verteiler={"name": "geändert"})
    s2 = admin.post(f"{API}/projekte/{p['id']}/staende", json={"titel": "Ausführung"}, headers=csrf(admin)).json()
    assert s2["nummer"] == 2
    liste = vertrieb.get(f"{API}/projekte/{p['id']}/staende").json()
    assert [(s["nummer"], s["titel"]) for s in liste] == [(1, "Angebot"), (2, "Ausführung")]
    assert all("verteiler" not in s for s in liste)
    assert set(liste[0]) == {"id", "nummer", "titel", "erstellt_am", "erstellt_von"}
    voll = vertrieb.get(f"{API}/projekte/{p['id']}/staende/{s1['id']}").json()
    assert voll["verteiler"] == VERTEILER
    assert vertrieb.get(f"{API}/projekte/{p['id']}/staende/{s2['id']}").json()["verteiler"] == {"name": "geändert"}


def test_stand_eines_anderen_projekts_ist_404(konstruktion):
    a, b = neu(konstruktion), neu(konstruktion)
    s = konstruktion.post(f"{API}/projekte/{a['id']}/staende", json={"titel": "A"}, headers=csrf(konstruktion)).json()
    assert konstruktion.get(f"{API}/projekte/{b['id']}/staende/{s['id']}").status_code == 404


def test_stand_ohne_titel_422_und_projekt_fehlt_404(konstruktion):
    p = neu(konstruktion)
    assert konstruktion.post(f"{API}/projekte/{p['id']}/staende", json={"titel": ""},
                             headers=csrf(konstruktion)).status_code == 422
    assert konstruktion.post(f"{API}/projekte/777/staende", json={"titel": "x"},
                             headers=csrf(konstruktion)).status_code == 404
    assert konstruktion.get(f"{API}/projekte/777/staende").status_code == 404


def test_loeschen_entfernt_staende(admin, konstruktion, app):
    p = neu(konstruktion)
    konstruktion.post(f"{API}/projekte/{p['id']}/staende", json={"titel": "A"}, headers=csrf(konstruktion))
    admin.delete(f"{API}/projekte/{p['id']}", headers=csrf(admin))
    from app.modelle import Stand
    with app.state.sitzungsfabrik() as db:
        assert db.query(Stand).count() == 0
