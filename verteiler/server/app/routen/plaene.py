"""/projekte/{id}/plaene: Kundenpläne hochladen, herunterladen, kalibrieren, löschen."""
from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import ablage
from app.dateitypen import MIME, PLAN_ENDUNGEN, endung, sicherer_dateiname
from app.deps import ALLE, PFLEGE, Angemeldet, get_db
from app.hilfen import LISTE_MAX, JsonObjekt, json_groesse_pruefen, nicht_gefunden, zeit_text
from app.modelle import Plan
from app.routen.projekte import projekt_laden

router = APIRouter(prefix="/projekte/{projekt_id}/plaene", tags=["Pläne"])

#: Vertrag: Kalibrierung und Platzierung je höchstens 64 KB
PLAN_JSON_MAX_BYTES = 64 * 1024


class PlanAendern(BaseModel):
    kalibrierung: JsonObjekt | None = None
    platzierung: JsonObjekt | None = None


def aus(p: Plan) -> dict:
    return {"id": p.id, "dateiname": p.dateiname, "art": p.art, "groesse_bytes": p.groesse_bytes,
            "hochgeladen_am": zeit_text(p.hochgeladen_am), "kalibrierung": p.kalibrierung, "platzierung": p.platzierung}


def _plan(db: Session, projekt_id: int, plan_id: int) -> Plan:
    p = db.get(Plan, plan_id)
    if p is None or p.projekt_id != projekt_id:
        raise nicht_gefunden("Plan")
    return p


def anhang_kopf(dateiname: str) -> str:
    """Content-Disposition mit ASCII-Ersatz und UTF-8-Namen (RFC 6266); der Name ist bereits bereinigt."""
    ascii_name = "".join(z if 32 <= ord(z) < 127 and z not in '"\\' else "_" for z in dateiname)
    return f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(dateiname, safe='')}"


def datei_antwort(pfad, dateiname: str, art: str) -> FileResponse:
    return FileResponse(pfad, media_type=MIME.get(art, "application/octet-stream"),
                        headers={"Content-Disposition": anhang_kopf(dateiname), "X-Content-Type-Options": "nosniff"})


@router.get("")
def liste(projekt_id: int, _: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> list[dict]:
    projekt_laden(db, projekt_id)
    abfrage = select(Plan).where(Plan.projekt_id == projekt_id).order_by(Plan.id).limit(LISTE_MAX)
    return [aus(p) for p in db.scalars(abfrage)]


@router.post("", status_code=201)
async def hochladen(projekt_id: int, request: Request, datei: UploadFile = File(...), _: Angemeldet = Depends(PFLEGE),
                    db: Session = Depends(get_db)) -> dict:
    projekt_laden(db, projekt_id)
    name = sicherer_dateiname(datei.filename or "")
    art = endung(name)
    if art not in PLAN_ENDUNGEN:
        raise HTTPException(415, f"Dieser Dateityp ist nicht erlaubt. Erlaubt: {', '.join(PLAN_ENDUNGEN)}.")
    einst = request.app.state.einstellungen
    ablagename = ablage.neuer_ablagename()
    ziel = ablage.plan_ordner(einst, projekt_id) / ablagename
    groesse = await ablage.speichern(datei, ziel, einst.plan_max_bytes, PLAN_ENDUNGEN[art])
    p = Plan(projekt_id=projekt_id, dateiname=name, art=art, groesse_bytes=groesse,
             hochgeladen_am=request.app.state.uhr(), ablage=ablagename)
    db.add(p)
    try:
        db.commit()
    except Exception:
        ziel.unlink(missing_ok=True)  # keine verwaiste Datei, der Fehler geht trotzdem weiter
        raise
    return aus(p)


@router.get("/{plan_id}/datei")
def herunterladen(projekt_id: int, plan_id: int, request: Request, _: Angemeldet = Depends(ALLE),
                  db: Session = Depends(get_db)) -> FileResponse:
    p = _plan(db, projekt_id, plan_id)
    pfad = ablage.plan_ordner(request.app.state.einstellungen, projekt_id) / p.ablage
    if not pfad.is_file():
        raise HTTPException(500, "Die Plandatei fehlt in der Ablage.")
    return datei_antwort(pfad, p.dateiname, p.art)


@router.patch("/{plan_id}")
def aendern(projekt_id: int, plan_id: int, ein: PlanAendern, _: Angemeldet = Depends(PFLEGE),
            db: Session = Depends(get_db)) -> dict:
    p = _plan(db, projekt_id, plan_id)
    for feld in ein.model_fields_set:
        wert = getattr(ein, feld)
        json_groesse_pruefen(wert, PLAN_JSON_MAX_BYTES, feld.capitalize())
        setattr(p, feld, wert)
    db.commit()
    return aus(p)


@router.delete("/{plan_id}", status_code=204)
def loeschen(projekt_id: int, plan_id: int, request: Request, _: Angemeldet = Depends(PFLEGE),
             db: Session = Depends(get_db)) -> Response:
    p = _plan(db, projekt_id, plan_id)
    pfad = ablage.plan_ordner(request.app.state.einstellungen, projekt_id) / p.ablage
    db.delete(p)
    db.commit()
    pfad.unlink(missing_ok=True)
    return Response(status_code=204)
