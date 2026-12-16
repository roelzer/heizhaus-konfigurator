"""CAD-Dienste: STEP-Export (cadquery-ocp), IFC-Export (ifcopenshell), DWG→DXF über den ODA File Converter.

Die Bibliotheken sind optional (requirements-cad.txt). Eingabe sind die Körper aus `src/kern/aufbau.ts`
(mm, y nach oben). CAD-Programme und IFC rechnen mit z nach oben; umgerechnet wird mit (x, y, z) → (x, −z, y),
eine reine Drehung um die x-Achse (Vorlauf, im Verteiler hinten bei z < 0, liegt danach hinten bei y > 0).
"""
from __future__ import annotations

import importlib.util
import os
import subprocess
import tempfile
import threading
from pathlib import Path

Vec3 = tuple[float, float, float]

#: Richtung der Zylinderachse im Verteiler (y oben)
ACHSE = {"x": (1.0, 0.0, 0.0), "y": (0.0, 1.0, 0.0), "z": (0.0, 0.0, 1.0)}
#: höchstens so lange darf der DWG-Konverter laufen
KONVERTER_ZEIT_S = 300

# OpenCascade hält Schreib-Einstellungen global (Interface_Static): gleichzeitige Exporte nacheinander
_step_sperre = threading.Lock()


class KonverterFehler(RuntimeError):
    """Die DWG-Umwandlung ist fehlgeschlagen (Text für die Antwort)."""


def nach_z_oben(p: Vec3) -> Vec3:
    x, y, z = p
    return (float(x), float(-z), float(y))


def _groesse_z_oben(g: Vec3) -> Vec3:
    gx, gy, gz = g
    return (float(gx), float(gz), float(gy))


def step_verfuegbar() -> bool:
    return importlib.util.find_spec("OCP") is not None


def ifc_verfuegbar() -> bool:
    return importlib.util.find_spec("ifcopenshell") is not None


def dwg_verfuegbar(konverter: str | None) -> bool:
    return bool(konverter) and Path(konverter).is_file() and os.access(konverter, os.X_OK)


def _zylinder_lage(k: dict) -> tuple[Vec3, Vec3]:
    """(Startpunkt der Achse, Achsrichtung), beides in z-oben."""
    richtung = nach_z_oben(ACHSE[k["achse"]])
    mitte = nach_z_oben(k["mitte"])
    halb = k["laenge_mm"] / 2
    start = tuple(m - r * halb for m, r in zip(mitte, richtung, strict=True))
    return start, richtung


def _quader_ecke(k: dict) -> tuple[Vec3, Vec3]:
    """(kleinste Ecke, Größe), beides in z-oben."""
    mitte = nach_z_oben(k["mitte"])
    groesse = _groesse_z_oben(k["groesse"])
    return tuple(m - g / 2 for m, g in zip(mitte, groesse, strict=True)), groesse


def step_erzeugen(koerper: list[dict]) -> bytes:
    """STEP AP214 mit einem benannten Volumenkörper je Körper (Name = Bauteil und Rolle)."""
    from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCylinder
    from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.Interface import Interface_Static
    from OCP.STEPCAFControl import STEPCAFControl_Writer
    from OCP.STEPControl import STEPControl_AsIs
    from OCP.TCollection import TCollection_ExtendedString
    from OCP.TDataStd import TDataStd_Name
    from OCP.TDocStd import TDocStd_Document
    from OCP.XCAFDoc import XCAFDoc_DocumentTool

    doc = TDocStd_Document(TCollection_ExtendedString("XmlOcaf"))
    formen = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    for k in koerper:
        if k["art"] == "zylinder":
            start, richtung = _zylinder_lage(k)
            achse = gp_Ax2(gp_Pnt(*start), gp_Dir(*richtung))
            form = BRepPrimAPI_MakeCylinder(achse, k["durchmesser_mm"] / 2, k["laenge_mm"]).Shape()
        else:
            ecke, groesse = _quader_ecke(k)
            form = BRepPrimAPI_MakeBox(gp_Pnt(*ecke), *groesse).Shape()
        marke = formen.AddShape(form, False)
        TDataStd_Name.Set_s(marke, TCollection_ExtendedString(f"{k['bauteil']} {k['rolle']}"))

    with _step_sperre, tempfile.TemporaryDirectory(prefix="verteiler-step-") as ordner:
        Interface_Static.SetCVal_s("write.step.schema", "AP214IS")
        Interface_Static.SetCVal_s("write.step.unit", "MM")
        schreiber = STEPCAFControl_Writer()
        schreiber.SetNameMode(True)
        if not schreiber.Transfer(doc, STEPControl_AsIs):
            raise RuntimeError("STEP-Übertragung fehlgeschlagen")
        pfad = Path(ordner) / "verteiler.step"
        if schreiber.Write(str(pfad)) != IFSelect_RetDone:
            raise RuntimeError("STEP-Datei konnte nicht geschrieben werden")
        return pfad.read_bytes()


def ifc_erzeugen(koerper: list[dict], projekt: str, verteiler_name: str) -> bytes:
    """IFC4: Projekt → Grundstück → Gebäude → Geschoss → Baugruppe (Verteiler) → IfcDistributionElement je Bauteil."""
    import ifcopenshell
    import ifcopenshell.api.aggregate
    import ifcopenshell.api.context
    import ifcopenshell.api.geometry
    import ifcopenshell.api.root
    import ifcopenshell.api.spatial
    import ifcopenshell.api.unit

    api = ifcopenshell.api
    f = ifcopenshell.file(schema="IFC4")
    p = api.root.create_entity(f, ifc_class="IfcProject", name=projekt)
    api.unit.assign_unit(f, length={"is_metric": True, "raw": "MILLIMETERS"})
    modell = api.context.add_context(f, context_type="Model")
    koerper_ctx = api.context.add_context(f, context_type="Model", context_identifier="Body",
                                          target_view="MODEL_VIEW", parent=modell)
    gelaende = api.root.create_entity(f, ifc_class="IfcSite", name="Grundstück")
    gebaeude = api.root.create_entity(f, ifc_class="IfcBuilding", name="Heizhaus")
    geschoss = api.root.create_entity(f, ifc_class="IfcBuildingStorey", name="Erdgeschoss")
    api.aggregate.assign_object(f, products=[gelaende], relating_object=p)
    api.aggregate.assign_object(f, products=[gebaeude], relating_object=gelaende)
    api.aggregate.assign_object(f, products=[geschoss], relating_object=gebaeude)
    for ort in (gelaende, gebaeude, geschoss):
        api.geometry.edit_object_placement(f, product=ort)
    baugruppe = api.root.create_entity(f, ifc_class="IfcElementAssembly", name=verteiler_name)
    api.geometry.edit_object_placement(f, product=baugruppe)
    api.spatial.assign_container(f, products=[baugruppe], relating_structure=geschoss)

    def punkt(v: Vec3):
        return f.createIfcCartesianPoint(tuple(float(x) for x in v))

    def lage(ort: Vec3, achse: Vec3 = (0.0, 0.0, 1.0)):
        quer = (1.0, 0.0, 0.0) if abs(achse[0]) < 0.5 else (0.0, 0.0, 1.0)  # darf nicht parallel zur Achse sein
        return f.createIfcAxis2Placement3D(punkt(ort), f.createIfcDirection(achse), f.createIfcDirection(quer))

    mitte_2d = f.createIfcAxis2Placement2D(f.createIfcCartesianPoint((0.0, 0.0)))
    nach_oben = f.createIfcDirection((0.0, 0.0, 1.0))
    gruppen: dict[str, list] = {}
    for k in koerper:
        if k["art"] == "zylinder":
            start, richtung = _zylinder_lage(k)
            profil = f.createIfcCircleProfileDef("AREA", None, mitte_2d, k["durchmesser_mm"] / 2)
            teil = f.createIfcExtrudedAreaSolid(profil, lage(start, richtung), nach_oben, k["laenge_mm"])
        else:
            ecke, (gx, gy, gz) = _quader_ecke(k)
            profil = f.createIfcRectangleProfileDef("AREA", None, mitte_2d, gx, gy)
            boden_mitte = (ecke[0] + gx / 2, ecke[1] + gy / 2, ecke[2])
            teil = f.createIfcExtrudedAreaSolid(profil, lage(boden_mitte), nach_oben, gz)
        gruppen.setdefault(k["bauteil"], []).append(teil)

    elemente = []
    for name, teile in gruppen.items():
        e = api.root.create_entity(f, ifc_class="IfcDistributionElement", name=name)
        api.geometry.edit_object_placement(f, product=e)
        darstellung = f.createIfcShapeRepresentation(koerper_ctx, "Body", "SweptSolid", teile)
        api.geometry.assign_representation(f, product=e, representation=darstellung)
        elemente.append(e)
    api.aggregate.assign_object(f, products=elemente, relating_object=baugruppe)
    return f.to_string().encode("utf-8")


def dwg_zu_dxf(konverter: str, dwg: Path) -> bytes:
    """Ruft den ODA File Converter auf (ohne Shell, feste Argumente) und liefert die erzeugte DXF-Datei."""
    with tempfile.TemporaryDirectory(prefix="verteiler-dwg-") as ordner:
        ein, aus = Path(ordner) / "ein", Path(ordner) / "aus"
        ein.mkdir()
        aus.mkdir()
        (ein / "plan.dwg").write_bytes(dwg.read_bytes())
        # Aufruf laut ODA: Eingangsordner Ausgangsordner Version Typ Rekursiv Prüfen Filter
        befehl = [konverter, str(ein), str(aus), "ACAD2018", "DXF", "0", "1", "*.dwg"]
        try:
            lauf = subprocess.run(befehl, capture_output=True, timeout=KONVERTER_ZEIT_S, check=False)
        except subprocess.TimeoutExpired:
            raise KonverterFehler(f"Die Umwandlung dauerte länger als {KONVERTER_ZEIT_S} s und wurde abgebrochen.") from None
        except OSError as e:
            raise KonverterFehler(f"Der Konverter ließ sich nicht starten ({e.strerror}).") from None
        if lauf.returncode != 0:
            meldung = lauf.stderr.decode("utf-8", errors="replace").strip()[-300:]
            raise KonverterFehler(f"Die Umwandlung ist fehlgeschlagen (Rückgabewert {lauf.returncode}): {meldung}")
        ergebnisse = sorted(aus.rglob("*.dxf")) + sorted(aus.rglob("*.DXF"))
        if not ergebnisse:
            raise KonverterFehler("Die Umwandlung hat keine DXF-Datei erzeugt.")
        return ergebnisse[0].read_bytes()
