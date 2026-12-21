import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
} from '../../src/logik/konfiguration.js';
import { berechneStueckliste, stuecklistenZeilen, schriftfeldKopf } from '../../src/logik/stueckliste.js';

function voll(rasterX, rasterZ, dach = false) {
  const k = setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ));
  return dach ? setzeDach(k, true) : k;
}

function zeilenVon(konfig) {
  return Object.fromEntries(stuecklistenZeilen(berechneStueckliste(konfig)).map((z) => [z.schluessel, z]));
}

describe('Stückliste (src/logik/stueckliste.js)', () => {
  it('test_a6_stueckliste: 1×1 leer – nur Grundfläche, Rest null', () => {
    const s = berechneStueckliste(erzeugeKonfiguration(1, 1));
    expect(s.grundflaeche_m2).toBeCloseTo(36.699364, 6);
    expect(s.dachflaeche_m2).toBeNull();
    expect(s.umbauterRaum_m3).toBeNull();
    expect(s.innenraum_m3).toBeNull();
    expect(s.anzahlWaende).toBe(0);
    expect(s.anzahlAbschnitte).toBe(4);
    expect(s.dach).toBe(false);
  });

  it('test_a6_stueckliste: 1×1, 2×1 und 4×4 voll mit Dach', () => {
    // Umbauter Raum = Fläche · (0,25 + 2,591 + 0,25) + Gefällevolumen. Gefällevolumen von Hand (je Zone
    // 0,01 · D · (x1² + x2²) / 2 + 0,02 · (x1 + x2) · D² / 2, siehe test_a21_gefaellevolumen):
    //  1×1: 36,699364 · 3,091 = 113,437735 + 2,249317 = 115,687051
    //  2×1: 73,398728 · 3,091 = 226,875467 + 5,615950 = 232,491418
    //  4×4: 587,189824 · 3,091 = 1815,003746 + 84,325572 = 1899,329318
    const faelle = [
      [1, 1, 36.699364, 115.687051, 76.255497, 4],
      [2, 1, 73.398728, 232.491418, 156.484014, 6],
      [4, 4, 587.189824, 1899.329318, 1317.303435, 16],
    ];
    for (const [x, z, flaeche, raum, innen, waende] of faelle) {
      const s = berechneStueckliste(voll(x, z, true));
      expect(s.grundflaeche_m2).toBeCloseTo(flaeche, 6);
      expect(s.dachflaeche_m2).toBeCloseTo(flaeche, 6);
      expect(s.umbauterRaum_m3).toBeCloseTo(raum, 6);
      expect(s.innenraum_m3).toBeCloseTo(innen, 6);
      expect(s.anzahlWaende).toBe(waende);
      expect(s.anzahlAbschnitte).toBe(waende);
      expect(s.dach).toBe(true);
    }
  });

  it('test_a6_stueckliste: Plattenmaße und Kennwerte, eingefroren', () => {
    const s = berechneStueckliste(voll(2, 1, true));
    expect(s.rasterX).toBe(2);
    expect(s.rasterZ).toBe(1);
    expect(s.plattenLaenge_m).toBeCloseTo(12.116, 6);
    expect(s.plattenBreite_m).toBeCloseTo(6.058, 6);
    expect(s.plattenDicke_m).toBeCloseTo(0.25, 6);
    expect(Object.isFrozen(s)).toBe(true);
  });

  it('test_a6_zeilen: 2×1 voll mit Dach – 7 Zeilen in fester Reihenfolge', () => {
    const zeilen = stuecklistenZeilen(berechneStueckliste(voll(2, 1, true)));
    expect(zeilen.map((z) => [z.schluessel, z.bezeichnung])).toEqual([
      ['plattenmass', 'Plattenmaß'],
      ['waende', 'Wände'],
      ['grundflaeche', 'Grundfläche'],
      ['dachflaeche', 'Dachfläche'],
      ['umbauterRaum', 'Umbauter Raum (brutto)'],
      ['innenraum', 'Innenraum (lichte Maße)'],
      ['flachdach', 'Flachdach'],
    ]);
    const z = Object.fromEntries(zeilen.map((zeile) => [zeile.schluessel, zeile]));
    expect(z.plattenmass).toMatchObject({ zahl: '12,116\u202F×\u202F6,058', einheit: 'm', wert: '12,116\u202F×\u202F6,058\u202Fm' });
    expect(z.waende).toMatchObject({ zahl: '6 / 6', einheit: '', wert: '6 / 6' });
    expect(z.grundflaeche).toMatchObject({ zahl: '73,40', einheit: 'm²', wert: '73,40\u202Fm²' });
    expect(z.dachflaeche).toMatchObject({ zahl: '73,40', einheit: 'm²', wert: '73,40\u202Fm²' });
    expect(z.umbauterRaum).toMatchObject({ zahl: '232,49', einheit: 'm³', wert: '232,49\u202Fm³' });
    expect(z.innenraum).toMatchObject({ zahl: '156,48', einheit: 'm³', wert: '156,48\u202Fm³' });
    expect(z.flachdach).toMatchObject({ zahl: 'ja', einheit: '', wert: 'ja' });
    expect(Object.isFrozen(zeilen)).toBe(true);
    expect(Object.isFrozen(zeilen[0])).toBe(true);
  });

  it('test_a6_zeilen: 2×1 mit 4 Wänden ohne Dach – Striche ohne Einheit', () => {
    const k = ['hinten-0', 'hinten-1', 'rechts-0', 'vorne-0'].reduce(
      (konfig, id) => schalteWand(konfig, id),
      erzeugeKonfiguration(2, 1),
    );
    const z = zeilenVon(k);
    expect(z.waende).toMatchObject({ zahl: '4 / 6', einheit: '', wert: '4 / 6' });
    for (const schluessel of ['dachflaeche', 'umbauterRaum', 'innenraum']) {
      expect(z[schluessel]).toMatchObject({ zahl: '–', einheit: '', wert: '–' });
    }
    expect(z.grundflaeche.wert).toBe('73,40\u202Fm²');
    expect(z.flachdach).toMatchObject({ zahl: 'nein', einheit: '', wert: 'nein' });
  });

  it('test_a6_zeilen: 1×1 und 4×4 voll mit Dach (Tausenderpunkt)', () => {
    expect(zeilenVon(voll(1, 1, true)).innenraum.zahl).toBe('76,26');
    const gross = zeilenVon(voll(4, 4, true));
    expect(gross.innenraum.zahl).toBe('1.317,30');
    expect(gross.umbauterRaum.zahl).toBe('1.899,33');
    expect(gross.umbauterRaum.wert).toBe('1.899,33\u202Fm³');
  });

  it('test_a12_schriftfeldkopf: Standardtitel, Datum, Kennung, Fußzeile', () => {
    const kopf = schriftfeldKopf(erzeugeKonfiguration(2, 1), new Date(2026, 11, 2));
    expect(kopf).toEqual({
      projekt: 'Heizhaus – Konfiguration',
      datum: '02.12.2026',
      kennung: '2\u202F×\u202F1',
      fusszeile: 'Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058\u202F×\u202F2,591\u202Fm',
    });
    expect(Object.isFrozen(kopf)).toBe(true);
    expect(schriftfeldKopf(erzeugeKonfiguration(4, 3), new Date(2027, 0, 9, 23, 59)).datum).toBe('09.01.2027');
  });

  it('test_a12_schriftfeldkopf: Projektname getrimmt, leer → Standardtitel, Sonderzeichen unverändert', () => {
    const k = erzeugeKonfiguration(2, 1);
    const datum = new Date(2026, 11, 2);
    expect(schriftfeldKopf(k, datum, '   ').projekt).toBe('Heizhaus – Konfiguration');
    expect(schriftfeldKopf(k, datum, '  Heizhaus Nahwärme Nord ').projekt).toBe('Heizhaus Nahwärme Nord');
    expect(schriftfeldKopf(k, datum, '<b>&"').projekt).toBe('<b>&"');
  });

  it('test_a12_schriftfeldkopf: ungültiges Datum → RangeError', () => {
    expect(() => schriftfeldKopf(erzeugeKonfiguration(2, 1), new Date('kein Datum'))).toThrow(RangeError);
  });
});
