"""CSV-Import der Bauteilbibliothek (Semikolon, UTF-8 oder Windows-1252, deutsche Zahlen).

Gültige Zeilen werden übernommen, fehlerhafte mit Zeilennummer gemeldet. Schlüssel eines Bauteils ist `schluessel`:
gibt es ihn schon, wird das Bauteil aktualisiert.
"""
from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dateitypen import ist_text
from app.modelle import KATEGORIEN, Bauteil

SPALTEN = ("schluessel", "kategorie", "hersteller", "bezeichnung", "artikelnr", "dn", "gewicht_kg", "preis_eur")
#: Feld -> höchste Länge (wie in modelle.Bauteil)
TEXT_MAX = {"schluessel": 120, "hersteller": 200, "bezeichnung": 300, "artikelnr": 100}
DN_MAX = 3000

# ganze Zahl mit optionalen Tausenderpunkten (immer Dreiergruppen), optional Komma und Nachkommastellen
_ZAHL_DE = re.compile(r"^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$")


class ImportFehler(ValueError):
    """Die Datei als Ganzes ist unbrauchbar (z. B. Kopfzeile fehlt)."""


class KeinText(ImportFehler):
    """Die Datei ist gar keine Textdatei (z. B. Excel oder Binärdaten)."""


def zahl_de(text: str) -> float | None:
    """Deutsche Zahl: `1.250,50` → 1250.5, `1.000` → 1000. Leer → None. Ein Punkt ohne Dreiergruppe (`12.5`)
    ist mehrdeutig und wird abgelehnt statt still falsch gelesen."""
    text = text.strip()
    if not text:
        return None
    treffer = _ZAHL_DE.match(text)
    if not treffer:
        raise ValueError(f"„{text}“ ist keine Zahl im deutschen Format (z. B. 1.250,50)")
    ganz, nachkomma = treffer.groups()
    return float(ganz.replace(".", "") + ("." + nachkomma if nachkomma else ""))


def dn_lesen(text: str) -> int | None:
    text = text.strip()
    if not text:
        return None
    treffer = re.fullmatch(r"(?:DN\s*)?(\d{1,4})", text, re.IGNORECASE)
    if not treffer or not 1 <= int(treffer.group(1)) <= DN_MAX:
        raise ValueError(f"„{text}“ ist keine Nennweite (z. B. 80 oder DN 80)")
    return int(treffer.group(1))


def text_lesen(roh: bytes) -> str:
    if not ist_text(roh[:8192]):
        raise KeinText("Die Datei ist keine Textdatei (CSV).")
    try:
        return roh.decode("utf-8-sig")
    except UnicodeDecodeError:
        pass  # kein UTF-8: dann muss es Windows-1252 sein (Excel unter Windows)
    try:
        return roh.decode("cp1252")
    except UnicodeDecodeError:
        raise ImportFehler("Die Kodierung der Datei wurde nicht erkannt (erwartet UTF-8 oder Windows-1252).") from None


@dataclass
class Ergebnis:
    neu: int = 0
    geaendert: int = 0
    fehler: list[dict] = field(default_factory=list)

    def als_dict(self) -> dict:
        return {"neu": self.neu, "geaendert": self.geaendert, "fehler": self.fehler}


def _zeile_pruefen(werte: dict[str, str]) -> dict:
    """Prüft eine Zeile; ValueError mit deutschem Text bei Fehlern."""
    w = {k: v.strip() for k, v in werte.items()}
    for pflicht in ("schluessel", "bezeichnung"):
        if not w[pflicht]:
            raise ValueError(f"Spalte {pflicht} ist leer")
    for feld_, laenge in TEXT_MAX.items():
        if len(w[feld_]) > laenge:
            raise ValueError(f"Spalte {feld_} ist länger als {laenge} Zeichen")
    if w["kategorie"] not in KATEGORIEN:
        raise ValueError(f"Kategorie „{w['kategorie']}“ unbekannt (erlaubt: {', '.join(KATEGORIEN)})")
    daten = {k: w[k] for k in ("schluessel", "kategorie", "hersteller", "bezeichnung", "artikelnr")}
    try:
        daten["dn"] = dn_lesen(w["dn"])
    except ValueError as e:
        raise ValueError(f"Spalte dn: {e}") from None
    for zahl in ("gewicht_kg", "preis_eur"):
        try:
            daten[zahl] = zahl_de(w[zahl])
        except ValueError as e:
            raise ValueError(f"Spalte {zahl}: {e}") from None
    return daten


def importieren(db: Session, roh: bytes) -> Ergebnis:
    """Liest die CSV und übernimmt gültige Zeilen in die Sitzung. Speichern (commit) entscheidet der Aufrufer."""
    if not roh:
        raise ImportFehler("Die Datei ist leer.")
    text = text_lesen(roh)
    leser = csv.reader(io.StringIO(text, newline=""), delimiter=";")
    kopf = next(leser, None)
    namen = [k.strip().lower() for k in kopf or []]
    fehlend = [s for s in SPALTEN if s not in namen]
    if fehlend:
        raise ImportFehler(f"In der Kopfzeile fehlen Spalten: {', '.join(fehlend)} "
                           f"(erwartet: {';'.join(SPALTEN)}).")
    ergebnis = Ergebnis()
    gesehen: dict[str, int] = {}
    vorhanden = {b.schluessel: b for b in db.scalars(select(Bauteil))}
    for zeile in leser:
        if not any(z.strip() for z in zeile):
            continue
        nummer = leser.line_num  # physische Zeile in der Datei (auch bei Leerzeilen und Umbrüchen in Anführungszeichen)
        if len(zeile) != len(namen):
            ergebnis.fehler.append({"zeile": nummer, "text": f"Zeile hat {len(zeile)} statt {len(namen)} Spalten."})
            continue
        try:
            daten = _zeile_pruefen(dict(zip(namen, zeile, strict=True)))
        except ValueError as e:
            ergebnis.fehler.append({"zeile": nummer, "text": f"{e}."})
            continue
        if daten["schluessel"] in gesehen:
            ergebnis.fehler.append({"zeile": nummer, "text": f"Schlüssel „{daten['schluessel']}“ doppelt "
                                                             f"(schon in Zeile {gesehen[daten['schluessel']]})."})
            continue
        gesehen[daten["schluessel"]] = nummer
        alt = vorhanden.get(daten["schluessel"])
        if alt is None:
            db.add(Bauteil(**daten, masse={}, aktiv=True))
            ergebnis.neu += 1
        elif any(getattr(alt, k) != v for k, v in daten.items()):
            for k, v in daten.items():
                setattr(alt, k, v)
            ergebnis.geaendert += 1
    return ergebnis
