"""Kundenpläne: Upload (Endung, Inhalt, Größe, Dateiname), Download, Kalibrierung, Löschen."""
from __future__ import annotations

from dataclasses import replace

import pytest
from beispieldateien import FALSCH, GUELTIG
from fastapi.testclient import TestClient
from hilfen import admin, angemeldet, app, csrf, einstellungen, konstruktion, uhr, vertrieb

from app.dateitypen import sicherer_dateiname
from app.main import erstelle_app

API = "/api/v1"


@pytest.fixture
def projekt(konstruktion) -> int:
    r = konstruktion.post(f"{API}/projekte", json={"name": "P", "verteiler": {}}, headers=csrf(konstruktion))
    return r.json()["id"]


def hochladen(c: TestClient, projekt_id: int, name: str, inhalt: bytes):
    return c.post(f"{API}/projekte/{projekt_id}/plaene", files={"datei": (name, inhalt)}, headers=csrf(c))


def ablage_dateien(einstellungen) -> list:
    ordner = einstellungen.dateien_ordner
    return sorted(p for p in ordner.rglob("*") if p.is_file()) if ordner.exists() else []


@pytest.mark.parametrize("endung", sorted(GUELTIG))
def test_jede_erlaubte_endung_mit_passendem_inhalt(konstruktion, projekt, endung):
    r = hochladen(konstruktion, projekt, f"grundriss.{endung}", GUELTIG[endung])
    assert r.status_code == 201, r.text
    plan = r.json()
    assert plan["art"] == endung
    assert plan["dateiname"] == f"grundriss.{endung}"
    assert plan["groesse_bytes"] == len(GUELTIG[endung])
    assert plan["kalibrierung"] is None and plan["platzierung"] is None
    assert plan["hochgeladen_am"] == "2026-12-01T08:00:00Z"


def test_endung_gross_geschrieben(konstruktion, projekt):
    r = hochladen(konstruktion, projekt, "PLAN.PDF", GUELTIG["pdf"])
    assert r.status_code == 201
    assert r.json()["art"] == "pdf"


@pytest.mark.parametrize("endung", sorted(FALSCH))
def test_falscher_inhalt_wird_abgelehnt(konstruktion, projekt, endung, einstellungen):
    r = hochladen(konstruktion, projekt, f"plan.{endung}", FALSCH[endung])
    assert r.status_code == 415
    assert "passt nicht" in r.json()["detail"]
    assert ablage_dateien(einstellungen) == []


@pytest.mark.parametrize("name", ["virus.exe", "bild.svg", "seite.html", "ohne_endung", "plan.png.exe", "...", "plan."])
def test_nicht_erlaubte_endung_415(konstruktion, projekt, name):
    r = hochladen(konstruktion, projekt, name, GUELTIG["png"])
    assert r.status_code == 415
    assert "erlaubt" in r.json()["detail"]


def test_leere_datei_400(konstruktion, projekt):
    r = hochladen(konstruktion, projekt, "leer.png", b"")
    assert r.status_code == 400


def test_ohne_datei_feld_422(konstruktion, projekt):
    r = konstruktion.post(f"{API}/projekte/{projekt}/plaene", files={"anders": ("a.png", GUELTIG["png"])},
                          headers=csrf(konstruktion))
    assert r.status_code == 422


@pytest.fixture
def kleine_app(einstellungen, uhr):
    return erstelle_app(replace(einstellungen, plan_max_bytes=1000), uhr=uhr)


def test_groesse_genau_an_der_grenze_erlaubt_und_darueber_413(kleine_app):
    c = angemeldet(kleine_app, "konstruktion@verteiler.local")
    pid = c.post(f"{API}/projekte", json={"name": "P", "verteiler": {}}, headers=csrf(c)).json()["id"]
    kopf = GUELTIG["png"]
    assert hochladen(c, pid, "a.png", kopf + b"\x00" * (1000 - len(kopf))).status_code == 201
    r = hochladen(c, pid, "b.png", kopf + b"\x00" * (1001 - len(kopf)))
    assert r.status_code == 413
    assert "zu groß" in r.json()["detail"]
    assert len(c.get(f"{API}/projekte/{pid}/plaene").json()) == 1


def test_standardgrenze_100_mb():
    from app.konfig import Einstellungen
    assert Einstellungen().plan_max_bytes == 100 * 1024 * 1024


@pytest.mark.parametrize("name,erwartet", [
    ("../../boese.png", "boese.png"),
    ("..\\..\\windows\\boese.png", "boese.png"),
    ("/etc/passwd.png", "passwd.png"),
    ("C:\\Users\\x\\plan.png", "plan.png"),
    (".png", "datei.png"),
    ("Grundriss Ölkeller.png", "Grundriss Ölkeller.png"),
])
def test_pfad_tricks_im_dateinamen(konstruktion, projekt, einstellungen, name, erwartet):
    r = hochladen(konstruktion, projekt, name, GUELTIG["png"])
    assert r.status_code == 201
    assert r.json()["dateiname"] == erwartet
    dateien = ablage_dateien(einstellungen)
    assert len(dateien) == 1
    ablage = einstellungen.dateien_ordner.resolve()
    assert dateien[0].resolve().is_relative_to(ablage)
    assert erwartet not in dateien[0].name  # gespeichert wird unter einem zufälligen Namen
    assert not (einstellungen.daten_ordner.parent / "boese.png").exists()


def test_sonderzeichen_im_rohen_multipart_namen(konstruktion, projekt):
    # httpx kodiert Dateinamen selbst; hier kommen die Zeichen roh an, wie von einem eigenen Client
    grenze = "----grenze"
    koerper = (f'--{grenze}\r\nContent-Disposition: form-data; name="datei"; filename="a<b>|*?:\\x.png"\r\n'
               f"Content-Type: image/png\r\n\r\n").encode() + GUELTIG["png"] + f"\r\n--{grenze}--\r\n".encode()
    kopf = csrf(konstruktion) | {"content-type": f"multipart/form-data; boundary={grenze}"}
    r = konstruktion.post(f"{API}/projekte/{projekt}/plaene", content=koerper, headers=kopf)
    assert r.status_code == 201, r.text
    assert r.json()["dateiname"] == "x.png"


@pytest.mark.parametrize("roh,erwartet", [
    ("a\r\nb\x00c.png", "abc.png"),
    ('a"b<c>|d*e?f:g.pdf', "abcdefg.pdf"),
    ("x" * 300 + ".png", "x" * 180 + ".png"),
    ("..", "datei"),
])
def test_sicherer_dateiname(roh, erwartet):
    assert sicherer_dateiname(roh) == erwartet


def test_download(konstruktion, vertrieb, projekt):
    plan = hochladen(konstruktion, projekt, "Grundriss Ölkeller.pdf", GUELTIG["pdf"]).json()
    r = vertrieb.get(f"{API}/projekte/{projekt}/plaene/{plan['id']}/datei")
    assert r.status_code == 200
    assert r.content == GUELTIG["pdf"]
    assert r.headers["x-content-type-options"] == "nosniff"
    cd = r.headers["content-disposition"]
    assert cd.startswith("attachment;")
    assert "filename*=UTF-8''Grundriss%20%C3%96lkeller.pdf" in cd
    assert "\n" not in cd and "\r" not in cd


def test_liste(konstruktion, vertrieb, projekt):
    hochladen(konstruktion, projekt, "a.png", GUELTIG["png"])
    hochladen(konstruktion, projekt, "b.dxf", GUELTIG["dxf"])
    liste = vertrieb.get(f"{API}/projekte/{projekt}/plaene").json()
    assert [p["dateiname"] for p in liste] == ["a.png", "b.dxf"]
    assert set(liste[0]) == {"id", "dateiname", "art", "groesse_bytes", "hochgeladen_am", "kalibrierung", "platzierung"}


def test_kalibrierung_und_platzierung(konstruktion, projekt):
    plan = hochladen(konstruktion, projekt, "a.png", GUELTIG["png"]).json()
    url = f"{API}/projekte/{projekt}/plaene/{plan['id']}"
    kal = {"punkte": [[0, 0], [100, 0]], "abstand_mm": 5000}
    r = konstruktion.patch(url, json={"kalibrierung": kal}, headers=csrf(konstruktion))
    assert r.status_code == 200
    assert r.json()["kalibrierung"] == kal and r.json()["platzierung"] is None
    r = konstruktion.patch(url, json={"platzierung": {"x_mm": 1, "drehung_grad": 90}}, headers=csrf(konstruktion))
    assert r.json()["kalibrierung"] == kal
    assert r.json()["platzierung"] == {"x_mm": 1, "drehung_grad": 90}
    r = konstruktion.patch(url, json={"kalibrierung": None}, headers=csrf(konstruktion))
    assert r.json()["kalibrierung"] is None


def test_kalibrierung_hoechstens_64_kb(konstruktion, projekt):
    plan = hochladen(konstruktion, projekt, "a.png", GUELTIG["png"]).json()
    url = f"{API}/projekte/{projekt}/plaene/{plan['id']}"
    # {"t": "..."} hat 9 Zeichen Rahmen: genau 64 KB erlaubt, ein Byte mehr nicht
    passt = {"t": "x" * (64 * 1024 - 9)}
    assert konstruktion.patch(url, json={"kalibrierung": passt}, headers=csrf(konstruktion)).status_code == 200
    zu_gross = {"t": "x" * (64 * 1024 - 8)}
    r = konstruktion.patch(url, json={"platzierung": zu_gross}, headers=csrf(konstruktion))
    assert r.status_code == 413


def test_kalibrierung_muss_objekt_sein(konstruktion, projekt):
    plan = hochladen(konstruktion, projekt, "a.png", GUELTIG["png"]).json()
    url = f"{API}/projekte/{projekt}/plaene/{plan['id']}"
    assert konstruktion.patch(url, json={"kalibrierung": [1, 2]}, headers=csrf(konstruktion)).status_code == 422


def test_plan_loeschen_entfernt_datei(konstruktion, projekt, einstellungen):
    plan = hochladen(konstruktion, projekt, "a.png", GUELTIG["png"]).json()
    assert len(ablage_dateien(einstellungen)) == 1
    url = f"{API}/projekte/{projekt}/plaene/{plan['id']}"
    assert konstruktion.delete(url, headers=csrf(konstruktion)).status_code == 204
    assert ablage_dateien(einstellungen) == []
    assert konstruktion.get(f"{url}/datei").status_code == 404
    assert konstruktion.delete(url, headers=csrf(konstruktion)).status_code == 404


def test_projekt_loeschen_entfernt_plaene(konstruktion, admin, projekt, einstellungen):
    hochladen(konstruktion, projekt, "a.png", GUELTIG["png"])
    hochladen(konstruktion, projekt, "b.pdf", GUELTIG["pdf"])
    assert len(ablage_dateien(einstellungen)) == 2
    assert admin.delete(f"{API}/projekte/{projekt}", headers=csrf(admin)).status_code == 204
    assert ablage_dateien(einstellungen) == []


def test_plan_eines_anderen_projekts_404(konstruktion, projekt):
    anderes = konstruktion.post(f"{API}/projekte", json={"name": "Q", "verteiler": {}}, headers=csrf(konstruktion)).json()
    plan = hochladen(konstruktion, projekt, "a.png", GUELTIG["png"]).json()
    assert konstruktion.get(f"{API}/projekte/{anderes['id']}/plaene/{plan['id']}/datei").status_code == 404
    assert konstruktion.patch(f"{API}/projekte/{anderes['id']}/plaene/{plan['id']}", json={},
                              headers=csrf(konstruktion)).status_code == 404


def test_upload_in_unbekanntes_projekt_404(konstruktion, einstellungen):
    assert hochladen(konstruktion, 999, "a.png", GUELTIG["png"]).status_code == 404
    assert ablage_dateien(einstellungen) == []


def test_json_anfrage_ueber_1_mb_ist_413(konstruktion):
    gross = {"name": "P", "verteiler": {"x": "y" * (1024 * 1024)}}
    r = konstruktion.post(f"{API}/projekte", json=gross, headers=csrf(konstruktion))
    assert r.status_code == 413
    assert "zu groß" in r.json()["detail"]


def test_json_anfrage_ueber_1_mb_ohne_laengenangabe_ist_413(konstruktion):
    def stuecke():
        yield b'{"name": "P", "verteiler": {"x": "'
        for _ in range(1100):
            yield b"y" * 1024
        yield b'"}}'
    kopf = csrf(konstruktion) | {"content-type": "application/json"}
    r = konstruktion.post(f"{API}/projekte", content=stuecke(), headers=kopf)
    assert r.status_code == 413
