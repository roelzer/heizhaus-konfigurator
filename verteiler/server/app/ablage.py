"""Dateiablage für Pläne und Bauteil-Modelle. Dateien liegen unter zufälligen Namen im Datenordner –
der Name vom Nutzer wird nie als Pfad verwendet (keine Pfad-Tricks möglich)."""
from __future__ import annotations

import secrets
import shutil
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.dateitypen import KOPF_BYTES, kopf_passt
from app.konfig import Einstellungen

_STUECK = 1024 * 1024


def plan_ordner(einst: Einstellungen, projekt_id: int) -> Path:
    return einst.dateien_ordner / "plaene" / str(int(projekt_id))


def modell_pfad(einst: Einstellungen, bauteil_id: int) -> Path:
    return einst.dateien_ordner / "modelle" / str(int(bauteil_id))


def neuer_ablagename() -> str:
    return secrets.token_hex(16)


async def speichern(datei: UploadFile, ziel: Path, max_bytes: int, pruefart: str) -> int:
    """Schreibt den Upload gestückelt nach `ziel` (höchstens `max_bytes`) und prüft den Dateikopf.
    Bei jedem Fehler bleibt keine Datei zurück. Rückgabe: Größe in Bytes."""
    ziel.parent.mkdir(parents=True, exist_ok=True)
    teil = ziel.with_name(ziel.name + ".teil")
    groesse = 0
    kopf = b""
    try:
        with teil.open("wb") as aus:
            while stueck := await datei.read(_STUECK):
                groesse += len(stueck)
                if groesse > max_bytes:
                    raise HTTPException(413, f"Die Datei ist zu groß (höchstens {max_groesse_text(max_bytes)}).")
                if len(kopf) < KOPF_BYTES:
                    kopf += stueck[: KOPF_BYTES - len(kopf)]
                aus.write(stueck)
        if groesse == 0:
            raise HTTPException(400, "Die Datei ist leer.")
        if not kopf_passt(pruefart, kopf):
            raise HTTPException(415, "Der Dateiinhalt passt nicht zur Endung.")
        teil.replace(ziel)
    finally:
        teil.unlink(missing_ok=True)
    return groesse


def max_groesse_text(max_bytes: int) -> str:
    mb = 1024 * 1024
    return f"{max_bytes // mb} MB" if max_bytes >= mb else f"{max_bytes} Bytes"


def projekt_ordner_loeschen(einst: Einstellungen, projekt_id: int) -> None:
    ordner = plan_ordner(einst, projekt_id)
    if ordner.exists():
        shutil.rmtree(ordner)
