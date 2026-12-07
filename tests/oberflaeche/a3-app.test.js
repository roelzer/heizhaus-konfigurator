// @vitest-environment jsdom
// A3-T3 in der ganzen App (DESIGN §22.4, §22.6, §22.8; ARCHITEKTUR §6.3, AE-45). Texte von Hand nach DESIGN.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  $, ansage, haus, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';
import { pruefhinweisTexte } from '../../src/oberflaeche/texte.js';
import { geraeteNamen } from '../../src/oberflaeche/ausbau-texte.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

const ZWEI_KESSEL = () => haus(4, 2, [
  { modell: 'ak150', x_dm: -60, z_dm: 0 },
  { modell: 'ak150', x_dm: 60, z_dm: 0 },
  { modell: 'ak30', x_dm: 0, z_dm: 30 },
]);

describe('Namen „Heizkessel {kW} kW“ mit Nummer (§22.6, Entscheidung 2026-12-07)', () => {
  it('test_a28_namen: zweiter gleicher Kessel heißt „(2)“ in Liste, Schriftfeld und Ansage', () => {
    starte(ZWEI_KESSEL());
    expect($('geraetezeile-0').textContent).toContain('Heizkessel 150 kW');
    expect($('geraetezeile-0').textContent).not.toContain('(');
    expect($('geraetezeile-1').textContent).toContain('Heizkessel 150 kW (2)');
    expect($('geraetezeile-2').textContent).toContain('Heizkessel 30 kW');
    expect($('geraetezeile-2').textContent).not.toContain('(');
    const schriftfeld = [...$('schriftfeld-geraete').querySelectorAll('.schriftfeld-geraet')].map((z) => z.textContent);
    expect(schriftfeld).toEqual(['Heizkessel 150 kW', 'Heizkessel 150 kW (2)', 'Heizkessel 30 kW']);
    $('geraetezeile-1').click();
    expect(ansage()).toBe('Heizkessel 150 kW (2) ausgewählt.');
  });
});

describe('Nummer auch in Prüfhinweisen (§22.6 „überall“)', () => {
  it('test_a28_namen_pruefhinweis: P3 nennt den zweiten Kessel mit „(2)“', () => {
    const texte = pruefhinweisTexte(ZWEI_KESSEL()).filter((h) => h.nr === 'P3' && h.index === 1).map((h) => h.text);
    expect(texte).toHaveLength(1);
    expect(texte[0]).toMatch(/^Für Heizkessel 150 kW \(2\) ist ein Multizyklon /);
  });
});

describe('Nummer nur für Heizkessel (Entscheidung 2026-12-07)', () => {
  it('test_a28_namen_nur_kessel: zwei gleiche Aschebehälter bleiben ungezählt, dritter Kessel „(3)“', () => {
    const k = haus(4, 3, [
      { modell: 'at40', x_dm: -100, z_dm: -60 },
      { modell: 'at40', x_dm: 100, z_dm: -60 },
      { modell: 'ak30', x_dm: -80, z_dm: 40 },
      { modell: 'ak30', x_dm: 0, z_dm: 40 },
      { modell: 'ak30', x_dm: 80, z_dm: 40 },
    ]);
    expect(geraeteNamen(k)).toEqual([
      'Aschebehälter 40 l', 'Aschebehälter 40 l', 'Heizkessel 30 kW', 'Heizkessel 30 kW (2)', 'Heizkessel 30 kW (3)',
    ]);
  });

  it('test_a28_namen_leer: ohne Geräte keine Namen', () => {
    expect(geraeteNamen(haus(1, 1, []))).toEqual([]);
  });
});
