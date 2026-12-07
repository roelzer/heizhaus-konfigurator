// Export-Layout Auftrag 2 (A20, A22, Prüfgrenzen): das Schriftfeld wächst nur nach oben und nur, wenn
// Inhalt angefordert wird. Erwartete Werte von Hand aus den Tokens: Unterkante = 1000 − 24 − 16 = 960 px,
// Grundhöhe 48 + 32 + 7 · 40 + 32 = 392 px, Wandlagen-Zeile 40, Geräte-Kopf 32, Geräte-Zeile 40,
// Prüfhinweis-Zeile 40, Prüfgrenzen 44.
import { describe, it, expect } from 'vitest';
import { exportLayout, exportAufnahmeVorgabe, inhaltAusZusatz } from '../../src/export/layout.js';

const UNTERKANTE = 960;
const schriftfeld = (inhalt) => exportLayout(inhalt).schriftfeld;

describe('Grundwert (versiegelter Test A7)', () => {
  it('test_a7_grundwert_unveraendert: ohne Argument und mit {} genau 1040 | 568, 520 × 392', () => {
    for (const layout of [exportLayout(), exportLayout({})]) {
      expect(layout.schriftfeld).toEqual({ links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 });
    }
    expect(exportAufnahmeVorgabe()).toEqual(exportAufnahmeVorgabe({}));
    expect(exportAufnahmeVorgabe().schriftfeld).toEqual({ links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 });
  });

  it('test_a7_grundwert_ausgeschaltet: false und 0 fordern nichts an', () => {
    const aus = { wandlagen: false, geraeteAnzahl: 0, pruefhinweise: false, pruefgrenzen: false };
    expect(exportLayout(aus)).toEqual(exportLayout());
  });
});

describe('Schriftfeld wächst nach oben (A20, A22)', () => {
  it('test_a22_wandlagen_zeile: nur mit { wandlagen: true } eine 8. Zeile (+40 px), Unterkante bleibt', () => {
    const s = schriftfeld({ wandlagen: true });
    expect(s).toEqual({ links_px: 1040, oben_px: 528, breite_px: 520, hoehe_px: 432 });
    expect(s.oben_px + s.hoehe_px).toBe(UNTERKANTE);
  });

  it('test_a20_layout_wachsen: Geräteblock = 32 + Zeilen · 40; höchstens 6 Geräte, danach eine Zeile „und n weitere“', () => {
    expect(schriftfeld({ geraeteAnzahl: 1 }).hoehe_px).toBe(392 + 32 + 40);
    expect(schriftfeld({ geraeteAnzahl: 6 }).hoehe_px).toBe(392 + 32 + 6 * 40);
    expect(schriftfeld({ geraeteAnzahl: 7 }).hoehe_px).toBe(392 + 32 + 7 * 40);
    expect(schriftfeld({ geraeteAnzahl: 8 }).hoehe_px).toBe(392 + 32 + 7 * 40);
    for (const n of [1, 6, 8]) {
      const s = schriftfeld({ geraeteAnzahl: n });
      expect(s.oben_px + s.hoehe_px).toBe(UNTERKANTE);
    }
  });

  it('test_a20_layout_pruefzeilen: Prüfhinweis-Zeile +40, Prüfgrenzen +44, alles zusammen addiert sich', () => {
    expect(schriftfeld({ pruefhinweise: true }).hoehe_px).toBe(432);
    expect(schriftfeld({ pruefgrenzen: true })).toEqual({ links_px: 1040, oben_px: 524, breite_px: 520, hoehe_px: 436 });
    const alles = schriftfeld({ wandlagen: true, geraeteAnzahl: 8, pruefhinweise: true, pruefgrenzen: true });
    expect(alles).toEqual({ links_px: 1040, oben_px: 132, breite_px: 520, hoehe_px: 392 + 40 + 312 + 40 + 44 });
  });

  it('test_a20_layout_vorgabe: die Aufnahme-Vorgabe trägt dasselbe Schriftfeld-Rechteck', () => {
    const inhalt = { wandlagen: true, geraeteAnzahl: 3 };
    expect(exportAufnahmeVorgabe(inhalt).schriftfeld).toEqual(schriftfeld(inhalt));
    expect(exportAufnahmeVorgabe(inhalt).breite_px).toBe(1600);
  });

  it('test_a20_layout_ungueltig: Geräteanzahl muss eine ganze Zahl ≥ 0 sein', () => {
    for (const n of [-1, 1.5, '2', NaN]) {
      expect(() => exportLayout({ geraeteAnzahl: n })).toThrow(RangeError);
    }
  });
});

describe('Inhalt aus dem Zusatz (Oberfläche und Export bleiben gleich groß)', () => {
  it('test_a20_inhalt_aus_zusatz: ohne Zusatz nichts, sonst genau das Gelieferte', () => {
    // Übergang A3-T3: Der Inhalt kann ein Feld für die Innenausbau-Zeilen dazubekommen (A29). Ohne solche Zeilen im
    // Zusatz muss es „nichts angefordert“ bedeuten (0 / false / leer); die bekannten Felder bleiben genau so.
    const BEKANNT = ['wandlagen', 'geraeteAnzahl', 'pruefhinweise', 'pruefgrenzen'];
    const zusatzFelder = (inhalt) => Object.fromEntries(Object.entries(inhalt).filter(([k]) => BEKANNT.includes(k)));
    const neueFelderAngefordert = (inhalt) => Object.entries(inhalt)
      .filter(([k, v]) => !BEKANNT.includes(k) && !(v === 0 || v === false || (Array.isArray(v) && v.length === 0)))
      .map(([k]) => k);
    expect(inhaltAusZusatz(null)).toEqual({});
    const voll = inhaltAusZusatz({
      wandlagenZeile: { schluessel: 'wandlagen' }, geraeteZeilen: [{}, {}], pruefhinweise: 2, pruefgrenzen: 'Hinweistext',
    });
    expect(zusatzFelder(voll)).toEqual({ wandlagen: true, geraeteAnzahl: 2, pruefhinweise: true, pruefgrenzen: true });
    expect(neueFelderAngefordert(voll)).toEqual([]);
    const leer = inhaltAusZusatz({ geraeteZeilen: [], pruefhinweise: 0 });
    expect(zusatzFelder(leer)).toEqual({
      wandlagen: false, geraeteAnzahl: 0, pruefhinweise: false, pruefgrenzen: false,
    });
    expect(neueFelderAngefordert(leer)).toEqual([]);
  });
});
