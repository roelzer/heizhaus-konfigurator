import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
  aendereRaster,
  wandLagen,
  setzeLagen,
} from '../../src/logik/konfiguration.js';
import { wandKoerper, dachQuader } from '../../src/logik/geometrie.js';
import { lichteHoeheEineLage_m, wandLagenMax } from '../../src/masse.js';

function volleMitDach(rasterX, rasterZ) {
  return setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true);
}

describe('Wandlagen (konfiguration.js, geometrie.js)', () => {
  it('test_a22_lagen: Startwert 1, setzeLagen ändert nur die Lagen', () => {
    const k = volleMitDach(2, 1);
    expect(wandLagen(k)).toBe(1);
    expect(wandLagen(startKonfiguration())).toBe(1);
    const zwei = setzeLagen(k, 2);
    expect(wandLagen(zwei)).toBe(2);
    expect(zwei.waende).toEqual(k.waende);
    expect(zwei.dach).toBe(true);
    expect(zwei.rasterX).toBe(2);
    expect(Object.isFrozen(zwei)).toBe(true);
    expect(wandLagen(setzeLagen(zwei, 1))).toBe(1);
  });

  it('test_a22_lagen: gleicher Wert gibt dasselbe Objekt zurück, ungültige Werte werfen RangeError', () => {
    const k = startKonfiguration();
    expect(setzeLagen(k, 1)).toBe(k);
    const zwei = setzeLagen(k, 2);
    expect(setzeLagen(zwei, 2)).toBe(zwei);
    for (const falsch of [0, 3, 1.5, '2', null, undefined, NaN]) {
      expect(() => setzeLagen(k, falsch), String(falsch)).toThrow(RangeError);
    }
    expect(wandLagenMax).toBe(2);
  });

  it('test_a22_lagen: alte Funktionen reichen die Lagen weiter', () => {
    const zwei = setzeLagen(erzeugeKonfiguration(2, 2), 2);
    expect(wandLagen(schalteWand(zwei, 'hinten-0'))).toBe(2);
    expect(wandLagen(setzeAlleWaende(zwei))).toBe(2);
    expect(wandLagen(setzeDach(setzeAlleWaende(zwei), true))).toBe(2);
    expect(wandLagen(aendereRaster(zwei, 3, 1))).toBe(2);
    // Entfernen einer Wand nimmt das Dach weg, die Lagen bleiben.
    const ohneWand = schalteWand(setzeDach(setzeAlleWaende(zwei), true), 'vorne-1');
    expect(ohneWand.dach).toBe(false);
    expect(wandLagen(ohneWand)).toBe(2);
  });

  it('test_a22_abwaertsverträglich: 1 Lage ohne Geräte sieht aus wie in Auftrag 1', () => {
    expect(erzeugeKonfiguration(1, 1)).toEqual({ rasterX: 1, rasterZ: 1, waende: [], dach: false });
    expect(setzeLagen(setzeLagen(startKonfiguration(), 2), 1)).toEqual(startKonfiguration());
  });

  it('test_a22_waende_je_lage: wandKoerper hebt die Wand um die Lage an', () => {
    const k = setzeLagen(volleMitDach(2, 1), 2);
    const unten = wandKoerper(k, 'vorne-0');
    expect([unten.minY_m, unten.maxY_m]).toEqual([0, 2.591]);
    const oben = wandKoerper(k, 'vorne-0', 1);
    expect(oben.minY_m).toBeCloseTo(2.591, 9);
    expect(oben.maxY_m).toBeCloseTo(5.182, 9);
    expect(oben.grundriss).toEqual(unten.grundriss);
  });

  it('test_a22_dach_oben: das Dach liegt auf der obersten Lage', () => {
    const eins = dachQuader(volleMitDach(2, 1));
    expect([eins.minY_m, eins.maxY_m]).toEqual([2.591, 2.841]);
    const zwei = dachQuader(setzeLagen(volleMitDach(2, 1), 2));
    expect(zwei.minY_m).toBeCloseTo(5.182, 9);
    expect(zwei.maxY_m).toBeCloseTo(5.432, 9);
    expect(dachQuader(setzeLagen(startKonfiguration(), 2))).toBeNull();
  });

  it('test_f7_lichte_hoehe_quelle: Wert der lichten Höhe je Lage', () => {
    expect([2.3, 2.39]).toContain(lichteHoeheEineLage_m);
    expect(lichteHoeheEineLage_m).toBe(2.3);
  });
});
