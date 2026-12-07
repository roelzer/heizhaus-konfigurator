// @vitest-environment jsdom
// Zusammenspiel (Bauplan P6): echte Oberfläche (starteApp) mit echter Logik und der echten
// Szenen-Erzeugung. Nur der WebGL-Renderer fehlt: Die Fabrik merkt sich die Szenen-Gruppe, die
// baueSzenenInhalt aus der jeweils gezeigten Konfiguration baut.
import { describe, it, expect, beforeEach } from 'vitest';
import { starteApp } from '../../src/oberflaeche/app.js';
import { baueSzenenInhalt } from '../../src/ansicht3d/szene.js';
import { setzeMatchMedia } from './hilfen.js';

const S = ' ';

/** Fabrik, deren Ansicht bei jedem `zeige` die echte Szene baut; `fabrik.anzahl` zählt in der letzten. */
function szenenFabrik() {
  let gruppe = null;
  const fabrik = () => ({
    bereit: Promise.resolve(),
    zeige(konfig) { gruppe = baueSzenenInhalt(konfig, { beschriftung: false }); },
    beiKantenKlick() {},
    beiMehrdeutig() {},
    beiVerloren() {},
    beiKameraBewegung() {},
    beiVorschau() {},
    zeigeFokus() {},
    kameraZuruecksetzen() {},
    draufsicht() {},
    bildAufnehmen() { throw new Error('im Ablauf-Test nicht gebraucht'); },
    entsorge() {},
  });
  fabrik.anzahl = (name) => gruppe.children.filter((kind) => kind.name === name).length;
  fabrik.ids = (name) => gruppe.children.filter((kind) => kind.name === name).map((kind) => kind.userData.kantenId);
  return fabrik;
}

const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
const $ = (name) => mitKennung(name)[0] ?? null;
const wertVon = (schluessel) => $(`zeile-${schluessel}`).querySelector('td').textContent;

function starte(fabrik) {
  document.body.replaceChildren();
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  return starteApp(wurzel, fabrik);
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  setzeMatchMedia();
});

describe('Ablauf von der Bodenplatte bis zum Dach', () => {
  it('test_ablauf_gesamt: Klicks in der Oberfläche ändern Szene, Zähler und Adresse gemeinsam', () => {
    const fabrik = szenenFabrik();
    const app = starte(fabrik);

    // 1. Start 2 × 1: sechs freie Abschnitte, keine Wand
    expect(fabrik.anzahl('markierung')).toBe(6);
    expect(fabrik.anzahl('wand')).toBe(0);

    // 2. Ein Klick im Grundriss setzt genau diese Wand
    $('kante-vorne-0').click();
    expect(fabrik.ids('wand')).toEqual(['vorne-0']);
    expect(fabrik.anzahl('markierung')).toBe(5);

    // 3. Alle Wände setzen
    $('alle-waende-knopf').click();
    expect(fabrik.anzahl('wand')).toBe(6);
    expect(fabrik.anzahl('markierung')).toBe(0);
    expect(fabrik.anzahl('dach')).toBe(0);

    // 4. Dach aufsetzen
    $('dach-knopf').click();
    expect(fabrik.anzahl('dach')).toBe(1);
    expect(app.holeKonfiguration().dach).toBe(true);

    // 5. Dach wieder abnehmen: Wände bleiben
    expect($('dach-knopf').textContent).toBe('Flachdach abnehmen');
    $('dach-knopf').click();
    expect(fabrik.anzahl('dach')).toBe(0);
    expect(fabrik.anzahl('wand')).toBe(6);

    // 6. Länge + : 3 × 1, die sechs Wände bleiben, die neuen Abschnitte sind frei
    $('raster-x-plus').click();
    expect(wertVon('plattenmass')).toBe(`18,174${S}×${S}6,058${S}m`);
    expect(window.location.hash).toBe('#v=1&r=3x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=0');
    expect(fabrik.anzahl('wand')).toBe(6);
    expect(fabrik.anzahl('markierung')).toBe(2);
  });

  it('test_ablauf_neustart: dieselbe Adresse ergibt nach einem Neustart denselben Stand', () => {
    const erste = szenenFabrik();
    const app = starte(erste);
    $('alle-waende-knopf').click();
    $('dach-knopf').click();
    $('dach-knopf').click();
    $('raster-z-plus').click();
    const adresse = window.location.hash;
    const stand = app.holeKonfiguration();
    expect(adresse).toBe('#v=1&r=2x2&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=0');

    const zweite = szenenFabrik();
    const neu = starte(zweite);
    expect(window.location.hash).toBe(adresse);
    expect(neu.holeKonfiguration()).toEqual(stand);
    expect(zweite.ids('wand')).toEqual(erste.ids('wand'));
    expect(zweite.anzahl('markierung')).toBe(erste.anzahl('markierung'));
    expect(wertVon('plattenmass')).toBe(`12,116${S}×${S}12,116${S}m`);
    expect(wertVon('waende')).toBe('6 / 8');
  });

  it('test_ablauf_neustart_mit_dach: eine Adresse mit Dach stellt Wände und Dach wieder her', () => {
    history.replaceState(null, '', '#v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=1');
    const fabrik = szenenFabrik();
    const app = starte(fabrik);
    expect(app.holeKonfiguration().dach).toBe(true);
    expect(fabrik.anzahl('wand')).toBe(4);
    expect(fabrik.anzahl('dach')).toBe(1);
    expect(wertVon('flachdach')).toBe('ja');
  });

  it('test_ae4_verkleinern_zusammenspiel: 2 × 1 voll mit Dach auf 1 × 1 verkleinern', () => {
    // Prüf-Schwerpunkt 1: die richtigen Wände entfallen, das Dach verschwindet, die Meldung nennt die Anzahl.
    const fabrik = szenenFabrik();
    const app = starte(fabrik);
    $('alle-waende-knopf').click();
    $('dach-knopf').click();
    expect(fabrik.anzahl('dach')).toBe(1);

    $('raster-x-minus').click();

    expect(app.holeKonfiguration().waende).toEqual(['hinten-0', 'rechts-0', 'vorne-0', 'links-0']);
    expect(app.holeKonfiguration().dach).toBe(false);
    expect(fabrik.ids('wand')).toEqual(['hinten-0', 'rechts-0', 'vorne-0', 'links-0']);
    expect(fabrik.anzahl('dach')).toBe(0);
    expect($('meldung').dataset.nr).toBe('M4b');
    expect($('meldung').textContent).toContain('2 Wände und das Flachdach wurden entfernt.');
    expect(window.location.hash).toBe('#v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=0');
  });
});
