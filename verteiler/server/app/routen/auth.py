"""/auth: Anmelden, Abmelden, eigener Benutzer, Passwort ändern."""
from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.deps import CSRF_COOKIE, SITZUNG_COOKIE, Angemeldet, angemeldet_ohne_passwortpflicht, get_db
from app.modelle import Benutzer, Sitzung
from app.sicherheit import neues_token, passwort_fehler, passwort_hashen, passwort_pruefen, token_hash

router = APIRouter(prefix="/auth", tags=["Anmeldung"])


class AnmeldenEin(BaseModel):
    email: str = Field(max_length=254)
    passwort: str = Field(max_length=1024)


class PasswortEin(BaseModel):
    alt: str = Field(max_length=1024)
    neu: str = Field(max_length=1024)


def benutzer_aus(b: Benutzer) -> dict:
    return {"id": b.id, "email": b.email, "name": b.name, "rolle": b.rolle,
            "muss_passwort_aendern": b.muss_passwort_aendern}


@router.post("/anmelden")
def anmelden(ein: AnmeldenEin, request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    email = ein.email.strip().lower()
    bremse = request.app.state.bremse
    if bremse.gesperrt(email):
        raise HTTPException(429, "Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.")
    b = db.scalar(select(Benutzer).where(Benutzer.email == email))
    if not passwort_pruefen(ein.passwort, b.passwort_hash if b else None) or not b.aktiv:
        bremse.fehlversuch(email)
        raise HTTPException(401, "E-Mail oder Passwort ist falsch.")
    bremse.erfolg(email)
    einst = request.app.state.einstellungen
    token, csrf = neues_token(), neues_token()
    db.add(Sitzung(token_hash=token_hash(einst.geheimnis, token), csrf=csrf, benutzer_id=b.id,
                   ablauf=request.app.state.uhr() + timedelta(hours=einst.sitzung_stunden)))
    db.commit()
    dauer = einst.sitzung_stunden * 3600
    response.set_cookie(SITZUNG_COOKIE, token, max_age=dauer, httponly=True, samesite="strict",
                        secure=einst.produktion, path="/")
    # lesbar für die Oberfläche, die den Wert als X-CSRF-Token mitschickt
    response.set_cookie(CSRF_COOKIE, csrf, max_age=dauer, httponly=False, samesite="strict",
                        secure=einst.produktion, path="/")
    return benutzer_aus(b)


@router.post("/abmelden")
def abmelden(response: Response, a: Angemeldet = Depends(angemeldet_ohne_passwortpflicht),
             db: Session = Depends(get_db)) -> dict:
    db.execute(delete(Sitzung).where(Sitzung.token_hash == a.sitzung.token_hash))
    db.commit()
    response.delete_cookie(SITZUNG_COOKIE, path="/")
    response.delete_cookie(CSRF_COOKIE, path="/")
    return {"detail": "Abgemeldet."}


@router.get("/ich")
def ich(a: Angemeldet = Depends(angemeldet_ohne_passwortpflicht)) -> dict:
    return benutzer_aus(a.benutzer)


@router.post("/passwort")
def passwort(ein: PasswortEin, request: Request, a: Angemeldet = Depends(angemeldet_ohne_passwortpflicht),
             db: Session = Depends(get_db)) -> dict:
    b = db.get(Benutzer, a.benutzer.id)
    bremse = request.app.state.bremse
    if bremse.gesperrt(b.email):
        raise HTTPException(429, "Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.")
    if not passwort_pruefen(ein.alt, b.passwort_hash):
        bremse.fehlversuch(b.email)
        raise HTTPException(400, "Das bisherige Passwort stimmt nicht.")
    grund = passwort_fehler(ein.neu)
    if grund:
        raise HTTPException(400, grund)
    if ein.neu == ein.alt:
        raise HTTPException(400, "Das neue Passwort muss sich vom bisherigen unterscheiden.")
    b.passwort_hash = passwort_hashen(ein.neu)
    b.muss_passwort_aendern = False
    # andere Sitzungen dieses Benutzers beenden (z. B. auf einem fremden Rechner vergessene)
    db.execute(delete(Sitzung).where(Sitzung.benutzer_id == b.id, Sitzung.token_hash != a.sitzung.token_hash))
    db.commit()
    return benutzer_aus(b)
