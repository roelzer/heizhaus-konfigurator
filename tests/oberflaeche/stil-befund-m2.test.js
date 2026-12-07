// Gestaltung nach der Treue-Prüfung (DESIGN.md §10, design/vorgabe.md §6, tokens.json): jsdom rechnet
// kein Layout; geprüft wird darum der Text von stil.css – welche Regel welche Token-Variable benutzt –
// und dass jede benutzte Variable aus tokens.json kommt.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokenVariablen } from '../../src/oberflaeche/tokens-css.js';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(WURZEL, 'src', 'oberflaeche', 'stil.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Alle Deklarationsblöcke, deren Selektorliste genau `selektor` enthält (auch innerhalb von @media). */
function bloecke(selektor) {
  const aus = [];
  const muster = /([^{}]+)\{([^{}]*)\}/g;
  let treffer = muster.exec(CSS);
  while (treffer !== null) {
    const selektoren = treffer[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (selektoren.includes(selektor)) aus.push(treffer[2]);
    treffer = muster.exec(CSS);
  }
  return aus;
}

function deklaration(selektor, eigenschaft) {
  const werte = [];
  for (const block of bloecke(selektor)) {
    for (const teil of block.split(';')) {
      const [name, ...rest] = teil.split(':');
      if (name.trim() === eigenschaft) werte.push(rest.join(':').trim());
    }
  }
  return werte.at(-1);
}

describe('Variablen und Linien (T13)', () => {
  // Rot, solange stil.css Variablen benutzt, die tokens-css.js nicht setzt (z. B. alte Ersatznamen).
  it('test_a8_css_variablen_aus_tokens: jede var(--…) in stil.css wird aus tokens.json gesetzt', () => {
    const gesetzt = new Set(tokenVariablen().map(([name]) => name));
    const benutzt = new Set([...CSS.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
    expect([...benutzt].filter((name) => !gesetzt.has(name))).toEqual([]);
    expect([...gesetzt].filter((name) => /undefined/.test(name))).toEqual([]);
    expect(tokenVariablen().filter(([, wert]) => /undefined|NaN/.test(wert))).toEqual([]);
  });

  it('test_a8_linien_aus_tokens: keine Linienbreite über radius.klein, keine feste Pixelzahl bei Linien', () => {
    // Ecken (border-radius) dürfen radius.klein benutzen, Linienbreiten nicht.
    expect(CSS).not.toMatch(/(border(?!-radius)|outline)[\w-]*\s*:[^;]*var\(--radius-klein\)/);
    expect(CSS).not.toMatch(/(border(?!-radius)|outline)[\w-]*\s*:[^;]*\b\d+(\.\d+)?px/);
    expect(deklaration('.symbol', 'stroke-width')).toBe('var(--masse-symbolStrich_px)');
    expect(deklaration('.schema-kante', 'border')).toBe('var(--masse-linieStark_px) dashed var(--farbe-akzent)');
  });

  it('test_a8_anordnung_aus_tokens: Szenenhöhe Handy, Eingabeschrift Handy, Leiste niedriger Fenster', () => {
    const variablen = new Map(tokenVariablen());
    expect(variablen.get('--szene-hoehe-handy')).toBe('clamp(300px, 52svh, 480px)');
    expect(variablen.get('--schrift-eingabeHandy-px')).toBe('16px');
    expect(deklaration('.app[data-layout="handy"] .projekt-eingabe', 'font-size')).toBe('var(--schrift-eingabeHandy-px)');
    expect(deklaration('.app[data-layout="niedrig"]', 'grid-template-columns')).toBe('1fr var(--masse-niedrigBedienleisteBreite_px)');
  });
});

describe('Meldung (T2)', () => {
  // Rot, solange die Meldung unten mittig über dem Schriftfeld liegt.
  it('test_a8_meldung_lage: Desktop oben links, höchstens meldungBreiteMax_px; Handy volle Breite unten', () => {
    expect(deklaration('.meldungsplatz', 'top')).toBe('var(--abstand-m)');
    expect(deklaration('.meldungsplatz', 'left')).toBe('var(--abstand-m)');
    expect(deklaration('.meldungsplatz', 'max-width')).toBe('min(var(--masse-meldungBreiteMax_px), calc(100% - 2 * var(--abstand-m)))');
    expect(deklaration('.meldungsplatz', 'transform')).toBeUndefined();
    const handy = '.app[data-layout="handy"] .meldungsplatz';
    expect(deklaration(handy, 'top')).toBe('auto');
    expect(deklaration(handy, 'bottom')).toBe('var(--abstand-m)');
    expect(deklaration(handy, 'right')).toBe('var(--abstand-m)');
    expect(deklaration(handy, 'max-width')).toBe('none');
  });
});

describe('Ersatzfläche (T3)', () => {
  it('test_a8_ersatzflaeche_desktop: Text oben links (32 px | 96 px), Warndreieck in der Fehlerfarbe', () => {
    const desktop = '.app[data-layout="desktop"] .ersatzflaeche';
    expect(deklaration(desktop, 'justify-content')).toBe('flex-start');
    expect(deklaration(desktop, 'align-items')).toBe('flex-start');
    expect(deklaration(desktop, 'padding')).toBe('calc(2 * var(--abstand-xxl)) var(--abstand-xl)');
    expect(deklaration(desktop, 'text-align')).toBe('left');
    expect(deklaration('.ersatzflaeche .symbol', 'color')).toBe('var(--farbe-fehler)');
    expect(deklaration('.ersatzflaeche p', 'max-width')).toBe('44ch');
  });
});

describe('Schriftfeld (T5, T6, T7)', () => {
  it('test_a6_schriftfeld_breite: Desktop schriftfeldBildschirmBreite_px, in der Bedienleiste volle Breite', () => {
    expect(deklaration('.app[data-layout="desktop"] .buehne > .schriftfeld', 'width')).toBe('var(--masse-schriftfeldBildschirmBreite_px)');
    expect(deklaration('.bedienleiste > .schriftfeld', 'width')).toBe('100%');
    expect(deklaration('.bedienleiste > .schriftfeld', 'min-width')).toBe('0');
    expect(deklaration('.bedienleiste > .schriftfeld', 'max-width')).toBe('100%');
  });

  it('test_a6_schriftfeld_kopf: Metazeile bleibt Tabellenzelle über die ganze Breite, Kennung rechts', () => {
    expect(deklaration('.schriftfeld-meta', 'display')).toBeUndefined();
    expect(deklaration('.schriftfeld-meta', 'border-bottom')).toBe('var(--masse-linieStark_px) solid var(--farbe-text)');
    expect(deklaration('.schriftfeld-meta-zeile', 'display')).toBe('flex');
    expect(deklaration('.schriftfeld-kennung', 'margin-left')).toBe('auto');
    expect(deklaration('.schriftfeld-kennung', 'text-align')).toBe('right');
  });
});

describe('Fokusring im Grundriss (T8)', () => {
  // Rot, solange der Schema-Behälter den Ring abschneidet (kein Innenabstand für Ring + Abstand).
  it('test_a13_fokusring_vollstaendig: Schema-Behälter mit Innenabstand fokusRing + fokusAbstand', () => {
    expect(deklaration('.schema', 'padding')).toBe('calc(var(--masse-fokusRing_px) + var(--masse-fokusAbstand_px))');
  });
});
