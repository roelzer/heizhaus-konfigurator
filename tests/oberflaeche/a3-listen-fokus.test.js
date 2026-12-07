// @vitest-environment jsdom
// Listen in „5 Innenausbau“ und die Rauchrohr-Liste werden bei jeder Anzeige neu gebaut. Wer per Tastatur
// eine Zeile wählt, darf dabei den Fokus nicht verlieren (sonst springt er an den Seitenanfang).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, starte, matchMediaAttrappe } from './a3-app-hilfe.js';
import { liesKonfiguration } from '../../src/logik/adresse.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

// 2 × 1 geschlossen, Heizkessel 150 kW, eine Innenwand, Rolltor vorne und Tür hinten.
const ADRESSE = 'v=3&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=0&l=1&g=ak150.-33.6.0.0'
  + '&i=0.-20.0.20&o=rt3522.vorne-0.30,tu1021.hinten-1.30';

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

const druecke = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('Fokus bleibt nach dem Neuaufbau der Listen erhalten', () => {
  function start() {
    const gelesen = liesKonfiguration(ADRESSE);
    expect(gelesen.status).not.toBe('ungueltig');
    return starte(gelesen.konfig);
  }

  it('Öffnung 2 per Enter wählen: Fokus steht danach auf der neu gebauten Zeile 2', () => {
    start();
    const zeile = $('oeffnung-zeile-1');
    zeile.focus();
    druecke(zeile, 'Enter');
    const neu = $('oeffnung-zeile-1');
    expect(neu.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(neu);
  });

  it('Innenwand per Leertaste wählen: Fokus auf der Innenwand-Zeile', () => {
    start();
    const zeile = $('innenwand-zeile-0');
    zeile.focus();
    druecke(zeile, ' ');
    expect(document.activeElement).toBe($('innenwand-zeile-0'));
    expect($('innenwand-zeile-0').getAttribute('aria-selected')).toBe('true');
  });

  it('Rauchrohr per Enter wählen: Fokus auf der neu gebauten Rauchrohr-Zeile', () => {
    start();
    const zeile = document.querySelector('.rauchrohr-zeile');
    zeile.focus();
    druecke(zeile, 'Enter');
    const neu = document.querySelector('.rauchrohr-zeile');
    expect(neu.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(neu);
  });

  it('Fokus außerhalb der Listen wird nicht in die Liste gezogen', () => {
    start();
    const knopf = $('werkzeug-wand-ziehen');
    knopf.focus();
    $('oeffnung-zeile-0').click();
    expect(document.activeElement).not.toBe($('oeffnung-zeile-0'));
  });
});
