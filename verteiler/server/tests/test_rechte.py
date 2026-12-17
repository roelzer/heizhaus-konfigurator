"""Rechte je Rolle als Tabelle (api.md): ja = nicht 401/403, nein = 403. Ohne Anmeldung überall 401."""
from __future__ import annotations

import pytest
from beispieldateien import GUELTIG
from hilfen import admin, angemeldet, app, csrf, einstellungen, konstruktion, neuer_client, uhr, vertrieb

API = "/api/v1"
JA, NEIN = True, False
KOERPER = [{"art": "quader", "bauteil": "a", "rolle": "gestell", "mitte": [0, 0, 0], "groesse": [1, 1, 1]}]
CSV = b"schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur\nr-test;rohr;;R;;;;\n"


@pytest.fixture
def welt(app):
    """Ein Projekt mit Stand und Plan, ein Bauteil mit Modell, eine Vorlage, ein Zusatz-Benutzer – angelegt vom Admin."""
    a = angemeldet(app, "admin@verteiler.local")
    h = csrf(a)
    p = a.post(f"{API}/projekte", json={"name": "P", "verteiler": {}}, headers=h).json()
    s = a.post(f"{API}/projekte/{p['id']}/staende", json={"titel": "S"}, headers=h).json()
    plan = a.post(f"{API}/projekte/{p['id']}/plaene", files={"datei": ("a.png", GUELTIG["png"])}, headers=h).json()
    b = a.post(f"{API}/bauteile", json={"schluessel": "x", "kategorie": "rohr", "bezeichnung": "X"}, headers=h).json()
    a.post(f"{API}/bauteile/{b['id']}/modell", files={"datei": ("m.glb", GUELTIG["glb"])}, headers=h)
    v = a.post(f"{API}/vorlagen", json={"titel": "V", "verteiler": {}}, headers=h).json()
    u = a.post(f"{API}/benutzer", json={"email": "z@firma.example", "name": "Z", "rolle": "vertrieb",
                                        "passwort": "Zusatz-Passwort-1"}, headers=h).json()
    return {"p": p["id"], "s": s["id"], "plan": plan["id"], "b": b["id"], "v": v["id"], "u": u["id"]}


# (Methode, Pfad, Inhalt, admin, konstruktion, vertrieb). Löschende Aufrufe stehen am Ende ihrer Gruppe und laufen
# je Rolle gegen eine frisch angelegte Welt (eigener Test je Zeile und Rolle).
TABELLE = [
    ("GET", "/benutzer", None, JA, NEIN, NEIN),
    ("POST", "/benutzer", {"json": {"email": "n@firma.example", "name": "N", "rolle": "vertrieb",
                                    "passwort": "Neu-Passwort-12"}}, JA, NEIN, NEIN),
    ("PATCH", "/benutzer/{u}", {"json": {"name": "Z2"}}, JA, NEIN, NEIN),
    ("DELETE", "/benutzer/{u}", None, JA, NEIN, NEIN),
    ("GET", "/projekte", None, JA, JA, JA),
    ("POST", "/projekte", {"json": {"name": "Q", "verteiler": {}}}, JA, JA, NEIN),
    ("GET", "/projekte/{p}", None, JA, JA, JA),
    ("PUT", "/projekte/{p}", {"json": {"name": "P", "kunde": "", "ort": "", "notiz": "", "verteiler": {},
                                       "version": 1}}, JA, JA, NEIN),
    ("DELETE", "/projekte/{p}", None, JA, NEIN, NEIN),
    ("GET", "/projekte/{p}/staende", None, JA, JA, JA),
    ("POST", "/projekte/{p}/staende", {"json": {"titel": "T"}}, JA, JA, NEIN),
    ("GET", "/projekte/{p}/staende/{s}", None, JA, JA, JA),
    ("GET", "/projekte/{p}/plaene", None, JA, JA, JA),
    ("POST", "/projekte/{p}/plaene", {"files": {"datei": ("b.png", GUELTIG["png"])}}, JA, JA, NEIN),
    ("GET", "/projekte/{p}/plaene/{plan}/datei", None, JA, JA, JA),
    ("PATCH", "/projekte/{p}/plaene/{plan}", {"json": {"kalibrierung": {"m": 1}}}, JA, JA, NEIN),
    ("DELETE", "/projekte/{p}/plaene/{plan}", None, JA, JA, NEIN),
    ("GET", "/bauteile", None, JA, JA, JA),
    ("POST", "/bauteile", {"json": {"schluessel": "y", "kategorie": "rohr", "bezeichnung": "Y"}}, JA, JA, NEIN),
    ("PATCH", "/bauteile/{b}", {"json": {"preis_eur": 1}}, JA, JA, NEIN),
    ("POST", "/bauteile/import", {"files": {"datei": ("b.csv", CSV)}}, JA, JA, NEIN),
    ("POST", "/bauteile/{b}/modell", {"files": {"datei": ("m.glb", GUELTIG["glb"])}}, JA, JA, NEIN),
    ("GET", "/bauteile/{b}/modell", None, JA, JA, JA),
    ("DELETE", "/bauteile/{b}", None, JA, JA, NEIN),
    ("GET", "/katalog", None, JA, JA, JA),
    ("GET", "/vorlagen", None, JA, JA, JA),
    ("POST", "/vorlagen", {"json": {"titel": "W", "verteiler": {}}}, JA, JA, NEIN),
    ("DELETE", "/vorlagen/{v}", None, JA, NEIN, NEIN),
    ("GET", "/cad/faehigkeiten", None, JA, JA, JA),
    ("POST", "/cad/export/step", {"json": {"koerper": KOERPER}}, JA, JA, JA),
    ("POST", "/cad/export/ifc", {"json": {"koerper": KOERPER, "projekt": "P", "verteiler_name": "V"}}, JA, JA, JA),
    ("POST", "/cad/dwg-zu-dxf", {"files": {"datei": ("a.dwg", GUELTIG["dwg"])}}, JA, JA, NEIN),
]

ROLLEN = [("admin@verteiler.local", 3), ("konstruktion@verteiler.local", 4), ("vertrieb@verteiler.local", 5)]


def _fall_id(zeile, rolle):
    return f"{zeile[0]} {zeile[1]} als {rolle[0].split('@')[0]}"


FAELLE = [(z, r) for z in TABELLE for r in ROLLEN]


@pytest.mark.parametrize("zeile,rolle", FAELLE, ids=[_fall_id(z, r) for z, r in FAELLE])
def test_recht_je_rolle(app, welt, zeile, rolle):
    methode, pfad, inhalt, *_ = zeile
    email, spalte = rolle
    erlaubt = zeile[spalte]
    c = angemeldet(app, email)
    r = c.request(methode, API + pfad.format(**welt), headers=csrf(c), **(inhalt or {}))
    if erlaubt:
        assert r.status_code not in (401, 403), r.text
        assert r.status_code < 500 or r.status_code == 501, r.text  # 501: DWG-Konverter nicht eingerichtet
    else:
        assert r.status_code == 403, r.text
        assert r.json() == {"detail": "Dafür fehlt die Berechtigung."}


@pytest.mark.parametrize("zeile", TABELLE, ids=[f"{z[0]} {z[1]}" for z in TABELLE])
def test_ohne_anmeldung_401(app, zeile):
    methode, pfad, inhalt, *_ = zeile
    welt = {"p": 1, "s": 1, "plan": 1, "b": 1, "v": 1, "u": 1}
    r = neuer_client(app).request(methode, API + pfad.format(**welt), **(inhalt or {}))
    assert r.status_code == 401


def test_jeder_endpunkt_steht_in_der_tabelle(app):
    """Kommt ein Endpunkt dazu, muss er hier eine Rechte-Zeile bekommen."""
    import re
    vorhanden = set()
    for pfad, methoden in app.openapi()["paths"].items():
        if pfad.startswith(API) and "/auth/" not in pfad:
            for m in methoden:
                vorhanden.add((m.upper(), re.sub(r"\{[^}]+\}", "{}", pfad[len(API):])))
    tabelle = {(z[0], re.sub(r"\{[^}]+\}", "{}", z[1])) for z in TABELLE}
    assert vorhanden == tabelle
