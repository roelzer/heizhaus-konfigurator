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
  it('test_a22_stueckliste: 2×1 mit Dach, 1 Lage – Innenraum mit lichter Höhe (B2), umbauter Raum mit Dachkörper (C2)', () => {
    const s = berechneStueckliste(mitDach(2, 1));
    expect(s.lagen).toBe(1);
    expect(s.anzahlWandmodule).toBe(6);
    expect(s.innenraum_m3).toBeCloseTo(156.484014, 6);
    // 73,398728 · (0,25 + 2,591) + 28,292387 (Dach über der Wand) = 208,525786 + 28,292387 = 236,818173
    expect(s.umbauterRaum_m3).toBeCloseTo(236.818173, 5);
    const z = zeilen(mitDach(2, 1));
    expect(z.innenraum.zahl).toBe('156,48');
    expect(z.umbauterRaum.zahl).toBe('236,82');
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
    // 73,398728 · (0,25 + 5,182) = 398,701890 + 28,292387 (Dach, unabhängig von den Lagen) = 426,994277
    expect(s.umbauterRaum_m3).toBeCloseTo(426.994277, 5);
    const z = zeilen(k);
    expect(z.innenraum.zahl).toBe('312,97');
    expect(z.umbauterRaum.zahl).toBe('426,99');
    expect(z.waende.wert).toBe('12 / 12 (2 Lagen)');
    expect(wandlagenZeile(s)).toMatchObject({ schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2' });
    expect(wandlagenZeile(berechneStueckliste(mitDach(2, 1))).zahl).toBe('1');
  });

  it('test_a22_stueckliste: ohne Dach bleiben Raum und Dachvolumen leer, Wände zählen Module', () => {
    const ohne = setzeLagen(erzeugeKonfiguration(1, 1), 2);
    const s = berechneStueckliste(ohne);
    expect(s.dachVolumen_m3).toBeNull();
    expect(s.umbauterRaum_m3).toBeNull();
    expect(zeilen(ohne).waende.wert).toBe('0 / 8 (2 Lagen)');
  });

  it('test_a21_dachvolumen: Rauminhalt über der Wand für sieben Plattengrößen von Hand hergeleitet', () => {
    // Pult (quer 1 Modul): Länge · s · 0,1204584 + ½ · s · (s · tan 5°) · Länge mit s = 6,058.
    // Sattel (quer n ≥ 2): zweimal dasselbe mit s = n · 3,029. Herleitung der Zahlen: dach.test.js.
    const faelle = [
      [1, 1, 14.146193],
      [2, 1, 28.292387],
      [3, 2, 84.877161],
      [4, 4, 381.946255],
      [1, 4, 56.584774],
      [4, 1, 56.584774],
      [2, 2, 56.584774],
    ];
    for (const [x, z, erwartet] of faelle) {
      expect(berechneStueckliste(mitDach(x, z)).dachVolumen_m3, `${x}×${z}`).toBeCloseTo(erwartet, 5);
    }
    // Zwei Lagen: der Dachkörper wird nicht größer, nur die Wand darunter.
    expect(berechneStueckliste(mitDach(3, 2, 2)).dachVolumen_m3).toBeCloseTo(84.877161, 5);
  });
});
