// Rauchrohr und Kamin (A26, F9–F12; docs/ARCHITEKTUR.md §6.3, AE-44).
// Erwartete Werte von Hand aus Katalog und Maßen:
// - Mündung = Dachoberseite an der Tropfkante + Strecke bis zum gebauten First · tan 20° + 0,4 (tan 20° = 0,363970234).
//   Tropfkante = Lagen · 2,591 − 0,3 · tan 5° + 0,12 / cos 5° (1 Lage: 2,685212).
//   Strecke: Pult (1 Modul quer) Tiefe + 0,3 + 0,15; Sattel halbe Tiefe + 0,3.
//   2 × 1: 6,508 · tan 20° = 2,368718 → First 5,053930, Mündung 5,453930.
// - ak150: Grundflächen-Länge max(2380, 2180) = 2,38 m (halb 1,19), Achse 2,10 m, Ø 300, Gebläse 0,8 m.
//   Bei x −3,0 liegt der Start bei x −1,81. mc202: 1023 lang (x), 910 breit (z), 1940 hoch.
// - ak30: Grundflächen-Länge max(1385, 1440) = 1,44 m (halb 0,72), Achse 1,85 m, Ø 200, Gebläse 0,8 m.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeLagen, setzeAlleWaende, setzeDach, fuegeGeraetEin, fuegeGeraetHinzu,
  verschiebeGeraet, dreheGeraet, spiegleGeraet, geraeteListe, setzeRauchrohr, fuegeInnenwandHinzu,
} from '../../src/logik/konfiguration.js';
import { firstHoehe_m, kaminMuendung_m, rauchrohre } from '../../src/logik/rauchrohr.js';

const G = (modell, x_dm, z_dm, drehung = 0, gespiegelt = false) => ({ modell, x_dm, z_dm, drehung, gespiegelt });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
function nahe(ist, soll) {
  for (const [k, v] of Object.entries(soll)) expect(ist[k], k).toBeCloseTo(v, 6);
}
function punkteNahe(punkte, soll) {
  expect(punkte).toHaveLength(soll.length);
  soll.forEach(([x_m, y_m, z_m], i) => nahe(punkte[i], { x_m, y_m, z_m }));
}

const zweiMalEins = () => erzeugeKonfiguration(2, 1);
const gerade = () => mitGeraeten(zweiMalEins(), G('ak150', -30, 0), G('mc202', 20, 0));
const winkel = () => mitGeraeten(zweiMalEins(), G('ak150', -30, 0), G('mc202', 0, 15));

describe('Kamin-Mündung (F12)', () => {
  it('test_a26_kamin_muendung: fiktiver First ab der Tropfkante + 0,40 m, mit und ohne Dach gleich', () => {
    const k = zweiMalEins();
    expect(firstHoehe_m(k)).toBeCloseTo(5.053930, 6);
    expect(kaminMuendung_m(k)).toBeCloseTo(5.453930, 6);
    const mitDach = setzeDach(setzeAlleWaende(k), true);
    expect(mitDach.dach).toBe(true);
    expect(kaminMuendung_m(mitDach)).toBeCloseTo(5.453930, 6);
    expect(kaminMuendung_m(setzeLagen(k, 2))).toBeCloseTo(8.044930, 6);
    expect(kaminMuendung_m(erzeugeKonfiguration(3, 2))).toBeCloseTo(5.399335, 6);
    expect(kaminMuendung_m(erzeugeKonfiguration(2, 3))).toBeCloseTo(5.399335, 6);
    expect(kaminMuendung_m(erzeugeKonfiguration(4, 4))).toBeCloseTo(7.604266, 6);
  });
});

describe('Rauchrohr-Führung (AE-44)', () => {
  it('test_a26_rohr_gerade_zyklon: gerade bis zur nahen x-Kante des Multizyklons, Kamin auf dem Zyklon', () => {
    const [r] = rauchrohre(gerade());
    expect(r.kessel).toBe(0);
    expect(r.durchmesser_mm).toBe(300);
    expect(r.achse_m).toBeCloseTo(2.1, 9);
    expect(r.hoehe_m).toBeCloseTo(2.1, 9);
    expect(r.automatisch).toBe(true);
    expect(r.ziel).toBe('multizyklon');
    expect(r.multizyklon).toBe(1);
    expect(r.rohr.laenge_m).toBeCloseTo(3.2985, 9);
    expect(r.rohr.boegen).toBe(0);
    punkteNahe(r.rohr.punkte, [[-1.81, 2.1, 0], [1.4885, 2.1, 0]]);
    nahe(r.kamin, { x_m: 2.0, z_m: 0, fuss_m: 1.94, muendung_m: 5.453930, laenge_m: 3.513930 });
    expect(r.stoesse).toEqual([]);
  });

  it('test_a26_rohr_winkel_zyklon: längs bis Zielmitte, ein Bogen, quer bis zur nahen z-Kante', () => {
    const k = winkel();
    const [r] = rauchrohre(k);
    expect(r.rohr.laenge_m).toBeCloseTo(2.855, 9);
    expect(r.rohr.boegen).toBe(1);
    punkteNahe(r.rohr.punkte, [[-1.81, 2.1, 0], [0, 2.1, 0], [0, 2.1, 1.045]]);
    nahe(r.kamin, { x_m: 0, z_m: 1.5, fuss_m: 1.94 });

    const hoch = setzeRauchrohr(k, 0, { hoehe_dm: 25 });
    const [h] = rauchrohre(hoch);
    expect(h.automatisch).toBe(false);
    expect(h.hoehe_m).toBeCloseTo(2.5, 9);
    expect(h.rohr.laenge_m).toBeCloseTo(3.655, 9);
    expect(h.rohr.boegen).toBe(5);
    punkteNahe(h.rohr.punkte, [[-1.81, 2.1, 0], [-1.81, 2.5, 0], [0, 2.5, 0], [0, 2.5, 1.045], [0, 2.1, 1.045]]);
  });

  it('Multizyklon auf der anderen Seite (−z): quer bis zur nahen z-Kante von unten', () => {
    const [r] = rauchrohre(mitGeraeten(zweiMalEins(), G('ak150', -30, 0), G('mc202', 0, -15)));
    expect(r.rohr.laenge_m).toBeCloseTo(2.855, 9);
    punkteNahe(r.rohr.punkte, [[-1.81, 2.1, 0], [0, 2.1, 0], [0, 2.1, -1.045]]);
  });

  it('test_a26_rohr_kamin_ohne_zyklon: Kamin hinter dem Gebläse, Rohr gerade, Kamin vom Boden', () => {
    const k = mitGeraeten(zweiMalEins(), G('ak30', -30, 0));
    const [r] = rauchrohre(k);
    expect(r.ziel).toBe('kamin');
    expect(r.multizyklon).toBeNull();
    expect(r.durchmesser_mm).toBe(200);
    expect(r.rohr.laenge_m).toBeCloseTo(0.8, 9);
    expect(r.rohr.boegen).toBe(0);
    punkteNahe(r.rohr.punkte, [[-2.28, 1.85, 0], [-1.48, 1.85, 0]]);
    nahe(r.kamin, { x_m: -1.38, z_m: 0, fuss_m: 0, muendung_m: 5.453930, laenge_m: 5.453930 });

    const gedreht = mitGeraeten(zweiMalEins(), G('ak30', -30, 0, 90, true));
    const [d] = rauchrohre(gedreht);
    expect(d.rohr.laenge_m).toBeCloseTo(0.8, 9);
    expect(d.rohr.boegen).toBe(0);
    punkteNahe(d.rohr.punkte, [[-3.0, 1.85, -0.72], [-3.0, 1.85, -1.52]]);
    nahe(d.kamin, { x_m: -3.0, z_m: -1.62, fuss_m: 0, laenge_m: 5.453930 });

    const hoch = setzeRauchrohr(k, 0, { hoehe_dm: 20 });
    const [h] = rauchrohre(hoch);
    expect(h.rohr.laenge_m).toBeCloseTo(0.95, 9);
    expect(h.rohr.boegen).toBe(2);
    punkteNahe(h.rohr.punkte, [[-2.28, 1.85, 0], [-2.28, 2.0, 0], [-1.48, 2.0, 0]]);
  });

  it('eigener Kamin-Ort (lokal, dm) zur Seite: Rohr mit Bogen; gespiegelt auf der anderen Seite', () => {
    const k = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 15, lz_dm: 10 } });
    const [r] = rauchrohre(k);
    expect(r.automatisch).toBe(false);
    // Start lokal 0,72 → Zielmitte 1,5 (0,78 m), dann quer bis 1,0 − 0,1 = 0,9.
    expect(r.rohr.laenge_m).toBeCloseTo(1.68, 9);
    expect(r.rohr.boegen).toBe(1);
    nahe(r.kamin, { x_m: -1.5, z_m: 1.0, fuss_m: 0 });
    const gespiegelt = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0, 0, true)), 0, { kamin: { lx_dm: 15, lz_dm: 10 } });
    nahe(rauchrohre(gespiegelt)[0].kamin, { x_m: -1.5, z_m: -1.0 });
  });

  it('test_a26_kein_rohr: Kamin nicht hinter dem Gebläse-Ende → kein Rohr', () => {
    const k = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 0, lz_dm: 20 } });
    const [r] = rauchrohre(k);
    expect(r.rohr).toBeNull();
    nahe(r.kamin, { x_m: -3.0, z_m: 2.0, fuss_m: 0 });
    // Gerade, aber nahe Kante genau auf dem Start (lokal 0,72 = 0,82 − 0,1) → ebenfalls kein Rohr.
    const knapp = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 8, lz_dm: 0 } });
    expect(rauchrohre(knapp)[0].rohr).toBeNull();
    const eben = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 9, lz_dm: 0 } });
    expect(rauchrohre(eben)[0].rohr.laenge_m).toBeCloseTo(0.08, 9);
  });

  it('Multizyklon hinter dem Kessel → kein Rohr', () => {
    const k = mitGeraeten(zweiMalEins(), G('ak150', 0, 0), G('mc202', -30, 0));
    const [r] = rauchrohre(k);
    expect(r.ziel).toBe('multizyklon');
    expect(r.rohr).toBeNull();
  });

  it('test_a26_stoss: fremdes Gerät über der Rohr-Unterkante ist ein Stoß, ein niedriges nicht', () => {
    const mitPuffer = mitGeraeten(gerade(), G('pu5000', 0, 0));
    expect(rauchrohre(mitPuffer)[0].stoesse).toEqual([{ mit: 'geraet', index: 2 }]);
    const mitTonne = mitGeraeten(gerade(), G('at240', 0, 0));
    expect(rauchrohre(mitTonne)[0].stoesse).toEqual([]);
  });

  it('Stöße sortiert: Geräte, Innenwände, Außenwand; Kamin außerhalb der Innenfläche → aussenwand', () => {
    let k = mitGeraeten(gerade(), G('pu5000', -5, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 10, z1_dm: -20, x2_dm: 10, z2_dm: 20 }));
    expect(rauchrohre(k)[0].stoesse).toEqual([{ mit: 'geraet', index: 2 }, { mit: 'innenwand', index: 0 }]);

    // ak30 bei x 4,0: Kamin lokal 2,0 → Welt 6,0 (Rechteck 5,9…6,1) liegt hinter dem Innenrand 5,908.
    const aussen = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', 40, 0)), 0, { kamin: { lx_dm: 20, lz_dm: 0 } });
    expect(rauchrohre(aussen)[0].stoesse).toEqual([{ mit: 'aussenwand', index: null }]);
  });

  it('der eigene Kessel zählt nie als Stoß, auch wenn der eigene Kamin über ihm steht', () => {
    const k = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 0, lz_dm: 0 } });
    expect(rauchrohre(k)[0].stoesse).toEqual([]);
  });

  it('Kamin steht auf dem Boden: auch ein niedriges Gerät unter dem Kamin ist ein Stoß', () => {
    const k = mitGeraeten(zweiMalEins(), G('ak30', -30, 0), G('at240', -14, 0));
    expect(rauchrohre(k)[0].stoesse).toEqual([{ mit: 'geraet', index: 1 }]);
  });

  it('Randfall: zwei Kessel, ein Multizyklon → nur der erste nach Zuordnung, der zweite geht zum Kamin', () => {
    const k = mitGeraeten(zweiMalEins(), G('ak150', -30, -15), G('ak150', -30, 15), G('mc202', 20, -15));
    const [a, b] = rauchrohre(k);
    expect(a).toMatchObject({ kessel: 0, ziel: 'multizyklon', multizyklon: 2 });
    expect(b).toMatchObject({ kessel: 1, ziel: 'kamin', multizyklon: null });
    // Kamin lokal 1,19 + 0,8 + 0,15 = 2,14 → Welt x −0,86.
    nahe(b.kamin, { x_m: -0.86, z_m: 1.5, fuss_m: 0 });
    expect(b.rohr.laenge_m).toBeCloseTo(0.8, 9);
  });

  it('Randfall: Kessel mit Bedarf, aber ohne Multizyklon → Kamin-Fall; eigener Kamin nur ohne Zyklon wirksam', () => {
    const ohne = mitGeraeten(zweiMalEins(), G('ak150', -30, 0));
    expect(rauchrohre(ohne)[0]).toMatchObject({ ziel: 'kamin', multizyklon: null });
    const k = setzeRauchrohr(gerade(), 0, { kamin: { lx_dm: 0, lz_dm: 20 } });
    const [r] = rauchrohre(k);
    expect(r.ziel).toBe('multizyklon');
    expect(r.rohr.laenge_m).toBeCloseTo(3.2985, 9);
  });

  it('Randfall: ak1000 mit Achse 3,15 m über der lichten Höhe einer Lage wirft nicht', () => {
    const k = ok(fuegeGeraetHinzu(erzeugeKonfiguration(4, 4), 'ak1000'));
    const [r] = rauchrohre(k);
    expect(r.achse_m).toBeCloseTo(3.15, 9);
    expect(r.durchmesser_mm).toBeGreaterThan(0);
  });

  it('ohne Kessel keine Führung; Nicht-Kessel bekommen keine', () => {
    expect(rauchrohre(zweiMalEins())).toEqual([]);
    expect(rauchrohre(mitGeraeten(zweiMalEins(), G('at240', 0, 0)))).toEqual([]);
  });
});

describe('setzeRauchrohr (§6.3)', () => {
  it('setzt die Anpassung, null und {} heißen automatisch (Feld fehlt wieder)', () => {
    const k = gerade();
    const hoch = setzeRauchrohr(k, 0, { hoehe_dm: 25, kamin: { lx_dm: -3, lz_dm: 999 } });
    expect(geraeteListe(hoch)[0].rauchrohr).toEqual({ hoehe_dm: 25, kamin: { lx_dm: -3, lz_dm: 999 } });
    expect(Object.isFrozen(geraeteListe(hoch)[0].rauchrohr)).toBe(true);
    expect(Object.isFrozen(geraeteListe(hoch)[0].rauchrohr.kamin)).toBe(true);
    expect(setzeRauchrohr(hoch, 0, null)).toEqual(k);
    expect(setzeRauchrohr(hoch, 0, {})).toEqual(k);
    expect('rauchrohr' in geraeteListe(setzeRauchrohr(hoch, 0, null))[0]).toBe(false);
  });

  it('die Anpassung bleibt beim Verschieben, Drehen und Spiegeln erhalten', () => {
    const k = setzeRauchrohr(gerade(), 0, { hoehe_dm: 25 });
    const bewegt = spiegleGeraet(ok(dreheGeraet(ok(dreheGeraet(ok(verschiebeGeraet(k, 0, -31, 0)), 0)), 0)), 0).konfig;
    expect(geraeteListe(bewegt)[0]).toMatchObject({ x_dm: -31, drehung: 180, gespiegelt: true, rauchrohr: { hoehe_dm: 25 } });
  });

  it('Höhe genau auf der Achse ist erlaubt, darunter nicht; über 60 dm nicht', () => {
    const k = gerade();
    expect(geraeteListe(setzeRauchrohr(k, 0, { hoehe_dm: 21 }))[0].rauchrohr).toEqual({ hoehe_dm: 21 });
    expect(rauchrohre(setzeRauchrohr(k, 0, { hoehe_dm: 21 }))[0].rohr.boegen).toBe(0);
    expect(() => setzeRauchrohr(k, 0, { hoehe_dm: 20 })).toThrow(RangeError);
    expect(geraeteListe(setzeRauchrohr(k, 0, { hoehe_dm: 60 }))[0].rauchrohr).toEqual({ hoehe_dm: 60 });
    expect(() => setzeRauchrohr(k, 0, { hoehe_dm: 61 })).toThrow(RangeError);
  });

  it('ungültige Werte werden sichtbar abgelehnt', () => {
    const k = gerade();
    for (const falsch of [
      { hoehe_dm: 25.5 }, { hoehe_dm: '25' }, { hoehe_dm: NaN }, { hoehe_dm: Infinity },
      { kamin: { lx_dm: 1000, lz_dm: 0 } }, { kamin: { lx_dm: 0, lz_dm: -1000 } }, { kamin: { lx_dm: 1.5, lz_dm: 0 } },
      { kamin: { lx_dm: 0 } }, { kamin: null }, { kamin: 5 }, { hoehe: 25 },
    ]) {
      expect(() => setzeRauchrohr(k, 0, falsch), JSON.stringify(falsch)).toThrow(RangeError);
    }
    expect(() => setzeRauchrohr(k, 0, 'hoch')).toThrow(TypeError);
    expect(() => setzeRauchrohr(k, 1, { hoehe_dm: 25 })).toThrow(TypeError);
    expect(() => setzeRauchrohr(k, 1, null)).toThrow(TypeError);
    expect(() => setzeRauchrohr(k, 2, null)).toThrow(RangeError);
    expect(() => setzeRauchrohr(k, -1, null)).toThrow(RangeError);
  });

  it('ein Gerät mit Rauchrohr-Anpassung lässt sich nur als Kessel einsetzen', () => {
    const k = zweiMalEins();
    const mitAnpassung = ok(fuegeGeraetEin(k, { ...G('ak150', -30, 0), rauchrohr: { hoehe_dm: 25 } }, 0));
    expect(geraeteListe(mitAnpassung)[0].rauchrohr).toEqual({ hoehe_dm: 25 });
    expect(() => fuegeGeraetEin(k, { ...G('at40', 0, 0), rauchrohr: { hoehe_dm: 25 } }, 0)).toThrow(TypeError);
    expect(() => fuegeGeraetEin(k, { ...G('ak150', -30, 0), rauchrohr: { hoehe_dm: 5 } }, 0)).toThrow(RangeError);
  });
});
