"""CAD-Dienste: STEP-/IFC-Export (mit der jeweiligen Bibliothek wieder eingelesen), DWG-Konverter-Haken, Fähigkeiten."""
from __future__ import annotations

import importlib.util
import math
import os
import stat
from dataclasses import replace
from pathlib import Path

import pytest
from beispieldateien import GUELTIG
from conftest import angemeldet, csrf

from app import cad
from app.main import erstelle_app

API = "/api/v1"
OCP_DA = importlib.util.find_spec("OCP") is not None
IFC_DA = importlib.util.find_spec("ifcopenshell") is not None

# Körper im Format von src/kern/aufbau.ts (mm, y nach oben)
QUADER = {"art": "quader", "bauteil": "stuetze-1", "rolle": "gestell", "mitte": [100, 200, 300], "groesse": [10, 20, 30]}
ZYLINDER = {"art": "zylinder", "bauteil": "sammler-vl", "rolle": "vorlauf", "mitte": [0, 0, 0], "achse": "x",
            "durchmesser_mm": 50, "laenge_mm": 1000}
ZYLINDER_Y = {"art": "zylinder", "bauteil": "sammler-vl", "rolle": "flansch", "mitte": [0, 600, 0], "achse": "y",
              "durchmesser_mm": 20, "laenge_mm": 200}
ZYLINDER_Z = {"art": "zylinder", "bauteil": "abgang-1", "rolle": "ruecklauf", "mitte": [0, 0, 1000], "achse": "z",
              "durchmesser_mm": 40, "laenge_mm": 100}


def test_faehigkeiten(vertrieb):
    r = vertrieb.get(f"{API}/cad/faehigkeiten")
    assert r.status_code == 200
    assert r.json() == {"step_export": OCP_DA, "ifc_export": IFC_DA, "dwg_import": False}


def test_faehigkeiten_ohne_bibliotheken(vertrieb, monkeypatch):
    monkeypatch.setattr(cad, "step_verfuegbar", lambda: False)
    monkeypatch.setattr(cad, "ifc_verfuegbar", lambda: False)
    assert vertrieb.get(f"{API}/cad/faehigkeiten").json() == {"step_export": False, "ifc_export": False,
                                                                "dwg_import": False}
    r = vertrieb.post(f"{API}/cad/export/step", json={"koerper": [QUADER]}, headers=csrf(vertrieb))
    assert r.status_code == 501
    assert "cadquery-ocp" in r.json()["detail"]
    r = vertrieb.post(f"{API}/cad/export/ifc", json={"koerper": [QUADER], "projekt": "P", "verteiler_name": "V"},
                      headers=csrf(vertrieb))
    assert r.status_code == 501
    assert "ifcopenshell" in r.json()["detail"]


@pytest.mark.parametrize("koerper", [
    [],
    [QUADER | {"groesse": [0, 1, 1]}],
    [QUADER | {"groesse": [-1, 1, 1]}],
    [QUADER | {"mitte": [1, 2]}],
    [QUADER | {"art": "kugel"}],
    [QUADER | {"rolle": "unbekannt"}],
    [ZYLINDER | {"achse": "w"}],
    [ZYLINDER | {"durchmesser_mm": 0}],
    [ZYLINDER | {"laenge_mm": 1e9}],
    [QUADER | {"bauteil": ""}],
    [QUADER] * 5001,
])
def test_export_ungueltige_koerper_422(vertrieb, koerper):
    r = vertrieb.post(f"{API}/cad/export/step", json={"koerper": koerper}, headers=csrf(vertrieb))
    assert r.status_code == 422
    r = vertrieb.post(f"{API}/cad/export/ifc", json={"koerper": koerper, "projekt": "P", "verteiler_name": "V"},
                      headers=csrf(vertrieb))
    assert r.status_code == 422


def test_export_nan_422(vertrieb):
    roh = b'{"koerper": [{"art": "quader", "bauteil": "a", "rolle": "gestell", "mitte": [NaN, 0, 0], "groesse": [1, 1, 1]}]}'
    r = vertrieb.post(f"{API}/cad/export/step", content=roh, headers=csrf(vertrieb) | {"content-type": "application/json"})
    assert r.status_code == 422


def test_umrechnung_y_oben_nach_z_oben():
    # Verteiler: y nach oben, z quer (Vorlauf hinten negativ). CAD: z nach oben. (x, y, z) -> (x, -z, y)
    assert cad.nach_z_oben((1.0, 2.0, 3.0)) == (1.0, -3.0, 2.0)


# --- STEP ---

def _step_lesen(pfad: Path):
    from OCP.Bnd import Bnd_Box
    from OCP.BRepBndLib import BRepBndLib
    from OCP.BRepGProp import BRepGProp
    from OCP.GProp import GProp_GProps
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.STEPControl import STEPControl_Reader
    from OCP.TopAbs import TopAbs_SOLID
    from OCP.TopExp import TopExp_Explorer

    leser = STEPControl_Reader()
    assert leser.ReadFile(str(pfad)) == IFSelect_RetDone
    leser.TransferRoots()
    form = leser.OneShape()
    koerper = []
    ex = TopExp_Explorer(form, TopAbs_SOLID)
    while ex.More():
        solid = ex.Current()
        box = Bnd_Box()
        BRepBndLib.Add_s(solid, box, False)
        props = GProp_GProps()
        BRepGProp.VolumeProperties_s(solid, props)
        a, b = box.CornerMin(), box.CornerMax()
        koerper.append(((a.X(), a.Y(), a.Z(), b.X(), b.Y(), b.Z()), props.Mass()))
        ex.Next()
    return koerper


@pytest.mark.skipif(not OCP_DA, reason="cadquery-ocp nicht installiert")
def test_step_export_ist_mit_ocp_wieder_einlesbar(vertrieb, tmp_path):
    r = vertrieb.post(f"{API}/cad/export/step", json={"koerper": [QUADER, ZYLINDER]}, headers=csrf(vertrieb))
    assert r.status_code == 200, r.text
    assert r.headers["content-disposition"].startswith("attachment;")
    assert r.headers["content-disposition"].endswith(".step")
    text = r.content.decode("ascii", errors="replace")
    assert text.startswith("ISO-10303-21;")
    assert "AUTOMOTIVE_DESIGN" in text  # Schema von AP214
    assert "stuetze-1" in text and "sammler-vl" in text
    pfad = tmp_path / "export.step"
    pfad.write_bytes(r.content)
    koerper = sorted(_step_lesen(pfad), key=lambda k: k[1])
    assert len(koerper) == 2
    (qbox, qvol), (zbox, zvol) = koerper
    # Quader 10 × 20 × 30 mm = 6000 mm³, Mitte (100, 200, 300) y-oben -> (100, -300, 200) z-oben, Größe (10, 30, 20)
    assert qvol == pytest.approx(6000, rel=1e-6)
    assert qbox == pytest.approx((95, -315, 190, 105, -285, 210), abs=1e-3)
    # Zylinder Ø 50, L 1000 entlang x: π · 25² · 1000
    assert zvol == pytest.approx(math.pi * 25**2 * 1000, rel=1e-3)
    assert zbox == pytest.approx((-500, -25, -25, 500, 25, 25), abs=1e-3)


@pytest.mark.skipif(not OCP_DA, reason="cadquery-ocp nicht installiert")
def test_step_zylinder_achsen_y_und_z(vertrieb, tmp_path):
    r = vertrieb.post(f"{API}/cad/export/step", json={"koerper": [ZYLINDER_Y, ZYLINDER_Z]}, headers=csrf(vertrieb))
    pfad = tmp_path / "achsen.step"
    pfad.write_bytes(r.content)
    boxen = sorted((k[0] for k in _step_lesen(pfad)), key=lambda b: b[0])
    # y-Zylinder (senkrecht) um (0, 600, 0): in CAD senkrecht = z, Mitte (0, 0, 600), Ø 20, L 200
    # z-Zylinder (quer) um (0, 0, 1000): in CAD entlang y, Mitte (0, -1000, 0), Ø 40, L 100
    erwartet = sorted([(-10, -10, 500, 10, 10, 700), (-20, -1050, -20, 20, -950, 20)])
    assert len(boxen) == 2
    for ist, soll in zip(sorted(boxen), erwartet, strict=True):
        assert ist == pytest.approx(soll, abs=1e-3)


# --- IFC ---

@pytest.mark.skipif(not IFC_DA, reason="ifcopenshell nicht installiert")
def test_ifc_export_ist_mit_ifcopenshell_wieder_einlesbar(vertrieb, tmp_path):
    import ifcopenshell
    import ifcopenshell.geom

    daten = {"koerper": [QUADER, ZYLINDER, ZYLINDER_Y], "projekt": "Heizhaus Nord", "verteiler_name": "Verteiler 1"}
    r = vertrieb.post(f"{API}/cad/export/ifc", json=daten, headers=csrf(vertrieb))
    assert r.status_code == 200, r.text
    assert r.headers["content-disposition"].endswith(".ifc")
    pfad = tmp_path / "export.ifc"
    pfad.write_bytes(r.content)
    f = ifcopenshell.open(str(pfad))
    assert f.schema == "IFC4"
    assert f.by_type("IfcProject")[0].Name == "Heizhaus Nord"
    elemente = f.by_type("IfcDistributionElement")
    # je Bauteil ein Element: stuetze-1 und sammler-vl (zwei Körper)
    assert sorted(e.Name for e in elemente) == ["sammler-vl", "stuetze-1"]
    assert [b.Name for b in f.by_type("IfcElementAssembly")] == ["Verteiler 1"]
    einheit = f.by_type("IfcSIUnit")
    assert any(u.UnitType == "LENGTHUNIT" and u.Prefix == "MILLI" for u in einheit)
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    for e in elemente:
        form = ifcopenshell.geom.create_shape(settings, e)
        v = form.geometry.verts
        xs, ys, zs = v[0::3], v[1::3], v[2::3]
        box = (min(xs), min(ys), min(zs), max(xs), max(ys), max(zs))
        if e.Name == "stuetze-1":  # in Metern: (95, -315, 190) .. (105, -285, 210) mm
            assert box == pytest.approx((0.095, -0.315, 0.190, 0.105, -0.285, 0.210), abs=1e-6)
        else:  # Zylinder x: -500..500, Ø 50; Zylinder y-oben um (0, 600, 0), Ø 20, L 200 -> z 500..700
            assert box == pytest.approx((-0.5, -0.025, -0.025, 0.5, 0.025, 0.7), abs=1e-3)


@pytest.mark.skipif(not IFC_DA, reason="ifcopenshell nicht installiert")
@pytest.mark.parametrize("daten", [
    {"koerper": [QUADER], "projekt": "", "verteiler_name": "V"},
    {"koerper": [QUADER], "projekt": "P"},
    {"koerper": [QUADER], "projekt": "P" * 201, "verteiler_name": "V"},
])
def test_ifc_kopfdaten_ungueltig(vertrieb, daten):
    assert vertrieb.post(f"{API}/cad/export/ifc", json=daten, headers=csrf(vertrieb)).status_code == 422


@pytest.mark.skipif(not IFC_DA, reason="ifcopenshell nicht installiert")
def test_ifc_sonderzeichen_im_namen(vertrieb, tmp_path):
    import ifcopenshell
    name = "Heizhaus 'Süd'; \\ Ölkeller"
    r = vertrieb.post(f"{API}/cad/export/ifc", json={"koerper": [QUADER | {"bauteil": "a'b"}], "projekt": name,
                                                       "verteiler_name": "V"}, headers=csrf(vertrieb))
    assert r.status_code == 200
    pfad = tmp_path / "s.ifc"
    pfad.write_bytes(r.content)
    f = ifcopenshell.open(str(pfad))
    assert f.by_type("IfcProject")[0].Name == name
    assert f.by_type("IfcDistributionElement")[0].Name == "a'b"


# --- DWG -> DXF ---

def test_dwg_ohne_konverter_501(konstruktion):
    r = konstruktion.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("plan.dwg", GUELTIG["dwg"])}, headers=csrf(konstruktion))
    assert r.status_code == 501
    assert "ODA File Converter" in r.json()["detail"]
    assert "VERTEILER_ODA_KONVERTER" in r.json()["detail"]


def _fremdprogramm(ordner: Path, skript: str) -> str:
    """Ersatz für den ODA File Converter (fremdes Programm = Außengrenze): gleiche Aufrufform
    `<Eingangsordner> <Ausgangsordner> <Version> <Typ> <Rekursiv> <Prüfen> <Filter>`."""
    pfad = ordner / "oda-ersatz.sh"
    pfad.write_text("#!/bin/sh\n" + skript)
    pfad.chmod(pfad.stat().st_mode | stat.S_IXUSR)
    return str(pfad)


DXF_ERGEBNIS = "  0\nSECTION\n  2\nENTITIES\n  0\nENDSEC\n  0\nEOF\n"


@pytest.fixture
def mit_konverter(einstellungen, uhr, tmp_path):
    def bauen(skript: str):
        app = erstelle_app(replace(einstellungen, oda_konverter=_fremdprogramm(tmp_path, skript)), uhr=uhr)
        return angemeldet(app, "konstruktion@verteiler.local"), angemeldet(app, "vertrieb@verteiler.local")
    return bauen


@pytest.mark.skipif(os.name == "nt", reason="Ersatzprogramm ist ein Shell-Skript")
def test_dwg_mit_konverter(mit_konverter):
    # schreibt für jede .dwg im Eingangsordner eine .dxf in den Ausgangsordner
    k, v = mit_konverter('for f in "$1"/*.dwg; do n=$(basename "$f" .dwg); '
                         f'printf \'{DXF_ERGEBNIS.replace(chr(10), "\\n")}\' > "$2/$n.dxf"; done\n')
    assert v.get(f"{API}/cad/faehigkeiten").json()["dwg_import"] is True
    r = k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("../Grundriss.dwg", GUELTIG["dwg"])}, headers=csrf(k))
    assert r.status_code == 200, r.text
    assert r.text == DXF_ERGEBNIS
    assert r.headers["content-disposition"].startswith("attachment;")
    assert "Grundriss.dxf" in r.headers["content-disposition"]


@pytest.mark.skipif(os.name == "nt", reason="Ersatzprogramm ist ein Shell-Skript")
def test_dwg_konverter_fehlschlag_502(mit_konverter):
    k, _ = mit_konverter("echo kaputt >&2\nexit 1\n")
    r = k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dwg", GUELTIG["dwg"])}, headers=csrf(k))
    assert r.status_code == 502
    assert "Umwandlung" in r.json()["detail"]


@pytest.mark.skipif(os.name == "nt", reason="Ersatzprogramm ist ein Shell-Skript")
def test_dwg_konverter_ohne_ergebnis_502(mit_konverter):
    k, _ = mit_konverter("exit 0\n")
    r = k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dwg", GUELTIG["dwg"])}, headers=csrf(k))
    assert r.status_code == 502


@pytest.mark.skipif(os.name == "nt", reason="Ersatzprogramm ist ein Shell-Skript")
def test_dwg_falscher_inhalt_oder_endung(mit_konverter):
    k, v = mit_konverter("exit 0\n")
    assert k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dwg", b"PK\x03\x04")}, headers=csrf(k)).status_code == 415
    assert k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dxf", GUELTIG["dxf"])}, headers=csrf(k)).status_code == 415
    assert v.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dwg", GUELTIG["dwg"])}, headers=csrf(v)).status_code == 403


def test_konverter_pfad_existiert_nicht(einstellungen, uhr, tmp_path):
    app = erstelle_app(replace(einstellungen, oda_konverter=str(tmp_path / "gibt-es-nicht")), uhr=uhr)
    k = angemeldet(app, "konstruktion@verteiler.local")
    assert k.get(f"{API}/cad/faehigkeiten").json()["dwg_import"] is False
    r = k.post(f"{API}/cad/dwg-zu-dxf", files={"datei": ("a.dwg", GUELTIG["dwg"])}, headers=csrf(k))
    assert r.status_code == 501
