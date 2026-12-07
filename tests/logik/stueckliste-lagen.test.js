import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  setzeAlleWaende,
  setzeDach,
  setzeLagen,
} from '../../src/logik/konfiguration.js';
import { berechneStueckliste, stuecklistenZeilen, wandlagenZeile } from '../../src/logik/stueckliste.js';

function mitDach(rasterX, rasterZ, lagen = 1) {
  return setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true), lagen);
}

function zeilen(konfig) {
  return Object.fromEntries(stuecklistenZeilen(berechneStueckliste(konfig)).map((z) => [z.schluessel, z]));
}

describe('Stückliste mit Wandlagen und Gefälle (stueckliste.js)', () => {
  it('test_a22_stueckliste: 2×1 mit Dach, 1 Lage – Innenraum mit lichter Höhe (B2), umbauter Raum mit Gefälle (C2)', () => {
    const s = berechneStueckliste(mitDach(2, 1));
    expect(s.lagen).toBe(1);
    expect(s.anzahlWandmodule).toBe(6);
    expect(s.innenraum_m3).toBeCloseTo(156.484014, 6);
    expect(s.umbauterRaum_m3).toBeCloseTo(229.839787, 6);
    const z = zeilen(mitDach(2, 1));
    expect(z.innenraum.zahl).toBe('156,48');
    expect(z.umbauterRaum.zahl).toBe('229,84');
    expect(z.waende.wert).toBe('6 / 6');
    expect(Object.keys(z)).toHaveLength(7);
  });

  it('test_a22_stueckliste: 2×1 mit Dach, 2 Lagen', () => {
    const k = mitDach(2, 1, 2);
    const s = berechneStueckliste(k);
    expect(s.lagen).toBe(2);
    expect(s.anzahlWandmodule).toBe(12);
    expect(s.anzahlWaende).toBe(6);
    expect(s.innenraum_m3).toBeCloseTo(312.968029, 6);
    expect(s.umbauterRaum_m3).toBeCloseTo(420.015891, 6);
    const z = zeilen(k);
    expect(z.innenraum.zahl).toBe('312,97');
    expect(z.umbauterRaum.zahl).toBe('420,02');
    expect(z.waende.wert).toBe('12 / 12 (2 Lagen)');
    expect(wandlagenZeile(s)).toMatchObject({ schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2' });
    expect(wandlagenZeile(berechneStueckliste(mitDach(2, 1))).zahl).toBe('1');
  });

  it('test_a22_stueckliste: ohne Dach bleiben Raum und Gefälle leer, Wände zählen Module', () => {
    const ohne = setzeLagen(erzeugeKonfiguration(1, 1), 2);
    const s = berechneStueckliste(ohne);
    expect(s.gefaelleVolumen_m3).toBeNull();
    expect(s.umbauterRaum_m3).toBeNull();
    expect(zeilen(ohne).waende.wert).toBe('0 / 8 (2 Lagen)');
  });

  it('test_a21_gefaellevolumen: sechs Plattengrößen von Hand hergeleitet (AE-33)', () => {
    const faelle = [
      [1, 1, 1.43178],
      [2, 1, 2.964319],
      [3, 2, 9.39043],
      [4, 4, 25.712419],
      [1, 4, 6.107882],
      [4, 1, 6.029397],
    ];
    for (const [x, z, erwartet] of faelle) {
      expect(berechneStueckliste(mitDach(x, z)).gefaelleVolumen_m3, `${x}×${z}`).toBeCloseTo(erwartet, 6);
    }
  });
});
