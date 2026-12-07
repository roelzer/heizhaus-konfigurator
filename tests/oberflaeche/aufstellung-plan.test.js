// Grundriss-Geometrie der Geräte und Pfeilschritte (A17, A18; ARCHITEKTUR.md §6.2).
// Erwartete Werte von Hand: Maßstab = (Breite − 2·44) / (Raster · 6,058 m); 300 px bei 2 Feldern → 212 / 12,116 = 17,4975 px/m.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, fuegeGeraetEin, setzeLagen } from '../../src/logik/konfiguration.js';
import { planGeometrie, pfeilVerschiebung } from '../../src/oberflaeche/aufstellung-plan.js';

const MASSSTAB = 212 / 12.116;

function mitGeraeten(rasterX, rasterZ, geraete) {
  let k = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), 2);
  for (const g of geraete) {
    const e = fuegeGeraetEin(k, { drehung: 0, ...g }, k.geraete?.length ?? 0);
    if (!e.ok) throw new Error(`Testaufbau: ${g.modell} nicht einsetzbar (${e.grund})`);
    k = e.konfig;
  }
  return k;
}

describe('planGeometrie', () => {
  // Rot, wenn der Maßstab die Segmentdicke nicht abzieht oder die Innenfläche nicht um die Wanddicke eingerückt ist.
  it('test_plan_innen: 2×1 bei 300 px – Maßstab und Innenfläche', () => {
    const p = planGeometrie(erzeugeKonfiguration(2, 1), 300);
    expect(p.massstab_px_je_m).toBeCloseTo(MASSSTAB, 6);
    expect(p.innen.links_px).toBeCloseTo(44 + 0.15 * MASSSTAB, 6);
    expect(p.innen.oben_px).toBeCloseTo(44 + 0.15 * MASSSTAB, 6);
    expect(p.innen.breite_px).toBeCloseTo((12.116 - 0.3) * MASSSTAB, 6);
    expect(p.innen.hoehe_px).toBeCloseTo((6.058 - 0.3) * MASSSTAB, 6);
    expect(p.geraete).toEqual([]);
    expect(p.wartung).toEqual([]);
  });

  // Rot, wenn die Mitte des Hauses nicht auf (0|0) der Weltkoordinaten liegt oder Breite/Länge vertauscht sind.
  it('test_plan_geraet: Aschebehälter 40 l in der Hausmitte – 0,4 m × 0,4 m um die Plattenmitte', () => {
    const k = mitGeraeten(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const p = planGeometrie(k, 300);
    expect(p.geraete).toHaveLength(1);
    expect(p.geraete[0].index).toBe(0);
    expect(p.geraete[0].flaeche.links_px).toBeCloseTo(44 + 6.058 * MASSSTAB - 0.2 * MASSSTAB, 6);
    expect(p.geraete[0].flaeche.oben_px).toBeCloseTo(44 + 3.029 * MASSSTAB - 0.2 * MASSSTAB, 6);
    expect(p.geraete[0].flaeche.breite_px).toBeCloseTo(0.4 * MASSSTAB, 6);
    expect(p.geraete[0].flaeche.hoehe_px).toBeCloseTo(0.4 * MASSSTAB, 6);
  });

  // Rot, wenn die Wartungsflächen fehlen.
  it('test_plan_wartung: ein Kessel hat Einschub-, Gebläse- und Aschetür-Fläche und ein Mindestmaß', () => {
    const k = mitGeraeten(4, 2, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]);
    const p = planGeometrie(k, 400);
    expect(p.wartung.map((w) => w.art).sort()).toEqual(['aschetuer', 'einschub', 'geblaese', 'mindestmass']);
    for (const w of p.wartung) {
      expect(w.index).toBe(0);
      expect(w.flaeche.breite_px).toBeGreaterThan(0);
      expect(w.flaeche.hoehe_px).toBeGreaterThan(0);
      expect(Array.isArray(w.verstellt)).toBe(true);
    }
  });

  // Rot, wenn zu schmale Breiten still gerechnet statt abgelehnt werden.
  it('test_plan_zu_schmal: unter der Mindestbreite wirft die Funktion', () => {
    expect(() => planGeometrie(erzeugeKonfiguration(2, 1), 50)).toThrow(RangeError);
  });
});

describe('pfeilVerschiebung', () => {
  // Rot, wenn „hinten“ nicht −z ist.
  it('test_pfeil: Richtungen und Umschalt-Schritt', () => {
    expect(pfeilVerschiebung('hinten', false)).toEqual({ dx_dm: 0, dz_dm: -1 });
    expect(pfeilVerschiebung('vorne', false)).toEqual({ dx_dm: 0, dz_dm: 1 });
    expect(pfeilVerschiebung('links', false)).toEqual({ dx_dm: -1, dz_dm: 0 });
    expect(pfeilVerschiebung('rechts', true)).toEqual({ dx_dm: 10, dz_dm: 0 });
    expect(pfeilVerschiebung('hinten', true)).toEqual({ dx_dm: 0, dz_dm: -10 });
  });

  it('test_pfeil_unbekannt: eine unbekannte Richtung wirft', () => {
    expect(() => pfeilVerschiebung('oben', false)).toThrow(RangeError);
  });
});
