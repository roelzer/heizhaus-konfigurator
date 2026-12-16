"""Bauteilbibliothek, Beispieldaten, 3D-Modelle, Katalog und Vorlagen."""
from __future__ import annotations

from dataclasses import replace

import pytest
from beispieldateien import GUELTIG
from conftest import csrf

from app.konfig import Startfehler
from app.main import erstelle_app

API = "/api/v1"
NEU = {"schluessel": "test-klappe|DN 80", "kategorie": "armatur", "hersteller": "Test", "bezeichnung": "Klappe",
       "artikelnr": "T-80", "dn": 80, "masse": {"baulaenge_mm": 49}, "gewicht_kg": 3.5, "preis_eur": None}

STUECKLISTEN_SCHLUESSEL = [
    "klappe", "kugelhahn", "schmutzfaenger", "kfe", "wmz", "thermometer", "manometer", "rohr", "flansch", "stuetze",
    "fussplatte", "entluefter", "weiche", "endplatte", "kloepperboden", "sammler-kasten", "sammler-rund",
    "mischer-3-wege", "mischer-4-wege", "rla", "daemmung", "daemmung-stutzen",
]
DN_REIHE = [25, 32, 40, 50, 65, 80, 100, 125, 150, 200]


def anlegen(c, **felder):
    return c.post(f"{API}/bauteile", json=NEU | felder, headers=csrf(c))


# --- Beispieldaten ---

def test_beispiel_bauteile_beim_ersten_start(vertrieb):
    katalog = vertrieb.get(f"{API}/katalog").json()
    schluessel = {k["schluessel"] for k in katalog}
    for s in STUECKLISTEN_SCHLUESSEL:
        assert s in schluessel, s
    for dn in DN_REIHE:
        for s in ("klappe", "kugelhahn", "schmutzfaenger", "wmz", "rohr", "flansch"):
            assert f"{s}|DN {dn}" in schluessel, f"{s}|DN {dn}"
    assert all(k["preis_eur"] is None for k in katalog)
    assert all(k["artikelnr"].startswith("MUSTER-") for k in katalog)
    pumpen = [b for b in vertrieb.get(f"{API}/bauteile", params={"kategorie": "pumpe"}).json()]
    hersteller = {p["hersteller"] for p in pumpen}
    assert {"Grundfos", "Wilo"} <= hersteller
    assert all("(Platzhalter)" in p["bezeichnung"] for p in pumpen)
    assert all(p["schluessel"].startswith("pumpe:") for p in pumpen)


def test_beispieldaten_nur_einmal(app, einstellungen, uhr, admin):
    b = admin.get(f"{API}/bauteile", params={"suche": "klappe|DN 80"}).json()[0]
    admin.delete(f"{API}/bauteile/{b['id']}", headers=csrf(admin))
    zweite = erstelle_app(einstellungen, uhr=uhr)  # gleicher Datenordner = Neustart
    from conftest import angemeldet
    c = angemeldet(zweite, "admin@verteiler.local")
    assert all(x["schluessel"] != "klappe|DN 80" for x in c.get(f"{API}/bauteile", params={"suche": "klappe"}).json())


def test_kaputte_beispieldatei_verhindert_start(einstellungen, tmp_path):
    datei = tmp_path / "kaputt.csv"
    datei.write_text("schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur\n"
                     "x;quatsch;;X;;;;\ngut;rohr;;Gut;;;;\n")
    with pytest.raises(Startfehler, match="Zeile 2"):
        erstelle_app(replace(einstellungen, beispiel_bauteile=datei))
    # nichts halb übernommen: der nächste Start mit der richtigen Datei lädt die vollständigen Beispiele
    from conftest import angemeldet
    c = angemeldet(erstelle_app(einstellungen), "vertrieb@verteiler.local")
    schluessel = {k["schluessel"] for k in c.get(f"{API}/katalog").json()}
    assert "gut" not in schluessel and "klappe|DN 80" in schluessel


# --- Bauteile ---

def test_anlegen_und_liste(konstruktion, vertrieb):
    r = anlegen(konstruktion)
    assert r.status_code == 201, r.text
    b = r.json()
    assert set(b) == {"id", "schluessel", "kategorie", "hersteller", "bezeichnung", "artikelnr", "dn", "masse",
                      "gewicht_kg", "preis_eur", "modell_datei", "aktiv"}
    assert (b["masse"], b["modell_datei"], b["aktiv"]) == ({"baulaenge_mm": 49}, False, True)
    liste = vertrieb.get(f"{API}/bauteile", params={"suche": "TEST-klappe"}).json()
    assert [x["schluessel"] for x in liste] == ["test-klappe|DN 80"]


def test_liste_nach_kategorie(vertrieb):
    liste = vertrieb.get(f"{API}/bauteile", params={"kategorie": "gestell"}).json()
    assert liste and all(b["kategorie"] == "gestell" for b in liste)
    assert vertrieb.get(f"{API}/bauteile", params={"kategorie": "quatsch"}).status_code == 422


@pytest.mark.parametrize("felder", [
    {"kategorie": "raumschiff"},
    {"schluessel": ""},
    {"bezeichnung": " "},
    {"preis_eur": -1},
    {"gewicht_kg": -0.1},
    {"dn": 0},
    {"masse": [1]},
])
def test_anlegen_ungueltig_422(konstruktion, felder):
    assert anlegen(konstruktion, **felder).status_code == 422


def test_nan_im_json_abgelehnt(konstruktion):
    roh = b'{"schluessel": "x", "kategorie": "rohr", "bezeichnung": "X", "preis_eur": NaN}'
    r = konstruktion.post(f"{API}/bauteile", content=roh, headers=csrf(konstruktion) | {"content-type": "application/json"})
    assert r.status_code == 422


def test_doppelter_schluessel_409(konstruktion):
    assert anlegen(konstruktion).status_code == 201
    assert anlegen(konstruktion).status_code == 409
    b = anlegen(konstruktion, schluessel="anders").json()
    r = konstruktion.patch(f"{API}/bauteile/{b['id']}", json={"schluessel": NEU["schluessel"]}, headers=csrf(konstruktion))
    assert r.status_code == 409


def test_aendern_und_deaktivieren(konstruktion, vertrieb):
    b = anlegen(konstruktion).json()
    r = konstruktion.patch(f"{API}/bauteile/{b['id']}", json={"preis_eur": 99.9, "aktiv": False}, headers=csrf(konstruktion))
    assert r.status_code == 200
    assert (r.json()["preis_eur"], r.json()["aktiv"], r.json()["bezeichnung"]) == (99.9, False, "Klappe")
    katalog = {k["schluessel"] for k in vertrieb.get(f"{API}/katalog").json()}
    assert NEU["schluessel"] not in katalog
    r = konstruktion.patch(f"{API}/bauteile/{b['id']}", json={"preis_eur": None}, headers=csrf(konstruktion))
    assert r.json()["preis_eur"] is None


def test_loeschen(konstruktion):
    b = anlegen(konstruktion).json()
    assert konstruktion.delete(f"{API}/bauteile/{b['id']}", headers=csrf(konstruktion)).status_code == 204
    assert konstruktion.delete(f"{API}/bauteile/{b['id']}", headers=csrf(konstruktion)).status_code == 404
    assert konstruktion.patch(f"{API}/bauteile/{b['id']}", json={}, headers=csrf(konstruktion)).status_code == 404


def test_katalog_felder(konstruktion, vertrieb):
    anlegen(konstruktion, preis_eur=12.5)
    eintrag = next(k for k in vertrieb.get(f"{API}/katalog").json() if k["schluessel"] == NEU["schluessel"])
    assert eintrag == {"schluessel": "test-klappe|DN 80", "artikelnr": "T-80", "bezeichnung": "Klappe",
                       "preis_eur": 12.5, "gewicht_kg": 3.5, "hersteller": "Test"}


# --- 3D-Modelle ---

@pytest.mark.parametrize("endung", ["glb", "gltf", "step"])
def test_modell_hochladen_und_laden(konstruktion, vertrieb, endung):
    b = anlegen(konstruktion).json()
    r = konstruktion.post(f"{API}/bauteile/{b['id']}/modell", files={"datei": (f"m.{endung}", GUELTIG[endung])},
                          headers=csrf(konstruktion))
    assert r.status_code == 200, r.text
    assert r.json()["modell_datei"] is True
    r = vertrieb.get(f"{API}/bauteile/{b['id']}/modell")
    assert r.status_code == 200
    assert r.content == GUELTIG[endung]
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["content-disposition"].startswith("attachment;")


def test_modell_falscher_typ_oder_inhalt(konstruktion):
    b = anlegen(konstruktion).json()
    url = f"{API}/bauteile/{b['id']}/modell"
    assert konstruktion.post(url, files={"datei": ("m.obj", GUELTIG["obj"])}, headers=csrf(konstruktion)).status_code == 415
    assert konstruktion.post(url, files={"datei": ("m.glb", b"kein glb")}, headers=csrf(konstruktion)).status_code == 415
    assert konstruktion.get(url).status_code == 404


def test_modell_groesse(einstellungen, uhr):
    from conftest import angemeldet
    app = erstelle_app(replace(einstellungen, modell_max_bytes=100), uhr=uhr)
    c = angemeldet(app, "konstruktion@verteiler.local")
    b = anlegen(c).json()
    url = f"{API}/bauteile/{b['id']}/modell"
    assert c.post(url, files={"datei": ("m.glb", b"glTF" + b"\x00" * 96)}, headers=csrf(c)).status_code == 200
    assert c.post(url, files={"datei": ("m.glb", b"glTF" + b"\x00" * 97)}, headers=csrf(c)).status_code == 413
    assert c.get(url).content == b"glTF" + b"\x00" * 96  # altes Modell bleibt


def test_modell_standardgrenze_50_mb():
    from app.konfig import Einstellungen
    assert Einstellungen().modell_max_bytes == 50 * 1024 * 1024


def test_modell_ersetzen_und_bauteil_loeschen_entfernt_datei(konstruktion, einstellungen):
    b = anlegen(konstruktion).json()
    url = f"{API}/bauteile/{b['id']}/modell"
    konstruktion.post(url, files={"datei": ("m.glb", GUELTIG["glb"])}, headers=csrf(konstruktion))
    konstruktion.post(url, files={"datei": ("m.step", GUELTIG["step"])}, headers=csrf(konstruktion))
    assert konstruktion.get(url).content == GUELTIG["step"]
    dateien = [p for p in einstellungen.dateien_ordner.rglob("*") if p.is_file()]
    assert len(dateien) == 1
    konstruktion.delete(f"{API}/bauteile/{b['id']}", headers=csrf(konstruktion))
    assert [p for p in einstellungen.dateien_ordner.rglob("*") if p.is_file()] == []


def test_modell_fuer_unbekanntes_bauteil_404(konstruktion):
    r = konstruktion.post(f"{API}/bauteile/9999/modell", files={"datei": ("m.glb", GUELTIG["glb"])},
                          headers=csrf(konstruktion))
    assert r.status_code == 404
    assert konstruktion.get(f"{API}/bauteile/9999/modell").status_code == 404


# --- Vorlagen ---

def test_vorlagen(konstruktion, vertrieb, admin):
    r = konstruktion.post(f"{API}/vorlagen", json={"titel": "Standard 4 Abgänge", "beschreibung": "Heizhaus klein",
                                                   "verteiler": {"name": "V"}}, headers=csrf(konstruktion))
    assert r.status_code == 201
    v = r.json()
    assert set(v) == {"id", "titel", "beschreibung", "verteiler"}
    assert vertrieb.get(f"{API}/vorlagen").json() == [v]
    assert konstruktion.delete(f"{API}/vorlagen/{v['id']}", headers=csrf(konstruktion)).status_code == 403
    assert admin.delete(f"{API}/vorlagen/{v['id']}", headers=csrf(admin)).status_code == 204
    assert admin.delete(f"{API}/vorlagen/{v['id']}", headers=csrf(admin)).status_code == 404
    assert vertrieb.get(f"{API}/vorlagen").json() == []


@pytest.mark.parametrize("daten", [{"titel": "", "verteiler": {}}, {"titel": "T", "verteiler": []}, {"titel": "T"}])
def test_vorlage_ungueltig(konstruktion, daten):
    assert konstruktion.post(f"{API}/vorlagen", json=daten, headers=csrf(konstruktion)).status_code == 422
