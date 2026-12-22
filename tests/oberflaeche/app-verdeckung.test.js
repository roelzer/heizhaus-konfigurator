// @vitest-environment jsdom
// Oberfläche gibt der 3D-Ansicht die Verdeckung mit (ARCHITEKTUR §6, W-N1): erzeugeAnsicht(container,
// { verdeckung }) bei Start und Neustart; Wechsel der Anordnung → zusätzliches zeige().
import { describe, it, expect, vi, beforeEach } from 'vitest';
import tokens from '../../design/tokens.json';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { starteApp } = await import('../../src/oberflaeche/app.js');

const BREIT = `(min-width: ${tokens.masse.umbruchHandy_px}px)`;
const NIEDRIG = `(max-height: ${tokens.masse.niedrigFensterHoehe_px - 1}px)`;

/** Steuerbare matchMedia: `medien.setze(query, wert)` löst wie der Browser „change“ aus. */
function steuerbareMedien(start = {}) {
  const zustand = new Map(Object.entries(start));
  const hoerer = new Map();
  window.matchMedia = (query) => {
    const liste = {
      media: query,
      get matches() { return zustand.get(query) ?? false; },
      addEventListener(art, f) { if (art === 'change') hoerer.set(query, [...(hoerer.get(query) ?? []), f]); },
      removeEventListener() {},
    };
    return liste;
  };
  return {
    setze(query, wert) {
      zustand.set(query, wert);
      for (const f of hoerer.get(query) ?? []) f({ matches: wert, media: query });
    },
  };
}

function fabrik({ wirft = false } = {}) {
  const f = vi.fn((container, optionen) => {
    if (wirft) throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.');
    const ansicht = {
      optionen,
      rueckrufe: {},
      bereit: Promise.resolve(),
      zeige: vi.fn(),
      beiKantenKlick() {},
      beiMehrdeutig() {},
      beiVerloren(r) { ansicht.rueckrufe.verloren = r; },
      beiKameraBewegung() {},
      beiVorschau() {},
      zeigeFokus() {},
      kameraZuruecksetzen() {},
      draufsicht() {},
      bildAufnehmen() { throw new Error('hier nicht gebraucht'); },
      entsorge: vi.fn(),
    };
    f.ansichten.push(ansicht);
    return ansicht;
  });
  f.ansichten = [];
  return f;
}

function starte(f) {
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  starteApp(wurzel, f);
  return f.ansichten[0];
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
});

describe('Verdeckung für die 3D-Ansicht (W-N1)', () => {
  // Rot, solange app.js die Fabrik nur mit dem Container aufruft.
  // DESIGN.md §23.2.2: Das Schriftfeld schwebt nicht mehr in der 3D-Fläche, darum auch am Desktop 0.
  it('test_a8_verdeckung_desktop: Desktop → verdeckung() liefert 0', () => {
    steuerbareMedien({ [BREIT]: true });
    const a = starte(fabrik());
    expect(typeof a.optionen?.verdeckung).toBe('function');
    expect(a.optionen.verdeckung()).toEqual({ rechts_px: 0 });
  });

  it('breit und niedrig → 0; Handy → 0', () => {
    steuerbareMedien({ [BREIT]: true, [NIEDRIG]: true });
    expect(starte(fabrik()).optionen.verdeckung()).toEqual({ rechts_px: 0 });
    document.body.replaceChildren();
    steuerbareMedien({});
    expect(starte(fabrik()).optionen.verdeckung()).toEqual({ rechts_px: 0 });
  });

  it('test_a8_verdeckung_wechsel: breit → niedrig → zurück je ein zusätzliches zeige, change ohne Wechsel keins', () => {
    const medien = steuerbareMedien({ [BREIT]: true });
    const a = starte(fabrik());
    const vorher = a.zeige.mock.calls.length;
    medien.setze(NIEDRIG, true);
    expect(a.zeige.mock.calls.length).toBe(vorher + 1);
    expect(a.optionen.verdeckung()).toEqual({ rechts_px: 0 });
    medien.setze(NIEDRIG, false);
    expect(a.zeige.mock.calls.length).toBe(vorher + 2);
    expect(a.optionen.verdeckung()).toEqual({ rechts_px: 0 });
    // „breit“ ändert sich zu true, ist aber schon true: Anordnung bleibt desktop.
    medien.setze(BREIT, true);
    expect(a.zeige.mock.calls.length).toBe(vorher + 2);
  });

  it('Neustart nach beiVerloren übergibt wieder { verdeckung }', async () => {
    steuerbareMedien({ [BREIT]: true });
    const f = fabrik();
    const a = starte(f);
    await Promise.resolve();
    a.rueckrufe.verloren();
    const neustart = [...document.querySelectorAll('[data-test]')].find((el) => el.dataset.test === 'ansicht-neustart');
    neustart.click();
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.ansichten[1].optionen.verdeckung()).toEqual({ rechts_px: 0 });
  });

  it('ohne WebGL kein Fehler, auch nicht beim Anordnungswechsel', () => {
    const medien = steuerbareMedien({ [BREIT]: true });
    expect(() => starte(fabrik({ wirft: true }))).not.toThrow();
    expect(() => medien.setze(NIEDRIG, true)).not.toThrow();
  });

  it('eine Fabrik mit nur einem Parameter funktioniert', () => {
    steuerbareMedien({ [BREIT]: true });
    const gezeigt = [];
    const einfach = (container) => ({
      bereit: Promise.resolve(),
      zeige: (k) => gezeigt.push(k),
      beiKantenKlick() {}, beiMehrdeutig() {}, beiVerloren() {}, beiKameraBewegung() {}, beiVorschau() {},
      zeigeFokus() {}, kameraZuruecksetzen() {}, draufsicht() {}, bildAufnehmen() { return null; }, entsorge() {},
      container,
    });
    const wurzel = document.createElement('div');
    document.body.appendChild(wurzel);
    expect(() => starteApp(wurzel, einfach)).not.toThrow();
    expect(gezeigt.length).toBeGreaterThan(0);
  });
});
