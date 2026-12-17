"""Datenmodell des Servers (einzige Stelle). Der Verteiler selbst wird als JSON gespeichert, nicht zerlegt."""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    TypeDecorator,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

ROLLEN = ("admin", "konstruktion", "vertrieb")
KATEGORIEN = ("pumpe", "armatur", "messtechnik", "rohr", "flansch", "sammler", "gestell", "zubehoer", "daemmung")


class UtcZeit(TypeDecorator):
    """Zeitpunkt wird als UTC ohne Zone gespeichert (SQLite und PostgreSQL gleich) und mit Zone zurückgegeben."""
    impl = DateTime()
    cache_ok = True

    def process_bind_param(self, wert, dialect):
        if wert is not None and wert.tzinfo is None:
            raise ValueError("Zeitpunkt ohne Zeitzone")
        return None if wert is None else wert.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, wert, dialect):
        if wert is None:
            return None
        return wert.replace(tzinfo=UTC) if wert.tzinfo is None else wert.astimezone(UTC)


class Basis(DeclarativeBase):
    pass


class Benutzer(Basis):
    __tablename__ = "benutzer"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    rolle: Mapped[str] = mapped_column(String(20))
    passwort_hash: Mapped[str] = mapped_column(String(200))
    muss_passwort_aendern: Mapped[bool] = mapped_column(Boolean, default=True)
    aktiv: Mapped[bool] = mapped_column(Boolean, default=True)


class Sitzung(Basis):
    __tablename__ = "sitzung"
    #: HMAC des Cookie-Werts – das Token selbst wird nie gespeichert
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    csrf: Mapped[str] = mapped_column(String(64))
    benutzer_id: Mapped[int] = mapped_column(ForeignKey("benutzer.id", ondelete="CASCADE"), index=True)
    ablauf: Mapped[datetime] = mapped_column(UtcZeit)
    benutzer: Mapped[Benutzer] = relationship()


class Projekt(Basis):
    __tablename__ = "projekt"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    kunde: Mapped[str] = mapped_column(String(200), default="")
    ort: Mapped[str] = mapped_column(String(200), default="")
    notiz: Mapped[str] = mapped_column(Text, default="")
    verteiler: Mapped[dict] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=1)
    geaendert_am: Mapped[datetime] = mapped_column(UtcZeit)
    #: Verweis statt Namenskopie: wird ein Benutzer gelöscht, bleibt kein Name zurück (DSGVO)
    geaendert_von_id: Mapped[int | None] = mapped_column(ForeignKey("benutzer.id", ondelete="SET NULL"))
    geaendert_von: Mapped[Benutzer | None] = relationship()


class Stand(Basis):
    __tablename__ = "stand"
    __table_args__ = (UniqueConstraint("projekt_id", "nummer"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    projekt_id: Mapped[int] = mapped_column(ForeignKey("projekt.id", ondelete="CASCADE"), index=True)
    nummer: Mapped[int] = mapped_column(Integer)
    titel: Mapped[str] = mapped_column(String(200))
    verteiler: Mapped[dict] = mapped_column(JSON)
    erstellt_am: Mapped[datetime] = mapped_column(UtcZeit)
    erstellt_von_id: Mapped[int | None] = mapped_column(ForeignKey("benutzer.id", ondelete="SET NULL"))
    erstellt_von: Mapped[Benutzer | None] = relationship()


class Plan(Basis):
    __tablename__ = "plan"
    id: Mapped[int] = mapped_column(primary_key=True)
    projekt_id: Mapped[int] = mapped_column(ForeignKey("projekt.id", ondelete="CASCADE"), index=True)
    dateiname: Mapped[str] = mapped_column(String(255))
    art: Mapped[str] = mapped_column(String(10))
    groesse_bytes: Mapped[int] = mapped_column(Integer)
    hochgeladen_am: Mapped[datetime] = mapped_column(UtcZeit)
    #: Name der gespeicherten Datei (zufällig, nie vom Nutzer)
    ablage: Mapped[str] = mapped_column(String(64))
    kalibrierung: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    platzierung: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class Bauteil(Basis):
    __tablename__ = "bauteil"
    id: Mapped[int] = mapped_column(primary_key=True)
    schluessel: Mapped[str] = mapped_column(String(120), unique=True)
    kategorie: Mapped[str] = mapped_column(String(20))
    hersteller: Mapped[str] = mapped_column(String(200), default="")
    bezeichnung: Mapped[str] = mapped_column(String(300))
    artikelnr: Mapped[str] = mapped_column(String(100), default="")
    dn: Mapped[int | None] = mapped_column(Integer, nullable=True)
    masse: Mapped[dict] = mapped_column(JSON, default=dict)
    gewicht_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    preis_eur: Mapped[float | None] = mapped_column(Float, nullable=True)
    #: Endung der hochgeladenen 3D-Datei (glb, gltf, step); None = kein Modell
    modell_endung: Mapped[str | None] = mapped_column(String(10), nullable=True)
    aktiv: Mapped[bool] = mapped_column(Boolean, default=True)


class Vorlage(Basis):
    __tablename__ = "vorlage"
    id: Mapped[int] = mapped_column(primary_key=True)
    titel: Mapped[str] = mapped_column(String(200))
    beschreibung: Mapped[str] = mapped_column(Text, default="")
    verteiler: Mapped[dict] = mapped_column(JSON)
