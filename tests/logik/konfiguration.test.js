import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  kantenAbschnitte,
  istWand,
  alleWaendeGesetzt,
  anzahlWaende,
  schalteWand,
  setzeAlleWaende,
  aendereRaster,
  dachMoeglich,
  setzeDach,
} from '../../src/logik/konfiguration.js';

/** Konfiguration mit genau diesen Wänden (über die öffentlichen Funktionen gebaut). */
function mitWaenden(rasterX, rasterZ, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(rasterX, rasterZ));
}

function voll(rasterX, rasterZ, dach = false) {
  const k = setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ));
  return dach ? setzeDach(k, true) : k;
}

const ALLE_2X1 = ['hinten-0', 'hinten-1', 'rechts-0', 'vorne-0', 'vorne-1', 'links-0'];

describe('Konfiguration (src/logik/konfiguration.js)', () => {
  it('test_a1_raster_grenzen: 1…4 ganzzahlig gültig, alles andere RangeError; Start 2 × 1 leer', () => {
    expect(erzeugeKonfiguration(1, 1)).toEqual({ rasterX: 1, rasterZ: 1, waende: [], dach: false });
    expect(erzeugeKonfiguration(4, 4)).toEqual({ rasterX: 4, rasterZ: 4, waende: [], dach: false });
    for (const falsch of [0, 5, 1.5, '2', NaN, Infinity]) {
      expect(() => erzeugeKonfiguration(falsch, 1)).toThrow(RangeError);
      expect(() => erzeugeKonfiguration(1, falsch)).toThrow(RangeError);
    }
    expect(startKonfiguration()).toEqual({ rasterX: 2, rasterZ: 1, waende: [], dach: false });
  });

  it('test_a1_raster_grenzen: RangeError hat eine deutsche Meldung', () => {
    expect(() => erzeugeKonfiguration(5, 1)).toThrow(/ganze Zahl von 1 bis 4/);
  });

  it('test_a3_abschnitte_2x1: feste Reihenfolge hinten, rechts, vorne, links', () => {
    const abschnitte = kantenAbschnitte(startKonfiguration());
    expect(abschnitte.map((a) => a.id)).toEqual(ALLE_2X1);
    expect(abschnitte[1]).toEqual({ id: 'hinten-1', seite: 'hinten', index: 1 });
    expect(abschnitte[5]).toEqual({ id: 'links-0', seite: 'links', index: 0 });
    expect(kantenAbschnitte(erzeugeKonfiguration(4, 3))).toHaveLength(14);
  });

  it('test_a3_schalten: zweimal schalten ergibt leer, Eingabe bleibt unverändert', () => {
    const start = startKonfiguration();
    const einmal = schalteWand(start, 'vorne-1');
    expect(einmal.waende).toEqual(['vorne-1']);
    expect(start.waende).toEqual([]);
    const zweimal = schalteWand(einmal, 'vorne-1');
    expect(zweimal.waende).toEqual([]);
    expect(einmal.waende).toEqual(['vorne-1']);
  });

  it('test_a3_schalten: Wände stehen in kanonischer Reihenfolge', () => {
    const k = schalteWand(schalteWand(startKonfiguration(), 'links-0'), 'hinten-0');
    expect(k.waende).toEqual(['hinten-0', 'links-0']);
    expect(istWand(k, 'links-0')).toBe(true);
    expect(istWand(k, 'vorne-0')).toBe(false);
    expect(anzahlWaende(k)).toBe(2);
  });

  it('test_a3_schalten: unbekannte Kante wirft Error', () => {
    expect(() => schalteWand(erzeugeKonfiguration(1, 1), 'vorne-1')).toThrow(Error);
    expect(() => schalteWand(erzeugeKonfiguration(1, 1), 'oben-0')).toThrow(Error);
  });

  it('test_a3_schalten: Ergebnisse sind eingefroren', () => {
    const k = schalteWand(startKonfiguration(), 'vorne-0');
    expect(Object.isFrozen(k)).toBe(true);
    expect(Object.isFrozen(k.waende)).toBe(true);
    expect(Object.isFrozen(startKonfiguration())).toBe(true);
    const abschnitte = kantenAbschnitte(k);
    expect(Object.isFrozen(abschnitte)).toBe(true);
    expect(Object.isFrozen(abschnitte[0])).toBe(true);
  });

  it('test_a4_dach_freigabe: Dach erst bei geschlossenem Umfang', () => {
    const fuenf = mitWaenden(2, 1, ALLE_2X1.slice(0, 5));
    expect(alleWaendeGesetzt(fuenf)).toBe(false);
    expect(dachMoeglich(fuenf)).toBe(false);
    expect(() => setzeDach(fuenf, true)).toThrow(Error);
    const sechs = schalteWand(fuenf, 'links-0');
    expect(alleWaendeGesetzt(sechs)).toBe(true);
    expect(dachMoeglich(sechs)).toBe(true);
    const mitDach = setzeDach(sechs, true);
    expect(mitDach.dach).toBe(true);
    expect(sechs.dach).toBe(false);
  });

  it('test_a4_dach_freigabe: Dach setzen ohne Änderung gibt dasselbe Objekt', () => {
    const mitDach = voll(2, 1, true);
    expect(setzeDach(mitDach, true)).toBe(mitDach);
    const ohne = startKonfiguration();
    expect(setzeDach(ohne, false)).toBe(ohne);
  });

  it('test_a9_dach_abnehmen: nur das Dach geht weg, Wände bleiben', () => {
    const k = setzeDach(voll(2, 1, true), false);
    expect(k.dach).toBe(false);
    expect(k.waende).toEqual(ALLE_2X1);
  });

  it('test_a4_wand_weg_dach_weg: Wand entfernen nimmt das Dach weg', () => {
    const k = schalteWand(voll(2, 1, true), 'rechts-0');
    expect(k.dach).toBe(false);
    expect(anzahlWaende(k)).toBe(5);
  });

  it('test_a10_alle_waende: freie Abschnitte belegen, vorhandene bleiben, Dach unverändert', () => {
    const k = setzeAlleWaende(mitWaenden(2, 1, ['vorne-1']));
    expect(k.waende).toEqual(ALLE_2X1);
    expect(k.dach).toBe(false);
    expect(dachMoeglich(k)).toBe(true);
    expect(anzahlWaende(setzeAlleWaende(erzeugeKonfiguration(4, 4)))).toBe(16);
  });

  it('test_a10_alle_waende: schon voll → dasselbe Objekt (mit und ohne Dach)', () => {
    const ohneDach = voll(2, 1);
    expect(setzeAlleWaende(ohneDach)).toBe(ohneDach);
    const mitDach = voll(2, 1, true);
    expect(setzeAlleWaende(mitDach)).toBe(mitDach);
  });

  it('test_ae4_rasterwechsel: Wände auf weiter existierenden Abschnitten bleiben, Dach weg', () => {
    const k = aendereRaster(voll(2, 2, true), 1, 2);
    expect(k.waende).toEqual(['hinten-0', 'rechts-0', 'rechts-1', 'vorne-0', 'links-0', 'links-1']);
    expect(k.rasterX).toBe(1);
    expect(k.rasterZ).toBe(2);
    expect(k.dach).toBe(false);
  });

  it('test_ae4_rasterwechsel: 1×1 voll → 2×1 behält 4 Wände', () => {
    const k = aendereRaster(voll(1, 1), 2, 1);
    expect(k.waende).toEqual(['hinten-0', 'rechts-0', 'vorne-0', 'links-0']);
  });

  it('test_ae4_rasterwechsel: gleiche Größe → dasselbe Objekt; ungültig → RangeError', () => {
    const k = voll(2, 1, true);
    expect(aendereRaster(k, 2, 1)).toBe(k);
    expect(() => aendereRaster(k, 5, 1)).toThrow(RangeError);
    expect(() => aendereRaster(k, 2, 0)).toThrow(RangeError);
  });

  it('test_a4_dach_freigabe: setzeDach verlangt einen Wahrheitswert', () => {
    expect(() => setzeDach(voll(2, 1), 'ja')).toThrow(TypeError);
  });
});
