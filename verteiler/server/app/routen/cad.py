"""/cad: STEP-/IFC-Export, DWG→DXF, Fähigkeiten."""
from __future__ import annotations

import tempfile
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from pydantic import BaseModel, Field, StringConstraints

from app import ablage, cad
from app.dateitypen import endung, sicherer_dateiname
from app.deps import ALLE, PFLEGE, Angemeldet
from app.hilfen import Titel
from app.routen.plaene import anhang_kopf

router = APIRouter(prefix="/cad", tags=["CAD"])

#: Grenzen gegen unsinnige oder absichtlich riesige Geometrie (ein Verteiler ist wenige Meter lang)
KOORD_MAX_mm = 1_000_000
MASS_MAX_mm = 100_000
KOERPER_MAX = 5000

Koord = Annotated[float, Field(ge=-KOORD_MAX_mm, le=KOORD_MAX_mm, allow_inf_nan=False)]
Mass = Annotated[float, Field(gt=0, le=MASS_MAX_mm, allow_inf_nan=False)]
Rolle = Literal["vorlauf", "ruecklauf", "flansch", "armatur", "pumpe", "motor", "messgeraet", "gestell", "daemmung",
                "weiche"]
Bauteilname = Annotated[str, StringConstraints(min_length=1, max_length=200)]


class Zylinder(BaseModel):
    art: Literal["zylinder"]
    bauteil: Bauteilname
    rolle: Rolle
    mitte: tuple[Koord, Koord, Koord]
    achse: Literal["x", "y", "z"]
    durchmesser_mm: Mass
    laenge_mm: Mass


class Quader(BaseModel):
    art: Literal["quader"]
    bauteil: Bauteilname
    rolle: Rolle
    mitte: tuple[Koord, Koord, Koord]
    groesse: tuple[Mass, Mass, Mass]


Koerper = Annotated[Zylinder | Quader, Field(discriminator="art")]


class StepEin(BaseModel):
    koerper: Annotated[list[Koerper], Field(min_length=1, max_length=KOERPER_MAX)]


class IfcEin(StepEin):
    projekt: Titel
    verteiler_name: Titel


def _datei(inhalt: bytes, name: str, mime: str) -> Response:
    return Response(inhalt, media_type=mime, headers={"Content-Disposition": anhang_kopf(name),
                                                      "X-Content-Type-Options": "nosniff"})


@router.get("/faehigkeiten")
def faehigkeiten(request: Request, _: Angemeldet = Depends(ALLE)) -> dict:
    return {"step_export": cad.step_verfuegbar(), "ifc_export": cad.ifc_verfuegbar(),
            "dwg_import": cad.dwg_verfuegbar(request.app.state.einstellungen.oda_konverter)}


@router.post("/export/step")
def export_step(ein: StepEin, _: Angemeldet = Depends(ALLE)) -> Response:
    if not cad.step_verfuegbar():
        raise HTTPException(501, "STEP-Export ist nicht eingerichtet: Paket cadquery-ocp fehlt "
                                 "(pip install -r requirements-cad.txt).")
    inhalt = cad.step_erzeugen([k.model_dump() for k in ein.koerper])
    return _datei(inhalt, "verteiler.step", "application/step")


@router.post("/export/ifc")
def export_ifc(ein: IfcEin, _: Angemeldet = Depends(ALLE)) -> Response:
    if not cad.ifc_verfuegbar():
        raise HTTPException(501, "IFC-Export ist nicht eingerichtet: Paket ifcopenshell fehlt "
                                 "(pip install -r requirements-cad.txt).")
    inhalt = cad.ifc_erzeugen([k.model_dump() for k in ein.koerper], ein.projekt, ein.verteiler_name)
    return _datei(inhalt, "verteiler.ifc", "application/x-step")


@router.post("/dwg-zu-dxf")
async def dwg_zu_dxf(request: Request, datei: UploadFile = File(...), _: Angemeldet = Depends(PFLEGE)) -> Response:
    einst = request.app.state.einstellungen
    if not cad.dwg_verfuegbar(einst.oda_konverter):
        raise HTTPException(501, "DWG-Umwandlung ist nicht eingerichtet. Dafür den kostenlosen ODA File Converter "
                                 "installieren und seinen Pfad in VERTEILER_ODA_KONVERTER eintragen. Bis dahin "
                                 "DWG-Pläne bitte als DXF speichern und hochladen.")
    name = sicherer_dateiname(datei.filename or "")
    if endung(name) != "dwg":
        raise HTTPException(415, "Bitte eine DWG-Datei hochladen.")
    with tempfile.TemporaryDirectory(prefix="verteiler-upload-") as ordner:
        pfad = Path(ordner) / "eingang.dwg"
        await ablage.speichern(datei, pfad, einst.plan_max_bytes, "dwg")
        try:
            dxf = await run_in_threadpool(cad.dwg_zu_dxf, einst.oda_konverter, pfad)
        except cad.KonverterFehler as e:
            raise HTTPException(502, str(e)) from None
    return _datei(dxf, name[:-4] + ".dxf", "image/vnd.dxf")
