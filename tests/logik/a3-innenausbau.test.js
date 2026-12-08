// Innenwände und Öffnungen (A24, A25; docs/ARCHITEKTUR.md §6.3, AE-43).
// Erwartete Werte von Hand: Platte 2 × 1 = x ±6,058 m, z ±3,029 m; Innenfläche x ±5,908 m, z ±2,879 m;
// Wanddicke 0,15 m (Innenwand ± 0,075 m quer zur Mittellinie).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, schalteWand, aendereRaster, setzeLagen, setzeDach,
  fuegeGeraetEin, fuegeGeraetHinzu, verschiebeGeraet, dreheGeraet, geraeteListe,
  fuegeInnenwandHinzu, verschiebeInnenwand, aendereInnenwandLaenge, entferneInnenwand,
  fuegeOeffnungHinzu, verschiebeOeffnung, entferneOeffnung,
  innenwaendeMaxAnzahl, oeffnungenMaxAnzahl, innenwaendeListe, oeffnungenListe,
} from '../../src/logik/konfiguration.js';
import { innenwandRechteck, innenwandLaenge_m } from '../../src/logik/ausbau-daten.js';
import { pruefeInnenwand, pruefeOeffnung, oeffnungLage } from '../../src/logik/innenausbau.js';
import { geraetGrundflaeche, hoehenPruefung, pruefeLage } from '../../src/logik/aufstellung.js';

const W = (x1_dm, z1_dm, x2_dm, z2_dm) => ({ x1_dm, z1_dm, x2_dm, z2_dm });
const G = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraet(konfig, geraet) {
  return ok(fuegeGeraetEin(konfig, geraet, geraeteListe(konfig).length));
}
function nahe(ist, soll) {
  for (const [k, v] of Object.entries(soll)) expect(ist[k], k).toBeCloseTo(v, 9);
}

describe('Innenwände (A24)', () => {
  it('test_a24_innenwand: Wand in der Fläche ok, Enden dürfen in der Außenwand stecken, darüber hinaus „aussen“', () => {
    const k = erzeugeKonfiguration(2, 1);
    const eins = ok(fuegeInnenwandHinzu(k, W(0, -20, 0, 20)));
    expect(innenwaendeListe(eins)).toEqual([W(0, -20, 0, 20)]);
    expect(innenwandLaenge_m(innenwaendeListe(eins)[0])).toBeCloseTo(4.0, 9);
    ok(fuegeInnenwandHinzu(k, W(0, -30, 0, 30)));
    const raus = fuegeInnenwandHinzu(k, W(0, -31, 0, 31));
    expect(raus).toEqual({ ok: false, grund: 'aussen', mit: null, konfig: k });
    expect(raus.konfig).toBe(k);
  });

  it('test_a24_innenwand: Mittelpunkt muss in der Innenfläche liegen (z 2,8 ok, z 2,9 > 2,879 nicht)', () => {
    const k = erzeugeKonfiguration(2, 1);
    ok(fuegeInnenwandHinzu(k, W(-10, 28, 10, 28)));
    expect(fuegeInnenwandHinzu(k, W(-10, 29, 10, 29)).grund).toBe('aussen');
    expect(fuegeInnenwandHinzu(k, W(-10, -29, 10, -29)).grund).toBe('aussen');
    // x-Richtung: Innenfläche bis 5,908 → Mitte 5,9 ok, 6,0 nicht
    ok(fuegeInnenwandHinzu(k, W(59, -10, 59, 10)));
    expect(fuegeInnenwandHinzu(k, W(60, -10, 60, 10)).grund).toBe('aussen');
  });

  it('test_a24_innenwand: Eingabe wird normiert (x1 ≤ x2, z1 ≤ z2); schräg, Länge 0, keine ganze Zahl → RangeError', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(innenwaendeListe(ok(fuegeInnenwandHinzu(k, W(0, 20, 0, -20))))).toEqual([W(0, -20, 0, 20)]);
    expect(innenwaendeListe(ok(fuegeInnenwandHinzu(k, W(30, 5, -10, 5))))).toEqual([W(-10, 5, 30, 5)]);
    for (const falsch of [W(0, 0, 10, 10), W(5, 5, 5, 5), W(0, 0.5, 0, 20), W(0, '0', 0, 20), W(0, 0, 0, NaN), W(0, 0, 0, Infinity)]) {
      expect(() => fuegeInnenwandHinzu(k, falsch), JSON.stringify(falsch)).toThrow(RangeError);
    }
    expect(() => fuegeInnenwandHinzu(k, null)).toThrow(TypeError);
    expect(() => fuegeInnenwandHinzu(k, 'x1=0')).toThrow(TypeError);
  });

  it('test_a24_innenwand: Körper-Rechteck = Mittellinie ± halbe Wanddicke quer', () => {
    nahe(innenwandRechteck(W(0, -20, 0, 20)), { minX_m: -0.075, maxX_m: 0.075, minZ_m: -2, maxZ_m: 2 });
    nahe(innenwandRechteck(W(-10, 5, 30, 5)), { minX_m: -1, maxX_m: 3, minZ_m: 0.425, maxZ_m: 0.575 });
    expect(innenwandLaenge_m(W(-10, 5, 30, 5))).toBeCloseTo(4, 9);
  });

  it('test_a24_innenwand: Wand durch ein Gerät → „geraet“ mit Geräte-Index; Gerät auf eine Wand → „wand“ mit Wand-Index', () => {
    const k = mitGeraet(erzeugeKonfiguration(2, 1), G('ak150', -30, 0));
    expect(fuegeInnenwandHinzu(k, W(-30, -20, -30, 20))).toEqual({ ok: false, grund: 'geraet', mit: 0, konfig: k });
    const mitWand = ok(fuegeInnenwandHinzu(k, W(0, -20, 0, 20)));
    const r = verschiebeGeraet(mitWand, 0, 0, 0);
    expect([r.ok, r.grund, r.mit]).toEqual([false, 'wand', 0]);
    expect(r.konfig).toBe(mitWand);
    // Außenwand meldet weiter mit: null
    const aussen = verschiebeGeraet(mitWand, 0, -48, 0); // linke Kante −5,99 < −5,908
    expect([aussen.grund, aussen.mit]).toEqual(['wand', null]);
    // Neues Gerät über die zweite Wand → Index 1
    const zwei = ok(fuegeInnenwandHinzu(mitWand, W(30, -20, 30, 20)));
    const neu = fuegeGeraetEin(zwei, G('at40', 30, 0), 1);
    expect([neu.ok, neu.grund, neu.mit]).toEqual([false, 'wand', 1]);
    expect(pruefeLage(zwei, null, { ...G('at40', 30, 0), gespiegelt: false })).toEqual({ ok: false, grund: 'wand', mit: 1 });
  });

  it('test_a24_innenwand: Gerät und Wand dürfen sich berühren, nicht überlappen', () => {
    // sn250 (450 breit) bei z = 0 reicht bis z = 0,225; Wand bei z = 0,3 beginnt bei 0,3 − 0,075 = 0,225 (Berühren),
    // Wand bei z = 0,2 beginnt bei 0,125 (Überlappen).
    const k = mitGeraet(erzeugeKonfiguration(2, 1), G('sn250', 0, 0));
    ok(fuegeInnenwandHinzu(k, W(-10, 3, 10, 3)));
    expect(fuegeInnenwandHinzu(k, W(-10, 2, 10, 2)).grund).toBe('geraet');
    const wand = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), W(-10, 3, 10, 3)));
    ok(fuegeGeraetEin(wand, G('sn250', 0, 0), 0));
    expect(fuegeGeraetEin(wand, G('sn250', 0, 1), 0).grund).toBe('wand');
  });

  it('test_a24_innenwand: freieLage (fuegeGeraetHinzu) meidet Innenwände', () => {
    const leer = erzeugeKonfiguration(1, 1);
    const ohne = geraeteListe(ok(fuegeGeraetHinzu(leer, 'at400')))[0];
    // Wand genau durch die Mitte der Lage, die ohne Wand gewählt würde
    const wand = W(ohne.x_dm, ohne.z_dm - 3, ohne.x_dm, ohne.z_dm + 3);
    const mitWand = ok(fuegeInnenwandHinzu(leer, wand));
    const g = geraeteListe(ok(fuegeGeraetHinzu(mitWand, 'at400')))[0];
    const f = geraetGrundflaeche(g);
    const r = innenwandRechteck(wand);
    const schneidet = Math.min(f.maxX_m, r.maxX_m) - Math.max(f.minX_m, r.minX_m) > 0.001
      && Math.min(f.maxZ_m, r.maxZ_m) - Math.max(f.minZ_m, r.minZ_m) > 0.001;
    expect(schneidet).toBe(false);
    expect([g.x_dm, g.z_dm]).not.toEqual([ohne.x_dm, ohne.z_dm]);
  });

  it('test_a24_innenwand: höchstens 16 Innenwände – die 17. → „zu-viele“', () => {
    expect(innenwaendeMaxAnzahl()).toBe(16);
    let k = erzeugeKonfiguration(2, 1);
    for (let i = 0; i < 16; i += 1) k = ok(fuegeInnenwandHinzu(k, W(-45 + i * 5, -20, -45 + i * 5, 20)));
    expect(innenwaendeListe(k)).toHaveLength(16);
    expect(fuegeInnenwandHinzu(k, W(40, -20, 40, 20))).toEqual({ ok: false, grund: 'zu-viele', mit: null, konfig: k });
  });

  it('test_a24_innenwand: verschieben behält Länge und Richtung, Länge ändern wächst von (x1, z1) in +z', () => {
    const k = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), W(0, -20, 0, 20)));
    expect(innenwaendeListe(ok(verschiebeInnenwand(k, 0, 10, -10)))).toEqual([W(10, -10, 10, 30)]);
    expect(verschiebeInnenwand(k, 0, 10, -5).grund).toBe('aussen'); // z2 = 3,5 > 3,029
    expect(verschiebeInnenwand(k, 0, 0, -20).konfig).toBe(k);
    expect(innenwaendeListe(ok(aendereInnenwandLaenge(k, 0, 50)))).toEqual([W(0, -20, 0, 30)]);
    expect(aendereInnenwandLaenge(k, 0, 60).grund).toBe('aussen');
    for (const falsch of [0, -10, 2.5, NaN, '40']) {
      expect(() => aendereInnenwandLaenge(k, 0, falsch), String(falsch)).toThrow(RangeError);
    }
    expect(() => verschiebeInnenwand(k, 0, 0.5, 0)).toThrow(RangeError);
    expect(() => verschiebeInnenwand(k, 1, 0, 0)).toThrow(RangeError);
    expect(() => entferneInnenwand(k, 1)).toThrow(RangeError);
    // x-Wand wächst in +x
    const kx = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), W(-10, 5, 30, 5)));
    expect(innenwaendeListe(ok(aendereInnenwandLaenge(kx, 0, 20)))).toEqual([W(-10, 5, 10, 5)]);
  });

  it('test_a24_innenwand: Wand kürzen, bis eine ihrer Öffnungen nicht mehr passt → „oeffnung“ mit Öffnungs-Index', () => {
    let k = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), W(0, -20, 0, 20)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'innen-0', 10)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 30))); // Bereich [0,5; 3,5]
    expect(aendereInnenwandLaenge(k, 0, 30)).toEqual({ ok: false, grund: 'oeffnung', mit: 1, konfig: k });
    expect(innenwaendeListe(ok(aendereInnenwandLaenge(k, 0, 35)))).toEqual([W(0, -20, 0, 15)]);
    expect(pruefeInnenwand(k, 0, W(0, -20, 0, 10))).toEqual({ ok: false, grund: 'oeffnung', mit: 1 });
    // neue Wand (Index null) wird nicht gegen die Öffnungen von Wand 0 geprüft; 1 m daneben, keine Längsüberlappung
    expect(pruefeInnenwand(k, null, W(10, -20, 10, 10))).toEqual({ ok: true });
  });

  it('test_a24_innenwand: entferneInnenwand nimmt ihre Öffnungen mit und nummeriert innen-1 → innen-0 um', () => {
    let k = erzeugeKonfiguration(2, 1);
    k = ok(fuegeInnenwandHinzu(k, W(-30, -20, -30, 20)));
    k = ok(fuegeInnenwandHinzu(k, W(30, -20, 30, 20)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 20)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-1', 20)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'innen-1', 35)));
    const weg = entferneInnenwand(k, 0);
    expect(innenwaendeListe(weg)).toEqual([W(30, -20, 30, 20)]);
    expect(oeffnungenListe(weg)).toEqual([O('tu1021', 'innen-0', 20), O('zl3030', 'innen-0', 35)]);
    expect(Object.isFrozen(weg)).toBe(true);
    const leer = entferneInnenwand(entferneInnenwand(k, 1), 0);
    expect(leer).toEqual(erzeugeKonfiguration(2, 1));
    expect('innenwaende' in leer || 'oeffnungen' in leer).toBe(false);
  });

  it('test_a24_innenwand: aendereRaster 2×1 → 1×1 entfernt Wand {40,-10,40,10}, behält {0,-10,0,10} samt Öffnungen', () => {
    let k = erzeugeKonfiguration(2, 1);
    k = ok(fuegeInnenwandHinzu(k, W(40, -10, 40, 10)));
    k = ok(fuegeInnenwandHinzu(k, W(0, -10, 0, 10)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'innen-0', 5)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'innen-1', 5)));
    const klein = aendereRaster(k, 1, 1);
    expect(innenwaendeListe(klein)).toEqual([W(0, -10, 0, 10)]);
    expect(oeffnungenListe(klein)).toEqual([O('zl3030', 'innen-0', 5)]);
  });

  it('test_a24_innenwand: aendereRaster entfernt Öffnungen ohne Wand (Abschnitt fällt weg), übrige bleiben', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    k = ok(fuegeOeffnungHinzu(k, O('rt3522', 'vorne-1', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'vorne-0', 30)));
    const klein = aendereRaster(k, 1, 1);
    expect(oeffnungenListe(klein)).toEqual([O('tu1021', 'vorne-0', 30)]);
  });
});

describe('Öffnungen (A25)', () => {
  const MIT_WAENDEN = setzeAlleWaende(erzeugeKonfiguration(2, 1));

  it('test_a25_oeffnung: rt3522 an vorne-0, pos 30 ok; pos 18 → „aussen“ (1,8 − 1,75 = 0,05 < 0,15); Grenzen 19 und 41 ok, 42 nicht', () => {
    const k = ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 30)));
    expect(oeffnungenListe(k)).toEqual([O('rt3522', 'vorne-0', 30)]);
    expect(Object.isFrozen(oeffnungenListe(k)[0])).toBe(true);
    expect(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 18))).toEqual({ ok: false, grund: 'aussen', mit: null, konfig: MIT_WAENDEN });
    ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 19)));
    ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 41))); // obere Grenze 6,058 − 0,15 − 1,75 = 4,158
    expect(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 42)).grund).toBe('aussen');
  });

  it('test_a25_oeffnung: Überlappung auf derselben Wand → „oeffnung“ mit Index; Berühren und andere Wand erlaubt', () => {
    const k = ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 30))); // belegt 1,25 … 4,75
    expect(fuegeOeffnungHinzu(k, O('tu1021', 'vorne-0', 50))).toEqual({ ok: false, grund: 'oeffnung', mit: 0, konfig: k });
    ok(fuegeOeffnungHinzu(k, O('zl3030', 'vorne-0', 49))); // 4,75 … 5,05 berührt
    ok(fuegeOeffnungHinzu(k, O('tu1021', 'hinten-0', 30)));
    ok(fuegeOeffnungHinzu(k, O('tu1021', 'vorne-1', 30)));
  });

  it('test_a25_oeffnung: Wand nicht gesetzt oder unbekannt → „keine-wand“; innen-<n> nur mit vorhandener Wand n', () => {
    const k = erzeugeKonfiguration(2, 1);
    for (const wand of ['vorne-0', 'vorne-2', 'innen-0', 'innen-00', 'innen--1', 'innen-x', 'constructor', '', 7, null]) {
      expect(fuegeOeffnungHinzu(k, O('tu1021', wand, 30)), String(wand)).toEqual({ ok: false, grund: 'keine-wand', mit: null, konfig: k });
    }
    const innen = ok(fuegeInnenwandHinzu(k, W(0, -20, 0, 20)));
    ok(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-0', 20)));
    expect(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-1', 20)).grund).toBe('keine-wand');
    // Innenwand-Bereich [b/2, L − b/2] = [0,5; 3,5]
    ok(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-0', 5)));
    ok(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-0', 35)));
    expect(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-0', 4)).grund).toBe('aussen');
    expect(fuegeOeffnungHinzu(innen, O('tu1021', 'innen-0', 36)).grund).toBe('aussen');
  });

  it('test_a25_oeffnung: unbekanntes Modell → Error; pos_dm keine ganze Zahl ≥ 0 → RangeError; kein Objekt → TypeError', () => {
    for (const modell of ['xx', 'constructor', '__proto__', 'ak150', undefined]) {
      expect(() => fuegeOeffnungHinzu(MIT_WAENDEN, O(modell, 'vorne-0', 30)), String(modell)).toThrow(/^Unbekannte Öffnung: /);
    }
    for (const pos of [-1, 2.5, NaN, '30', null, Infinity]) {
      expect(() => fuegeOeffnungHinzu(MIT_WAENDEN, O('tu1021', 'vorne-0', pos)), String(pos)).toThrow(RangeError);
    }
    expect(() => fuegeOeffnungHinzu(MIT_WAENDEN, null)).toThrow(TypeError);
  });

  it('test_a25_oeffnung: höchstens 16 Öffnungen – die 17. → „zu-viele“', () => {
    expect(oeffnungenMaxAnzahl()).toBe(16);
    let k = setzeAlleWaende(erzeugeKonfiguration(4, 4));
    for (const wand of k.waende) k = ok(fuegeOeffnungHinzu(k, O('zl3030', wand, 30)));
    expect(oeffnungenListe(k)).toHaveLength(16);
    expect(fuegeOeffnungHinzu(k, O('zl3030', 'vorne-0', 10))).toEqual({ ok: false, grund: 'zu-viele', mit: null, konfig: k });
  });

  it('test_a25_oeffnung: schalteWand aus → Öffnungen dieser Wand entfallen; Wand an → nichts kommt zurück', () => {
    let k = ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('rt3522', 'vorne-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'hinten-0', 30)));
    const aus = schalteWand(k, 'vorne-0');
    expect(oeffnungenListe(aus)).toEqual([O('tu1021', 'hinten-0', 30)]);
    expect(oeffnungenListe(schalteWand(aus, 'vorne-0'))).toEqual([O('tu1021', 'hinten-0', 30)]);
  });

  it('test_a25_oeffnung: verschieben prüft wie Einsetzen (eigene Öffnung zählt nicht), entfernen', () => {
    let k = ok(fuegeOeffnungHinzu(MIT_WAENDEN, O('tu1021', 'vorne-0', 20)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'vorne-0', 40)));
    expect(oeffnungenListe(ok(verschiebeOeffnung(k, 0, 25)))).toEqual([O('tu1021', 'vorne-0', 25), O('tu1021', 'vorne-0', 40)]);
    expect(verschiebeOeffnung(k, 0, 35)).toEqual({ ok: false, grund: 'oeffnung', mit: 1, konfig: k });
    expect(verschiebeOeffnung(k, 0, 2).grund).toBe('aussen');
    expect(() => verschiebeOeffnung(k, 2, 20)).toThrow(RangeError);
    expect(() => verschiebeOeffnung(k, 0, -3)).toThrow(RangeError);
    expect(oeffnungenListe(entferneOeffnung(k, 0))).toEqual([O('tu1021', 'vorne-0', 40)]);
    expect(entferneOeffnung(entferneOeffnung(k, 0), 0)).toEqual(MIT_WAENDEN);
    expect(() => entferneOeffnung(k, 5)).toThrow(RangeError);
    expect(pruefeOeffnung(k, 0, O('tu1021', 'vorne-0', 21))).toEqual({ ok: true });
  });

  it('test_a25_oeffnung: oeffnungLage – Mitte auf der Wand-Mittellinie, Unterkante je Typ', () => {
    let k = ok(fuegeInnenwandHinzu(MIT_WAENDEN, W(0, -20, 0, 20)));
    k = ok(fuegeOeffnungHinzu(k, O('rt3522', 'vorne-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'links-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('al3030', 'hinten-1', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('zl5050', 'rechts-0', 10)));
    const tor = oeffnungLage(k, 0);
    expect([tor.typ, tor.bezeichnung, tor.achse, tor.innen]).toEqual(['rolltor', 'Rolltor 3,50 × 2,20 m', 'x', false]);
    nahe(tor, { x_m: -3.058, z_m: 2.954, breite_m: 3.5, hoehe_m: 2.2, unterkante_m: 0 });
    const zu = oeffnungLage(k, 1);
    expect([zu.achse, zu.innen]).toEqual(['z', false]);
    nahe(zu, { x_m: -5.983, z_m: -0.029, breite_m: 0.3, hoehe_m: 0.3, unterkante_m: 0.3 });
    const ab = oeffnungLage(k, 2);
    nahe(ab, { x_m: 3.0, z_m: -2.954, unterkante_m: 1.9 }); // 2,3 − 0,1 − 0,3
    const tuer = oeffnungLage(k, 3);
    expect([tuer.typ, tuer.achse, tuer.innen]).toEqual(['tuer', 'z', true]);
    nahe(tuer, { x_m: 0, z_m: 1.0, unterkante_m: 0, breite_m: 1, hoehe_m: 2.1 });
    nahe(oeffnungLage(k, 4), { x_m: 5.983, z_m: -2.029 });
    nahe(oeffnungLage(setzeLagen(k, 2), 2), { unterkante_m: 4.2 }); // 4,6 − 0,1 − 0,3
    expect(() => oeffnungLage(k, 5)).toThrow(RangeError);
  });
});

describe('Datenmodell bleibt rückwärtsgleich', () => {
  it('Konfiguration ohne neue Felder bleibt toEqual zur alten; andere Änderungen tragen Innenausbau weiter', () => {
    const alt = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    expect(Object.keys(alt).sort()).toEqual(['dach', 'rasterX', 'rasterZ', 'waende']);
    let k = ok(fuegeInnenwandHinzu(alt, W(0, -20, 0, 20)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 20)));
    k = mitGeraet(k, G('at40', -30, 0));
    k = setzeLagen(k, 2);
    k = setzeDach(k, true);
    k = ok(dreheGeraet(k, 0));
    expect(innenwaendeListe(k)).toEqual([W(0, -20, 0, 20)]);
    expect(oeffnungenListe(k)).toEqual([O('tu1021', 'innen-0', 20)]);
    expect(Object.isFrozen(innenwaendeListe(k))).toBe(true);
    expect(Object.isFrozen(innenwaendeListe(k)[0])).toBe(true);
    expect(innenwaendeListe(alt)).toEqual([]);
    expect(oeffnungenListe(alt)).toEqual([]);
  });

  it('hoehenPruefung: neue Gerätetypen ohne Raumhöhe nehmen die Gerätehöhe (pu10000 5,3 m > 2 Lagen)', () => {
    let k = erzeugeKonfiguration(2, 2);
    k = mitGeraet(k, G('pu10000', 0, 0));
    k = mitGeraet(k, G('vt2000', -30, -30));
    const [puffer, verteiler] = hoehenPruefung(k);
    expect([puffer.noetig_m, puffer.ok, puffer.mitZweiLagenOk]).toEqual([5.3, false, false]);
    expect([verteiler.noetig_m, verteiler.ok]).toEqual([0.8, true]);
  });
});
