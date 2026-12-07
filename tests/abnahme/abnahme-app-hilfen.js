// Hilfen für die verdeckten Oberflächen-Abnahmetests (jsdom). Keine Tests hier.
// Zielort nach dem Aufdecken: tests/abnahme/abnahme-app-hilfen.js
import { vi } from 'vitest';
import { starteApp } from '../../src/oberflaeche/app.js';

export const S = ' ';
export const MAL = `${S}×${S}`;
export const STRICH = '–';
export const STANDARD = 'Heizhaus – Konfiguration';

/** matchMedia-Attrappe: `grob` = (pointer: coarse), `reduziert` = prefers-reduced-motion. */
export function setzeMatchMedia({ grob = false, reduziert = false } = {}) {
  window.matchMedia = vi.fn((q) => ({
    matches: String(q).includes('coarse') ? grob : String(q).includes('reduce') ? reduziert : false,
    media: q,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  }));
}

export function setzeFensterbreite(px) {
  Object.defineProperty(window, 'innerWidth', { value: px, configurable: true, writable: true });
}

/** Fake-Fabrik für die 3D-Ansicht (WebGL gibt es in jsdom nicht). */
export function fabrikAttrappe({ wirft = false, bereitManuell = false } = {}) {
  const protokoll = { ansichten: [], container: [] };
  const fabrik = vi.fn((container) => {
    protokoll.container.push(container);
    if (wirft) throw new Error('WebGL nicht verfügbar');
    const rueckrufe = {};
    let erfuelle;
    const bereit = bereitManuell ? new Promise((r) => { erfuelle = r; }) : Promise.resolve();
    const ansicht = {
      bereit,
      zeige: vi.fn(),
      beiKantenKlick: vi.fn((f) => { rueckrufe.klick = f; }),
      beiMehrdeutig: vi.fn((f) => { rueckrufe.mehrdeutig = f; }),
      beiVerloren: vi.fn((f) => { rueckrufe.verloren = f; }),
      beiKameraBewegung: vi.fn((f) => { rueckrufe.kamera = f; }),
      beiVorschau: vi.fn((f) => { rueckrufe.vorschau = f; }),
      zeigeFokus: vi.fn(),
      kameraZuruecksetzen: vi.fn(),
      draufsicht: vi.fn(),
      bildAufnehmen: vi.fn(() => ({ dataUrl: 'data:image/png;base64,iVBORw0KGgo=', breite_px: 1600, hoehe_px: 1000 })),
      entsorge: vi.fn(),
      rueckrufe,
      erfuelleBereit: () => erfuelle && erfuelle(),
    };
    protokoll.ansichten.push(ansicht);
    return ansicht;
  });
  return { fabrik, protokoll };
}

export async function warte(runden = 6) {
  for (let i = 0; i < runden; i++) await new Promise((r) => setTimeout(r, 0));
}

/** Setzt die Adresse (ohne Verlaufseintrag) und startet die App in einer frischen Wurzel. */
export async function starte({ hash = '', ...fabrikOpts } = {}) {
  history.replaceState(null, '', hash ? `/#${hash.replace(/^#/, '')}` : '/');
  const wurzel = document.createElement('div');
  wurzel.id = 'app';
  document.body.appendChild(wurzel);
  const f = fabrikAttrappe(fabrikOpts);
  const app = starteApp(wurzel, f.fabrik);
  await warte();
  const q = (name) => [...wurzel.querySelectorAll('[data-test]')].find((el) => el.dataset.test === name) ?? null;
  const qa = (praefix) => [...wurzel.querySelectorAll(`[data-test^="${praefix}"]`)];
  const ansicht = () => f.protokoll.ansichten[f.protokoll.ansichten.length - 1];
  const letzteKonfig = () => {
    const a = ansicht();
    const aufrufe = a ? a.zeige.mock.calls : [];
    return aufrufe.length ? aufrufe[aufrufe.length - 1][0] : undefined;
  };
  return { wurzel, app, q, qa, ansicht, letzteKonfig, ...f };
}

export function klick(el) {
  if (!el) throw new Error('Element fehlt');
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

export function taste(el, key) {
  if (!el) throw new Error('Element fehlt');
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

export function eingabe(el, text) {
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function gesperrt(el) {
  return el.hasAttribute('disabled');
}

export function versteckt(el) {
  return el.hidden || el.closest('[hidden]') !== null;
}

/** Die sichtbare Meldung oder null. */
export function aktiveMeldung(q) {
  const m = q('meldung');
  if (!m || versteckt(m) || !m.textContent.trim() || !m.getAttribute('data-nr')) return null;
  return m;
}

export function text(el) {
  return (el?.textContent ?? '').replace(/\s+/g, (s) => (s.includes(' ') ? s : ' ')).trim();
}

export function kantenIds(qa) {
  return qa('kante-').map((e) => e.getAttribute('data-test').slice('kante-'.length));
}

/**
 * Fängt Konsolenausgaben auf, statt sie stumm zu verwerfen: Jeder Aufruf landet als { art, text } in
 * `meldungen`, damit die Tests prüfen können, welche Meldungen erwartet waren und welche nicht.
 */
export function fangeKonsole(arten = ['error', 'warn'], meldungen = []) {
  const alsText = (x) => (x instanceof Error ? `${x.message} ${x.stack}` : String(x));
  for (const art of arten) {
    vi.spyOn(console, art).mockImplementation((...args) => meldungen.push({ art, text: args.map(alsText).join(' ') }));
  }
  return meldungen;
}

/**
 * Zählt die aufgefangenen Meldungen je Art (z. B. { error: 1 }), damit ein Test genau die erwarteten
 * Meldungen verlangen kann und jede unerwartete auffällt.
 */
export function zaehleKonsole(meldungen) {
  const zahl = {};
  for (const m of meldungen) zahl[m.art] = (zahl[m.art] || 0) + 1;
  return zahl;
}

/** Name des laufenden Tests ohne die describe-Gruppe davor. */
export function laufenderTestname(voll) {
  return String(voll).split(' > ').pop();
}

export function gedrueckt(qa) {
  return qa('kante-').filter((e) => e.getAttribute('aria-pressed') === 'true')
    .map((e) => e.getAttribute('data-test').slice('kante-'.length)).sort();
}
