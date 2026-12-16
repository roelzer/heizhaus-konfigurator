"""Kleine gemeinsame Bausteine der Endpunkte (Zeitformat, Suche, Grenzen)."""
from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import HTTPException
from pydantic import AfterValidator, StringConstraints

from app.modelle import Benutzer

#: Vertrag: jede Liste höchstens 500 Einträge
LISTE_MAX = 500
GELOESCHTER_BENUTZER = "(gelöschter Benutzer)"


def _nicht_leer(text: str) -> str:
    if not text.strip():
        raise ValueError("darf nicht leer sein")
    return text.strip()


#: Pflichttext (z. B. Name, Titel): nicht leer, höchstens 200 Zeichen
Titel = Annotated[str, StringConstraints(max_length=200), AfterValidator(_nicht_leer)]
Kurztext = Annotated[str, StringConstraints(max_length=200)]
Langtext = Annotated[str, StringConstraints(max_length=20_000)]


def zeit_text(zeit: datetime) -> str:
    return zeit.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def name_von(b: Benutzer | None) -> str:
    return b.name if b else GELOESCHTER_BENUTZER


def nicht_gefunden(was: str) -> HTTPException:
    return HTTPException(404, f"{was} nicht gefunden.")


def like_muster(suche: str) -> str:
    """Suchtext für LIKE: % und _ gelten als normale Zeichen (Escape-Zeichen ist \\)."""
    sicher = suche.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{sicher.lower()}%"


def json_groesse_pruefen(wert: Any, max_bytes: int, feld: str) -> None:
    if len(json.dumps(wert, ensure_ascii=False).encode()) > max_bytes:
        raise HTTPException(413, f"{feld} ist zu groß (höchstens {max_bytes // 1024} KB).")
