import { describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { berechneAufbau } from '../src/kern/aufbau';
import { alleAnsichten } from '../src/kern/ansichten2d';
import { VORLAGEN } from '../src/kern/vorlagen';
import { dxfText, erzeugeDxf } from '../src/export/dxf-export';
import { erzeugeIfc, ifcGuid, ifcText } from '../src/export/ifc-export';
import { liesDxf } from '../src/plan/dxf';
import { erzeugeStep, flaechen, stepText } from '../src/export/step-export';
import { pdfText, waehleMassstab } from '../src/export/pdf-export';
import occtFabrik from 'occt-import-js';

const v = VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge();
const a = berechneAufbau(v);

describe('DXF-Export', () => {
  it('lässt sich mit dem eigenen Leser wieder einlesen, Einheit mm, alle Ebenen', () => {
    const t = erzeugeDxf(alleAnsichten(v, a), { projekt: 'Test', verteiler: v.name, kunde: 'Müller', datum: '16.12.2026', bearbeiter: 'SR' });
    const d = liesDxf(t);
    expect(d.einheit_m).toBe(0.001);
    expect(d.ebenen).toEqual(expect.arrayContaining(['VORLAUF', 'RUECKLAUF', 'MASSE', 'PUMPEN', 'GESTELL', 'RAHMEN']));
    expect(d.linien.length).toBeGreaterThan(100);
    expect(t).toContain('Kunde: Mueller');
  });
  it('Texte nur ASCII', () => {
    expect(dxfText('Rücklauf – Ø 80\n')).toBe('Ruecklauf - %%c 80');
  });
});

describe('IFC-Export', () => {
  it('Texte und GUIDs', () => {
    expect(ifcText("O'Brien Ä")).toBe("'O''Brien \\X2\\00C4\\X0\\'");
    const g = ifcGuid();
    expect(g).toMatch(/^[0-3][0-9A-Za-z_$]{21}$/);
    expect(ifcGuid()).not.toBe(g);
  });
  it('GUIDs sind innerhalb einer Datei und über Exporte hinweg eindeutig', () => {
    const t1 = erzeugeIfc(v, a, 'Testprojekt');
    const t2 = erzeugeIfc(v, a, 'Testprojekt');
    const guids = (t: string) => [...t.matchAll(/^#\d+=IFC[A-Z]+\('([0-9A-Za-z_$]{22})'/gm)].map((m) => m[1]);
    const g1 = guids(t1);
    expect(g1.length).toBeGreaterThan(50);
    expect(new Set(g1).size).toBe(g1.length);
    // zwei Exporte (z. B. zwei Varianten im selben BIM-Modell) dürfen keine GlobalId teilen
    expect(g1.filter((g) => guids(t2).includes(g))).toEqual([]);
  });
  it('Grundstück und Gebäude haben gültige, nicht doppelt gequotete Namen', () => {
    const t = erzeugeIfc(v, a, 'Testprojekt');
    expect(t).toMatch(/IFCSITE\('[^']{22}',#\d+,'Grundst\\X2\\00FC\\X0\\ck',/);
    expect(t).toMatch(/IFCBUILDING\('[^']{22}',#\d+,'Geb\\X2\\00E4\\X0\\ude',/);
  });
  it('web-ifc liest die Datei und erzeugt für jedes Element Geometrie', async () => {
    const text = erzeugeIfc(v, a, 'Testprojekt', new Date('2026-12-16T12:00:00Z'));
    expect(text.startsWith('ISO-10303-21;')).toBe(true);
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(new TextEncoder().encode(text));
    let netze = 0;
    let punkte = 0;
    api.StreamAllMeshes(id, (m) => {
      netze++;
      for (let i = 0; i < m.geometries.size(); i++) {
        const g = api.GetGeometry(id, m.geometries.get(i).geometryExpressID);
        punkte += g.GetVertexDataSize();
        g.delete();
      }
    });
    const pumpen = api.GetLineIDsWithType(id, WebIFC.IFCPUMP).size();
    api.CloseModel(id);
    const erwartet = a.koerper.filter((k) => k.rolle !== 'daemmung').length;
    expect(netze).toBe(erwartet);
    expect(punkte).toBeGreaterThan(0);
    expect(pumpen).toBeGreaterThan(0);
  }, 30000);
});

describe('STEP-Export', () => {
  it('Texte nur ASCII, Hochkomma verdoppelt', () => {
    expect(stepText("Müller's Ø80")).toBe("Mueller''s DN80");
  });
  it('Quader hat 6 Flächen, Zylinder 26', () => {
    expect(flaechen({ art: 'quader', bauteil: 'x', rolle: 'gestell', mitte: [0, 0, 0], groesse: [1, 2, 3] })).toHaveLength(6);
    expect(flaechen({ art: 'zylinder', bauteil: 'x', rolle: 'vorlauf', mitte: [0, 0, 0], achse: 'y', durchmesser_mm: 50, laenge_mm: 100 })).toHaveLength(26);
  });
  it('OpenCascade liest die Datei: ein Körper je Bauteil, Maße stimmen (Z oben)', async () => {
    const occt = await (occtFabrik as () => Promise<{ ReadStepFile: (d: Uint8Array, p: null) => { success: boolean; meshes: { attributes: { position: { array: number[] } } }[] } }>)();
    const r = occt.ReadStepFile(new TextEncoder().encode(erzeugeStep(v, a, 'Test')), null);
    expect(r.success).toBe(true);
    expect(r.meshes.length).toBe(a.koerper.filter((k) => k.rolle !== 'daemmung').length);
    let zMax = -Infinity, xMax = -Infinity;
    for (const m of r.meshes) { const p = m.attributes.position.array; for (let i = 0; i < p.length; i += 3) { xMax = Math.max(xMax, p[i]); zMax = Math.max(zMax, p[i + 2]); } }
    expect(xMax).toBeCloseTo(a.max[0], 0);
    expect(zMax).toBeCloseTo(a.max[1], 0);
  }, 60000);
});

describe('PDF-Export', () => {
  it('Sonderzeichen werden ersetzt, Umlaute bleiben', () => {
    expect(pdfText('Rücklauf – Ø 80 ≥ 1')).toBe('Rücklauf - DN 80 >= 1');
  });
  it('Maßstab: kleinster Normmaßstab, der passt', () => {
    const an = alleAnsichten(v, a);
    const n = waehleMassstab([an[0], an[1]], 220, 110);
    const breite = (an[0].max[0] - an[0].min[0] + an[1].max[0] - an[1].min[0]) / n + 15;
    expect(breite).toBeLessThanOrEqual(220);
    expect([1, 2, 5, 10, 15, 20, 25, 50, 100]).toContain(n);
    expect(waehleMassstab([an[0]], 1e6, 1e6)).toBe(1);
  });
});

describe('Datenblatt mit vielen Abgängen', () => {
  it('bricht die Abgangstabelle auf eine neue Seite um', async () => {
    const { erzeugeDatenblattPdf } = await import('../src/export/pdf-export');
    const { neuerAbgang } = await import('../src/kern/aenderungen');
    const { berechneStueckliste } = await import('../src/kern/stueckliste');
    let viele = { ...v, abgaenge: [] as typeof v.abgaenge };
    for (let i = 0; i < 40; i++) viele = neuerAbgang(viele, 'verbraucher');
    viele = { ...viele, abgaenge: viele.abgaenge.map((x, i) => ({ ...x, name: `Abgang ${i + 1}` })) };
    const a2 = berechneAufbau(viele);
    const kopf = { projekt: 'P', kunde: '', ort: '', bearbeiter: '', stand: '16.12.2026', zeichnungsnr: 'X', firma: 'F', logo: null };
    const d = erzeugeDatenblattPdf(viele, a2, berechneStueckliste(viele, a2), null, kopf);
    const text = d.output();
    expect(text).toContain('Abgang 40');
    expect(d.getNumberOfPages()).toBeGreaterThanOrEqual(3);
  });
});

describe('Dateinamen der Exporte', () => {
  it('schreibt Umlaute aus statt sie zu verstümmeln', async () => {
    const { dateiname } = await import('../src/oberflaeche/download');
    expect(dateiname('Heizzentrale Größe 600 kW Stückliste', 'csv')).toBe('Heizzentrale_Groesse_600_kW_Stueckliste.csv');
    expect(dateiname('Café / Lager: 3', 'pdf')).toBe('Cafe_Lager_3.pdf');
    expect(dateiname('???', 'dxf')).toBe('Verteiler.dxf');
  });
});
