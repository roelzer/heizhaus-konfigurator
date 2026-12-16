"""/benutzer: Verwaltung nur für admin."""
from __future__ import annotations

import pytest
from hilfen import (
    KONSTRUKTION,
    NEUES_PASSWORT,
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

API = "/api/v1"
NEU = {"email": "Neu@Firma.example", "name": "Neue Kollegin", "rolle": "vertrieb", "passwort": "Start-Passwort-01"}


def anlegen(admin, **felder):
    return admin.post(f"{API}/benutzer", json=NEU | felder, headers=csrf(admin))


def test_liste(admin):
    liste = admin.get(f"{API}/benutzer").json()
    assert [b["email"] for b in liste] == ["admin@verteiler.local", "konstruktion@verteiler.local",
                                           "vertrieb@verteiler.local"]
    assert set(liste[0]) == {"id", "email", "name", "rolle", "muss_passwort_aendern", "aktiv"}


def test_anlegen_und_anmelden(admin, app):
    r = anlegen(admin)
    assert r.status_code == 201
    b = r.json()
    assert (b["email"], b["rolle"], b["muss_passwort_aendern"], b["aktiv"]) == ("neu@firma.example", "vertrieb", True, True)
    r = anmelden(neuer_client(app), "neu@firma.example", "Start-Passwort-01")
    assert r.status_code == 200
    assert r.json()["muss_passwort_aendern"] is True


@pytest.mark.parametrize("felder,status", [
    ({"rolle": "chef"}, 422),
    ({"email": "keine-mail"}, 422),
    ({"name": ""}, 422),
    ({"passwort": "zu-kurz-11z"}, 400),
])
def test_anlegen_ungueltig(admin, felder, status):
    assert anlegen(admin, **felder).status_code == status


def test_doppelte_email_409(admin):
    assert anlegen(admin).status_code == 201
    r = anlegen(admin, email="NEU@firma.example")
    assert r.status_code == 409


def test_aendern_rolle_und_name(admin):
    b = anlegen(admin).json()
    r = admin.patch(f"{API}/benutzer/{b['id']}", json={"rolle": "konstruktion", "name": "Kollegin"}, headers=csrf(admin))
    assert r.status_code == 200
    assert (r.json()["rolle"], r.json()["name"]) == ("konstruktion", "Kollegin")


def test_deaktivieren_beendet_sitzung(admin, app):
    k = neuer_client(app)
    anmelden(k, KONSTRUKTION)
    kid = k.get(f"{API}/auth/ich").json()["id"]
    r = admin.patch(f"{API}/benutzer/{kid}", json={"aktiv": False}, headers=csrf(admin))
    assert r.status_code == 200
    assert k.get(f"{API}/auth/ich").status_code == 401
    assert anmelden(neuer_client(app), KONSTRUKTION).status_code == 401


def test_passwort_zuruecksetzen_erzwingt_wechsel(admin, app, konstruktion):
    kid = konstruktion.get(f"{API}/auth/ich").json()["id"]
    r = admin.patch(f"{API}/benutzer/{kid}", json={"passwort": "Admin-Gesetzt-99"}, headers=csrf(admin))
    assert r.status_code == 200
    assert r.json()["muss_passwort_aendern"] is True
    assert konstruktion.get(f"{API}/auth/ich").status_code == 401  # alte Sitzung beendet
    assert anmelden(neuer_client(app), KONSTRUKTION, NEUES_PASSWORT).status_code == 401
    assert anmelden(neuer_client(app), KONSTRUKTION, "Admin-Gesetzt-99").status_code == 200


def test_passwort_zuruecksetzen_zu_kurz_400(admin):
    b = anlegen(admin).json()
    assert admin.patch(f"{API}/benutzer/{b['id']}", json={"passwort": "kurz"}, headers=csrf(admin)).status_code == 400


def test_admin_kann_sich_nicht_selbst_aussperren(admin):
    ich = admin.get(f"{API}/auth/ich").json()["id"]
    for daten in ({"aktiv": False}, {"rolle": "vertrieb"}):
        r = admin.patch(f"{API}/benutzer/{ich}", json=daten, headers=csrf(admin))
        assert r.status_code == 400
    assert admin.delete(f"{API}/benutzer/{ich}", headers=csrf(admin)).status_code == 400


def test_loeschen_und_name_im_protokoll_entfernt(admin, konstruktion):
    p = konstruktion.post(f"{API}/projekte", json={"name": "P", "verteiler": {}}, headers=csrf(konstruktion)).json()
    s = konstruktion.post(f"{API}/projekte/{p['id']}/staende", json={"titel": "S"}, headers=csrf(konstruktion)).json()
    kid = konstruktion.get(f"{API}/auth/ich").json()["id"]
    assert admin.delete(f"{API}/benutzer/{kid}", headers=csrf(admin)).status_code == 204
    assert admin.get(f"{API}/projekte/{p['id']}").json()["geaendert_von"] == "(gelöschter Benutzer)"
    assert admin.get(f"{API}/projekte/{p['id']}/staende/{s['id']}").json()["erstellt_von"] == "(gelöschter Benutzer)"
    assert admin.delete(f"{API}/benutzer/{kid}", headers=csrf(admin)).status_code == 404
    assert admin.patch(f"{API}/benutzer/{kid}", json={"name": "x"}, headers=csrf(admin)).status_code == 404
