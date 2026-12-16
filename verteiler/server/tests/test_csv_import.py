"""CSV-Import der Bauteilbibliothek: deutsche Zahlen, Kodierung, kaputte Zeilen."""
from __future__ import annotations

import pytest
from hilfen import admin, app, csrf, einstellungen, konstruktion, uhr, vertrieb

from app.csv_import import zahl_de

API = "/api/v1"
KOPF = "schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur\n"


@pytest.mark.parametrize("text,wert", [
    ("", None),
    ("  ", None),
    ("12", 12.0),
    ("12,5", 12.5),
    ("0,05", 0.05),
    ("1.250,50", 1250.5),
    ("1.000", 1000.0),
    ("1.250.000,5", 1250000.5),
    (" 3,20 ", 3.2),
    ("0", 0.0),
])
def test_deutsche_zahlen(text, wert):
    assert zahl_de(text) == wert


@pytest.mark.parametrize("text", ["12.5", "1.25", "1.2500", "1,2,3", "abc", "nan", "inf", "-5", "1.000.00", "1..000",
                                  ",5", "5,", "1e3"])
def test_ungueltige_zahlen(text):
    with pytest.raises(ValueError):
        zahl_de(text)


def importieren(c, inhalt: bytes, name: str = "bauteile.csv"):
    return c.post(f"{API}/bauteile/import", files={"datei": (name, inhalt)}, headers=csrf(c))


def bauteil(c, schluessel: str) -> dict:
    treffer = [b for b in c.get(f"{API}/bauteile", params={"suche": schluessel}).json() if b["schluessel"] == schluessel]
    assert len(treffer) == 1
    return treffer[0]


def test_import_neu_mit_deutschen_zahlen(konstruktion):
    csv = KOPF + "test-pumpe;pumpe;Testwerk;Pumpe Größe 1;T-1;40;1.000;1.250,50\n"
    r = importieren(konstruktion, csv.encode())
    assert r.status_code == 200, r.text
    assert r.json() == {"neu": 1, "geaendert": 0, "fehler": []}
    b = bauteil(konstruktion, "test-pumpe")
    assert (b["gewicht_kg"], b["preis_eur"], b["dn"], b["bezeichnung"]) == (1000.0, 1250.5, 40, "Pumpe Größe 1")
    assert (b["kategorie"], b["hersteller"], b["artikelnr"], b["aktiv"], b["modell_datei"]) == (
        "pumpe", "Testwerk", "T-1", True, False)


def test_import_windows_1252(konstruktion):
    # „–“ und „€“ gibt es nur in Windows-1252, nicht in Latin-1
    csv = KOPF + "test-ventil;armatur;Müller;Ventil für Rücklauf ½\" – „Spar“ €;;;0,5;\n"
    r = importieren(konstruktion, csv.encode("cp1252"))
    assert r.json()["neu"] == 1
    b = bauteil(konstruktion, "test-ventil")
    assert b["bezeichnung"] == "Ventil für Rücklauf ½\" – „Spar“ €"
    assert b["hersteller"] == "Müller"
    assert (b["dn"], b["preis_eur"], b["gewicht_kg"]) == (None, None, 0.5)


def test_import_utf8_mit_bom_und_crlf(konstruktion):
    csv = (KOPF + "test-bom;zubehoer;;Entlüfter;;DN 15;;\n").replace("\n", "\r\n")
    r = importieren(konstruktion, b"\xef\xbb\xbf" + csv.encode())
    assert r.json() == {"neu": 1, "geaendert": 0, "fehler": []}
    assert bauteil(konstruktion, "test-bom")["dn"] == 15


def test_import_aktualisiert_vorhandene(konstruktion):
    importieren(konstruktion, (KOPF + "test-a;rohr;;Rohr;R-1;80;;\ntest-b;rohr;;Rohr B;R-2;;;\n").encode())
    r = importieren(konstruktion, (KOPF + "test-a;rohr;;Rohr neu;R-1;80;;12,00\ntest-b;rohr;;Rohr B;R-2;;;\n"
                                   "test-c;flansch;;Flansch;F-1;;;\n").encode())
    assert r.json() == {"neu": 1, "geaendert": 1, "fehler": []}
    assert bauteil(konstruktion, "test-a")["preis_eur"] == 12.0


def test_kaputte_zeilen_werden_gemeldet_rest_importiert(konstruktion):
    csv = (KOPF
           + "gut-1;armatur;;Gut;;;;\n"
           + "zu-wenig;armatur;;Spalten\n"
           + "falsche-kat;raumschiff;;X;;;;\n"
           + "preis-kaputt;armatur;;X;;;;12.5\n"
           + ";armatur;;ohne Schlüssel;;;;\n"
           + "ohne-bez;armatur;;;;;;\n"
           + "dn-kaputt;rohr;;X;;DN acht;;\n"
           + "\n"
           + "gut-1;armatur;;doppelt;;;;\n"
           + "gewicht-neg;armatur;;X;;;-1;\n"
           + "gut-2;messtechnik;;Gut 2;;;;\n")
    r = importieren(konstruktion, csv.encode())
    assert r.status_code == 200
    daten = r.json()
    assert (daten["neu"], daten["geaendert"]) == (2, 0)
    assert [f["zeile"] for f in daten["fehler"]] == [3, 4, 5, 6, 7, 8, 10, 11]
    texte = {f["zeile"]: f["text"] for f in daten["fehler"]}
    assert "8" in texte[3] and "Spalten" in texte[3]
    assert "Kategorie" in texte[4]
    assert "preis_eur" in texte[5]
    assert "schluessel" in texte[6]
    assert "bezeichnung" in texte[7]
    assert "dn" in texte[8]
    assert "doppelt" in texte[10] and "2" in texte[10]
    assert "gewicht_kg" in texte[11]
    assert bauteil(konstruktion, "gut-1")["bezeichnung"] == "Gut"


def test_semikolon_in_anfuehrungszeichen(konstruktion):
    csv = KOPF + 'test-q;armatur;;"Klappe; mit Hebel";;;;\n'
    assert importieren(konstruktion, csv.encode()).json()["neu"] == 1
    assert bauteil(konstruktion, "test-q")["bezeichnung"] == "Klappe; mit Hebel"


def test_kopfzeile_falsch_400(konstruktion):
    r = importieren(konstruktion, b"name;preis\nA;1\n")
    assert r.status_code == 400
    assert "schluessel" in r.json()["detail"]


def test_kopfzeile_andere_reihenfolge_und_gross(konstruktion):
    csv = "Bezeichnung;SCHLUESSEL;kategorie;hersteller;artikelnr;dn;gewicht_kg;preis_eur\nNeu;test-r;rohr;;;;;\n"
    assert importieren(konstruktion, csv.encode()).json()["neu"] == 1


@pytest.mark.parametrize("name,inhalt,status", [
    ("bauteile.xlsx", b"PK\x03\x04", 415),
    ("bauteile.csv", b"\x00\x01\x02binaer", 415),
    ("bauteile.csv", b"", 400),
])
def test_ungueltige_datei(konstruktion, name, inhalt, status):
    assert importieren(konstruktion, inhalt, name).status_code == status


def test_formel_am_zellanfang_wird_als_text_gespeichert(konstruktion):
    csv = KOPF + "test-f;armatur;;=HYPERLINK(\"x\");;;;\n"
    assert importieren(konstruktion, csv.encode()).json()["neu"] == 1
    assert bauteil(konstruktion, "test-f")["bezeichnung"] == "=HYPERLINK(\"x\")"
