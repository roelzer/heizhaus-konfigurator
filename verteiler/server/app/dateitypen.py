"""Erlaubte Dateiendungen und grobe Inhaltsprüfung (Magic Bytes bzw. Textkopf). Vorbild: ENERPIPE-CRM `core/dateitypen.py`.

Eine Datei wird NICHT nur nach der Endung angenommen: Der Dateianfang muss zur Endung passen, sonst 415.
"""
from __future__ import annotations

import re
import unicodedata

#: Endung -> Art der Kopfprüfung
PLAN_ENDUNGEN = {
    "dxf": "dxf", "dwg": "dwg", "pdf": "pdf", "png": "png", "jpg": "jpeg", "jpeg": "jpeg",
    "ifc": "iso10303", "step": "iso10303", "stp": "iso10303", "obj": "text", "gltf": "json", "glb": "glb",
    "las": "las", "json": "json",  # json: Heizhaus-Datei aus dem Heizhaus-Konfigurator (*.heizhaus.json)
}
MODELL_ENDUNGEN = {"glb": "glb", "gltf": "json", "step": "iso10303", "stp": "iso10303"}

MIME = {"pdf": "application/pdf", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
        "glb": "model/gltf-binary", "gltf": "model/gltf+json", "dxf": "image/vnd.dxf", "dwg": "image/vnd.dwg"}

#: so viele Bytes vom Dateianfang werden geprüft
KOPF_BYTES = 8192

_BOM = b"\xef\xbb\xbf"


def endung(dateiname: str) -> str:
    return dateiname.rsplit(".", 1)[-1].lower() if "." in dateiname else ""


def ist_text(kopf: bytes) -> bool:
    """Klartext: keine NUL-Bytes und kaum Steuerzeichen am Dateianfang."""
    if b"\x00" in kopf:
        return False
    steuer = sum(1 for b in kopf if b < 9 or 13 < b < 32)
    return steuer <= max(1, len(kopf) // 100)


def kopf_passt(art: str, kopf: bytes) -> bool:
    text = kopf.removeprefix(_BOM)
    if art == "pdf":
        return b"%PDF-" in kopf[:1024]
    if art == "png":
        return kopf.startswith(b"\x89PNG\r\n\x1a\n")
    if art == "jpeg":
        return kopf.startswith(b"\xff\xd8\xff")
    if art == "dwg":
        return re.match(rb"AC1\d{3}", kopf) is not None
    if art == "dxf":
        if kopf.startswith(b"AutoCAD Binary DXF"):
            return True
        # Textformat: Gruppencode 0 + SECTION, davor höchstens Kommentarzeilen (Gruppencode 999)
        return ist_text(text) and re.match(rb"(\s*999\r?\n[^\n]*\n)*\s*0\s*\r?\n\s*SECTION", text) is not None
    if art == "iso10303":  # STEP und IFC (Klartext-Austauschformat ISO 10303-21)
        return ist_text(text) and text.lstrip().startswith(b"ISO-10303-21;")
    if art == "glb":
        return kopf.startswith(b"glTF")
    if art == "las":  # Punktwolke (ASPRS LAS), LAZ ist nicht erlaubt
        return kopf.startswith(b"LASF")
    if art == "json":
        return ist_text(text) and text.lstrip().startswith(b"{")
    if art == "text":
        return ist_text(text)
    raise ValueError(f"unbekannte Prüfart {art}")


def sicherer_dateiname(roh: str) -> str:
    """Anzeigename ohne Pfadanteile und Steuerzeichen. Gespeichert wird die Datei nie unter diesem Namen."""
    basis = roh.replace("\\", "/").rsplit("/", 1)[-1]
    end = endung(basis)
    stamm = basis[: -(len(end) + 1)] if end else basis
    stamm = unicodedata.normalize("NFC", stamm)
    stamm = "".join(z for z in stamm if z.isprintable() and z not in '"<>|:*?/\\').strip(" .")
    end = "".join(z for z in end if z.isalnum())
    stamm = stamm[:180] or "datei"
    return f"{stamm}.{end}" if end else stamm
