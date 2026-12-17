"""/projekte: Projekte mit optimistischer Sperre (Feld `version`) und Versionsständen."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app import ablage
from app.deps import ALLE, NUR_ADMIN, PFLEGE, Angemeldet, get_db
from app.hilfen import LISTE_MAX, JsonObjekt, Kurztext, Langtext, Titel, like_muster, name_von, nicht_gefunden, zeit_text
from app.modelle import Projekt, Stand

router = APIRouter(prefix="/projekte", tags=["Projekte"])


class ProjektNeu(BaseModel):
    name: Titel
    kunde: Kurztext = ""
    ort: Kurztext = ""
    notiz: Langtext = ""
    verteiler: JsonObjekt


class ProjektAendern(BaseModel):
    name: Titel
    kunde: Kurztext
    ort: Kurztext
    notiz: Langtext
    verteiler: JsonObjekt
    version: int


class StandNeu(BaseModel):
    titel: Titel


def kopf(p: Projekt) -> dict:
    return {"id": p.id, "name": p.name, "kunde": p.kunde, "ort": p.ort, "notiz": p.notiz, "version": p.version,
            "geaendert_am": zeit_text(p.geaendert_am), "geaendert_von": name_von(p.geaendert_von)}


def voll(p: Projekt) -> dict:
    return kopf(p) | {"verteiler": p.verteiler}


def projekt_laden(db: Session, projekt_id: int) -> Projekt:
    p = db.get(Projekt, projekt_id)
    if p is None:
        raise nicht_gefunden("Projekt")
    return p


@router.get("")
def liste(suche: str = "", _: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> list[dict]:
    abfrage = select(Projekt).order_by(Projekt.geaendert_am.desc(), Projekt.id.desc()).limit(LISTE_MAX)
    if suche.strip():
        muster = like_muster(suche.strip()[:200])
        abfrage = abfrage.where(or_(*(func.lower(f).like(muster, escape="\\")
                                      for f in (Projekt.name, Projekt.kunde, Projekt.ort))))
    return [kopf(p) for p in db.scalars(abfrage)]


@router.post("", status_code=201)
def anlegen(ein: ProjektNeu, request: Request, a: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> dict:
    p = Projekt(name=ein.name, kunde=ein.kunde, ort=ein.ort, notiz=ein.notiz, verteiler=ein.verteiler, version=1,
                geaendert_am=request.app.state.uhr(), geaendert_von_id=a.benutzer.id)
    db.add(p)
    db.commit()
    return voll(p)


@router.get("/{projekt_id}")
def lesen(projekt_id: int, _: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> dict:
    return voll(projekt_laden(db, projekt_id))


@router.put("/{projekt_id}")
def aendern(projekt_id: int, ein: ProjektAendern, request: Request, a: Angemeldet = Depends(PFLEGE),
            db: Session = Depends(get_db)) -> dict:
    p = projekt_laden(db, projekt_id)
    # Bedingtes UPDATE: Zwei gleichzeitige Speicherungen mit derselben Version können nicht beide gewinnen.
    ergebnis = db.execute(
        update(Projekt).where(Projekt.id == projekt_id, Projekt.version == ein.version).values(
            name=ein.name, kunde=ein.kunde, ort=ein.ort, notiz=ein.notiz, verteiler=ein.verteiler,
            version=Projekt.version + 1, geaendert_am=request.app.state.uhr(), geaendert_von_id=a.benutzer.id))
    if ergebnis.rowcount != 1:
        db.rollback()
        db.refresh(p)
        raise HTTPException(409, f"Inzwischen von {name_von(p.geaendert_von)} geändert.")
    db.commit()
    db.refresh(p)
    return voll(p)


@router.delete("/{projekt_id}", status_code=204)
def loeschen(projekt_id: int, request: Request, _: Angemeldet = Depends(NUR_ADMIN),
             db: Session = Depends(get_db)) -> Response:
    p = projekt_laden(db, projekt_id)
    db.delete(p)
    db.commit()
    # DSGVO: mit dem Projekt verschwinden auch seine hochgeladenen Pläne
    ablage.projekt_ordner_loeschen(request.app.state.einstellungen, projekt_id)
    return Response(status_code=204)


@router.get("/{projekt_id}/staende")
def staende(projekt_id: int, _: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> list[dict]:
    projekt_laden(db, projekt_id)
    abfrage = select(Stand).where(Stand.projekt_id == projekt_id).order_by(Stand.nummer).limit(LISTE_MAX)
    return [stand_kopf(s) for s in db.scalars(abfrage)]


def stand_kopf(s: Stand) -> dict:
    return {"id": s.id, "nummer": s.nummer, "titel": s.titel, "erstellt_am": zeit_text(s.erstellt_am),
            "erstellt_von": name_von(s.erstellt_von)}


@router.post("/{projekt_id}/staende", status_code=201)
def stand_sichern(projekt_id: int, ein: StandNeu, request: Request, a: Angemeldet = Depends(PFLEGE),
                  db: Session = Depends(get_db)) -> dict:
    p = projekt_laden(db, projekt_id)
    nummer = (db.scalar(select(func.max(Stand.nummer)).where(Stand.projekt_id == projekt_id)) or 0) + 1
    s = Stand(projekt_id=p.id, nummer=nummer, titel=ein.titel, verteiler=p.verteiler,
              erstellt_am=request.app.state.uhr(), erstellt_von_id=a.benutzer.id)
    db.add(s)
    db.commit()
    return stand_kopf(s) | {"verteiler": s.verteiler}


@router.get("/{projekt_id}/staende/{stand_id}")
def stand_lesen(projekt_id: int, stand_id: int, _: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> dict:
    s = db.get(Stand, stand_id)
    if s is None or s.projekt_id != projekt_id:
        raise nicht_gefunden("Stand")
    return stand_kopf(s) | {"verteiler": s.verteiler}
