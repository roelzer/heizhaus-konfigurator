"""FastAPI-Abhängigkeiten: Datenbank, Anmeldung über Cookie, CSRF, Rollen. Vorbild: ENERPIPE-CRM `api/deps.py`."""
from __future__ import annotations

from collections.abc import Callable, Iterator
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.modelle import Benutzer, Sitzung
from app.sicherheit import gleich, token_hash

SITZUNG_COOKIE = "vk_sitzung"
CSRF_COOKIE = "vk_csrf"
CSRF_HEADER = "X-CSRF-Token"
AENDERND = ("POST", "PUT", "PATCH", "DELETE")


def get_db(request: Request) -> Iterator[Session]:
    with request.app.state.sitzungsfabrik() as db:
        yield db


@dataclass
class Angemeldet:
    benutzer: Benutzer
    sitzung: Sitzung


def nicht_angemeldet() -> HTTPException:
    return HTTPException(401, "Nicht angemeldet.")


def keine_berechtigung() -> HTTPException:
    return HTTPException(403, "Dafür fehlt die Berechtigung.")


def _anmeldung(request: Request, db: Session) -> Angemeldet:
    token = request.cookies.get(SITZUNG_COOKIE)
    if not token:
        raise nicht_angemeldet()
    sitzung = db.get(Sitzung, token_hash(request.app.state.einstellungen.geheimnis, token))
    if sitzung is None:
        raise nicht_angemeldet()
    if sitzung.ablauf <= request.app.state.uhr():
        db.delete(sitzung)
        db.commit()
        raise nicht_angemeldet()
    if not sitzung.benutzer.aktiv:
        raise nicht_angemeldet()
    if request.method in AENDERND:
        # Doppelte Prüfung: Kopfzeile = lesbares Cookie (Double Submit) und = Wert dieser Sitzung,
        # damit ein fremdes oder untergeschobenes Cookie nicht reicht.
        kopf = request.headers.get(CSRF_HEADER, "")
        cookie = request.cookies.get(CSRF_COOKIE, "")
        if not kopf or not gleich(kopf, cookie) or not gleich(kopf, sitzung.csrf):
            raise HTTPException(403, "CSRF-Prüfung fehlgeschlagen. Bitte die Seite neu laden.")
    return Angemeldet(sitzung.benutzer, sitzung)


def angemeldet_ohne_passwortpflicht(request: Request, db: Session = Depends(get_db)) -> Angemeldet:
    """Für /auth/ich, /auth/abmelden und /auth/passwort – auch solange ein Passwortwechsel aussteht."""
    return _anmeldung(request, db)


def angemeldet(a: Angemeldet = Depends(angemeldet_ohne_passwortpflicht)) -> Angemeldet:
    """Alle Fachfunktionen: gesperrt, bis das Erstpasswort geändert ist."""
    if a.benutzer.muss_passwort_aendern:
        raise HTTPException(403, "Bitte zuerst das Passwort ändern (POST /api/v1/auth/passwort).")
    return a


def rollen(*erlaubt: str) -> Callable[..., Angemeldet]:
    """Abhängigkeit: `Depends(rollen("admin", "konstruktion"))` – sonst 403."""
    def abhaengigkeit(a: Angemeldet = Depends(angemeldet)) -> Angemeldet:
        if a.benutzer.rolle not in erlaubt:
            raise keine_berechtigung()
        return a

    return abhaengigkeit


ALLE = rollen("admin", "konstruktion", "vertrieb")
PFLEGE = rollen("admin", "konstruktion")
NUR_ADMIN = rollen("admin")
