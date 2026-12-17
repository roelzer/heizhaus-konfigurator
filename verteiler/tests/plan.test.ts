import { describe, expect, it } from 'vitest';
import { liesDxf } from '../src/plan/dxf';
import { kalibrierFaktor, liesZahl } from '../src/plan/kalibrierung';
import { liesLas } from '../src/plan/las';

const dxf = (kopf: string, bloecke: string, objekte: string) => [
  '0', 'SECTION', '2', 'HEADER', kopf, '0', 'ENDSEC',
  '0', 'SECTION', '2', 'BLOCKS', bloecke, '0', 'ENDSEC',
  '0', 'SECTION', '2', 'ENTITIES', objekte, '0', 'ENDSEC', '0', 'EOF',
].filter((x) => x !== '').join('\n');

describe('DXF', () => {
  it('liest LINE und Einheit mm', () => {
    const r = liesDxf(dxf('9\n$INSUNITS\n70\n4', '', '0\nLINE\n8\nWand\n10\n0\n20\n0\n11\n5000\n21\n0'));
    expect(r.einheit_m).toBe(0.001);
    expect(r.einheitBekannt).toBe(true);
    expect(r.linien).toHaveLength(1);
    expect(r.ebenen).toEqual(['Wand']);
    expect(r.max).toEqual([5000, 0]);
  });
  it('Einheit Meter und unbekannt → mm-Annahme', () => {
    expect(liesDxf(dxf('9\n$INSUNITS\n70\n6', '', '0\nLINE\n10\n0\n20\n0\n11\n1\n21\n0')).einheit_m).toBe(1);
    const r = liesDxf(dxf('', '', '0\nLINE\n10\n0\n20\n0\n11\n1\n21\n0'));
    expect(r.einheit_m).toBe(0.001);
    expect(r.einheitBekannt).toBe(false);
  });
  it('geschlossene LWPOLYLINE und Kreis', () => {
    const r = liesDxf(dxf('', '', '0\nLWPOLYLINE\n8\nA\n70\n1\n10\n0\n20\n0\n10\n10\n20\n0\n10\n10\n20\n10\n0\nCIRCLE\n8\nB\n10\n0\n20\n0\n40\n2'));
    expect(r.linien[0].geschlossen).toBe(true);
    expect(r.linien[0].punkte).toHaveLength(4);
    expect(r.linien[1].punkte.every((p) => Math.abs(Math.hypot(p[0], p[1]) - 2) < 1e-9)).toBe(true);
  });
  it('Bulge = 1 ergibt Halbkreis durch die Endpunkte', () => {
    const r = liesDxf(dxf('', '', '0\nLWPOLYLINE\n70\n0\n10\n0\n20\n0\n42\n1\n10\n10\n20\n0'));
    const pts = r.linien[0].punkte;
    for (const p of pts) expect(Math.hypot(p[0] - 5, p[1])).toBeCloseTo(5, 6);
    expect(Math.min(...pts.map((p) => p[1]))).toBeLessThan(-4.9); // gegen Uhrzeigersinn von (0,0) nach (10,0) läuft unten herum
  });
  it('INSERT mit Verschiebung, Skalierung und Drehung', () => {
    const block = '0\nBLOCK\n2\nB1\n10\n0\n20\n0\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n1\n21\n0\n0\nENDBLK';
    const r = liesDxf(dxf('', block, '0\nINSERT\n2\nB1\n8\nMoebel\n10\n100\n20\n50\n41\n2\n42\n2\n50\n90'));
    const [a, b] = r.linien[0].punkte;
    expect(a[0]).toBeCloseTo(100); expect(a[1]).toBeCloseTo(50);
    expect(b[0]).toBeCloseTo(100); expect(b[1]).toBeCloseTo(52);
    expect(r.linien[0].ebene).toBe('Moebel');
  });
  it('rekursive Blöcke brechen ab, leere oder kaputte Dateien geben verständliche Fehler', () => {
    const block = '0\nBLOCK\n2\nX\n10\n0\n20\n0\n0\nLINE\n10\n0\n20\n0\n11\n1\n21\n0\n0\nINSERT\n2\nX\n0\nENDBLK';
    expect(liesDxf(dxf('', block, '0\nINSERT\n2\nX')).linien.length).toBeLessThan(20);
    expect(() => liesDxf(dxf('', '', ''))).toThrow(/keine Linien/);
    expect(() => liesDxf('AutoCAD Binary DXF\u0000')).toThrow(/ASCII/);
  });
});

describe('Kalibrierung', () => {
  it('Faktor aus zwei Punkten', () => {
    expect(kalibrierFaktor([0, 0], [3, 4], 10)).toBe(2);
    expect(() => kalibrierFaktor([1, 1], [1, 1], 5)).toThrow();
    expect(() => kalibrierFaktor([0, 0], [1, 0], 0)).toThrow();
  });
  it('deutsche Zahlen', () => {
    expect(liesZahl('3,5')).toBe(3.5);
    expect(liesZahl('1.250,5')).toBe(1250.5);
    expect(liesZahl('1.000')).toBe(1000);
    expect(liesZahl('10')).toBe(10);
    expect(liesZahl('abc')).toBeNaN();
    expect(liesZahl('1.2.3')).toBeNaN();
    expect(liesZahl('6.058')).toBe(6058);
    expect(liesZahl('3.5')).toBe(3.5);
    expect(liesZahl('0,05')).toBe(0.05);
  });
});

describe('LAS', () => {
  it('liest Punkte mit Skalierung und dünnt aus', () => {
    const n = 10;
    const buf = new ArrayBuffer(227 + n * 20);
    const dv = new DataView(buf);
    'LASF'.split('').forEach((c, i) => dv.setUint8(i, c.charCodeAt(0)));
    dv.setUint8(24, 1); dv.setUint8(25, 2);
    dv.setUint32(96, 227, true); dv.setUint8(104, 0); dv.setUint16(105, 20, true); dv.setUint32(107, n, true);
    dv.setFloat64(131, 0.01, true); dv.setFloat64(139, 0.01, true); dv.setFloat64(147, 0.01, true);
    for (let i = 0; i < n; i++) { dv.setInt32(227 + i * 20, i * 100, true); dv.setInt32(227 + i * 20 + 4, 200, true); dv.setInt32(227 + i * 20 + 8, 300, true); }
    const w = liesLas(buf, 5);
    expect(w.anzahl).toBe(5);
    // Punkte relativ zum Minimum, Minimum absolut (LAS z oben → Szene y; LAS y → Szene -z)
    expect(w.min[1]).toBeCloseTo(3); expect(w.min[2]).toBeCloseTo(-2);
    expect(w.punkte[0]).toBe(0); expect(w.punkte[1]).toBeCloseTo(0); expect(w.punkte[2]).toBeCloseTo(0);
    expect(w.punkte[3]).toBeCloseTo(2);
    expect(() => liesLas(new ArrayBuffer(10))).toThrow(/LAS/);
  });
  it('Landeskoordinaten: Punkte relativ zum Minimum, auf Millimeter genau', () => {
    const buf = new ArrayBuffer(227 + 2 * 20);
    const dv = new DataView(buf);
    'LASF'.split('').forEach((c, i) => dv.setUint8(i, c.charCodeAt(0)));
    dv.setUint8(25, 2);
    dv.setUint32(96, 227, true); dv.setUint8(104, 0); dv.setUint16(105, 20, true); dv.setUint32(107, 2, true);
    [131, 139, 147].forEach((o) => dv.setFloat64(o, 0.001, true));
    dv.setFloat64(155, 500000, true); dv.setFloat64(163, 5400000, true); dv.setFloat64(171, 600, true);
    dv.setInt32(247, 1234, true); dv.setInt32(251, 1234, true); dv.setInt32(255, 2500, true);
    const w = liesLas(buf);
    expect(w.min[0]).toBe(500000);
    expect(w.punkte[3]).toBeCloseTo(1.234, 5); // x
    expect(w.punkte[4]).toBeCloseTo(2.5, 5); // Höhe
    expect(w.punkte[2]).toBeCloseTo(1.234, 5); // -y: Punkt 0 liegt 1,234 m hinter Punkt 1
    expect(w.punkte[5]).toBeCloseTo(0, 5);
  });
});

describe('Modelle ohne Einheit (OBJ)', () => {
  it('Heizraum 8,6 × 3,5 × 6,6 m in Millimetern wird als mm erkannt', async () => {
    const { einheitAusGroesse } = await import('../src/plan/laden');
    const r = einheitAusGroesse([8600, 3500, 6600]);
    expect(r.faktor).toBe(0.001);
    expect(r.hinweis).toContain('8.600 × 3.500 × 6.600');
  });
  it('dasselbe in Metern bleibt Meter', async () => {
    const { einheitAusGroesse } = await import('../src/plan/laden');
    expect(einheitAusGroesse([8.6, 3.5, 6.6]).faktor).toBe(1);
  });
  it('ladePlan schlägt beim mm-OBJ den Faktor 0,001 vor', async () => {
    const { ladePlan } = await import('../src/plan/laden');
    const obj = 'o wand\nv 0 0 0\nv 8000 0 0\nv 8000 3500 0\nf 1 2 3\n';
    const g = await ladePlan('raum.obj', new TextEncoder().encode(obj).buffer as ArrayBuffer);
    expect(g.massstabVorschlag).toBe(0.001);
  });
});

describe('OBJ-Hochachse', () => {
  it('Raum mit Z oben (8,6 × 6,6 × 3,8) wird aufgerichtet, mit Y oben nicht', async () => {
    const { zObenAusForm } = await import('../src/plan/laden');
    expect(zObenAusForm([8600, 6600, 3800])).toBe(true);
    expect(zObenAusForm([8600, 3800, 6600])).toBe(false);
  });
  it('ladePlan schlägt für ein Z-oben-OBJ das Aufrichten vor', async () => {
    const { ladePlan } = await import('../src/plan/laden');
    const obj = 'v 0 0 0\nv 8000 0 0\nv 8000 6000 0\nv 0 6000 3500\nf 1 2 3\nf 1 3 4\n';
    const g = await ladePlan('raum.obj', new TextEncoder().encode(obj).buffer as ArrayBuffer);
    expect(g.zObenVorschlag).toBe(true);
    expect(g.hinweis).toContain('Z-Achse oben');
  });
});
