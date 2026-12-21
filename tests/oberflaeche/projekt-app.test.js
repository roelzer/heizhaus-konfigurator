// @vitest-environment jsdom
// Projektbereich in der ganzen App: Projektangaben gehen in den Export, eine Projektdatei setzt Heizhaus,
// Projektname und Angaben; eine fremde Datei ändert nichts und erklärt sich.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, haus, starte, matchMediaAttrappe } from './a3-app-hilfe.js';
import { setzeAlleWaende } from '../../src/logik/konfiguration.js';
import { erzeugeProjektDatei } from '../../src/logik/projekt.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));
vi.mock('../../src/export/download.js', async (original) => ({ ...(await original()), dateiHerunterladen: vi.fn() }));

const { exportiere } = await import('../../src/export/export.js');
const { exportLayout, inhaltAusZusatz } = await import('../../src/export/layout.js');
const { dateiHerunterladen } = await import('../../src/export/download.js');
const { liesProjektDatei } = await import('../../src/logik/projekt.js');
const warte = () => new Promise((r) => { setTimeout(r, 0); });

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  localStorage.clear();
  matchMediaAttrappe();
  exportiere.mockClear();
});

function tippe(eingabe, wert) {
  eingabe.value = wert;
  eingabe.dispatchEvent(new Event('input', { bubbles: true }));
}

async function oeffneDatei(text) {
  const wahl = $('projekt-datei');
  const datei = new File([text], 'projekt.json', { type: 'application/json' });
  Object.defineProperty(wahl, 'files', { value: [datei], configurable: true });
  wahl.dispatchEvent(new Event('change'));
  await new Promise((r) => { setTimeout(r, 20); });
}

describe('Projektbereich in der App', () => {
  it('Projektangaben erscheinen im Export-Zusatz, das Schriftfeld-Rechteck wächst passend', async () => {
    const { ansicht } = starte(setzeAlleWaende(haus(2, 1, [])));
    await warte();
    tippe($('kopf-kunde'), 'Nahwärme Musterdorf');
    tippe($('kopf-projektNr'), '26-104');
    tippe($('kopf-planstand'), 'A');
    tippe($('kopf-datum'), '2026-12-21');
    $('pdf-knopf').click();
    await warte();
    const zusatz = exportiere.mock.calls[0][6];
    expect(zusatz.projektZeilen[0]).toBe('Kunde: Nahwärme Musterdorf');
    expect(zusatz.projektZeilen[1]).toBe('Projekt-Nr. 26-104 · Planstand A vom 21.12.2026');
    const vorgabe = ansicht.bildAufnehmen.mock.calls[0][0];
    expect(vorgabe.schriftfeld.hoehe_px).toBe(exportLayout(inhaltAusZusatz(zusatz)).schriftfeld.hoehe_px);
  });

  it('ohne Projektangaben kein Projektblock im Export (Schriftfeld wie bisher)', async () => {
    starte(setzeAlleWaende(haus(1, 1, [])));
    await warte();
    $('png-knopf').click();
    await warte();
    expect(exportiere.mock.calls[0][6].projektZeilen).toBeUndefined();
  });

  it('Projektdatei öffnen setzt Heizhaus, Projektname und Projektangaben', async () => {
    starte();
    await warte();
    const konfig = setzeAlleWaende(haus(3, 2, []));
    const inhalt = erzeugeProjektDatei({
      projektname: 'Heizhaus Süd', konfig, jetzt: new Date(),
      kopf: { kunde: 'Stadtwerke', ort: 'Musterstadt', projektNr: '26-200', bearbeiter: 'SR', planstand: 'C', datum: '2026-12-01' },
    });
    await oeffneDatei(JSON.stringify(inhalt));
    expect(document.querySelector('.projekt-eingabe').value).toBe('Heizhaus Süd');
    expect($('kopf-kunde').value).toBe('Stadtwerke');
    expect($('kopf-datum').value).toBe('2026-12-01');
    expect(window.location.hash).toContain('r=3x2');
    expect($('projekt-hinweis').textContent).toBe('Projekt geöffnet.');
  });

  it('Projektdatei mit Verteiler legt ihn für den Reiter „Verteiler“ ab', async () => {
    starte();
    await warte();
    const inhalt = erzeugeProjektDatei({
      projektname: '', kopf: {}, konfig: haus(1, 1, []), jetzt: new Date(),
      verteiler: { id: 'pv1', name: 'Verteiler', verteiler: { version: 1, abgaenge: [] } },
    });
    await oeffneDatei(JSON.stringify(inhalt));
    expect(localStorage.getItem('verteiler-konfigurator:letztes-projekt')).toBe('pv1');
    expect(JSON.parse(localStorage.getItem('verteiler-konfigurator:projekte:v1')).projekte.pv1.name).toBe('Verteiler');
    expect($('projekt-hinweis').textContent).toContain('Reiter „Verteiler“');
  });

  it('beschädigtes Heizhaus in der Datei → Startkonfiguration mit ehrlichem Hinweis', async () => {
    starte();
    await warte();
    await oeffneDatei(JSON.stringify({ art: 'heizhaus-projekt', version: 1, projekt: 'X', kopf: {}, heizhaus: 'quatsch', verteiler: null }));
    expect($('projekt-hinweis').textContent).toContain('Heizhaus in der Datei war beschädigt');
  });

  it('fremde Datei: nichts ändert sich, verständlicher Hinweis', async () => {
    starte(setzeAlleWaende(haus(2, 1, [])));
    await warte();
    const vorher = window.location.hash;
    tippe($('kopf-kunde'), 'bleibt');
    await oeffneDatei('{"art":"etwas-anderes"}');
    expect(window.location.hash).toBe(vorher);
    expect($('kopf-kunde').value).toBe('bleibt');
    expect($('projekt-hinweis').textContent).toBe('Das ist keine Projektdatei des Heizhaus-Konfigurators.');
  });

  it('Projekt speichern: Datei mit Heizhaus, Angaben und zuletzt geöffnetem Verteiler', async () => {
    localStorage.setItem('verteiler-konfigurator:letztes-projekt', 'pv7');
    localStorage.setItem('verteiler-konfigurator:projekte:v1', JSON.stringify({ projekte: { pv7: { name: 'V7', verteiler: { version: 1, a: 1 } } } }));
    starte(setzeAlleWaende(haus(2, 1, [])));
    await warte();
    tippe($('kopf-projektNr'), '26-104');
    $('projekt-speichern').click();
    const [blob, name] = dateiHerunterladen.mock.calls.at(-1);
    expect(name).toMatch(/^heizhausprojekt_26-104_\d{4}-\d\d-\d\d\.json$/);
    const p = liesProjektDatei(await blob.text());
    expect(p.kopf.projektNr).toBe('26-104');
    expect(p.adresse.konfig.rasterX).toBe(2);
    expect(p.verteiler.id).toBe('pv7');
    expect($('projekt-hinweis').textContent).toContain('mit Verteiler');
  });

  it('beim Bearbeiten der Angaben bleibt der Browser-Speicher leer (A8)', async () => {
    starte();
    await warte();
    tippe($('kopf-ort'), 'Musterdorf');
    expect(localStorage.length).toBe(0);
  });
});
