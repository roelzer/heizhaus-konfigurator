"""Anmeldung, Sitzung, Passwortwechsel, CSRF und Anmeldebremse."""
from __future__ import annotations

import pytest
from hilfen import (
    ADMIN,
    ERST_PASSWORT,
    KONSTRUKTION,
    NEUES_PASSWORT,
    VERTRIEB,
    admin,
    anmelden,
    app,
    csrf,
    einstellungen,
    konstruktion,
    neuer_client,
    uhr,
    vertrieb,
)
from sqlalchemy import select

from app.konfig import ERSTPASSWORT_DATEI, Einstellungen, Startfehler
from app.main import erstelle_app
from app.modelle import Benutzer

API = "/api/v1"


def test_ich_ohne_anmeldung_ist_401(app):
    r = neuer_client(app).get(f"{API}/auth/ich")
    assert r.status_code == 401
    assert r.json() == {"detail": "Nicht angemeldet."}


def test_anmelden_liefert_benutzer_und_cookies(app):
    c = neuer_client(app)
    r = anmelden(c, ADMIN)
    assert r.status_code == 200
    daten = r.json()
    assert daten["email"] == ADMIN
    assert daten["rolle"] == "admin"
    assert daten["muss_passwort_aendern"] is True
    assert set(daten) == {"id", "email", "name", "rolle", "muss_passwort_aendern"}
    gesetzt = r.headers.get_list("set-cookie")
    sitzung = next(z for z in gesetzt if z.startswith("vk_sitzung="))
    csrf_z = next(z for z in gesetzt if z.startswith("vk_csrf="))
    assert "httponly" in sitzung.lower() and "samesite=strict" in sitzung.lower()
    assert "httponly" not in csrf_z.lower() and "samesite=strict" in csrf_z.lower()
    assert "secure" not in sitzung.lower()  # Entwicklung läuft über http://127.0.0.1
    assert "max-age=43200" in sitzung.lower()  # 12 h
    assert c.get(f"{API}/auth/ich").json()["email"] == ADMIN


def test_demo_nutzer_mit_rollen(app):
    for email, rolle in ((KONSTRUKTION, "konstruktion"), (VERTRIEB, "vertrieb")):
        r = anmelden(neuer_client(app), email)
        assert r.status_code == 200
        assert r.json()["rolle"] == rolle


@pytest.mark.parametrize("email,passwort", [(ADMIN, "falsch-falsch-falsch"), ("niemand@verteiler.local", ERST_PASSWORT)])
def test_falsche_anmeldung_ist_401_mit_gleichem_text(app, email, passwort):
    r = anmelden(neuer_client(app), email, passwort)
    assert r.status_code == 401
    assert r.json() == {"detail": "E-Mail oder Passwort ist falsch."}


def test_email_gross_klein_egal(app):
    assert anmelden(neuer_client(app), "Admin@Verteiler.LOCAL").status_code == 200


def test_passwort_wird_mit_argon2id_gespeichert(app):
    with app.state.sitzungsfabrik() as db:
        hashwerte = db.scalars(select(Benutzer.passwort_hash)).all()
    assert hashwerte and all(h.startswith("$argon2id$") for h in hashwerte)


def test_vor_passwortwechsel_sind_fachfunktionen_gesperrt(app):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    r = c.get(f"{API}/projekte")
    assert r.status_code == 403
    assert "Passwort" in r.json()["detail"]
    assert c.get(f"{API}/auth/ich").status_code == 200


def test_passwort_aendern(app):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    r = c.post(f"{API}/auth/passwort", json={"alt": ERST_PASSWORT, "neu": NEUES_PASSWORT}, headers=csrf(c))
    assert r.status_code == 200
    assert r.json()["muss_passwort_aendern"] is False
    assert c.get(f"{API}/projekte").status_code == 200
    assert anmelden(neuer_client(app), ADMIN).status_code == 401
    assert anmelden(neuer_client(app), ADMIN, NEUES_PASSWORT).status_code == 200


@pytest.mark.parametrize("alt,neu,teiltext", [
    ("falsch-falsch-falsch", "Ganz-Neues-2026!", "bisherige"),
    (ERST_PASSWORT, "Elf-Zeich-1", "12"),
])
def test_passwort_aendern_abgelehnt(app, alt, neu, teiltext):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    r = c.post(f"{API}/auth/passwort", json={"alt": alt, "neu": neu}, headers=csrf(c))
    assert r.status_code == 400
    assert teiltext in r.json()["detail"]
    assert c.get(f"{API}/auth/ich").json()["muss_passwort_aendern"] is True


def test_passwort_mit_genau_12_zeichen_erlaubt(app):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    r = c.post(f"{API}/auth/passwort", json={"alt": ERST_PASSWORT, "neu": "Zwoelf-Zeich"}, headers=csrf(c))
    assert r.status_code == 200


def test_abmelden_macht_sitzung_serverseitig_ungueltig(app):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    alte_sitzung = c.cookies.get("vk_sitzung")
    assert c.post(f"{API}/auth/abmelden", headers=csrf(c)).status_code == 200
    assert c.get(f"{API}/auth/ich").status_code == 401
    zweiter = neuer_client(app)
    zweiter.cookies.set("vk_sitzung", alte_sitzung)
    assert zweiter.get(f"{API}/auth/ich").status_code == 401


def test_sitzung_laeuft_nach_12_stunden_ab(app, uhr):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    uhr.vor(hours=11, minutes=59)
    assert c.get(f"{API}/auth/ich").status_code == 200
    uhr.vor(minutes=1)
    assert c.get(f"{API}/auth/ich").status_code == 401


def test_erfundene_sitzung_ist_401(app):
    c = neuer_client(app)
    c.cookies.set("vk_sitzung", "erfunden")
    assert c.get(f"{API}/auth/ich").status_code == 401


# --- CSRF ---

@pytest.mark.parametrize("kopf", [None, "", "falsch"])
def test_aendernde_anfrage_ohne_passenden_csrf_ist_403(app, kopf):
    c = neuer_client(app)
    anmelden(c, ADMIN)
    headers = {} if kopf is None else {"X-CSRF-Token": kopf}
    r = c.post(f"{API}/auth/passwort", json={"alt": ERST_PASSWORT, "neu": NEUES_PASSWORT}, headers=headers)
    assert r.status_code == 403
    assert "CSRF" in r.json()["detail"]
    assert c.get(f"{API}/auth/ich").json()["muss_passwort_aendern"] is True


def test_csrf_einer_anderen_sitzung_gilt_nicht(app):
    a, b = neuer_client(app), neuer_client(app)
    anmelden(a, ADMIN)
    anmelden(b, KONSTRUKTION)
    r = a.post(f"{API}/auth/abmelden", headers=csrf(b))
    assert r.status_code == 403


def test_untergeschobenes_csrf_cookie_reicht_nicht(app):
    # Wer ein eigenes vk_csrf-Cookie setzen kann (z. B. über eine Nachbar-Subdomain), kennt trotzdem nicht den Wert der Sitzung
    opfer = neuer_client(app)
    anmelden(opfer, ADMIN)
    c = neuer_client(app)
    c.cookies.set("vk_sitzung", opfer.cookies.get("vk_sitzung"))
    c.cookies.set("vk_csrf", "selbst-gewaehlt")
    r = c.post(f"{API}/auth/abmelden", headers={"X-CSRF-Token": "selbst-gewaehlt"})
    assert r.status_code == 403
    assert opfer.get(f"{API}/auth/ich").status_code == 200


def test_csrf_auch_fuer_admin_bei_projekt_anlegen(admin):
    r = admin.post(f"{API}/projekte", json={"name": "P", "verteiler": {}})
    assert r.status_code == 403


# --- Anmeldebremse ---

def test_bremse_nach_5_fehlversuchen_429_auch_mit_richtigem_passwort(app):
    c = neuer_client(app)
    for _ in range(5):
        assert anmelden(c, ADMIN, "falsch-falsch-falsch").status_code == 401
    r = anmelden(c, ADMIN)
    assert r.status_code == 429
    assert "15 Minuten" in r.json()["detail"]
    assert anmelden(c, "ADMIN@verteiler.local").status_code == 429


def test_bremse_4_fehlversuche_dann_richtig_erlaubt(app):
    c = neuer_client(app)
    for _ in range(4):
        anmelden(c, ADMIN, "falsch-falsch-falsch")
    assert anmelden(c, ADMIN).status_code == 200


def test_bremse_gilt_je_email(app):
    c = neuer_client(app)
    for _ in range(5):
        anmelden(c, ADMIN, "falsch-falsch-falsch")
    assert anmelden(c, KONSTRUKTION).status_code == 200


def test_bremse_endet_nach_15_minuten(app, uhr):
    c = neuer_client(app)
    for _ in range(5):
        anmelden(c, ADMIN, "falsch-falsch-falsch")
    uhr.vor(minutes=14, seconds=59)
    assert anmelden(c, ADMIN).status_code == 429
    uhr.vor(seconds=1)
    assert anmelden(c, ADMIN).status_code == 200


def test_bremse_zaehlt_auch_unbekannte_email(app):
    c = neuer_client(app)
    for _ in range(5):
        anmelden(c, "niemand@verteiler.local", "falsch-falsch-falsch")
    assert anmelden(c, "niemand@verteiler.local").status_code == 429


# --- Betrieb ---

def test_produktion_ohne_geheimnis_startet_nicht(tmp_path):
    e = Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="zu-kurz")
    with pytest.raises(Startfehler, match="VERTEILER_GEHEIMNIS"):
        erstelle_app(e)


def test_entwicklung_erzeugt_zufaelliges_erstpasswort_in_datei(tmp_path):
    a = erstelle_app(Einstellungen(daten_ordner=tmp_path))
    erst = (tmp_path / ERSTPASSWORT_DATEI).read_text(encoding="utf-8").strip().splitlines()[-1]
    assert len(erst) >= 12
    assert anmelden(neuer_client(a), ADMIN, erst).status_code == 200
    a.state.engine.dispose()
    b = erstelle_app(Einstellungen(daten_ordner=tmp_path / "zwei"))
    assert (tmp_path / "zwei" / ERSTPASSWORT_DATEI).read_text(encoding="utf-8").strip().splitlines()[-1] != erst
    b.state.engine.dispose()


def test_produktion_ohne_erst_admin_startet_nicht(tmp_path):
    e = Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="x" * 32)
    with pytest.raises(Startfehler, match="VERTEILER_ADMIN_EMAIL"):
        erstelle_app(e)


def test_produktion_verweigert_datenbank_mit_beispiel_passwort(tmp_path):
    erstelle_app(Einstellungen(daten_ordner=tmp_path)).state.engine.dispose()  # Demo-Nutzer mit Erst-Passwort
    e = Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="x" * 32)
    with pytest.raises(Startfehler, match="Demo-Konten"):
        erstelle_app(e)


def test_produktion_secure_cookie_und_keine_demo_nutzer(tmp_path):
    e = Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="g" * 32,
                      admin_email="chef@firma.example", admin_passwort="Start-Passwort-2026")
    app = erstelle_app(e)
    c = neuer_client(app)
    assert anmelden(c, KONSTRUKTION).status_code == 401
    r = anmelden(c, "chef@firma.example", "Start-Passwort-2026")
    assert r.status_code == 200
    assert r.json()["muss_passwort_aendern"] is True
    sitzung = next(z for z in r.headers.get_list("set-cookie") if z.startswith("vk_sitzung="))
    assert "secure" in sitzung.lower()
    # HTTPS erzwingen: Browser merken sich, die Seite nur noch verschlüsselt aufzurufen
    assert r.headers["strict-transport-security"].startswith("max-age=")


def test_entwicklung_ohne_hsts(app):
    assert "strict-transport-security" not in neuer_client(app).get(f"{API}/auth/ich").headers


def test_fehlerantwort_bei_kaputtem_json_ist_deutscher_text(app):
    r = neuer_client(app).post(f"{API}/auth/anmelden", content=b"{kaputt", headers={"content-type": "application/json"})
    assert r.status_code == 422
    assert isinstance(r.json()["detail"], str)
    assert "Ungültige Eingabe" in r.json()["detail"]


def test_bremse_vergisst_alte_eintraege(uhr):
    """Viele verschiedene erfundene E-Mails dürfen den Speicher nicht dauerhaft füllen."""
    from app.sicherheit import Anmeldebremse
    bremse = Anmeldebremse(uhr)
    for i in range(999):  # der 1000. Fehlversuch räumt auf
        bremse.fehlversuch(f"spam{i}@example.org")
    uhr.vor(minutes=15)
    bremse.fehlversuch("letzter@example.org")
    assert len(bremse._fehler) == 1


def test_produktion_verweigert_demo_konten_auch_nach_passwortwechsel(tmp_path):
    a = erstelle_app(Einstellungen(daten_ordner=tmp_path, erstes_passwort=ERST_PASSWORT))
    c = neuer_client(a)
    anmelden(c, ADMIN)
    assert c.post(f"{API}/auth/passwort", json={"alt": ERST_PASSWORT, "neu": NEUES_PASSWORT}, headers=csrf(c)).status_code == 200
    a.state.engine.dispose()
    (tmp_path / ERSTPASSWORT_DATEI).unlink(missing_ok=True)
    with pytest.raises(Startfehler, match="Demo-Konten"):
        erstelle_app(Einstellungen(umgebung="produktion", daten_ordner=tmp_path, geheimnis="x" * 32))


def test_zu_tief_verschachteltes_json_wird_abgelehnt_und_nichts_gespeichert(konstruktion):
    tief: dict = {}
    zeiger = tief
    for _ in range(300):
        zeiger["a"] = {}
        zeiger = zeiger["a"]
    daten = {"schluessel": "tief", "kategorie": "armatur", "bezeichnung": "T", "masse": tief}
    r = konstruktion.post(f"{API}/bauteile", json=daten,
                          headers=csrf(konstruktion))
    assert r.status_code == 422
    assert konstruktion.get(f"{API}/bauteile").status_code == 200
    r = konstruktion.post(f"{API}/projekte", json={"name": "P", "verteiler": tief}, headers=csrf(konstruktion))
    assert r.status_code == 422
    assert konstruktion.get(f"{API}/projekte").status_code == 200
