"""Kleinste gültige bzw. absichtlich falsche Dateiinhalte je Endung (nur der Dateikopf zählt)."""
from __future__ import annotations

GUELTIG: dict[str, bytes] = {
    "las": b"LASF" + b"\x00" * 300,
    "dxf": b"  0\nSECTION\n  2\nHEADER\n  0\nENDSEC\n  0\nEOF\n",
    "dwg": b"AC1032" + b"\x00" * 50,
    "pdf": b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj\n<<>>\nendobj\n%%EOF\n",
    "png": b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + b"\x00" * 20,
    "jpg": b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + b"\x00" * 20,
    "jpeg": b"\xff\xd8\xff\xdb" + b"\x00" * 20,
    "ifc": b"ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n",
    "step": b"ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));\nENDSEC;\nEND-ISO-10303-21;\n",
    "stp": b"ISO-10303-21;\nHEADER;\nENDSEC;\nEND-ISO-10303-21;\n",
    "obj": b"# Wuerfel\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n",
    "gltf": b'{"asset": {"version": "2.0"}}',
    "glb": b"glTF\x02\x00\x00\x00" + b"\x00" * 20,
}

#: falscher Inhalt unter richtiger Endung
FALSCH: dict[str, bytes] = {
    "las": b"LAZ komprimiert, kein LASF-Kopf",
    "dxf": b"MZ\x90\x00\x03\x00\x00\x00",
    "dwg": b"PK\x03\x04 kein dwg",
    "pdf": b"\x89PNG\r\n\x1a\n",
    "png": b"<html><script>alert(1)</script></html>",
    "jpg": b"%PDF-1.7\n",
    "jpeg": b"GIF89a",
    "ifc": b"<?xml version='1.0'?><ifcXML/>",
    "step": b"solid ascii-stl\n",
    "stp": b"MZ\x90\x00",
    "obj": b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00",
    "gltf": b"<html></html>",
    "glb": b'{"asset": {"version": "2.0"}}',
}
