// @vitest-environment jsdom
// Profi-Oberfläche (DESIGN.md §23): Programmkopf, Reiter im Eigenschaften-Panel, Statusleiste und
// Schriftfeld-Dock in der ganzen App. Die Befehle im Kopf nutzen dieselben Wege wie die Knöpfe im Panel.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, haus, starte, matchMediaAttrappe } from './a3-app-hilfe.js';
import { setzeAlleWaende } from '../../src/logik/konfiguration.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));
vi.mock('../../src/export/download.js', async (original) => ({ ...(await original()), dateiHerunterladen: vi.fn() }));

const { exportiere } = await import('../../src/export/export.js');
const { dateiHerunterladen } = await import('../../src/export/download.js');
const warte = () => new Promise((r) => { setTimeout(r, 0); });

/** Desktop-Anordnung: nur die Breiten-Abfrage trifft zu. */
function desktop() {
  window.matchMedia = vi.fn((query) => ({
    matches: query.includes('min-width'), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
  }));
}

function tippe(eingabe, wert) {
  eingabe.value = wert;
  eingabe.dispatchEvent(new Event('input', { bubbles: true }));
}

const flaeche = (schluessel) => document.getElementById(`panel-flaeche-${schluessel}`);

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  localStorage.clear();
  matchMediaAttrappe();
  exportiere.mockClear();
  dateiHerunterladen.mockClear();
});

describe('Programmkopf', () => {
  it('ohne Angaben: „Unbenanntes Projekt“, Hinweis zum Ergänzen, kein Sicherungsstand', () => {
    starte();
    expect($('kopf-projekt').textContent).toContain('Unbenanntes Projekt');
    expect($('kopf-projekt').textContent).toContain('Projektangaben ergänzen');
    expect($('kopf-stand').hidden).toBe(true);
  });

  it('Projektname, Planstand und Projekt-Nr. erscheinen im Kopf; Änderung zeigt „Nicht gespeicherte Änderungen“', () => {
    starte(setzeAlleWaende(haus(2, 1, [])));
    tippe($('projekt-eingabe'), 'Heizhaus Schulzentrum');
    tippe($('kopf-planstand'), 'B');
    tippe($('kopf-projektNr'), 'HH-2026-041');
    const kopf = $('kopf-projekt').textContent;
    expect(kopf).toContain('Heizhaus Schulzentrum');
    expect(kopf).toContain('B');
    expect(kopf).toContain('HH-2026-041');
    expect(kopf).not.toContain('Unbenanntes Projekt');
    expect($('kopf-stand').hidden).toBe(false);
    expect($('kopf-stand').textContent).toBe('Nicht gespeicherte Änderungen');
  });

  it('„Projekt speichern“ im Kopf lädt die Projektdatei herunter und meldet „Gespeichert hh:mm“', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    tippe($('projekt-eingabe'), 'Testhaus');
    $('kopf-speichern').click();
    await warte();
    expect(dateiHerunterladen).toHaveBeenCalledTimes(1);
    expect(dateiHerunterladen.mock.calls[0][1]).toMatch(/^heizhausprojekt_.*\.json$/);
    expect($('kopf-stand').textContent).toMatch(/^Gespeichert \d{2}:\d{2}$/);
  });

  it('Strg+S speichert wie der Knopf, Strg+O öffnet die Dateiauswahl', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    let auswahlGeoeffnet = 0;
    $('projekt-datei').addEventListener('click', () => { auswahlGeoeffnet += 1; });
    const s = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
    document.dispatchEvent(s);
    await warte();
    expect(s.defaultPrevented).toBe(true);
    expect(dateiHerunterladen).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, cancelable: true }));
    expect(auswahlGeoeffnet).toBe(1);
  });

  it('Ausgabe-Menü: öffnet mit Fokus auf dem ersten Eintrag, Esc schließt und gibt den Fokus zurück', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    await warte();
    const knopf = $('kopf-ausgabe');
    const menue = knopf.parentElement.querySelector('[role="menu"]');
    expect(menue.hidden).toBe(true);
    knopf.click();
    expect(menue.hidden).toBe(false);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe($('ausgabe-pdf'));
    $('ausgabe-pdf').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe($('ausgabe-png'));
    $('ausgabe-png').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(menue.hidden).toBe(true);
    expect(document.activeElement).toBe(knopf);
  });

  it('„Plan als PDF speichern“ im Menü nimmt denselben Weg wie der PDF-Knopf', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    await warte();
    $('kopf-ausgabe').click();
    $('ausgabe-pdf').click();
    await warte();
    expect(exportiere).toHaveBeenCalledTimes(1);
    expect(exportiere.mock.calls[0][0]).toBe('pdf');
  });

  it('der Kopf trägt weiter den Programmnamen als Text (Vorleser, Abnahme A13)', () => {
    starte();
    expect(document.querySelector('.programmkopf').textContent).toContain('Heizhaus-Konfigurator');
  });
});

describe('Reiter im Eigenschaften-Panel', () => {
  it('drei Reiter, Hülle aktiv; inaktive Inhalte bleiben im DOM und sind per data-aktiv ausgeblendet', () => {
    starte();
    const reiter = [...document.querySelectorAll('.panel-reiter [role="tab"]')];
    expect(reiter.map((r) => r.textContent.trim())).toEqual(['Hülle', 'Heiztechnik', 'Innenausbau']);
    expect(reiter.map((r) => r.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(flaeche('huelle').dataset.aktiv).toBe('true');
    expect(flaeche('heiztechnik').dataset.aktiv).toBe('false');
    expect(flaeche('heiztechnik').hidden).toBe(false);
    expect(flaeche('heiztechnik').contains($('geraet-einsetzen'))).toBe(true);
  });

  it('Klick und Pfeiltasten wechseln den Reiter', () => {
    starte();
    $('panel-innenausbau').click();
    expect(flaeche('innenausbau').dataset.aktiv).toBe('true');
    expect(flaeche('huelle').dataset.aktiv).toBe('false');
    $('panel-innenausbau').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(flaeche('huelle').dataset.aktiv).toBe('true');
    expect(document.activeElement).toBe($('panel-huelle'));
  });

  it('offene Kanten: Punkt am Reiter Hülle; alle Wände gesetzt: kein Punkt', () => {
    starte(haus(1, 1, []));
    expect($('panel-huelle').classList.contains('mit-punkt')).toBe(true);
    $('alle-waende-knopf').click();
    expect($('panel-huelle').classList.contains('mit-punkt')).toBe(false);
  });

  it('Fokus in einem ausgeblendeten Reiter holt ihn nach vorn', () => {
    starte();
    $('geraet-einsetzen').focus();
    expect(flaeche('heiztechnik').dataset.aktiv).toBe('true');
  });
});

describe('Statusleiste und Schriftfeld-Dock (Desktop)', () => {
  it('Statusleiste zeigt Kennung, Wände, Dach, Grundfläche und Geräte', () => {
    desktop();
    starte(setzeAlleWaende(haus(2, 1, [])));
    const text = $('programm-statusleiste').textContent.replace(/\u202f/g, ' ');
    expect(text).toContain('2 × 1');
    expect(text).toContain('Wände6 / 6');
    expect(text).toContain('Dachnein');
    expect(text).toContain('Grundfläche73,40');
    expect(text).toContain('Geräte0');
    expect(text).toContain('Container-Wandmodule 6,058 × 2,591 m (ISO 20′)');
    expect($('status-pruefhinweise').hidden).toBe(true);
  });

  it('am Desktop steckt das Schriftfeld im Dock unten im Panel; Einklappen blendet nur die Zeilen aus', () => {
    desktop();
    starte();
    const dock = $('schriftfeld-dock');
    expect(document.querySelector('.bedienleiste').lastElementChild).toBe(dock);
    expect(dock.contains($('schriftfeld'))).toBe(true);
    $('schriftfeld-einklappen').click();
    expect(dock.dataset.eingeklappt).toBe('true');
    expect($('schriftfeld-einklappen').getAttribute('aria-expanded')).toBe('false');
    $('schriftfeld-einklappen').click();
    expect(dock.dataset.eingeklappt).toBe('false');
  });

  it('am Handy gibt es kein Dock: das Schriftfeld steht direkt in der Bedienleiste', () => {
    starte();
    expect($('schriftfeld-dock')).toBeNull();
    expect($('schriftfeld').parentElement.classList.contains('bedienleiste')).toBe(true);
  });
});

describe('Befunde aus dem Review', () => {
  it('gehaltene Strg+S-Taste (Wiederholung) lädt nicht mehrfach herunter', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, repeat: true, cancelable: true }));
    await warte();
    expect(dateiHerunterladen).toHaveBeenCalledTimes(1);
  });

  it('Esc im Ausgabe-Menü erreicht das Dokument nicht; Tab aus dem Menü schließt es', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    await warte();
    let amDokument = 0;
    const zaehle = (e) => { if (e.key === 'Escape') amDokument += 1; };
    document.addEventListener('keydown', zaehle);
    $('kopf-ausgabe').click();
    $('ausgabe-pdf').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.removeEventListener('keydown', zaehle);
    expect(amDokument).toBe(0);
    $('kopf-ausgabe').click();
    const menue = $('kopf-ausgabe').parentElement.querySelector('[role="menu"]');
    $('ausgabe-pdf').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    expect(menue.hidden).toBe(true);
  });
});
