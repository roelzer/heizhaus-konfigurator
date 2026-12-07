// @vitest-environment jsdom
// Geräte löschen mit × an jeder Zeile (docs/DESIGN.md §21): Struktur ohne Knopf im Option, Rückruf mit Index,
// Fokusregeln, Auswahl bleibt beim Löschen eines anderen Geräts, „Entfernen“ als richtiger Knopf.
// Erwartete Werte stehen von Hand da; U+202F steht als  .
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { starteApp } = await import('../../src/oberflaeche/app.js');
const { erzeugeHeiztechnik } = await import('../../src/oberflaeche/heiztechnik-dom.js');
const { TEXT, entfernenName } = await import('../../src/oberflaeche/oberflaechen-texte.js');
const konf = await import('../../src/logik/konfiguration.js');
const { schreibeKonfiguration } = await import('../../src/logik/adresse.js');
// Übergang Auftrag 3 (AE-42): Kesselname aus dem Katalog („RHK-AK 30 P“ heute, „Heizkessel 30 kW“ nach A3-T1).
const { eintrag } = await import('../../src/katalog/katalog.js');

const { erzeugeKonfiguration, setzeLagen, fuegeGeraetEin, geraeteListe } = konf;

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(WURZEL, 'src', 'oberflaeche', 'stil.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
const $ = (name) => mitKennung(name)[0] ?? null;
const alle = (praefix) => [...document.querySelectorAll(`[data-test^="${praefix}"]`)];
const taste = (ziel, key) => ziel.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

/** Alle Deklarationsblöcke, deren Selektorliste genau `selektor` enthält. */
function deklaration(selektor, eigenschaft) {
  const werte = [];
  const muster = /([^{}]+)\{([^{}]*)\}/g;
  for (let t = muster.exec(CSS); t !== null; t = muster.exec(CSS)) {
    if (!t[1].split(',').map((s) => s.trim().replace(/\s+/g, ' ')).includes(selektor)) continue;
    for (const teil of t[2].split(';')) {
      const [name, ...rest] = teil.split(':');
      if (name.trim() === eigenschaft) werte.push(rest.join(':').trim());
    }
  }
  return werte.at(-1);
}

/** Haus mit Geräten an festen, kollisionsfreien Stellen (Aschebehälter 40 l, x_dm als Kennzeichen). */
function haus(xs) {
  let k = setzeLagen(erzeugeKonfiguration(4, 2), 1);
  for (const x_dm of xs) {
    const e = fuegeGeraetEin(k, { modell: 'at40', x_dm, z_dm: 0, drehung: 0 }, geraeteListe(k).length);
    if (!e.ok) throw new Error(`Testaufbau: Gerät bei ${x_dm} nicht einsetzbar (${e.grund})`);
    k = e.konfig;
  }
  return k;
}

beforeEach(() => { document.body.replaceChildren(); });

// ---------------------------------------------------------------------------------------------
describe('Heiztechnik-Abschnitt für sich (DESIGN.md §21.1–§21.3, §21.5)', () => {
  function baue() {
    const rueckrufe = {
      beiEinsetzen: vi.fn(), beiAuswahl: vi.fn(), beiSchieben: vi.fn(), beiDrehen: vi.fn(), beiSpiegeln: vi.fn(),
      beiEntfernen: vi.fn(), beiAktion: vi.fn(), beiWartung: vi.fn(), beiZuSpeichern: vi.fn(),
    };
    const abschnitt = erzeugeHeiztechnik('test', rueckrufe);
    document.body.append(abschnitt.element);
    return { abschnitt, rueckrufe };
  }
  const zeige = (abschnitt, k, ausgewaehlt = null) => abschnitt.zeige(k, { ausgewaehlt, wartungZeigen: true });

  // Rot, solange die Liste nicht in einer Tabelle neben einer Kreuzspalte steht.
  it('test_s5_struktur: Tabelle mit listbox und Kreuzgruppe nebeneinander, Reihenfolge Liste, Kreuze, Werkzeuge', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0, 100]));
    const tabelle = document.querySelector('.geraete-tabelle');
    expect(tabelle).not.toBeNull();
    expect(tabelle.hasAttribute('role')).toBe(false);
    expect([...tabelle.children]).toEqual([$('geraete-liste'), $('geraete-kreuze')]);
    expect(tabelle.style.gridTemplateRows).toBe('repeat(3, auto)');
    expect($('geraete-liste').getAttribute('role')).toBe('listbox');
    expect($('geraete-kreuze').getAttribute('role')).toBe('group');
    expect($('geraete-kreuze').getAttribute('aria-label')).toBe('Geräte entfernen');
    const folgt = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(folgt($('geraete-liste'), $('geraete-kreuze'))).toBe(true);
    expect(folgt($('geraete-kreuze'), $('geraet-drehen'))).toBe(true);
  });

  // Rot, wenn ein Knopf in einem Option steckt oder ein Fremdkind im listbox steht.
  it('test_s5_aria_gueltig: kein Knopf im Option, im listbox nur Optionen, je Zeile ein Knopf in der Kreuzgruppe', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0, 100]), 1);
    expect(document.querySelectorAll('[role="option"] button')).toHaveLength(0);
    expect([...$('geraete-liste').children].map((el) => el.getAttribute('role'))).toEqual(['option', 'option', 'option']);
    expect([...$('geraete-kreuze').children].map((el) => el.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
    expect(alle('geraet-entfernen-').map((el) => el.dataset.test)).toEqual(['geraet-entfernen-0', 'geraet-entfernen-1', 'geraet-entfernen-2']);
    expect($('geraet-entfernen-0').type).toBe('button');
  });

  it('test_s5_kreuz_namen: aria-label und Tooltip „{Typ} entfernen“, Symbol ist ein verborgenes SVG ohne Text', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0]));
    const kreuz = $('geraet-entfernen-1');
    expect(kreuz.getAttribute('aria-label')).toBe('Aschebehälter 40 l entfernen');
    expect(kreuz.title).toBe('Aschebehälter 40 l entfernen');
    expect(kreuz.textContent).toBe('');
    const svg = kreuz.querySelector('svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(entfernenName('HSK-RA 30 P')).toBe('HSK-RA 30 P entfernen');
  });

  // Rot, solange der Klick auf × über die Zeile läuft (Auswahl) oder keinen Index meldet.
  it('test_s5_kreuz_klick: meldet den Index der Zeile und wählt nichts aus', () => {
    const { abschnitt, rueckrufe } = baue();
    zeige(abschnitt, haus([-100, 0, 100]), 0);
    $('geraet-entfernen-2').click();
    expect(rueckrufe.beiEntfernen).toHaveBeenCalledTimes(1);
    expect(rueckrufe.beiEntfernen).toHaveBeenCalledWith(2);
    expect(rueckrufe.beiAuswahl).not.toHaveBeenCalled();
    expect($('geraetezeile-2').getAttribute('aria-selected')).toBe('false');
  });

  it('test_s5_kreuz_gewaehlt: nur das Kreuz der ausgewählten Zeile trägt data-gewaehlt="ja"', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0, 100]), 1);
    expect(alle('geraet-entfernen-').map((el) => el.dataset.gewaehlt)).toEqual(['nein', 'ja', 'nein']);
    zeige(abschnitt, haus([-100, 0, 100]), null);
    expect(alle('geraet-entfernen-').map((el) => el.dataset.gewaehlt)).toEqual(['nein', 'nein', 'nein']);
  });

  it('test_s5_kreuze_folgen_der_liste: weniger Geräte → weniger Kreuze, leer → Tabelle und Kreuze verborgen', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0, 100]));
    zeige(abschnitt, haus([-100]));
    expect(alle('geraet-entfernen-')).toHaveLength(1);
    zeige(abschnitt, haus([]));
    expect(document.querySelector('.geraete-tabelle').hidden).toBe(true);
    expect($('geraete-kreuze').hidden).toBe(true);
    expect(alle('geraet-entfernen-')).toHaveLength(0);
    zeige(abschnitt, haus([0]));
    expect(document.querySelector('.geraete-tabelle').hidden).toBe(false);
    expect($('geraete-kreuze').hidden).toBe(false);
  });

  it('test_s5_fokus_methode: fokusiereKreuz(i) setzt den Fokus auf das Kreuz der Zeile i', () => {
    const { abschnitt } = baue();
    zeige(abschnitt, haus([-100, 0, 100]));
    abschnitt.fokusiereKreuz(1);
    expect(document.activeElement).toBe($('geraet-entfernen-1'));
  });

  it('test_s5_kreuz_ohne_tastenkuerzel: Entf auf dem Kreuz löst kein „Auswahl entfernen“ aus, Entf in der Liste schon', () => {
    const { abschnitt, rueckrufe } = baue();
    zeige(abschnitt, haus([-100, 0]), 0);
    taste($('geraet-entfernen-1'), 'Delete');
    expect(rueckrufe.beiEntfernen).not.toHaveBeenCalled();
    taste($('geraetezeile-0'), 'Delete');
    expect(rueckrufe.beiEntfernen).toHaveBeenCalledTimes(1);
  });

  // Rot, solange der Werkzeugknopf `still` ist oder unter den anderen steht.
  it('test_s5_werkzeugknopf: sekundärer Gefahr-Knopf in einer Reihe, Reihenfolge Drehen, Spiegeln, Entfernen', () => {
    const { abschnitt, rueckrufe } = baue();
    let k = setzeLagen(erzeugeKonfiguration(4, 2), 1);
    k = fuegeGeraetEin(k, { modell: 'ak30', x_dm: -100, z_dm: 0, drehung: 0 }, 0).konfig;
    k = fuegeGeraetEin(k, { modell: 'at40', x_dm: 100, z_dm: 0, drehung: 0 }, 1).konfig;
    zeige(abschnitt, k, 0);
    const knopf = $('geraet-entfernen');
    expect([...knopf.classList].sort()).toEqual(['gefahr', 'knopf', 'sekundaer']);
    expect(knopf.textContent).toBe('Entfernen');
    expect(knopf.getAttribute('aria-label')).toBe(`${eintrag('ak30').bezeichnung} entfernen`);
    expect([...knopf.parentElement.children].map((el) => el.dataset.test)).toEqual(['geraet-drehen', 'geraet-spiegeln', 'geraet-entfernen']);
    knopf.click();
    expect(rueckrufe.beiEntfernen).toHaveBeenLastCalledWith();

    zeige(abschnitt, k, 1);
    expect($('geraet-entfernen').getAttribute('aria-label')).toBe('Aschebehälter 40 l entfernen');
    expect([...$('geraet-entfernen').parentElement.children].map((el) => el.dataset.test)).toEqual(['geraet-drehen', 'geraet-entfernen']);
  });
});

// ---------------------------------------------------------------------------------------------
describe('Gestaltung nur über Tokens (DESIGN.md §21.1, §21.2, §21.5)', () => {
  it('test_s5_css_tabelle: Raster mit zwei Spalten, Rahmen auf der Tabelle statt auf der Liste, Zeilen über subgrid', () => {
    expect(deklaration('.geraete-tabelle', 'display')).toBe('grid');
    expect(deklaration('.geraete-tabelle', 'grid-template-columns')).toBe('1fr var(--masse-klickflaecheMin_px)');
    expect(deklaration('.geraete-tabelle', 'border')).toBe('var(--masse-linieDuenn_px) solid var(--farbe-linie)');
    expect(deklaration('.geraete-liste', 'border')).toBeUndefined();
    expect(deklaration('.geraete-liste', 'grid-row')).toBe('1 / -1');
    expect(deklaration('.geraete-kreuze', 'grid-row')).toBe('1 / -1');
    expect(deklaration('.geraete-liste', 'grid-template-rows')).toBe('subgrid');
    expect(deklaration('.geraete-kreuze', 'grid-template-rows')).toBe('subgrid');
    expect(deklaration('.app[data-layout="handy"] .geraete-tabelle', 'grid-template-columns')).toBe('1fr var(--masse-knopfHoeheHandy_px)');
  });

  it('test_s5_css_kreuz: Ruhe, Hover und Fokus mit Tokenfarben, Symbolgröße aus entfernenKreuz_px', () => {
    expect(deklaration('.zeile-entfernen', 'color')).toBe('var(--farbe-textLeise)');
    expect(deklaration('.zeile-entfernen', 'border-left')).toBe('var(--masse-linieDuenn_px) solid var(--farbe-linie)');
    expect(deklaration('.zeile-entfernen[data-gewaehlt="ja"]', 'background')).toBe('var(--farbe-flaeche)');
    expect(deklaration('.zeile-entfernen:hover', 'color')).toBe('var(--farbe-fehler)');
    expect(deklaration('.zeile-entfernen:hover', 'background')).toBe('var(--farbe-fehlerHell)');
    expect(deklaration('.zeile-entfernen:focus-visible', 'background')).toBe('var(--farbe-fehlerHell)');
    // Das Kreuz füllt im 20er-Raster 10 von 20 Einheiten, die Box ist darum doppelt so groß wie die Kantenlänge.
    expect(deklaration('.zeile-entfernen .symbol', 'width')).toBe('calc(2 * var(--masse-entfernenKreuz_px))');
    expect(deklaration('.zeile-entfernen .symbol', 'height')).toBe('calc(2 * var(--masse-entfernenKreuz_px))');
  });

  it('test_s5_css_gefahrknopf: Grund flaeche, Text und Rand fehler, Hover fehlerHell', () => {
    expect(deklaration('.knopf.gefahr', 'color')).toBe('var(--farbe-fehler)');
    expect(deklaration('.knopf.gefahr', 'border-color')).toBe('var(--farbe-fehler)');
    expect(deklaration('.knopf.gefahr:hover', 'background')).toBe('var(--farbe-fehlerHell)');
  });
});

// ---------------------------------------------------------------------------------------------
// Die ganze App mit einer Ansicht-Attrappe.
function fakeFabrik() {
  const fabrik = vi.fn((container, optionen) => {
    const ansicht = {
      container,
      optionen,
      bereit: Promise.resolve(),
      zeige: vi.fn(),
      beiKantenKlick() {},
      beiMehrdeutig() {},
      beiVerloren() {},
      beiKameraBewegung() {},
      beiVorschau() {},
      zeigeFokus: vi.fn(),
      kameraZuruecksetzen: vi.fn(),
      draufsicht: vi.fn(),
      bildAufnehmen: vi.fn(),
      entsorge: vi.fn(),
    };
    fabrik.ansichten.push(ansicht);
    return ansicht;
  });
  fabrik.ansichten = [];
  return fabrik;
}

function starte(konfig) {
  window.matchMedia = vi.fn((query) => ({
    matches: false, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
  }));
  history.replaceState(null, '', `/#${schreibeKonfiguration(konfig)}`);
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  const fabrik = fakeFabrik();
  const app = starteApp(wurzel, fabrik);
  return { app, aufstellung: fabrik.ansichten[0].optionen.aufstellung };
}

const xs = (app) => geraeteListe(app.holeKonfiguration()).map((g) => g.x_dm);
const ausgewaehltAlle = () => alle('geraetezeile-').filter((el) => el.getAttribute('aria-selected') === 'true').map((el) => el.dataset.test);
const meldungNr = () => $('meldung')?.dataset.nr ?? null;
const ansage = () => document.querySelector('.ansage').textContent;

describe('× in der App (DESIGN.md §21.1, §21.4, §21.7)', () => {
  // Rot, solange × nur „das Ausgewählte“ entfernt oder die Zeile dabei auswählt.
  it('test_s5_kreuz_entfernt_richtiges_geraet: × der mittleren Zeile entfernt genau sie, ohne Auswahl, Ansage und M17', () => {
    const { app } = starte(haus([-100, 0, 100]));
    $('geraet-entfernen-1').click();
    expect(xs(app)).toEqual([-100, 100]);
    expect(ausgewaehltAlle()).toEqual([]);
    expect($('geraet-drehen').closest('[hidden]')).not.toBeNull();
    expect(meldungNr()).toBe('M17');
    expect($('meldung').textContent).toContain('Aschebehälter 40 l entfernt.');
    expect(ansage()).toBe('Aschebehälter 40 l entfernt.');
    expect(alle('geraetezeile-')).toHaveLength(2);
    expect(alle('geraet-entfernen-')).toHaveLength(2);
  });

  // Rot, wenn die Auswahl nach dem Löschen auf dem alten Index stehen bleibt (zeigt dann das falsche Gerät).
  it('test_s5_auswahl_bleibt_bei_anderem: Gerät 2 gewählt, Zeile 0 gelöscht → das Gerät mit x 100 ist als Zeile 1 gewählt', () => {
    const { app, aufstellung } = starte(haus([-100, 0, 100]));
    $('geraetezeile-2').click();
    expect(ausgewaehltAlle()).toEqual(['geraetezeile-2']);
    $('geraet-entfernen-0').click();
    expect(xs(app)).toEqual([0, 100]);
    expect(ausgewaehltAlle()).toEqual(['geraetezeile-1']);
    expect(aufstellung.zustand().ausgewaehlt).toBe(1);
    expect($('geraet-drehen').closest('[hidden]')).toBeNull();
    expect(ansage()).toBe('Aschebehälter 40 l entfernt.');
  });

  it('test_s5_auswahl_bleibt_davor: Gerät 0 gewählt, Zeile 2 gelöscht → Zeile 0 bleibt gewählt', () => {
    const { app } = starte(haus([-100, 0, 100]));
    $('geraetezeile-0').click();
    $('geraet-entfernen-2').click();
    expect(xs(app)).toEqual([-100, 0]);
    expect(ausgewaehltAlle()).toEqual(['geraetezeile-0']);
  });

  it('test_s5_auswahl_geloescht: das ausgewählte Gerät über × gelöscht → keine Auswahl, Werkzeuge weg', () => {
    const { app, aufstellung } = starte(haus([-100, 0, 100]));
    $('geraetezeile-1').click();
    $('geraet-entfernen-1').click();
    expect(xs(app)).toEqual([-100, 100]);
    expect(ausgewaehltAlle()).toEqual([]);
    expect(aufstellung.zustand().ausgewaehlt).toBeNull();
    expect($('geraet-drehen').closest('[hidden]')).not.toBeNull();
  });

  it('test_s5_kein_klick_auf_zeile: × ändert aria-selected nicht und sagt „ausgewählt“ nicht an', () => {
    starte(haus([-100, 0, 100]));
    $('geraetezeile-0').click();
    const vorher = alle('geraetezeile-').map((el) => el.getAttribute('aria-selected'));
    expect(vorher).toEqual(['true', 'false', 'false']);
    $('geraet-entfernen-2').click();
    expect(alle('geraetezeile-').map((el) => el.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    expect(ansage()).not.toContain('ausgewählt');
  });

  // Rot, solange der Fokus nach × auf <body> fällt.
  it('test_s5_fokus_mitte: × in Zeile 1 von 3 → Fokus auf × der neuen Zeile 1', () => {
    starte(haus([-100, 0, 100]));
    $('geraet-entfernen-1').click();
    expect(document.activeElement).toBe($('geraet-entfernen-1'));
  });

  it('test_s5_fokus_letzte_zeile: × in der letzten Zeile (2 von 3) → Fokus auf × von Zeile 1', () => {
    starte(haus([-100, 0, 100]));
    $('geraet-entfernen-2').click();
    expect(document.activeElement).toBe($('geraet-entfernen-1'));
  });

  it('test_s5_fokus_letzte_verbleibende: × des einzigen Geräts → Fokus auf „Gerät wählen“, Tabelle weg', () => {
    starte(haus([0]));
    $('geraet-entfernen-0').click();
    expect(document.activeElement).toBe($('geraet-auswahl'));
    expect(document.querySelector('.geraete-tabelle').hidden).toBe(true);
  });

  // Rot, solange Rückgängig nach × nichts zurückholt oder den Fokus verliert.
  it('test_s5_rueckgaengig_nach_kreuz: M17 mit „Rückgängig“ stellt das Gerät an seiner Stelle her, Fokus auf seiner Zeile', () => {
    const { app } = starte(haus([-100, 0, 100]));
    $('geraet-entfernen-1').click();
    expect(xs(app)).toEqual([-100, 100]);
    $('meldung-rueckgaengig').click();
    expect(xs(app)).toEqual([-100, 0, 100]);
    expect($('meldung')).toBeNull();
    expect(document.activeElement).toBe($('geraetezeile-1'));
  });
});

describe('„Entfernen“-Knopf und Entf: Fokus (DESIGN.md §21.4)', () => {
  it('test_s5_fokus_werkzeug_mitte: Entfernen bei Zeile 1 von 3 → Fokus auf Zeile 1 (nachrückend), nicht ausgewählt', () => {
    const { app } = starte(haus([-100, 0, 100]));
    $('geraetezeile-1').click();
    $('geraet-entfernen').click();
    expect(xs(app)).toEqual([-100, 100]);
    expect(document.activeElement).toBe($('geraetezeile-1'));
    expect(ausgewaehltAlle()).toEqual([]);
  });

  // Rot, solange nach dem Löschen der letzten Zeile der Fokus auf „Gerät wählen“ springt, obwohl noch Zeilen da sind.
  it('test_s5_fokus_werkzeug_letzte: Entf bei der letzten Zeile (2 von 3) → Fokus auf Zeile 1', () => {
    const { app } = starte(haus([-100, 0, 100]));
    $('geraetezeile-2').click();
    taste($('geraetezeile-2'), 'Delete');
    expect(xs(app)).toEqual([-100, 0]);
    expect(document.activeElement).toBe($('geraetezeile-1'));
  });

  it('test_s5_fokus_werkzeug_leer: Entfernen des einzigen Geräts → Fokus auf „Gerät wählen“', () => {
    starte(haus([0]));
    $('geraetezeile-0').click();
    $('geraet-entfernen').click();
    expect(document.activeElement).toBe($('geraet-auswahl'));
  });
});

describe('Texte', () => {
  it('test_s5_texte: Beschriftung der Kreuzgruppe', () => {
    expect(TEXT.geraeteEntfernen).toBe('Geräte entfernen');
  });
});
