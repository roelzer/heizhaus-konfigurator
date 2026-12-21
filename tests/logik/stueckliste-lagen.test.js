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
    // 73,398728 · 3,091 + 5,61595 (Gefälle) = 232,49142
    expect(s.umbauterRaum_m3).toBeCloseTo(232.49142, 5);
    const z = zeilen(mitDach(2, 1));
    expect(z.innenraum.zahl).toBe('156,48');
    expect(z.umbauterRaum.zahl).toBe('232,49');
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
    // 73,398728 · (0,25 + 5,182 + 0,25) = 417,051... + 5,61595 = 422,667522
    expect(s.umbauterRaum_m3).toBeCloseTo(422.667522, 5);
    const z = zeilen(k);
    expect(z.innenraum.zahl).toBe('312,97');
    expect(z.umbauterRaum.zahl).toBe('422,67');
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
    // Echtes Flachdach: je Zone (Gully-Streifen, Breite entlang x1 + x2, Tiefe D quer zur Traufe) gilt
    //   V = 0,01 · D · (x1² + x2²) / 2 + 0,02 · (x1 + x2) · D² / 2
    // x1, x2 = Abstände Gully → Zonenränder (Zonenränder in der Mitte zwischen Gullys bzw. an der Innenecke).
    // 1×1: Pult, D = 5,758; zwei Zonen mit x1 = 0,5, x2 = 2,379 → je Zone 0,170139 + 0,954522 = 1,124660; zusammen 2,249317.
    // 4×4: Grat, D = 11,966 je Seite; Zonen mit (0,5; 5,733), (5,733; 5,733), (5,733; 0,5), mal zwei Seiten.
    // Gegengeprüft mit einer unabhängigen Mittelpunkt-Summe (300 × 300 Zellen) auf vier Stellen.
    const faelle = [
      [1, 1, 2.249317],
      [2, 1, 5.61595],
      [3, 2, 17.254727],
      [4, 4, 84.325572],
      [1, 4, 11.733942],
      [4, 1, 11.733942],
    ];
    for (const [x, z, erwartet] of faelle) {
      expect(berechneStueckliste(mitDach(x, z)).gefaelleVolumen_m3, `${x}×${z}`).toBeCloseTo(erwartet, 5);
    }
  });
});
