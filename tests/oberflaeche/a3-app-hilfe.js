// Gemeinsame Test-Hilfen für die A3-Tests der ganzen App: Ansicht-Attrappe (ARCHITEKTUR §6.2, ohne neue
// Pflichtmethoden), Start über die Adresse, Kennungen. Keine Tests hier.
import { vi } from 'vitest';
import { starteApp } from '../../src/oberflaeche/app.js';
import { schreibeKonfiguration } from '../../src/logik/adresse.js';
import {
  erzeugeKonfiguration, setzeLagen, fuegeGeraetEin, geraeteListe,
} from '../../src/logik/konfiguration.js';

const AUFNAHME = Object.freeze({ dataUrl: 'data:image/png;base64,AAAA', breite_px: 1, hoehe_px: 1 });

export const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
export const $ = (name) => mitKennung(name)[0] ?? null;
export const ansage = () => document.querySelector('.ansage').textContent;

export function matchMediaAttrappe() {
  window.matchMedia = vi.fn((query) => ({
    matches: false, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
  }));
}

function fakeFabrik() {
  const fabrik = vi.fn((container, optionen) => {
    const ansicht = {
      container,
      optionen,
      gezeigt: [],
      bereit: Promise.resolve(),
      zeige: vi.fn((konfig) => { ansicht.gezeigt.push(konfig); }),
      beiKantenKlick() {},
      beiMehrdeutig() {},
      beiVerloren() {},
      beiKameraBewegung() {},
      beiVorschau() {},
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

/** Haus mit Geräten; wirft, wenn der Testaufbau nicht passt. */
export function haus(rasterX, rasterZ, geraete, lagen = 1) {
  let k = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), lagen);
  for (const g of geraete) {
    const e = fuegeGeraetEin(k, { drehung: 0, ...g }, geraeteListe(k).length);
    if (!e.ok) throw new Error(`Testaufbau: ${g.modell} nicht einsetzbar (${e.grund})`);
    k = e.konfig;
  }
  return k;
}

/** Startet die App; mit `konfig` beginnt sie genau in diesem Stand (über die Adresse). */
export function starte(konfig = null) {
  const fabrik = fakeFabrik();
  history.replaceState(null, '', konfig === null ? '/' : `/#${schreibeKonfiguration(konfig)}`);
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  const app = starteApp(wurzel, fabrik);
  return { app, ansicht: fabrik.ansichten[0], aufstellung: fabrik.ansichten[0]?.optionen.aufstellung };
}
