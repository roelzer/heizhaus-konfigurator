// @vitest-environment jsdom
// Kamin-Steuerkreuz im Raster wie die anderen Steuerkreuze (DESIGN §22.4, Review A3-R): Klassen steuerkreuz-knopf
// und steuerkreuz-{richtung}, damit die Pfeile als Kreuz stehen statt drei in einer Reihe.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, haus, starte, matchMediaAttrappe } from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

describe('Kamin-Steuerkreuz', () => {
  it('jeder Kamin-Pfeil hat steuerkreuz-knopf und seine Richtungsklasse', () => {
    starte(haus(2, 1, [{ modell: 'ak30', x_dm: -30, z_dm: 0 }]));
    $('rauchrohr-liste').querySelector('li').click();
    for (const richtung of ['hinten', 'links', 'rechts', 'vorne']) {
      const k = $(`kamin-${richtung}`);
      expect(k.classList.contains('steuerkreuz-knopf'), richtung).toBe(true);
      expect(k.classList.contains(`steuerkreuz-${richtung}`), richtung).toBe(true);
    }
  });
});
