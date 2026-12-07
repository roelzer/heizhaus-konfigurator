// Grundriss-Schema als reine Funktionen (docs/DESIGN.md §4 „A3“, §5 Z-Viel/Z-Schmal, ARCHITEKTUR.md AE-12).
// Draufsicht: hinten oben, vorne unten, links links, rechts rechts.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, kantenAbschnitte } from '../../src/logik/konfiguration.js';
import { schemaReihenfolge, naechsteKante, schemaGeometrie } from '../../src/oberflaeche/schema.js';

describe('schemaReihenfolge', () => {
  it('test_a3_reihenfolge: 2×1', () => {
    expect(schemaReihenfolge(erzeugeKonfiguration(2, 1))).toEqual([
      'vorne-0', 'links-0', 'hinten-0', 'hinten-1', 'rechts-0', 'vorne-1',
    ]);
  });

  it('test_a3_reihenfolge: 2×2 (links rückwärts)', () => {
    expect(schemaReihenfolge(erzeugeKonfiguration(2, 2))).toEqual([
      'vorne-0', 'links-1', 'links-0', 'hinten-0', 'hinten-1', 'rechts-0', 'rechts-1', 'vorne-1',
    ]);
  });

  it('test_a3_reihenfolge: 1×1 hat vier Abschnitte, keine Wiederholung von vorne-0', () => {
    expect(schemaReihenfolge(erzeugeKonfiguration(1, 1))).toEqual([
      'vorne-0', 'links-0', 'hinten-0', 'rechts-0',
    ]);
  });

  it('test_a3_reihenfolge: für alle 16 Größen jeder Abschnitt genau einmal, vorne-0 zuerst', () => {
    for (let x = 1; x <= 4; x += 1) {
      for (let z = 1; z <= 4; z += 1) {
        const konfig = erzeugeKonfiguration(x, z);
        const reihenfolge = schemaReihenfolge(konfig);
        const ids = kantenAbschnitte(konfig).map((a) => a.id);
        expect(reihenfolge[0], `${x}×${z}`).toBe('vorne-0');
        expect([...reihenfolge].sort(), `${x}×${z}`).toEqual([...ids].sort());
      }
    }
  });
});

describe('naechsteKante', () => {
  const konfig = erzeugeKonfiguration(2, 1);

  it('test_a3_reihenfolge: vorwärts und rückwärts', () => {
    expect(naechsteKante(konfig, 'vorne-0', 1)).toBe('links-0');
    expect(naechsteKante(konfig, 'hinten-1', 1)).toBe('rechts-0');
    expect(naechsteKante(konfig, 'links-0', -1)).toBe('vorne-0');
    expect(naechsteKante(konfig, 'rechts-0', -1)).toBe('hinten-1');
  });

  it('test_a3_reihenfolge: am Ende geht es von vorne los, rückwärts vom Anfang ans Ende', () => {
    expect(naechsteKante(konfig, 'vorne-1', 1)).toBe('vorne-0');
    expect(naechsteKante(konfig, 'vorne-0', -1)).toBe('vorne-1');
  });

  it('test_a3_reihenfolge: unbekannte Kante oder Richtung → Fehler statt stiller Ersatzkante', () => {
    expect(() => naechsteKante(konfig, 'vorne-7', 1)).toThrow('Unbekannter Kantenabschnitt: vorne-7');
    expect(() => naechsteKante(konfig, 'vorne-0', 2)).toThrow(RangeError);
    expect(() => naechsteKante(konfig, 'vorne-0', 0)).toThrow(RangeError);
  });
});

describe('schemaGeometrie', () => {
  it('test_a3_schema_geometrie_2x1: handgerechnete Werte bei 358 px', () => {
    // Abschnittslänge = (358 − 2·44) / 2 = 135; Höhe = 2·44 + 1·135 = 223.
    const g = schemaGeometrie(erzeugeKonfiguration(2, 1), 358);
    expect(g.hoehe_px).toBe(223);
    expect(g.abschnitte).toHaveLength(6);
    const je = Object.fromEntries(g.abschnitte.map((a) => [a.kantenId, a]));
    expect(je['hinten-0']).toEqual({ kantenId: 'hinten-0', links_px: 44, oben_px: 0, breite_px: 135, hoehe_px: 44 });
    expect(je['hinten-1']).toEqual({ kantenId: 'hinten-1', links_px: 179, oben_px: 0, breite_px: 135, hoehe_px: 44 });
    expect(je['vorne-0']).toEqual({ kantenId: 'vorne-0', links_px: 44, oben_px: 179, breite_px: 135, hoehe_px: 44 });
    expect(je['vorne-1']).toEqual({ kantenId: 'vorne-1', links_px: 179, oben_px: 179, breite_px: 135, hoehe_px: 44 });
    expect(je['links-0']).toEqual({ kantenId: 'links-0', links_px: 0, oben_px: 44, breite_px: 44, hoehe_px: 135 });
    expect(je['rechts-0']).toEqual({ kantenId: 'rechts-0', links_px: 314, oben_px: 44, breite_px: 44, hoehe_px: 135 });
  });

  it('test_a3_schema_geometrie_4x4: 16 Abschnitte, Länge 67,5 px bei 358 px', () => {
    // (358 − 88) / 4 = 67,5; Höhe = 88 + 4·67,5 = 358.
    const g = schemaGeometrie(erzeugeKonfiguration(4, 4), 358);
    expect(g.hoehe_px).toBe(358);
    expect(g.abschnitte).toHaveLength(16);
    const links3 = g.abschnitte.find((a) => a.kantenId === 'links-3');
    expect(links3).toEqual({ kantenId: 'links-3', links_px: 0, oben_px: 44 + 3 * 67.5, breite_px: 44, hoehe_px: 67.5 });
  });

  it('test_a3_schema_44px: für alle 16 Plattengrößen bei 358 px ≥ 44 px, Dicke 44 px, innerhalb, ohne Überlappung', () => {
    const epsilon = 1e-9;
    for (let x = 1; x <= 4; x += 1) {
      for (let z = 1; z <= 4; z += 1) {
        const konfig = erzeugeKonfiguration(x, z);
        const g = schemaGeometrie(konfig, 358);
        const name = `${x}×${z}`;
        expect(g.abschnitte, name).toHaveLength(2 * (x + z));
        for (const a of g.abschnitte) {
          const waagrecht = a.kantenId.startsWith('vorne') || a.kantenId.startsWith('hinten');
          if (waagrecht) {
            expect(a.hoehe_px, `${name} ${a.kantenId}`).toBe(44);
            expect(a.breite_px, `${name} ${a.kantenId}`).toBeGreaterThanOrEqual(44);
          } else {
            expect(a.breite_px, `${name} ${a.kantenId}`).toBe(44);
            expect(a.hoehe_px, `${name} ${a.kantenId}`).toBeGreaterThanOrEqual(44);
          }
          expect(a.links_px, `${name} ${a.kantenId}`).toBeGreaterThanOrEqual(0);
          expect(a.oben_px, `${name} ${a.kantenId}`).toBeGreaterThanOrEqual(0);
          expect(a.links_px + a.breite_px, `${name} ${a.kantenId}`).toBeLessThanOrEqual(358 + epsilon);
          expect(a.oben_px + a.hoehe_px, `${name} ${a.kantenId}`).toBeLessThanOrEqual(g.hoehe_px + epsilon);
        }
        for (let i = 0; i < g.abschnitte.length; i += 1) {
          for (let j = i + 1; j < g.abschnitte.length; j += 1) {
            const a = g.abschnitte[i];
            const b = g.abschnitte[j];
            const ueberlappt = a.links_px < b.links_px + b.breite_px - epsilon
              && b.links_px < a.links_px + a.breite_px - epsilon
              && a.oben_px < b.oben_px + b.hoehe_px - epsilon
              && b.oben_px < a.oben_px + a.hoehe_px - epsilon;
            expect(ueberlappt, `${name}: ${a.kantenId} und ${b.kantenId}`).toBe(false);
          }
        }
      }
    }
  });

  it('test_a3_schema_44px: jede Id der Konfiguration kommt genau einmal vor', () => {
    const konfig = erzeugeKonfiguration(3, 2);
    const ids = schemaGeometrie(konfig, 358).abschnitte.map((a) => a.kantenId);
    expect([...ids].sort()).toEqual(kantenAbschnitte(konfig).map((a) => a.id).sort());
  });

  it('test_a3_schema_zu_schmal: Breite, bei der Abschnitte unter 44 px fielen → RangeError', () => {
    // 4 Abschnitte à 44 px + 2 × 44 px Dicke = 264 px sind das Minimum.
    expect(() => schemaGeometrie(erzeugeKonfiguration(4, 1), 263)).toThrow(RangeError);
    expect(schemaGeometrie(erzeugeKonfiguration(4, 1), 264).abschnitte).toHaveLength(10);
    expect(() => schemaGeometrie(erzeugeKonfiguration(2, 1), Number.NaN)).toThrow(RangeError);
  });
});
