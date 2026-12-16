"""/bauteile, /katalog, /vorlagen: Bauteilbibliothek mit CSV-Import und 3D-Modellen, Katalog für die Stückliste."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app import ablage
from app.csv_import import DN_MAX, ImportFehler, KeinText, importieren
from app.dateitypen import MODELL_ENDUNGEN, endung, sicherer_dateiname
from app.deps import ALLE, NUR_ADMIN, PFLEGE, Angemeldet, get_db
from app.hilfen import LISTE_MAX, Langtext, Titel, like_muster, nicht_gefunden
from app.modelle import Bauteil, Vorlage
from app.routen.plaene import datei_antwort

router = APIRouter(tags=["Bauteile"])

Kategorie = Literal["pumpe", "armatur", "messtechnik", "rohr", "flansch", "sammler", "gestell", "zubehoer", "daemmung"]
Schluessel = Annotated[str, StringConstraints(max_length=120, strip_whitespace=True, min_length=1)]
Text200 = Annotated[str, StringConstraints(max_length=200)]
Zahl = Annotated[float, Field(ge=0, allow_inf_nan=False)]
Nennweite = Annotated[int, Field(ge=1, le=DN_MAX)]


class BauteilNeu(BaseModel):
    schluessel: Schluessel
    kategorie: Kategorie
    hersteller: Text200 = ""
    bezeichnung: Annotated[str, StringConstraints(max_length=300, strip_whitespace=True, min_length=1)]
    artikelnr: Annotated[str, StringConstraints(max_length=100)] = ""
    dn: Nennweite | None = None
    masse: dict = Field(default_factory=dict)
    gewicht_kg: Zahl | None = None
    preis_eur: Zahl | None = None
    aktiv: bool = True


class BauteilAendern(BaseModel):
    schluessel: Schluessel | None = None
    kategorie: Kategorie | None = None
    hersteller: Text200 | None = None
    bezeichnung: Annotated[str, StringConstraints(max_length=300, strip_whitespace=True, min_length=1)] | None = None
    artikelnr: Annotated[str, StringConstraints(max_length=100)] | None = None
    dn: Nennweite | None = None
    masse: dict | None = None
    gewicht_kg: Zahl | None = None
    preis_eur: Zahl | None = None
    aktiv: bool | None = None


#: Felder, die auf null gesetzt werden dürfen (alle übrigen: null = Fehler)
_LEERBAR = {"dn", "gewicht_kg", "preis_eur"}


class VorlageNeu(BaseModel):
    titel: Titel
    beschreibung: Langtext = ""
    verteiler: dict


def aus(b: Bauteil) -> dict:
    return {"id": b.id, "schluessel": b.schluessel, "kategorie": b.kategorie, "hersteller": b.hersteller,
            "bezeichnung": b.bezeichnung, "artikelnr": b.artikelnr, "dn": b.dn, "masse": b.masse,
            "gewicht_kg": b.gewicht_kg, "preis_eur": b.preis_eur, "modell_datei": b.modell_endung is not None,
            "aktiv": b.aktiv}


def _laden(db: Session, bauteil_id: int) -> Bauteil:
    b = db.get(Bauteil, bauteil_id)
    if b is None:
        raise nicht_gefunden("Bauteil")
    return b


def _schluessel_frei(db: Session, schluessel: str, ausser_id: int | None = None) -> None:
    anderes = db.scalar(select(Bauteil).where(Bauteil.schluessel == schluessel))
    if anderes is not None and anderes.id != ausser_id:
        raise HTTPException(409, f"Den Schlüssel „{schluessel}“ gibt es schon.")


@router.get("/bauteile")
def liste(kategorie: Kategorie | None = None, suche: str = Query("", max_length=200), _: Angemeldet = Depends(ALLE),
          db: Session = Depends(get_db)) -> list[dict]:
    abfrage = select(Bauteil).order_by(Bauteil.kategorie, Bauteil.schluessel).limit(LISTE_MAX)
    if kategorie:
        abfrage = abfrage.where(Bauteil.kategorie == kategorie)
    if suche.strip():
        muster = like_muster(suche.strip())
        abfrage = abfrage.where(or_(*(func.lower(f).like(muster, escape="\\") for f in
                                      (Bauteil.schluessel, Bauteil.bezeichnung, Bauteil.hersteller, Bauteil.artikelnr))))
    return [aus(b) for b in db.scalars(abfrage)]


@router.post("/bauteile", status_code=201)
def anlegen(ein: BauteilNeu, _: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> dict:
    _schluessel_frei(db, ein.schluessel)
    b = Bauteil(**ein.model_dump())
    db.add(b)
    db.commit()
    return aus(b)


@router.post("/bauteile/import")
async def csv_import(request: Request, datei: UploadFile = File(...), _: Angemeldet = Depends(PFLEGE),
                     db: Session = Depends(get_db)) -> dict:
    if endung(sicherer_dateiname(datei.filename or "")) not in ("csv", "txt"):
        raise HTTPException(415, "Bitte eine CSV-Datei (Endung .csv) hochladen.")
    grenze = request.app.state.einstellungen.import_max_bytes
    roh = await datei.read(grenze + 1)
    if len(roh) > grenze:
        raise HTTPException(413, f"Die Datei ist zu groß (höchstens {ablage.max_groesse_text(grenze)}).")
    try:
        ergebnis = importieren(db, roh)
    except KeinText as e:
        raise HTTPException(415, str(e)) from None
    except ImportFehler as e:
        raise HTTPException(400, str(e)) from None
    db.commit()
    return ergebnis.als_dict()


@router.patch("/bauteile/{bauteil_id}")
def aendern(bauteil_id: int, ein: BauteilAendern, _: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> dict:
    b = _laden(db, bauteil_id)
    for feld in ein.model_fields_set:
        wert = getattr(ein, feld)
        if wert is None and feld not in _LEERBAR:
            raise HTTPException(422, f"Ungültige Eingabe – {feld}: darf nicht leer sein")
        if feld == "schluessel":
            _schluessel_frei(db, wert, b.id)
        setattr(b, feld, wert)
    db.commit()
    return aus(b)


@router.delete("/bauteile/{bauteil_id}", status_code=204)
def loeschen(bauteil_id: int, request: Request, _: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> Response:
    b = _laden(db, bauteil_id)
    db.delete(b)
    db.commit()
    ablage.modell_pfad(request.app.state.einstellungen, bauteil_id).unlink(missing_ok=True)
    return Response(status_code=204)


@router.post("/bauteile/{bauteil_id}/modell")
async def modell_hochladen(bauteil_id: int, request: Request, datei: UploadFile = File(...),
                           _: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> dict:
    b = _laden(db, bauteil_id)
    art = endung(sicherer_dateiname(datei.filename or ""))
    if art not in MODELL_ENDUNGEN:
        raise HTTPException(415, f"Dieser Dateityp ist nicht erlaubt. Erlaubt: {', '.join(MODELL_ENDUNGEN)}.")
    einst = request.app.state.einstellungen
    # erst in eine neue Datei, dann ersetzen: Ein abgelehnter Upload lässt das bisherige Modell unberührt
    ziel = ablage.modell_pfad(einst, bauteil_id)
    neu = ziel.with_name(ziel.name + "." + ablage.neuer_ablagename())
    await ablage.speichern(datei, neu, einst.modell_max_bytes, MODELL_ENDUNGEN[art])
    neu.replace(ziel)
    b.modell_endung = "step" if art == "stp" else art
    db.commit()
    return aus(b)


@router.get("/bauteile/{bauteil_id}/modell")
def modell_laden(bauteil_id: int, request: Request, _: Angemeldet = Depends(ALLE),
                 db: Session = Depends(get_db)) -> FileResponse:
    b = _laden(db, bauteil_id)
    pfad = ablage.modell_pfad(request.app.state.einstellungen, bauteil_id)
    if b.modell_endung is None:
        raise nicht_gefunden("3D-Modell")
    if not pfad.is_file():
        raise HTTPException(500, "Die Modelldatei fehlt in der Ablage.")
    return datei_antwort(pfad, f"bauteil-{b.id}.{b.modell_endung}", b.modell_endung)


@router.get("/katalog")
def katalog(_: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> list[dict]:
    abfrage = select(Bauteil).where(Bauteil.aktiv.is_(True)).order_by(Bauteil.schluessel).limit(LISTE_MAX)
    return [{"schluessel": b.schluessel, "artikelnr": b.artikelnr, "bezeichnung": b.bezeichnung,
             "preis_eur": b.preis_eur, "gewicht_kg": b.gewicht_kg, "hersteller": b.hersteller}
            for b in db.scalars(abfrage)]


def vorlage_aus(v: Vorlage) -> dict:
    return {"id": v.id, "titel": v.titel, "beschreibung": v.beschreibung, "verteiler": v.verteiler}


@router.get("/vorlagen", tags=["Vorlagen"])
def vorlagen(_: Angemeldet = Depends(ALLE), db: Session = Depends(get_db)) -> list[dict]:
    return [vorlage_aus(v) for v in db.scalars(select(Vorlage).order_by(Vorlage.titel, Vorlage.id).limit(LISTE_MAX))]


@router.post("/vorlagen", status_code=201, tags=["Vorlagen"])
def vorlage_anlegen(ein: VorlageNeu, _: Angemeldet = Depends(PFLEGE), db: Session = Depends(get_db)) -> dict:
    v = Vorlage(titel=ein.titel, beschreibung=ein.beschreibung, verteiler=ein.verteiler)
    db.add(v)
    db.commit()
    return vorlage_aus(v)


@router.delete("/vorlagen/{vorlage_id}", status_code=204, tags=["Vorlagen"])
def vorlage_loeschen(vorlage_id: int, _: Angemeldet = Depends(NUR_ADMIN), db: Session = Depends(get_db)) -> Response:
    v = db.get(Vorlage, vorlage_id)
    if v is None:
        raise nicht_gefunden("Vorlage")
    db.delete(v)
    db.commit()
    return Response(status_code=204)
