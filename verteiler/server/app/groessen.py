"""Frühe Größenbegrenzung des Anfragekörpers (ASGI-Middleware). Vorbild: ENERPIPE-CRM `core/upload_limit.py`.

JSON-Anfragen höchstens 1 MB, Uploads ihre eigene Grenze plus Platz für den Multipart-Rahmen. Gezählt werden die
tatsächlich gelesenen Bytes, damit auch Anfragen ohne (oder mit falscher) Längenangabe begrenzt sind. Die genaue
Dateigrenze prüft danach die Ablage beim Schreiben.
"""
from __future__ import annotations

import re

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.ablage import max_groesse_text
from app.konfig import MB, Einstellungen

_RAHMEN = 1 * MB


def _erlaubt(einst: Einstellungen, methode: str, pfad: str) -> tuple[int, int]:
    """(Grenze für den ganzen Körper, Grenze laut Meldung)."""
    if methode == "POST":
        datei = None
        if re.fullmatch(r"/api/v1/projekte/\d+/plaene/?", pfad) or pfad.rstrip("/") == "/api/v1/cad/dwg-zu-dxf":
            datei = einst.plan_max_bytes
        elif re.fullmatch(r"/api/v1/bauteile/\d+/modell/?", pfad):
            datei = einst.modell_max_bytes
        elif pfad.rstrip("/") == "/api/v1/bauteile/import":
            datei = einst.import_max_bytes
        if datei is not None:
            return datei + _RAHMEN, datei
    return einst.json_max_bytes, einst.json_max_bytes


class _ZuGross(Exception):
    pass


class GroessenGrenze:
    def __init__(self, app: ASGIApp, einstellungen: Einstellungen) -> None:
        self.app = app
        self.einst = einstellungen

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        grenze, anzeige = _erlaubt(self.einst, scope["method"], scope["path"])
        antwort = JSONResponse(status_code=413, content={
            "detail": f"Die Anfrage ist zu groß (höchstens {max_groesse_text(anzeige)})."})
        laenge = dict(scope["headers"]).get(b"content-length")
        if laenge and laenge.isdigit() and int(laenge) > grenze:
            await antwort(scope, receive, send)
            return
        gelesen = 0
        zu_gross = False
        gesendet = False

        async def zaehlend():
            nonlocal gelesen, zu_gross
            nachricht = await receive()
            if nachricht["type"] == "http.request":
                gelesen += len(nachricht.get("body", b""))
                if gelesen > grenze:
                    zu_gross = True
                    raise _ZuGross
            return nachricht

        async def sendend(nachricht) -> None:
            nonlocal gesendet
            # FastAPI macht aus dem Lesefehler sonst eine 400/500-Antwort; dann gilt stattdessen 413
            if zu_gross:
                return
            gesendet = True
            await send(nachricht)

        try:
            await self.app(scope, zaehlend, sendend)
        except _ZuGross:
            if gesendet:  # Antwort lief schon: nichts mehr zu ersetzen
                raise
        if zu_gross and not gesendet:
            await antwort(scope, receive, send)
