// Grundriss-Rechnung für den Innenausbau (DESIGN §22.2, §22.3; Bauplan A3-T3 „ausbau-plan.js“).
// Zahlen von Hand: 2×1-Platte, Schema 693,8 px breit → (693,8 − 2·44) / (2·6,058) = 50 px je m;
// Plattenmitte bei x 44 + 6,058·50 = 346,9 px, y 44 + 3,029·50 = 195,45 px.
import { describe, it, expect } from 'vitest';
import {
  ausbauPlan, planPunktZuDm, gummibandWand, liesMeter, wandAusMassen, wandWahl, mitteAufWand_dm, schiebeVorzeichen,
} from '../../src/oberflaeche/ausbau-plan.js';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeInnenwandHinzu, fuegeOeffnungHinzu, schalteWand,
} from '../../src/logik/konfiguration.js';

const BREITE_px = 693.8;

function mitAusbau() {
  let k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
  k = fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }).konfig;
  k = fuegeOeffnungHinzu(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }).konfig;
  k = fuegeOeffnungHinzu(k, { modell: 'zl3030', wand: 'innen-0', pos_dm: 20 }).konfig;
  return fuegeOeffnungHinzu(k, { modell: 'tu1021', wand: 'hinten-1', pos_dm: 30 }).konfig;
}

describe('Innenwände und Öffnungen in Grundriss-Pixeln', () => {
  it('Innenwand {0,−20,0,20}: Balken 7,5 × 200 px um die Plattenmitte', () => {
    const { innenwaende } = ausbauPlan(mitAusbau(), BREITE_px);
    expect(innenwaende).toHaveLength(1);
    const f = innenwaende[0].flaeche;
    expect(innenwaende[0].index).toBe(0);
    expect(f.links_px).toBeCloseTo(343.15, 6);
    expect(f.oben_px).toBeCloseTo(95.45, 6);
    expect(f.breite_px).toBeCloseTo(7.5, 6);
    expect(f.hoehe_px).toBeCloseTo(200, 6);
  });

  it('Rolltor vorne-0 pos 30: 175 × 7,5 px in der Wand, Kurztext „RT 3,50“; Zuluft quer in der Innenwand', () => {
    const { oeffnungen } = ausbauPlan(mitAusbau(), BREITE_px);
    expect(oeffnungen.map((o) => [o.index, o.typ, o.kurz])).toEqual([
      [0, 'rolltor', 'RT 3,50'], [1, 'zuluft', 'ZL'], [2, 'tuer', ''],
    ]);
    const tor = oeffnungen[0].flaeche;
    expect(tor.links_px).toBeCloseTo(106.5, 6);
    expect(tor.oben_px).toBeCloseTo(339.4, 6);
    expect(tor.breite_px).toBeCloseTo(175, 6);
    expect(tor.hoehe_px).toBeCloseTo(7.5, 6);
    // Zuluft 0,30 m in der Innenwand (Achse z), Mitte x 0, z −2,0 + 2,0 = 0
    const zl = oeffnungen[1].flaeche;
    expect(zl.links_px).toBeCloseTo(343.15, 6);
    expect(zl.oben_px).toBeCloseTo(195.45 - 7.5, 6);
    expect(zl.breite_px).toBeCloseTo(7.5, 6);
    expect(zl.hoehe_px).toBeCloseTo(15, 6);
  });

  it('ohne Ausbau leere Listen', () => {
    expect(ausbauPlan(erzeugeKonfiguration(1, 1), 200)).toEqual({ innenwaende: [], oeffnungen: [] });
  });
});

describe('Pixel → Welt-Dezimeter (10-cm-Raster)', () => {
  it('rundet auf ganze Dezimeter', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(planPunktZuDm(k, BREITE_px, 346.9 + 52, 195.45 + 1)).toEqual({ x_dm: 10, z_dm: 0 });
    expect(planPunktZuDm(k, BREITE_px, 346.9 - 52.6, 195.45 - 100)).toEqual({ x_dm: -11, z_dm: -20 });
  });

  it('knapp unter / über der halben Rasterweite (0,049 m → 0, 0,051 m → 1)', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(planPunktZuDm(k, BREITE_px, 346.9 + 2.45, 195.45)).toEqual({ x_dm: 0, z_dm: 0 });
    expect(planPunktZuDm(k, BREITE_px, 346.9 + 2.55, 195.45)).toEqual({ x_dm: 1, z_dm: 0 });
  });
});

describe('Gummiband: achsparallel, die größere Bewegung gewinnt', () => {
  it('mehr in z → Wand in z ab dem Startpunkt', () => {
    expect(gummibandWand({ x_dm: 0, z_dm: -20 }, { x_dm: 3, z_dm: 20 })).toEqual({ x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 });
  });
  it('mehr in x (auch rückwärts) → Wand in x', () => {
    expect(gummibandWand({ x_dm: 10, z_dm: 5 }, { x_dm: -20, z_dm: 9 })).toEqual({ x1_dm: 10, z1_dm: 5, x2_dm: -20, z2_dm: 5 });
  });
  it('gleich weit → x; gar keine Bewegung → keine Wand', () => {
    expect(gummibandWand({ x_dm: 0, z_dm: 0 }, { x_dm: 4, z_dm: -4 })).toEqual({ x1_dm: 0, z1_dm: 0, x2_dm: 4, z2_dm: 0 });
    expect(gummibandWand({ x_dm: 7, z_dm: 7 }, { x_dm: 7, z_dm: 7 })).toBeNull();
  });
});

describe('Maßfelder lesen (Komma, Punkt, leer)', () => {
  it('„2,4“, „2.4“, „ 2,40 “ und Tausenderpunkt mit Komma', () => {
    expect(liesMeter('2,4')).toBe(2.4);
    expect(liesMeter('2.4')).toBe(2.4);
    expect(liesMeter(' 2,40 ')).toBe(2.4);
    expect(liesMeter('1.250,5')).toBe(1250.5);
    expect(liesMeter('0')).toBe(0);
    expect(liesMeter('-1,5')).toBe(-1.5);
  });
  it('keine Zahl → null', () => {
    for (const text of ['', '   ', 'abc', '2,4m', '1,2,3', 'Infinity', '1e3', '2..4', ',', 'NaN']) {
      expect(liesMeter(text), text).toBeNull();
    }
  });
});

describe('Wand über Maße (Start ab Innenecke vorne links)', () => {
  const k = erzeugeKonfiguration(2, 1);
  // Innen 2×1: x −5,908 … 5,908, z −2,879 … 2,879 (Wanddicke 0,15 m) → 11,82 × 5,76 m
  it('Start x 2,40 / z 0,00 / Länge 3,00 / nach hinten → x −35, z 29 … −1', () => {
    expect(wandAusMassen(k, { startX: '2,40', startZ: '0,00', laenge: '3,00', richtung: 'hinten' }))
      .toEqual({ ok: true, wand: { x1_dm: -35, z1_dm: 29, x2_dm: -35, z2_dm: -1 } });
  });
  it('nach rechts: Länge in +x; Punkt statt Komma gleichwertig', () => {
    expect(wandAusMassen(k, { startX: '1.0', startZ: '2', laenge: '4', richtung: 'rechts' }))
      .toEqual({ ok: true, wand: { x1_dm: -49, z1_dm: 9, x2_dm: -9, z2_dm: 9 } });
  });
  it('„abc“ → Feldfehler am Feld, keine Wand', () => {
    expect(wandAusMassen(k, { startX: 'abc', startZ: '0', laenge: '3', richtung: 'rechts' }))
      .toEqual({ ok: false, feld: 'start-x', text: 'Bitte eine Zahl in Metern eingeben, z. B. 2,40.' });
    expect(wandAusMassen(k, { startX: '1', startZ: '', laenge: '3', richtung: 'rechts' }).feld).toBe('start-z');
    expect(wandAusMassen(k, { startX: '1', startZ: '1', laenge: 'x', richtung: 'rechts' }).feld).toBe('laenge');
  });
  it('Startpunkt außerhalb (negativ oder hinter dem Innenmaß)', () => {
    const text = 'Der Startpunkt liegt außerhalb des Raums (innen 11,82 × 5,76 m).';
    expect(wandAusMassen(k, { startX: '-0,1', startZ: '0', laenge: '1', richtung: 'rechts' })).toEqual({ ok: false, feld: 'start-x', text });
    expect(wandAusMassen(k, { startX: '0', startZ: '5,9', laenge: '1', richtung: 'rechts' })).toEqual({ ok: false, feld: 'start-z', text });
    // Felder runden auf 0,10 m: 11,82 → 118 dm = gerundetes Innenmaß, liegt also noch innen
    expect(wandAusMassen(k, { startX: '11,82', startZ: '0', laenge: '0,5', richtung: 'hinten' }).ok).toBe(true);
  });
  it('zu lang → höchstens Restmaß (gerundet 118 − 100 = 18 dm); genau das Restmaß geht; unter 0,50 m → Mindestlänge', () => {
    expect(wandAusMassen(k, { startX: '10', startZ: '0', laenge: '1,9', richtung: 'rechts' }))
      .toEqual({ ok: false, feld: 'laenge', text: 'Die Wand würde aus dem Raum ragen – höchstens 1,80 m.' });
    expect(wandAusMassen(k, { startX: '0', startZ: '1', laenge: '4,9', richtung: 'hinten' }))
      .toEqual({ ok: false, feld: 'laenge', text: 'Die Wand würde aus dem Raum ragen – höchstens 4,80 m.' });
    expect(wandAusMassen(k, { startX: '10', startZ: '0', laenge: '1,8', richtung: 'rechts' }).ok).toBe(true);
    expect(wandAusMassen(k, { startX: '1', startZ: '1', laenge: '0,44', richtung: 'rechts' }))
      .toEqual({ ok: false, feld: 'laenge', text: 'Mindestens 0,50 m.' });
    expect(wandAusMassen(k, { startX: '1', startZ: '1', laenge: '0,45', richtung: 'rechts' }).ok).toBe(true);
  });
  it('unbekannte Richtung wird abgelehnt (Programmfehler)', () => {
    expect(() => wandAusMassen(k, { startX: '1', startZ: '1', laenge: '1', richtung: 'oben' })).toThrow(RangeError);
  });
});

describe('Wände für „Hier setzen“', () => {
  it('nur stehende Außenwände (vorne, hinten, links, rechts; je Seite nach Modul), dann Innenwände', () => {
    let k = schalteWand(schalteWand(erzeugeKonfiguration(2, 1), 'vorne-1'), 'links-0');
    k = fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }).konfig;
    expect(wandWahl(k)).toEqual([
      { id: 'vorne-1', text: 'Außenwand vorne, Modul 2' },
      { id: 'links-0', text: 'Außenwand links, Modul 1' },
      { id: 'innen-0', text: 'Innenwand 1' },
    ]);
  });
  it('Mitte: Außenwand 6,058 m → 30 dm; Innenwand 4,0 m → 20 dm; unbekannte Wand wirft', () => {
    const k = mitAusbau();
    expect(mitteAufWand_dm(k, 'vorne-0')).toBe(30);
    expect(mitteAufWand_dm(k, 'innen-0')).toBe(20);
    expect(() => mitteAufWand_dm(k, 'innen-5')).toThrow(RangeError);
  });
  it('„nach rechts“ aus Sicht von innen: hinten/rechts +, vorne/links −, Innenwand +', () => {
    expect(['hinten-0', 'rechts-0', 'vorne-1', 'links-0', 'innen-0'].map(schiebeVorzeichen)).toEqual([1, 1, -1, -1, 1]);
  });
});
