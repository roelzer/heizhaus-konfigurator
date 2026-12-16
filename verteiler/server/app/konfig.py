"""Einstellungen des Servers. Alle Werte kommen aus Umgebungsvariablen `VERTEILER_*` (siehe README)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

SERVER_ORDNER = Path(__file__).resolve().parents[1]

#: Beispiel-Passwort laut Vertrag (nur Entwicklung, muss beim ersten Anmelden geändert werden)
# dev-team: sicher – vom API-Vertrag vorgegebenes, öffentlich dokumentiertes Erstpasswort; Produktion startet damit nicht
BEISPIEL_PASSWORT = "Entwicklung-Nur-Lokal-2026!"
#: Ersatz-Geheimnis für die Entwicklung; in Produktion verboten
ENTWICKLUNGS_GEHEIMNIS = "entwicklung-nur-lokal-kein-echtes-geheimnis"

MB = 1024 * 1024


class Startfehler(RuntimeError):
    """Der Server darf mit diesen Einstellungen nicht starten."""


@dataclass(frozen=True)
class Einstellungen:
    umgebung: str = "entwicklung"
    geheimnis: str = ENTWICKLUNGS_GEHEIMNIS
    #: None = SQLite-Datei `verteiler.db` im Datenordner
    datenbank_url: str | None = None
    daten_ordner: Path = SERVER_ORDNER / "daten"
    oberflaeche_ordner: Path = SERVER_ORDNER.parent / "dist"
    beispiel_bauteile: Path = SERVER_ORDNER / "daten" / "bauteile_beispiel.csv"
    #: Pfad zum ODA File Converter; None = DWG-Umwandlung nicht eingerichtet
    oda_konverter: str | None = None
    #: Erst-Admin in Produktion (nur, solange es noch keinen Benutzer gibt)
    admin_email: str | None = None
    admin_passwort: str | None = None
    sitzung_stunden: int = 12
    plan_max_bytes: int = 100 * MB
    modell_max_bytes: int = 50 * MB
    import_max_bytes: int = 5 * MB
    json_max_bytes: int = 1 * MB

    @property
    def produktion(self) -> bool:
        return self.umgebung == "produktion"

    @property
    def db_url(self) -> str:
        return self.datenbank_url or f"sqlite:///{self.daten_ordner / 'verteiler.db'}"

    @property
    def dateien_ordner(self) -> Path:
        return self.daten_ordner / "dateien"

    def pruefen(self) -> None:
        if self.umgebung not in ("entwicklung", "produktion"):
            raise Startfehler("VERTEILER_UMGEBUNG muss 'entwicklung' oder 'produktion' sein.")
        if self.produktion and (len(self.geheimnis) < 32 or self.geheimnis == ENTWICKLUNGS_GEHEIMNIS):
            raise Startfehler("In Produktion muss VERTEILER_GEHEIMNIS gesetzt sein (mindestens 32 Zeichen).")
        if self.produktion and self.admin_passwort == BEISPIEL_PASSWORT:
            raise Startfehler("In Produktion ist das Beispiel-Passwort nicht erlaubt.")

    @classmethod
    def aus_umgebung(cls) -> Einstellungen:
        u = os.environ.get
        werte: dict = {
            "umgebung": u("VERTEILER_UMGEBUNG", "entwicklung"),
            "geheimnis": u("VERTEILER_GEHEIMNIS") or ENTWICKLUNGS_GEHEIMNIS,
            "datenbank_url": u("VERTEILER_DATENBANK_URL") or None,
            "oda_konverter": u("VERTEILER_ODA_KONVERTER") or None,
            "admin_email": u("VERTEILER_ADMIN_EMAIL") or None,
            "admin_passwort": u("VERTEILER_ADMIN_PASSWORT") or None,
        }
        if u("VERTEILER_DATEN_ORDNER"):
            werte["daten_ordner"] = Path(u("VERTEILER_DATEN_ORDNER"))
        return cls(**werte)
