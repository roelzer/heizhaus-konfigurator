// @vitest-environment jsdom
// Oberfläche im DOM (Bauplan P5b): Zustand, Bedienleiste, Schriftfeld, Adresszeile, Projekt-Feld,
// Export-Ablauf und Ersatzflächen. Die 3D-Ansicht ist eine Attrappe, die die Rückrufe festhält.
// Erwartete Texte wörtlich aus docs/DESIGN.md §8; U+202F ist als \u202F geschrieben.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { exportiere } = await import('../../src/export/export.js');
const { ladePdfModulVor } = await import('../../src/export/pdf.js');
const { starteApp } = await import('../../src/oberflaeche/app.js');
const { istWand, anzahlWaende } = await import('../../src/logik/konfiguration.js');

const S = '\u202F';
const AUFNAHME = Object.freeze({ dataUrl: 'data:image/png;base64,AAAA', breite_px: 1, hoehe_px: 1 });

/** Fabrik für eine 3D-Ansicht-Attrappe; jede erzeugte Ansicht landet in `fabrik.ansichten`. */
function fakeFabrik({ wirft = false, bereit = Promise.resolve() } = {}) {
  const fabrik = vi.fn((container) => {
    if (wirft) throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.');
    const ansicht = {
      container,
      gezeigt: [],
      rueckrufe: {},
      bereit,
      zeige: vi.fn((konfig) => { ansicht.gezeigt.push(konfig); }),
      beiKantenKlick(r) { ansicht.rueckrufe.kante = r; },
      beiMehrdeutig(r) { ansicht.rueckrufe.mehrdeutig = r; },
      beiVerloren(r) { ansicht.rueckrufe.verloren = r; },
      beiKameraBewegung(r) { ansicht.rueckrufe.kamera = r; },
      beiVorschau(r) { ansicht.rueckrufe.vorschau = r; },
      zeigeFokus: vi.fn(),
      kameraZuruecksetzen: vi.fn(),
      draufsicht: vi.fn(),
      bildAufnehmen: vi.fn(() => AUFNAHME),
      entsorge: vi.fn(),
    };
    fabrik.ansichten.push(ansicht);
    return ansicht;
  });
  fabrik.ansichten = [];
  return fabrik;
}

function matchMediaAttrappe(passt = () => false) {
  window.matchMedia = vi.fn((query) => ({
    matches: passt(query),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  }));
}

const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
const $ = (name) => mitKennung(name)[0] ?? null;
const alle = (praefix) => [...document.querySelectorAll(`[data-test^="${praefix}"]`)];
const wertVon = (schluessel) => $(`zeile-${schluessel}`).querySelector('td').textContent;
const warte = () => new Promise((r) => { setTimeout(r, 0); });

function tippe(text) {
  const feld = $('projekt-eingabe');
  feld.value = text;
  feld.dispatchEvent(new Event('input', { bubbles: true }));
}

function starte(fabrik = fakeFabrik()) {
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  const app = starteApp(wurzel, fabrik);
  return { app, fabrik, ansicht: fabrik.ansichten[0] };
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
  exportiere.mockReset();
  exportiere.mockResolvedValue(undefined);
  ladePdfModulVor.mockClear();
});

describe('Bodenplatte und Wände', () => {
  it('test_a1_stepper: Grenzen gesperrt, Plus erhöht die Länge und das Plattenmaß', () => {
    const { app } = starte();
    expect($('raster-x-wert').textContent).toBe('2');
    expect($('raster-x-wert').getAttribute('role')).toBe('spinbutton');
    expect($('raster-z-minus').disabled).toBe(true);
    expect($('raster-x-minus').disabled).toBe(false);

    $('raster-x-minus').click();
    expect($('raster-x-wert').textContent).toBe('1');
    expect($('raster-x-minus').disabled).toBe(true);

    $('raster-x-plus').click();
    expect(app.holeKonfiguration().rasterX).toBe(2);
    expect(wertVon('plattenmass')).toBe(`12,116${S}×${S}6,058${S}m`);
    $('raster-x-plus').click();
    $('raster-x-plus').click();
    expect($('raster-x-wert').textContent).toBe('4');
    expect($('raster-x-plus').disabled).toBe(true);
    expect(app.holeKonfiguration().rasterX).toBe(4);
    expect(wertVon('plattenmass')).toBe(`24,232${S}×${S}6,058${S}m`);
  });

  it('test_a3_schema_klick: Abschnitt im Grundriss setzt die Wand', () => {
    const { ansicht } = starte();
    expect(alle('kante-')).toHaveLength(6);
    $('kante-vorne-0').click();
    expect($('kante-vorne-0').getAttribute('aria-pressed')).toBe('true');
    expect($('kante-vorne-1').getAttribute('aria-pressed')).toBe('false');
    expect(wertVon('waende')).toBe('1 / 6');
    expect(istWand(ansicht.gezeigt.at(-1), 'vorne-0')).toBe(true);
  });

  it('test_a3_klick_aus_3d: Kanten-Klick aus der Ansicht wirkt wie der Grundriss', () => {
    const { ansicht } = starte();
    ansicht.rueckrufe.kante('hinten-0');
    expect($('kante-hinten-0').getAttribute('aria-pressed')).toBe('true');
    expect(wertVon('waende')).toBe('1 / 6');
    expect(istWand(ansicht.gezeigt.at(-1), 'hinten-0')).toBe(true);
  });

  it('test_a10_alle_waende_knopf: alle Abschnitte belegt, Knopf gesperrt mit Hinweis, Dach frei', () => {
    starte();
    expect($('alle-waende-hinweis').hidden).toBe(true);
    expect($('alle-waende-hinweis').textContent).toBe('');
    $('alle-waende-knopf').click();
    for (const knopf of alle('kante-')) expect(knopf.getAttribute('aria-pressed')).toBe('true');
    expect($('alle-waende-knopf').disabled).toBe(true);
    expect($('alle-waende-hinweis').hidden).toBe(false);
    expect($('alle-waende-hinweis').textContent).toBe('Alle Kanten haben eine Wand.');
    expect($('dach-knopf').disabled).toBe(false);
    expect(document.activeElement).toBe($('dach-knopf'));
  });

  it('test_a4_a9_dach_knopf: gesperrt, aufsetzen, abnehmen, Wand entfernen bei Dach → M2', () => {
    const { app } = starte();
    expect($('dach-knopf').disabled).toBe(true);
    expect($('dach-knopf').textContent).toBe('Flachdach aufsetzen');
    expect($('dach-hinweis').hidden).toBe(false);
    expect($('dach-hinweis').textContent).toBe('Noch 6 Kanten ohne Wand.');
    expect($('naechster-schritt').textContent).toBe('Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.');
    expect($('naechster-schritt').dataset.art).toBe('akzent');

    $('alle-waende-knopf').click();
    expect($('dach-knopf').disabled).toBe(false);
    expect($('dach-hinweis').hidden).toBe(true);
    expect($('naechster-schritt').textContent).toBe('Umfang geschlossen – Flachdach kann aufgesetzt werden.');
    expect($('naechster-schritt').dataset.art).toBe('erfolg');

    $('dach-knopf').click();
    expect(wertVon('flachdach')).toBe('ja');
    expect(wertVon('innenraum')).toBe(`156,48${S}m³`);
    expect($('dach-knopf').textContent).toBe('Flachdach abnehmen');
    expect($('naechster-schritt').textContent).toBe('Fertig. Speichern Sie die Ansicht als PNG oder PDF.');

    $('dach-knopf').click();
    expect(wertVon('flachdach')).toBe('nein');
    expect(wertVon('innenraum')).toBe('–');
    expect(anzahlWaende(app.holeKonfiguration())).toBe(6);
    expect($('meldung')).toBeNull();

    $('dach-knopf').click();
    $('kante-vorne-1').click();
    expect($('meldung').dataset.nr).toBe('M2');
    expect($('meldung').dataset.art).toBe('warnung');
    expect($('meldung').textContent).toContain('Flachdach entfernt – an Vorne 2 fehlt jetzt eine Wand.');
    expect(wertVon('flachdach')).toBe('nein');
    expect($('dach-hinweis').textContent).toBe('Noch 1 Kante ohne Wand.');
  });

  it('test_ae4_warnung_verkleinern: 2×1 voll mit Dach, Länge − → M4b mit 2 Wänden', () => {
    const { app } = starte();
    $('alle-waende-knopf').click();
    $('dach-knopf').click();
    $('raster-x-minus').click();
    const k = app.holeKonfiguration();
    expect([k.rasterX, k.rasterZ]).toEqual([1, 1]);
    expect($('meldung').dataset.nr).toBe('M4b');
    expect($('meldung').textContent).toContain('Plattengröße geändert. 2 Wände und das Flachdach wurden entfernt.');
    expect(anzahlWaende(k)).toBe(4);
    expect(wertVon('waende')).toBe('4 / 4');
    expect(wertVon('flachdach')).toBe('nein');
  });

  it('test_a3_logikfehler: unbekannte Kante aus der Ansicht → M13, Konfiguration unverändert', () => {
    const { app, ansicht } = starte();
    $('kante-vorne-0').click();
    const vorher = app.holeKonfiguration();
    const gezeigt = ansicht.zeige.mock.calls.length;
    ansicht.rueckrufe.kante('vorne-7');
    expect($('meldung').dataset.nr).toBe('M13');
    expect($('meldung').dataset.art).toBe('fehler');
    expect($('meldung').textContent).toContain('Das hat nicht geklappt:');
    expect($('meldung').textContent).toContain('Ihre bisherige Konfiguration ist unverändert.');
    expect(app.holeKonfiguration()).toBe(vorher);
    expect(ansicht.zeige.mock.calls.length).toBe(gezeigt);
  });

  it('test_a3_mehrdeutig: mehrdeutiger Treffer → M11, keine Wand geändert', () => {
    const { app, ansicht } = starte();
    const vorher = app.holeKonfiguration();
    ansicht.rueckrufe.mehrdeutig();
    expect($('meldung').dataset.nr).toBe('M11');
    expect($('meldung').textContent)
      .toContain('Nicht eindeutig getroffen. Bitte näher heranzoomen oder den Abschnitt im Grundriss wählen.');
    expect(app.holeKonfiguration()).toBe(vorher);
  });

  it('test_a3_schema_schmal: Breite 0 (jsdom) → Schema mit allen Knöpfen, kein Fehler', () => {
    starte();
    // In jsdom misst jedes Element 0 px; das Schema muss trotzdem mit Mindestbreite entstehen.
    expect(alle('kante-')).toHaveLength(6);
    for (let i = 0; i < 2; i += 1) $('raster-x-plus').click();
    for (let i = 0; i < 3; i += 1) $('raster-z-plus').click();
    expect(alle('kante-')).toHaveLength(16);
    for (const knopf of alle('kante-')) {
      expect(parseFloat(knopf.style.width)).toBeGreaterThanOrEqual(44);
      expect(parseFloat(knopf.style.height)).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('Schriftfeld und Projekt', () => {
  it('test_a6_schriftfeld_live: genau ein Schriftfeld mit 7 Zeilen in fester Reihenfolge', () => {
    starte();
    expect(mitKennung('schriftfeld')).toHaveLength(1);
    const zeilen = alle('zeile-').map((z) => z.dataset.test);
    expect(zeilen).toEqual([
      'zeile-plattenmass', 'zeile-waende', 'zeile-grundflaeche', 'zeile-dachflaeche',
      'zeile-umbauterRaum', 'zeile-innenraum', 'zeile-flachdach',
    ]);
    expect(wertVon('grundflaeche')).toBe(`73,40${S}m²`);
    expect(wertVon('dachflaeche')).toBe('–');
    expect(wertVon('flachdach')).toBe('nein');
    expect($('schriftfeld-projekt').textContent).toBe('Heizhaus – Konfiguration');
  });

  it('test_a12_projekt: Name als reiner Text, Standardtitel, Datenschutz-Merkmale, Kopf im Export', async () => {
    const { app } = starte();
    tippe('Heizhaus <b>Nord</b> & Co');
    expect($('schriftfeld-projekt').textContent).toBe('Heizhaus <b>Nord</b> & Co');
    expect($('schriftfeld-projekt').title).toBe('Heizhaus <b>Nord</b> & Co');
    expect(document.querySelector('b')).toBeNull();
    expect(app.holeProjektname()).toBe('Heizhaus <b>Nord</b> & Co');

    tippe('');
    expect($('schriftfeld-projekt').textContent).toBe('Heizhaus – Konfiguration');
    tippe('   ');
    expect($('schriftfeld-projekt').textContent).toBe('Heizhaus – Konfiguration');

    const feld = $('projekt-eingabe');
    expect(feld.getAttribute('maxlength')).toBe('60');
    expect(feld.getAttribute('spellcheck')).toBe('false');
    expect(feld.getAttribute('autocomplete')).toBe('off');
    expect(feld.getAttribute('data-gramm')).toBe('false');
    expect(feld.hasAttribute('name')).toBe(false);
    expect($('schriftfeld-projekt').getAttribute('dir')).toBe('auto');

    tippe('  Nahwärme Nord  ');
    await warte();
    $('png-knopf').click();
    await warte();
    expect(exportiere).toHaveBeenCalledTimes(1);
    expect(exportiere.mock.calls[0][2].projekt).toBe('Nahwärme Nord');
  });
});

describe('Adresszeile (A11)', () => {
  it('test_a11_adresse_schreiben: still per replaceState, Projektname nie in der Adresse', () => {
    starte();
    const laenge = history.length;
    $('kante-vorne-0').click();
    expect(location.hash).toBe('#v=1&r=2x1&w=vorne-0&d=0');
    expect(history.length).toBe(laenge);
    tippe('Geheimes Projekt');
    expect(location.hash).toBe('#v=1&r=2x1&w=vorne-0&d=0');
    $('raster-x-plus').click();
    expect(location.hash).toBe('#v=1&r=3x1&w=vorne-0&d=0');
    expect(history.length).toBe(laenge);
  });

  it('test_a11_adresse_lesen: gültiger Stand wird übernommen, ohne Meldung', () => {
    history.replaceState(null, '', '/#v=1&r=3x2&w=hinten-0&d=0');
    starte();
    expect($('raster-x-wert').textContent).toBe('3');
    expect($('raster-z-wert').textContent).toBe('2');
    expect($('kante-hinten-0').getAttribute('aria-pressed')).toBe('true');
    expect($('meldung')).toBeNull();
  });

  it('test_a11_adresse_lesen: ungültiger Stand → Start, M14, Adresse bereinigt', () => {
    history.replaceState(null, '', '/#v=1&r=2x1&w=&d=1');
    const { app } = starte();
    const k = app.holeKonfiguration();
    expect([k.rasterX, k.rasterZ, anzahlWaende(k), k.dach]).toEqual([2, 1, 0, false]);
    expect($('meldung').dataset.nr).toBe('M14');
    expect($('meldung').dataset.art).toBe('warnung');
    expect($('meldung').textContent).toContain(
      `Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit 2${S}×${S}1 ohne Wände.`,
    );
    expect(location.hash).toBe('#v=1&r=2x1&w=&d=0');
  });

  it('test_a11_adresse_lesen: ohne Hash → keine Meldung', () => {
    starte();
    expect($('meldung')).toBeNull();
    expect($('raster-x-wert').textContent).toBe('2');
  });
});

describe('Export', () => {
  it('test_a7_export_nur_einmal: Doppelklick → genau ein Export, beide Knöpfe gesperrt', async () => {
    let fertig;
    exportiere.mockImplementation(() => new Promise((r) => { fertig = r; }));
    const { ansicht } = starte();
    await warte();
    $('png-knopf').click();
    $('png-knopf').click();
    expect(exportiere).toHaveBeenCalledTimes(1);
    expect($('png-knopf').disabled).toBe(true);
    expect($('png-knopf').getAttribute('aria-busy')).toBe('true');
    expect($('png-knopf').textContent).toBe('PNG wird erstellt …');
    expect($('pdf-knopf').disabled).toBe(true);
    const [art, aufnahme, kopf, zeilen, dateiname] = exportiere.mock.calls[0];
    expect(art).toBe('png');
    expect(aufnahme).toBe(AUFNAHME);
    expect(kopf.projekt).toBe('Heizhaus – Konfiguration');
    expect(kopf.kennung).toBe(`2${S}×${S}1`);
    expect(zeilen).toHaveLength(7);
    expect(dateiname).toMatch(/^heizhaus_2x1_\d{4}-\d{2}-\d{2}-\d{4}\.png$/);
    expect(ansicht.bildAufnehmen).toHaveBeenCalledTimes(1);

    fertig();
    await warte();
    expect($('png-knopf').disabled).toBe(false);
    expect($('png-knopf').hasAttribute('aria-busy')).toBe(false);
    expect($('png-knopf').textContent).toBe('PNG speichern');
    expect($('pdf-knopf').disabled).toBe(false);
    expect($('meldung').dataset.nr).toBe('M5');
    expect($('meldung').textContent).toContain(`PNG gespeichert: ${dateiname} (Ordner ‚Downloads‘).`);
  });

  it('test_a7_export_nur_einmal: abgelehnt mit BILD_LEER → M7', async () => {
    const fehler = new Error('Die Aufnahme enthält kein Bild.');
    fehler.code = 'BILD_LEER';
    exportiere.mockRejectedValue(fehler);
    starte();
    await warte();
    $('pdf-knopf').click();
    await warte();
    expect($('meldung').dataset.nr).toBe('M7');
    expect($('meldung').dataset.art).toBe('fehler');
    expect($('pdf-knopf').disabled).toBe(false);
  });

  it('test_a7_export_nur_einmal: bildAufnehmen wirft → M6 der Art', async () => {
    const { ansicht } = starte();
    ansicht.bildAufnehmen.mockImplementation(() => { throw new Error('Kontext weg'); });
    await warte();
    $('pdf-knopf').click();
    await warte();
    expect(exportiere).not.toHaveBeenCalled();
    expect($('meldung').dataset.nr).toBe('M6');
    expect($('meldung').textContent)
      .toContain('Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.');
    expect($('pdf-knopf').disabled).toBe(false);
    expect($('png-knopf').disabled).toBe(false);
  });

  it('test_a7_vorladen: nach erfüllter bereit genau einmal ladePdfModulVor, Export frei', async () => {
    let fertig;
    const bereit = new Promise((r) => { fertig = r; });
    starte(fakeFabrik({ bereit }));
    expect($('ersatzflaeche').dataset.art).toBe('laden');
    expect($('ersatzflaeche').textContent).toContain('3D-Ansicht wird vorbereitet …');
    expect($('png-knopf').disabled).toBe(true);
    expect($('pdf-knopf').disabled).toBe(true);
    expect(document.body.textContent).toContain('Erst wenn die 3D-Ansicht bereit ist.');
    expect(ladePdfModulVor).not.toHaveBeenCalled();

    fertig();
    await warte();
    expect(ladePdfModulVor).toHaveBeenCalledTimes(1);
    expect($('ersatzflaeche')).toBeNull();
    expect($('png-knopf').disabled).toBe(false);
    expect($('pdf-knopf').disabled).toBe(false);
    expect(document.body.textContent).not.toContain('Erst wenn die 3D-Ansicht bereit ist.');
  });
});

describe('Ohne 3D (AE-9)', () => {
  it('test_ae9_ohne_webgl: Fabrik wirft → Ersatzfläche M8, Grundriss wirkt, Export gesperrt', async () => {
    const { app } = starte(fakeFabrik({ wirft: true }));
    expect($('ersatzflaeche').dataset.art).toBe('keinWebgl');
    expect($('ersatzflaeche').textContent).toContain(
      '3D-Ansicht nicht verfügbar. Ihr Browser kann hier keine 3D-Grafik anzeigen (WebGL ist ausgeschaltet oder wird nicht unterstützt). Sie können trotzdem planen: Wände im Grundriss rechts setzen, die Stückliste rechnet mit. Für die 3D-Ansicht die Seite in aktuellem Chrome, Edge, Firefox oder Safari öffnen.',
    );
    $('kante-vorne-0').click();
    expect(istWand(app.holeKonfiguration(), 'vorne-0')).toBe(true);
    $('alle-waende-knopf').click();
    expect(anzahlWaende(app.holeKonfiguration())).toBe(6);
    $('dach-knopf').click();
    expect($('naechster-schritt').textContent).toBe('Fertig. Bild-Export braucht die 3D-Ansicht.');
    await warte();
    expect($('png-knopf').disabled).toBe(true);
    expect($('pdf-knopf').disabled).toBe(true);
    expect(document.body.textContent).toContain('Bild-Export braucht die 3D-Ansicht.');
    expect(ladePdfModulVor).not.toHaveBeenCalled();
  });

  it('test_ae9_webgl_verloren: beiVerloren → M9, Neustart erzeugt neue Ansicht mit gleicher Konfiguration', async () => {
    const { app, fabrik, ansicht } = starte();
    await warte();
    $('kante-vorne-0').click();
    const vorher = app.holeKonfiguration();
    ansicht.rueckrufe.verloren();
    expect($('ersatzflaeche').dataset.art).toBe('verloren');
    expect($('ersatzflaeche').textContent).toContain(
      'Die 3D-Ansicht wurde vom Browser beendet (zu wenig Grafikspeicher). Ihre Konfiguration ist erhalten.',
    );
    expect($('png-knopf').disabled).toBe(true);
    expect($('ansicht-neustart').textContent).toBe('3D-Ansicht neu starten');

    $('ansicht-neustart').click();
    expect(ansicht.entsorge).toHaveBeenCalledTimes(1);
    expect(fabrik).toHaveBeenCalledTimes(2);
    const neu = fabrik.ansichten[1];
    expect(neu.gezeigt.at(-1)).toBe(vorher);
    expect(app.holeKonfiguration()).toBe(vorher);
    await warte();
    expect($('ersatzflaeche')).toBeNull();
    expect($('png-knopf').disabled).toBe(false);
  });
});

describe('Mauszeiger-Schild', () => {
  it('test_a3_zeiger_schild: Vorschau zeigt Text am Zeiger, null blendet aus, nur Text', () => {
    const { ansicht } = starte();
    const schild = $('zeiger-schild');
    expect(schild.hidden).toBe(true);
    expect(schild.getAttribute('aria-hidden')).toBe('true');

    ansicht.rueckrufe.vorschau({ kantenId: 'vorne-1', art: 'setzen', x_px: 100, y_px: 50 });
    expect(schild.hidden).toBe(false);
    expect(schild.textContent).toBe('Vorne 2 – Wand setzen');
    expect(schild.children).toHaveLength(0);
    expect(parseFloat(schild.style.left)).toBeGreaterThan(100);
    expect(parseFloat(schild.style.top)).toBeGreaterThan(50);

    ansicht.rueckrufe.vorschau({ kantenId: 'vorne-1', art: 'entfernen', x_px: 120, y_px: 60 });
    expect(schild.textContent).toBe('Vorne 2 – Wand entfernen');

    ansicht.rueckrufe.vorschau(null);
    expect(schild.hidden).toBe(true);
  });
});

describe('Randfälle und Bedienung', () => {
  const nachLabel = (text) => [...document.querySelectorAll(`[aria-label="${text}"]`)];
  const sichtbar = (el) => !el.hidden && !el.closest('[hidden]');
  const taste = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  it('test_a11_hashchange: von Hand geänderte Adresse wird wie ein Start gelesen', () => {
    const { app } = starte();
    history.replaceState(null, '', '/#v=1&r=1x1&w=vorne-0&d=0');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect($('raster-x-wert').textContent).toBe('1');
    expect($('kante-vorne-0').getAttribute('aria-pressed')).toBe('true');
    expect($('meldung')).toBeNull();
    expect(app.holeKonfiguration().rasterX).toBe(1);

    history.replaceState(null, '', '/#v=9');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect($('meldung').dataset.nr).toBe('M14');
    expect(location.hash).toBe('#v=1&r=2x1&w=&d=0');
    expect(app.holeKonfiguration().rasterX).toBe(2);
  });

  it('test_a13_schema_tastatur: ein Tab-Halt, Pfeiltasten im Uhrzeigersinn, Fokus in 3D gespiegelt', () => {
    const { ansicht } = starte();
    const tabHalte = alle('kante-').filter((k) => k.tabIndex === 0);
    expect(tabHalte.map((k) => k.dataset.test)).toEqual(['kante-vorne-0']);

    $('kante-vorne-0').focus();
    expect(ansicht.zeigeFokus).toHaveBeenLastCalledWith('vorne-0');
    taste($('kante-vorne-0'), 'ArrowRight');
    expect(document.activeElement).toBe($('kante-links-0'));
    expect($('kante-links-0').tabIndex).toBe(0);
    expect($('kante-vorne-0').tabIndex).toBe(-1);
    expect(ansicht.zeigeFokus).toHaveBeenLastCalledWith('links-0');
    taste($('kante-links-0'), 'ArrowDown');
    expect(document.activeElement).toBe($('kante-hinten-0'));
    taste($('kante-hinten-0'), 'ArrowUp');
    taste($('kante-links-0'), 'ArrowLeft');
    expect(document.activeElement).toBe($('kante-vorne-0'));
    taste($('kante-vorne-0'), 'End');
    expect(document.activeElement).toBe($('kante-vorne-1'));
    taste($('kante-vorne-1'), 'Home');
    expect(document.activeElement).toBe($('kante-vorne-0'));

    $('kante-vorne-0').click();
    expect(document.activeElement).toBe($('kante-vorne-0'));
    $('alle-waende-knopf').focus();
    expect(ansicht.zeigeFokus).toHaveBeenLastCalledWith(null);
  });

  it('test_a13_stepper_tastatur: Pfeil hoch/runter auf dem Wert, Min 1 und Max 4', () => {
    const { app } = starte();
    const wert = $('raster-x-wert');
    expect(wert.tabIndex).toBe(0);
    expect(wert.getAttribute('aria-valuemin')).toBe('1');
    expect(wert.getAttribute('aria-valuemax')).toBe('4');
    expect(wert.getAttribute('aria-valuenow')).toBe('2');
    taste(wert, 'ArrowUp');
    expect(app.holeKonfiguration().rasterX).toBe(3);
    taste($('raster-x-wert'), 'ArrowDown');
    taste($('raster-x-wert'), 'ArrowDown');
    taste($('raster-x-wert'), 'ArrowDown');
    expect(app.holeKonfiguration().rasterX).toBe(1);
    expect($('meldung')).toBeNull();
    taste($('raster-z-wert'), 'ArrowUp');
    expect(app.holeKonfiguration().rasterZ).toBe(2);
  });

  it('test_a13_hilfe_dialog: role dialog ohne showModal, Esc schließt, Fokus zurück zum Auslöser', () => {
    starte();
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(sichtbar(dialog)).toBe(false);
    const ausloeser = nachLabel('Hilfe zur Bedienung').find((k) => k.tagName === 'BUTTON');
    ausloeser.focus();
    ausloeser.click();
    expect(sichtbar(dialog)).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(dialog.textContent).toContain('Drehen: linke Maustaste ziehen / 1 Finger');
    expect(dialog.textContent).toContain('Verschieben: rechte Maustaste / 2 Finger');
    expect(dialog.textContent).toContain('Zoomen: Mausrad / 2 Finger kneifen');
    expect(dialog.textContent).toContain('Wände: orange Kante anklicken oder antippen oder im Grundriss wählen. Nochmals wählen entfernt die Wand.');
    expect(dialog.textContent).toContain('Ihr Stand steht in der Adresszeile: Lesezeichen setzen oder Link kopieren, um ihn wiederzufinden. Der Projektname wird nicht gemerkt.');
    taste(document.activeElement, 'Escape');
    expect(sichtbar(dialog)).toBe(false);
    expect(document.activeElement).toBe(ausloeser);
  });

  it('test_a12_zaehler: Zähler erst ab 50 Zeichen, Enter ohne Formular', () => {
    starte();
    const zaehler = document.querySelector('.projekt-zaehler');
    tippe('a'.repeat(49));
    expect(zaehler.textContent).toBe('');
    tippe('a'.repeat(50));
    expect(zaehler.textContent).toBe('50 / 60');
    tippe('a'.repeat(60));
    expect(zaehler.textContent).toBe('60 / 60');
    expect($('projekt-eingabe').form).toBeNull();
    expect($('projekt-eingabe').getAttribute('aria-describedby')).toBeTruthy();
  });

  // DESIGN.md §23.2.3: Am Desktop ist das Schriftfeld unten im Eigenschaften-Panel angedockt, nicht mehr in der Bühne.
  it('test_a8_layout: Desktop im Panel angedockt, am Handy in der Bedienleiste, nie in der Bühne', () => {
    matchMediaAttrappe((q) => q.includes('min-width'));
    starte();
    expect($('ansicht').parentElement.contains($('schriftfeld'))).toBe(false);
    expect(document.querySelector('.bedienleiste').contains($('schriftfeld'))).toBe(true);
    expect(document.querySelector('.app').dataset.layout).toBe('desktop');

    document.body.replaceChildren();
    matchMediaAttrappe(() => false);
    starte();
    expect(document.querySelector('.app').dataset.layout).toBe('handy');
    expect($('ansicht').parentElement.contains($('schriftfeld'))).toBe(false);
    expect(mitKennung('schriftfeld')).toHaveLength(1);
  });

  it('test_ae9_m8_fassung: Handy-Fassung unter 900 px, wechselt bei Größenänderung', () => {
    const vorher = window.innerWidth;
    try {
      window.innerWidth = 390;
      starte(fakeFabrik({ wirft: true }));
      expect($('ersatzflaeche').textContent).toContain('Wände im Grundriss unten setzen');
      window.innerWidth = 1280;
      window.dispatchEvent(new Event('resize'));
      expect($('ersatzflaeche').textContent).toContain('Wände im Grundriss rechts setzen');
    } finally {
      window.innerWidth = vorher;
    }
  });

  it('test_a5_ansichts_knoepfe: zurücksetzen, Draufsicht, Bedienhinweis verschwindet nach Kamerabewegung', () => {
    const { ansicht } = starte();
    nachLabel('Ansicht zurücksetzen')[0].click();
    expect(ansicht.kameraZuruecksetzen).toHaveBeenCalledTimes(1);
    nachLabel('Draufsicht')[0].click();
    expect(ansicht.draufsicht).toHaveBeenCalledTimes(1);
    const bedienhinweis = document.querySelector('.bedienhinweis');
    expect(bedienhinweis.textContent).toBe('Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen');
    expect(bedienhinweis.hidden).toBe(false);
    ansicht.rueckrufe.kamera();
    expect(bedienhinweis.hidden).toBe(true);

    document.body.replaceChildren();
    matchMediaAttrappe((q) => q.includes('pointer: coarse'));
    starte();
    expect(document.querySelector('.bedienhinweis').textContent)
      .toBe('1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand');
  });

  it('test_a13_ansagen: Bildschirmleser-Ansagen nach jeder Aktion', () => {
    starte();
    const ansage = document.querySelector('.ansage');
    expect(ansage.getAttribute('aria-live')).toBe('polite');
    $('kante-vorne-0').click();
    expect(ansage.textContent).toBe('Vorne 1: Wand gesetzt. 1 von 6 Wänden.');
    $('kante-vorne-0').click();
    expect(ansage.textContent).toBe('Vorne 1: Wand entfernt. 0 von 6 Wänden.');
    $('kante-vorne-0').click();
    $('alle-waende-knopf').click();
    expect(ansage.textContent).toBe('5 Wände gesetzt. Alle 6 Kanten haben eine Wand.');
    $('dach-knopf').click();
    expect(ansage.textContent).toBe('Flachdach aufgesetzt.');
    $('dach-knopf').click();
    expect(ansage.textContent).toBe('Flachdach abgenommen.');
    $('raster-x-plus').click();
    expect(ansage.textContent).toBe(`Platte jetzt 3${S}×${S}1 Wandlängen, 18,174${S}×${S}6,058${S}m.`);
  });

  it('test_a7_meldung_dauer: Erfolg/Warnung 6 s, M11 4 s, Fehler bleibt, Schließen-Knopf', () => {
    vi.useFakeTimers();
    try {
      const { ansicht } = starte();
      ansicht.rueckrufe.mehrdeutig();
      vi.advanceTimersByTime(3999);
      expect($('meldung')).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect($('meldung')).toBeNull();

      $('alle-waende-knopf').click();
      $('dach-knopf').click();
      $('raster-x-plus').click();
      expect($('meldung').dataset.nr).toBe('M3');
      vi.advanceTimersByTime(5999);
      expect($('meldung')).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect($('meldung')).toBeNull();

      ansicht.rueckrufe.kante('vorne-9');
      vi.advanceTimersByTime(60000);
      expect($('meldung').dataset.nr).toBe('M13');
      $('meldung').querySelector('[aria-label="Meldung schließen"]').click();
      expect($('meldung')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('test_ae13_tokens_css: Tokens als CSS-Variablen am Wurzelelement, kein erzeugtes style-Element', () => {
    starte();
    const stil = document.documentElement.style;
    expect(stil.getPropertyValue('--farbe-akzent')).toBe('#B8430B');
    expect(stil.getPropertyValue('--masse-bedienleisteBreite_px')).toBe('368px');
    expect(stil.getPropertyValue('--abstand-m')).toBe('16px');
    expect(document.querySelector('style')).toBeNull();
  });

  it('test_ae9_bereit_spaet: späte bereit einer verlorenen oder alten Ansicht gibt den Export nicht frei', async () => {
    const freigaben = [];
    const fabrik = fakeFabrik();
    const fabrikMitBereit = vi.fn((container) => {
      const ansicht = fabrik(container);
      ansicht.bereit = new Promise((r) => { freigaben.push(r); });
      return ansicht;
    });
    fabrikMitBereit.ansichten = fabrik.ansichten;
    starte(fabrikMitBereit);
    fabrik.ansichten[0].rueckrufe.verloren();
    freigaben[0]();
    await warte();
    expect($('ersatzflaeche').dataset.art).toBe('verloren');
    expect($('png-knopf').disabled).toBe(true);
    expect(ladePdfModulVor).not.toHaveBeenCalled();

    $('ansicht-neustart').click();
    expect($('ersatzflaeche').dataset.art).toBe('laden');
    fabrik.ansichten[0].rueckrufe.verloren();
    await warte();
    expect($('ersatzflaeche').dataset.art).toBe('laden');
    freigaben[1]();
    await warte();
    expect($('ersatzflaeche')).toBeNull();
    expect($('png-knopf').disabled).toBe(false);
  });

  it('test_ae9_fehler_geloggt: Export- und Logikfehler landen in console.error', async () => {
    const spion = vi.spyOn(console, 'error');
    try {
      const { ansicht } = starte();
      ansicht.bildAufnehmen.mockImplementation(() => { throw new Error('Kontext weg'); });
      await warte();
      $('png-knopf').click();
      await warte();
      ansicht.rueckrufe.kante('vorne-7');
      expect(spion).toHaveBeenCalledTimes(2);
    } finally {
      spion.mockRestore();
    }
  });
});
