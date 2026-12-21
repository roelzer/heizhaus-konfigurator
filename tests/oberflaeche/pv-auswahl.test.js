// @vitest-environment jsdom
// PV-Auswahl in der Statusleiste (2026-12-21): nur mit Dach sichtbar, Optionsgruppe mit Pfeiltasten,
// schreibt d=2 (Ost-West) bzw. d=3 (Süd) in die Adresse.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setzeAlleWaende, setzeDach, erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { $, starte, matchMediaAttrappe } from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const knoepfe = () => [...$('pv-block').querySelectorAll('[role="radio"]')];
const gewaehlt = () => knoepfe().find((k) => k.getAttribute('aria-checked') === 'true').textContent;

beforeEach(() => {
  document.body.innerHTML = '';
  history.replaceState(null, '', '/');
  matchMediaAttrappe();
});

describe('PV-Auswahl', () => {
  it('ohne Dach verborgen, mit Dach drei Optionen, „Keine“ gewählt', () => {
    starte(setzeAlleWaende(erzeugeKonfiguration(2, 1)));
    expect($('pv-block').hidden).toBe(true);
    document.body.innerHTML = '';
    starte(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true));
    expect($('pv-block').hidden).toBe(false);
    expect(knoepfe().map((k) => k.textContent)).toEqual(['Keine', 'Ost-West', 'Süd']);
    expect(gewaehlt()).toBe('Keine');
    expect($('pv-block').querySelector('[role="radiogroup"]').getAttribute('aria-labelledby')).toBeTruthy();
  });

  it('Klick auf Ost-West setzt PV, Adresse d=2, Hilfetext mit 16 Modulen; Pfeil rechts wechselt zu Süd (d=3)', () => {
    starte(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true));
    knoepfe()[1].click();
    expect(gewaehlt()).toBe('Ost-West');
    expect(window.location.hash).toContain('d=2');
    expect($('pv-hilfe').textContent).toContain('16 Module');
    knoepfe()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(gewaehlt()).toBe('Süd');
    expect(window.location.hash).toContain('d=3');
    expect(document.activeElement).toBe(knoepfe()[2]);
  });

  it('Dach abnehmen nimmt die PV mit und blendet die Auswahl aus', () => {
    starte(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true));
    knoepfe()[1].click();
    $('dach-knopf').click();
    expect($('pv-block').hidden).toBe(true);
    expect(window.location.hash).toContain('d=0');
  });
});
