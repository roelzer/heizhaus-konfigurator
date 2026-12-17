"""App-Fabrik: `uvicorn --factory app.main:app_aus_umgebung`."""
from __future__ import annotations

import logging
import os
import secrets
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.csv_import import ImportFehler, importieren
from app.groessen import GroessenGrenze
from app.konfig import ERSTPASSWORT_DATEI, Einstellungen, Startfehler
from app.modelle import Basis, Bauteil, Benutzer
from app.routen import auth, bauteile, benutzer, cad, plaene, projekte
from app.sicherheit import Anmeldebremse, passwort_fehler, passwort_hashen, passwort_pruefen

API = "/api/v1"

DEMO_NUTZER = (
    ("admin@verteiler.local", "Administrator", "admin"),
    ("konstruktion@verteiler.local", "Konstruktion (Demo)", "konstruktion"),
    ("vertrieb@verteiler.local", "Vertrieb (Demo)", "vertrieb"),
)


def _jetzt() -> datetime:
    return datetime.now(UTC)


def _engine(einst: Einstellungen):
    if einst.datenbank_url is None:
        einst.daten_ordner.mkdir(parents=True, exist_ok=True)
    engine = create_engine(einst.db_url)
    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def _fremdschluessel(verbindung, _):
            # SQLite prüft Fremdschlüssel (ON DELETE CASCADE) nur mit diesem Schalter
            verbindung.execute("PRAGMA foreign_keys=ON")
    return engine


def _benutzer_einrichten(einst: Einstellungen, fabrik) -> None:
    with fabrik() as db:
        vorhanden = db.scalars(select(Benutzer)).all()
        if not vorhanden:
            if einst.produktion:
                if not einst.admin_email or not einst.admin_passwort or passwort_fehler(einst.admin_passwort):
                    raise Startfehler("Erststart in Produktion: VERTEILER_ADMIN_EMAIL und VERTEILER_ADMIN_PASSWORT "
                                      "(mindestens 12 Zeichen) setzen.")
                db.add(Benutzer(email=einst.admin_email.strip().lower(), name="Administrator", rolle="admin",
                                passwort_hash=passwort_hashen(einst.admin_passwort), muss_passwort_aendern=True))
            else:
                erst = einst.erstes_passwort or _erstpasswort_erzeugen(einst)
                hash_ = passwort_hashen(erst)
                for email, name, rolle in DEMO_NUTZER:
                    db.add(Benutzer(email=email, name=name, rolle=rolle, passwort_hash=hash_, muss_passwort_aendern=True))
            db.commit()
        elif einst.produktion:
            # Demo-Konten aus der Entwicklung (auch mit früherem, öffentlich bekanntem Passwort) nie in Produktion
            demo = [b.email for b in vorhanden if b.email.endswith("@verteiler.local")]
            if demo:
                raise Startfehler("In Produktion gibt es noch Demo-Konten aus der Entwicklung (" + ", ".join(sorted(demo))
                                  + "). Bitte eine neue Datenbank verwenden oder diese Konten vorher löschen.")
            datei = einst.daten_ordner / ERSTPASSWORT_DATEI
            erst = datei.read_text(encoding="utf-8").strip().splitlines()[-1] if datei.exists() else None
            if erst and any(passwort_pruefen(erst, b.passwort_hash) for b in vorhanden):
                raise Startfehler("In Produktion hat noch ein Benutzer das Erst-Passwort aus der Entwicklung. "
                                  "Erst ändern oder den Benutzer löschen.")


def _erstpasswort_erzeugen(einst: Einstellungen) -> str:
    """Zufälliges Erst-Passwort für die Demo-Nutzer; steht nur in einer Datei im Datenordner (Rechte 600)."""
    erst = secrets.token_urlsafe(12)
    einst.daten_ordner.mkdir(parents=True, exist_ok=True)
    datei = einst.daten_ordner / ERSTPASSWORT_DATEI
    datei.write_text("Erst-Passwort fuer admin@, konstruktion@ und vertrieb@verteiler.local (muss beim ersten "
                     "Anmelden geaendert werden). Diese Datei nach dem Aendern loeschen.\n" + erst + "\n", encoding="utf-8")
    try:
        os.chmod(datei, 0o600)
    except OSError:
        pass
    logging.getLogger("verteiler").warning("Erst-Passwort der Demo-Nutzer steht in %s", datei)
    return erst


def _beispiel_bauteile_laden(einst: Einstellungen, fabrik) -> None:
    """Nur beim allerersten Start (leere Bibliothek). Ein Fehler in der Beispieldatei verhindert den Start sichtbar."""
    with fabrik() as db:
        if db.scalar(select(Bauteil.id).limit(1)) is not None:
            return
        try:
            ergebnis = importieren(db, einst.beispiel_bauteile.read_bytes())
        except (OSError, ImportFehler) as e:
            raise Startfehler(f"Beispiel-Bauteile {einst.beispiel_bauteile} nicht lesbar: {e}") from e
        if ergebnis.fehler:
            db.rollback()
            erster = ergebnis.fehler[0]
            raise Startfehler(f"Beispiel-Bauteile fehlerhaft, Zeile {erster['zeile']}: {erster['text']}")
        db.commit()


def _ungueltig(_: Request, fehler: RequestValidationError) -> JSONResponse:
    teile = []
    for f in fehler.errors()[:5]:
        ort = ".".join(str(x) for x in f.get("loc", ()) if x not in ("body", "query", "path"))
        teile.append(f"{ort}: {f.get('msg', '')}" if ort else str(f.get("msg", "")))
    return JSONResponse(status_code=422, content={"detail": "Ungültige Eingabe – " + "; ".join(teile)})


_KOPFZEILEN = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer"}


async def _sicherheits_kopfzeilen(request: Request, weiter):
    antwort = await weiter(request)
    for name, wert in _KOPFZEILEN.items():
        antwort.headers.setdefault(name, wert)
    if request.url.path.startswith(API):
        antwort.headers["Cache-Control"] = "no-store"  # Projekt- und Benutzerdaten nicht in Zwischenspeichern
    if request.app.state.einstellungen.produktion:
        # Produktion läuft nur hinter HTTPS (siehe README): Browser sollen nie auf http zurückfallen
        antwort.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
    return antwort


@asynccontextmanager
async def _lebenszyklus(app: FastAPI) -> AsyncIterator[None]:
    yield
    app.state.engine.dispose()  # Datenbankverbindungen beim Beenden sauber schließen


def erstelle_app(einst: Einstellungen, uhr: Callable[[], datetime] = _jetzt) -> FastAPI:
    einst.pruefen()
    engine = _engine(einst)
    fabrik = sessionmaker(engine, expire_on_commit=False)
    try:
        Basis.metadata.create_all(engine)
        _benutzer_einrichten(einst, fabrik)
        _beispiel_bauteile_laden(einst, fabrik)
    except BaseException:
        engine.dispose()  # Verbindungen schließen, der Startfehler selbst geht unverändert weiter
        raise

    app = FastAPI(title="Verteiler-Konfigurator", version="1.0", openapi_url=None if einst.produktion else "/openapi.json",
                  docs_url=None if einst.produktion else "/docs", redoc_url=None, lifespan=_lebenszyklus)
    app.state.einstellungen = einst
    app.state.engine = engine
    app.state.sitzungsfabrik = fabrik
    app.state.uhr = uhr
    app.state.bremse = Anmeldebremse(uhr)
    app.add_exception_handler(RequestValidationError, _ungueltig)
    app.include_router(auth.router, prefix=API)
    app.include_router(benutzer.router, prefix=API)
    app.include_router(projekte.router, prefix=API)
    app.include_router(plaene.router, prefix=API)
    app.include_router(bauteile.router, prefix=API)
    app.include_router(cad.router, prefix=API)
    app.add_middleware(GroessenGrenze, einstellungen=einst)
    app.middleware("http")(_sicherheits_kopfzeilen)
    if (einst.oberflaeche_ordner / "index.html").is_file():
        # nach den API-Routen eingehängt: /api/... gewinnt immer
        app.mount("/", StaticFiles(directory=einst.oberflaeche_ordner, html=True), name="oberflaeche")
    return app


def app_aus_umgebung() -> FastAPI:
    return erstelle_app(Einstellungen.aus_umgebung())
