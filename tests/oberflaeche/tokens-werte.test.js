// @vitest-environment jsdom
// Feste Werte aus design/tokens.json statt im Code (DESIGN.md §10 T13). Die Tokens sind hier bewusst
// verändert: Stünde ein Wert fest im Code, bliebe er beim alten Wert und der Test fiele auf.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../design/tokens.json', async (importOriginal) => {
  const echt = (await importOriginal()).default;
  const t = structuredClone(echt);
  t.bewegung.meldungDauer_ms = 5000;
  t.bewegung.meldungDauerKurz_ms = 3000;
  t.bewegung.hervorhebung_ms = 1500;
  t.masse.niedrigFensterHoehe_px = 520;
  t.masse.szeneHoeheHandyMin_px = 310;
  t.masse.szeneHoeheHandy_svh = 50;
  t.masse.szeneHoeheHandyMax_px = 470;
  t.schrift.groesse.eingabeHandy.px = 17;
  return { default: t };
});

const { erzeugeMeldungsplatz } = await import('../../src/oberflaeche/meldung.js');
const { erzeugeSchriftfeld } = await import('../../src/oberflaeche/schriftfeld-dom.js');
const { tokenVariablen } = await import('../../src/oberflaeche/tokens-css.js');
const { starteApp } = await import('../../src/oberflaeche/app.js');
const { erzeugeKonfiguration, schalteWand } = await import('../../src/logik/konfiguration.js');

beforeEach(() => {
  vi.useFakeTimers();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Dauern aus tokens.bewegung', () => {
  // Rot, solange meldung.js 6000/4000 ms fest eingebaut hat.
  it('test_a13_meldung_dauer_tokens: Erfolg verschwindet nach meldungDauer_ms, M11 nach meldungDauerKurz_ms', () => {
    const platz = erzeugeMeldungsplatz();
    document.body.append(platz.element);
    platz.zeige({ nr: 'M5', art: 'erfolg', text: 'gespeichert' });
    vi.advanceTimersByTime(4999);
    expect(platz.element.children).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(platz.element.children).toHaveLength(0);

    platz.zeige({ nr: 'M11', art: 'warnung', text: 'mehrdeutig' });
    vi.advanceTimersByTime(2999);
    expect(platz.element.children).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(platz.element.children).toHaveLength(0);
  });

  // Rot, solange schriftfeld-dom.js 1000 ms fest eingebaut hat.
  it('test_a13_hervorhebung_tokens: geänderte Zeile bleibt hervorhebung_ms hervorgehoben', () => {
    const feld = erzeugeSchriftfeld();
    const datum = new Date(2026, 11, 2);
    feld.zeige(erzeugeKonfiguration(2, 1), '', datum);
    feld.zeige(schalteWand(erzeugeKonfiguration(2, 1), 'vorne-0'), '', datum);
    const zeile = [...feld.element.querySelectorAll('[data-test]')].find((el) => el.dataset.test === 'zeile-waende');
    expect(zeile.classList.contains('hervorgehoben')).toBe(true);
    vi.advanceTimersByTime(1499);
    expect(zeile.classList.contains('hervorgehoben')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(zeile.classList.contains('hervorgehoben')).toBe(false);
  });
});

describe('Anordnung aus tokens.masse und tokens.schrift', () => {
  it('test_a8_css_anordnung_tokens: Szenenhöhe Handy und Eingabeschrift folgen den Tokens', () => {
    const variablen = new Map(tokenVariablen());
    expect(variablen.get('--szene-hoehe-handy')).toBe('clamp(310px, 50svh, 470px)');
    expect(variablen.get('--schrift-eingabeHandy-px')).toBe('17px');
  });

  // Rot, solange app.js die Grenze für niedrige Fenster (500 px) fest eingebaut hat.
  it('test_a8_niedrig_tokens: niedriges Fenster ab niedrigFensterHoehe_px (Abfrage max-height 519 px)', () => {
    const abfragen = [];
    window.matchMedia = (query) => {
      abfragen.push(query);
      return {
        matches: query === '(max-height: 519px)', media: query, addEventListener() {}, removeEventListener() {},
      };
    };
    const wurzel = document.createElement('div');
    document.body.append(wurzel);
    starteApp(wurzel, () => { throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.'); });
    expect(abfragen).toContain('(max-height: 519px)');
    expect(wurzel.querySelector('.app').dataset.layout).toBe('niedrig');
  });
});
