"""/benutzer: Benutzerverwaltung (nur admin). Gespeichert werden nur Name, E-Mail, Rolle (DSGVO)."""
from __future__ import annotations

import re
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import AfterValidator, BaseModel, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.deps import NUR_ADMIN, Angemeldet, get_db
from app.hilfen import LISTE_MAX, Titel, nicht_gefunden
from app.modelle import Benutzer, Sitzung
from app.sicherheit import passwort_fehler, passwort_hashen

router = APIRouter(prefix="/benutzer", tags=["Benutzer"])

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _email(text: str) -> str:
    text = text.strip().lower()
    if not _EMAIL.match(text):
        raise ValueError("keine gültige E-Mail-Adresse")
    return text


Email = Annotated[str, StringConstraints(max_length=254), AfterValidator(_email)]
Rolle = Literal["admin", "konstruktion", "vertrieb"]


class BenutzerNeu(BaseModel):
    email: Email
    name: Titel
    rolle: Rolle
    passwort: str


class BenutzerAendern(BaseModel):
    name: Titel | None = None
    rolle: Rolle | None = None
    aktiv: bool | None = None
    passwort: str | None = None


def aus(b: Benutzer) -> dict:
    return {"id": b.id, "email": b.email, "name": b.name, "rolle": b.rolle,
            "muss_passwort_aendern": b.muss_passwort_aendern, "aktiv": b.aktiv}


def _passwort_ok(passwort: str) -> None:
    grund = passwort_fehler(passwort)
    if grund:
        raise HTTPException(400, grund)


def _laden(db: Session, benutzer_id: int) -> Benutzer:
    b = db.get(Benutzer, benutzer_id)
    if b is None:
        raise nicht_gefunden("Benutzer")
    return b


def _sitzungen_beenden(db: Session, benutzer_id: int) -> None:
    db.execute(delete(Sitzung).where(Sitzung.benutzer_id == benutzer_id))


@router.get("")
def liste(_: Angemeldet = Depends(NUR_ADMIN), db: Session = Depends(get_db)) -> list[dict]:
    return [aus(b) for b in db.scalars(select(Benutzer).order_by(Benutzer.id).limit(LISTE_MAX))]


@router.post("", status_code=201)
def anlegen(ein: BenutzerNeu, _: Angemeldet = Depends(NUR_ADMIN), db: Session = Depends(get_db)) -> dict:
    _passwort_ok(ein.passwort)
    if db.scalar(select(Benutzer).where(Benutzer.email == ein.email)):
        raise HTTPException(409, "Diese E-Mail-Adresse ist schon vergeben.")
    b = Benutzer(email=ein.email, name=ein.name, rolle=ein.rolle, passwort_hash=passwort_hashen(ein.passwort),
                 muss_passwort_aendern=True, aktiv=True)
    db.add(b)
    db.commit()
    return aus(b)


@router.patch("/{benutzer_id}")
def aendern(benutzer_id: int, ein: BenutzerAendern, a: Angemeldet = Depends(NUR_ADMIN),
            db: Session = Depends(get_db)) -> dict:
    b = _laden(db, benutzer_id)
    if b.id == a.benutzer.id and (ein.aktiv is False or (ein.rolle and ein.rolle != "admin")):
        raise HTTPException(400, "Sie können sich nicht selbst deaktivieren oder die Admin-Rolle entziehen.")
    if ein.passwort is not None:
        _passwort_ok(ein.passwort)
        b.passwort_hash = passwort_hashen(ein.passwort)
        b.muss_passwort_aendern = True
        _sitzungen_beenden(db, b.id)
    if ein.name is not None:
        b.name = ein.name
    if ein.rolle is not None:
        b.rolle = ein.rolle
    if ein.aktiv is not None:
        b.aktiv = ein.aktiv
        if not ein.aktiv:
            _sitzungen_beenden(db, b.id)
    db.commit()
    return aus(b)


@router.delete("/{benutzer_id}", status_code=204)
def loeschen(benutzer_id: int, a: Angemeldet = Depends(NUR_ADMIN), db: Session = Depends(get_db)) -> Response:
    b = _laden(db, benutzer_id)
    if b.id == a.benutzer.id:
        raise HTTPException(400, "Sie können sich nicht selbst löschen.")
    _sitzungen_beenden(db, b.id)
    db.delete(b)
    db.commit()
    return Response(status_code=204)
