// @vitest-environment jsdom
// Oberfläche nach der Meilenstein-Prüfung M1+M2 (docs/befundliste-m2.md): Aufnahme-Vorgabe für die
// 3D-Ansicht (R10), Ersatzfläche ohne 3D (T3), Bedienhinweis (T11) und Testlücken nach Neustart (P5b K5).
// Die 3D-Ansicht ist eine Attrappe, die die Rückrufe festhält.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { exportiere } = await import('../../src/export/export.js');
const { starteApp } = await import('../../src/oberflaeche/app.js');
const { exportAufnahmeVorgabe, inhaltAusZusatz } = await import('../../src/export/layout.js');

const S = String.fromCodePoint(0x202f);
const MAL = String.fromCodePoint(0xd7);
const AUFNAHME = Object.freeze({ dataUrl: 'data:image/png;base64,AAAA', breite_px: 1, hoehe_px: 1 });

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
const warte = () => new Promise((r) => { setTimeout(r, 0); });

function starte(fabrik = fakeFabrik()) {
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  const app = starteApp(wurzel, fabrik);
  return { app, fabrik, wurzel, ansicht: fabrik.ansichten[0] };
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
  exportiere.mockReset();
  exportiere.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Aufnahme-Vorgabe (R10, W2)', () => {
  // Simon 2026-12-03 („Ja, nachziehen“): Der Prüfgrenzen-Hinweis steht IMMER im Export, auch beim einfachsten
  // Haus (1 Lage, keine Geräte). Rot, solange die Oberfläche dort ohne Zusatz exportiert (Paket S4).
  it('test_a7_export_vorgabe: bildAufnehmen bekommt die Vorgabe mit Prüfgrenzen-Zusatz, auch beim einfachsten Haus', async () => {
    const { ansicht } = starte();
    await warte();
    $('png-knopf').click();
    await warte();
    expect(ansicht.bildAufnehmen).toHaveBeenCalledTimes(1);
    const zusatz = exportiere.mock.calls[0][6];
    expect(zusatz?.pruefgrenzen).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.');
    const inhalt = inhaltAusZusatz(zusatz);
    expect(inhalt.pruefgrenzen).toBe(true);
    // Bild und Schriftfeld nutzen dieselbe Fläche (W2): Vorgabe passt genau zum mitgegebenen Zusatz.
    expect(ansicht.bildAufnehmen.mock.calls[0]).toEqual([exportAufnahmeVorgabe(inhalt)]);
    // Von Hand: 392 px Grundwert + 44 px Prüfgrenzen = mindestens 436 px.
    expect(ansicht.bildAufnehmen.mock.calls[0][0].schriftfeld.hoehe_px).toBeGreaterThanOrEqual(436);
    expect(exportiere.mock.calls[0][1]).toBe(AUFNAHME);
  });
});

const nachLabel = (text) => [...document.querySelectorAll(`[aria-label="${text}"]`)];

describe('Ersatzfläche ohne 3D (T3)', () => {
  // Rot, solange Zurücksetzen und Draufsicht ohne 3D nur gesperrt, aber sichtbar bleiben.
  it('test_a8_ohne_webgl_knoepfe: Zurücksetzen und Draufsicht ausgeblendet, Hilfe bleibt, Bedienhinweis aus', () => {
    matchMediaAttrappe((q) => q.includes('min-width'));
    starte(fakeFabrik({ wirft: true }));
    expect(nachLabel('Ansicht zurücksetzen')[0].hidden).toBe(true);
    expect(nachLabel('Draufsicht')[0].hidden).toBe(true);
    const hilfe = nachLabel('Hilfe zur Bedienung').filter((k) => k.closest('.ansichts-knoepfe'));
    expect(hilfe).toHaveLength(1);
    expect(hilfe[0].hidden).toBe(false);
    expect(document.querySelector('.bedienhinweis').hidden).toBe(true);
  });

  it('test_a8_verloren_knoepfe: nach Kontextverlust ausgeblendet, nach Neustart wieder da', async () => {
    const { ansicht } = starte();
    await warte();
    expect(nachLabel('Ansicht zurücksetzen')[0].hidden).toBe(false);
    ansicht.rueckrufe.verloren();
    expect(nachLabel('Ansicht zurücksetzen')[0].hidden).toBe(true);
    expect(nachLabel('Draufsicht')[0].hidden).toBe(true);
    $('ansicht-neustart').click();
    expect(nachLabel('Ansicht zurücksetzen')[0].hidden).toBe(false);
    expect(nachLabel('Draufsicht')[0].hidden).toBe(false);
  });
});

describe('Schriftfeld-Kopf (T5)', () => {
  // Rot, solange Datum und Kennung direkt in der Zelle liegen (Zelle als Flexbox verliert die volle Breite).
  it('test_a6_schriftfeld_metazeile: Zelle über beide Spalten, darin eine Zeile mit Datum links und Kennung', () => {
    starte();
    const zelle = $('schriftfeld').querySelector('thead tr:nth-child(2) td');
    expect(zelle.getAttribute('colspan')).toBe('2');
    expect(zelle.children).toHaveLength(1);
    const zeile = zelle.children[0];
    expect(zeile.classList.contains('schriftfeld-meta-zeile')).toBe(true);
    expect([...zeile.children].map((k) => k.className)).toEqual(['schriftfeld-datum', 'schriftfeld-kennung']);
    expect(zeile.children[1].textContent).toBe(`2${S}${MAL}${S}1`);
  });
});

describe('Grundriss-Schema mit Innenabstand (T8)', () => {
  // Rot, solange die Schema-Fläche die volle Behälterbreite nimmt und der Ring am Rand abgeschnitten wird.
  it('test_a13_schema_innenabstand: Fläche = Behälterbreite − 2 · (Ring 2 + Abstand 2)', () => {
    starte();
    const flaeche = $('kante-vorne-0').parentElement;
    const huelle = flaeche.parentElement;
    Object.defineProperty(huelle, 'clientWidth', { configurable: true, get: () => 300 });
    window.dispatchEvent(new Event('resize'));
    expect(flaeche.style.width).toBe('292px');
  });
});

describe('Testlücken nach Neustart und Adresse (P5b K5)', () => {
  // Diese Fälle sichern bestehendes Verhalten ab (Randfälle aus dem Gesamt-Review), daher von Anfang an grün.
  it('test_ae9_alte_ansicht_wirkungslos: Kantenklick, Mehrdeutig und Schild einer alten Ansicht nach Neustart bewirken nichts', async () => {
    const { app, fabrik, ansicht: alt } = starte();
    await warte();
    alt.rueckrufe.verloren();
    $('ansicht-neustart').click();
    expect(fabrik.ansichten).toHaveLength(2);
    const vorher = app.holeKonfiguration();
    alt.rueckrufe.kante('vorne-0');
    expect(app.holeKonfiguration()).toBe(vorher);
    expect($('kante-vorne-0').getAttribute('aria-pressed')).toBe('false');
    alt.rueckrufe.mehrdeutig();
    expect($('meldung')).toBeNull();
    alt.rueckrufe.vorschau({ kantenId: 'vorne-0', art: 'setzen', x_px: 10, y_px: 20 });
    expect($('zeiger-schild').hidden).toBe(true);
    expect($('zeiger-schild').textContent).toBe('');
    // Die neue Ansicht wirkt weiterhin.
    fabrik.ansichten[1].rueckrufe.kante('vorne-0');
    expect($('kante-vorne-0').getAttribute('aria-pressed')).toBe('true');
  });

  it('test_a11_hashchange_abgehaengt: hashchange bei abgehängter Oberfläche ändert nichts', () => {
    const { app, wurzel } = starte();
    const vorher = app.holeKonfiguration();
    wurzel.remove();
    history.replaceState(null, '', '/#v=1&r=1x1&w=vorne-0&d=0');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(app.holeKonfiguration()).toBe(vorher);
    expect(location.hash).toBe('#v=1&r=1x1&w=vorne-0&d=0');
    history.replaceState(null, '', '/#v=9');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(location.hash).toBe('#v=9');
    expect(app.holeKonfiguration()).toBe(vorher);
  });

  it('test_a11_leerer_hash_bleibt_leer: Start und hashchange ohne Hash schreiben keine Adresse', () => {
    starte();
    expect(location.hash).toBe('');
    history.replaceState(null, '', '/');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(location.hash).toBe('');
    expect($('meldung')).toBeNull();
  });

  it('test_a12_projektname_nie_geloggt: Inhalt aller console.error-Aufrufe enthält den Projektnamen nicht', async () => {
    const name = 'Kunde Geheim-Nord 4711';
    const spion = vi.spyOn(console, 'error');
    try {
      const { ansicht } = starte();
      const feld = $('projekt-eingabe');
      feld.value = name;
      feld.dispatchEvent(new Event('input', { bubbles: true }));
      await warte();
      ansicht.bildAufnehmen.mockImplementation(() => { throw new Error('Kontext weg'); });
      $('png-knopf').click();
      await warte();
      exportiere.mockRejectedValue(Object.assign(new Error('Die Aufnahme enthält kein Bild.'), { code: 'BILD_LEER' }));
      ansicht.bildAufnehmen.mockImplementation(() => AUFNAHME);
      $('pdf-knopf').click();
      await warte();
      ansicht.rueckrufe.kante('vorne-7');
      expect(spion.mock.calls.length).toBeGreaterThanOrEqual(3);
      const text = (wert) => (wert instanceof Error ? `${wert.message} ${wert.stack} ${String(wert.cause ?? '')}` : String(wert));
      for (const aufruf of spion.mock.calls) {
        for (const argument of aufruf) expect(text(argument)).not.toContain('Geheim-Nord');
      }
      expect(exportiere.mock.calls.at(-1)[2].projekt).toBe(name);
    } finally {
      spion.mockRestore();
    }
  });
});
