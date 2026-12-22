// @vitest-environment jsdom
// Innenausbau und Rauchrohre in der echten Ansicht (Bauplan A3-T2, ARCHITEKTUR §6.3, AE-48).
// Gleiche Attrappe wie aufstellung-ansicht.test.js: nur der WebGLRenderer ist ersetzt.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, fuegeGeraetEin, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
} from '../../src/logik/konfiguration.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';
import { exportLayout } from '../../src/export/layout.js';

const h = vi.hoisted(() => ({ protokoll: [], renderer: null, szene: null, kamera: null }));

vi.mock('three', async (importOriginal) => {
  const echt = await importOriginal();
  class AttrappenRenderer {
    constructor() {
      const leinwand = document.createElement('canvas');
      leinwand.setPointerCapture = () => {};
      leinwand.releasePointerCapture = () => {};
      leinwand.hasPointerCapture = () => false;
      leinwand.getBoundingClientRect = () => ({ left: 10, top: 20, width: 800, height: 600, right: 810, bottom: 620 });
      leinwand.toDataURL = () => 'data:image/png;base64,TEST';
      // OrbitControls teilt Zeigerwege durch die Höhe der Fläche; jsdom liefert sonst 0.
      Object.defineProperty(leinwand, 'clientHeight', { get: () => 600 });
      this.domElement = leinwand;
      this.pixeldichte = 1;
      this.breite = 300;
      this.hoehe = 150;
      h.renderer = this;
    }

    setPixelRatio(wert) {
      this.pixeldichte = wert;
      this.setSize(this.breite, this.hoehe, false);
    }

    getPixelRatio() { return this.pixeldichte; }

    getSize(ziel) { return ziel.set(this.breite, this.hoehe); }

    setSize(breite, hoehe) {
      this.breite = breite;
      this.hoehe = hoehe;
    }

    render(szene, kamera) {
      h.szene = szene;
      h.kamera = kamera;
      const sichtbar = [];
      szene.traverseVisible((o) => sichtbar.push(o.name));
      h.protokoll.push({ art: 'render', sichtbar, position: kamera.position.clone(), kamera: kamera.clone() });
    }

    dispose() {}
  }
  return { ...echt, WebGLRenderer: AttrappenRenderer };
});

let warteschlange;
let naechsteId;
let uhr;
let reduziert;
let ansicht;
let aufstellung;
let zustand;

function bild(zeit_ms = uhr) {
  uhr = zeit_ms;
  const faellig = [...warteschlange.values()];
  warteschlange.clear();
  for (const rueckruf of faellig) rueckruf(zeit_ms);
}

function erzeuge(optionen = { aufstellung }) {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { get: () => 800 });
  Object.defineProperty(container, 'clientHeight', { get: () => 600 });
  container.getBoundingClientRect = () => ({ left: 10, top: 20, width: 800, height: 600, right: 810, bottom: 620 });
  document.body.appendChild(container);
  ansicht = erzeugeAnsicht(container, optionen);
  return ansicht;
}

const objekte = (name) => h.szene.getObjectsByProperty('name', name);

function haus(lagen = 1, dach = false) {
  const k = setzeLagen(setzeAlleWaende(erzeugeKonfiguration(4, 2)), lagen);
  return dach ? setzeDach(k, true) : k;
}

function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g, i) => {
    const erg = fuegeGeraetEin(k, { drehung: 0, gespiegelt: false, ...g }, i);
    expect(erg.ok, `${g.modell} passt`).toBe(true);
    return erg.konfig;
  }, konfig);
}

/** Zeigt eine Konfiguration und rendert ein Bild zur aktuellen Uhrzeit (die Animationen stehen dann auf Anfang). */
function zeige(a, konfig) {
  a.zeige(konfig);
  bild();
}

function aufnahmeVorgabe() {
  const { bild: b, schriftfeld } = exportLayout();
  return { breite_px: b.breite_px, hoehe_px: b.hoehe_px, hintergrund: tokens.export.hintergrund, rand_px: tokens.export.rand_px, schriftfeld };
}

beforeEach(() => {
  h.protokoll.length = 0;
  h.szene = null;
  h.kamera = null;
  warteschlange = new Map();
  naechsteId = 1;
  uhr = 0;
  reduziert = false;
  zustand = { ausgewaehlt: null, wartungZeigen: true };
  aufstellung = {
    zustand: vi.fn(() => zustand),
    beiAuswahl: vi.fn(),
    beiVerschieben: vi.fn(),
    beiGeraetVorschau: vi.fn(),
  };
  vi.stubGlobal('requestAnimationFrame', (rueckruf) => {
    const id = naechsteId;
    naechsteId += 1;
    warteschlange.set(id, rueckruf);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id) => { warteschlange.delete(id); });
  vi.stubGlobal('ResizeObserver', class {
    observe() {}

    disconnect() {}
  });
  vi.stubGlobal('matchMedia', (abfrage) => ({
    matches: reduziert && abfrage === '(prefers-reduced-motion: reduce)',
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('devicePixelRatio', 1);
  vi.spyOn(performance, 'now').mockImplementation(() => uhr);
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '', measureText: (text) => ({ width: text.length * 10 }), fillText() {},
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx);
});

afterEach(() => {
  if (ansicht) ansicht.entsorge();
  ansicht = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}

/** 4 × 2 mit Kessel + Multizyklon (Rauchrohr), einer Innenwand bei x −8,0 und einer Tür vorn. */
function ausgebaut(dach = false) {
  let k = mitGeraeten(haus(1, dach), { modell: 'ak150', x_dm: -30, z_dm: 0 }, { modell: 'mc202', x_dm: 20, z_dm: 0 });
  k = ok(fuegeInnenwandHinzu(k, { x1_dm: -80, z1_dm: -20, x2_dm: -80, z2_dm: 20 }));
  return ok(fuegeOeffnungHinzu(k, { modell: 'tu1021', wand: 'vorne-0', pos_dm: 30 }));
}

const hatAuswahl = (objekt) => objekt.getObjectsByProperty('name', 'auswahlKontur').length > 0;

describe('Innenausbau und Rauchrohre in der Ansicht (AE-48)', () => {
  it('test_ae48_keine_neuen_methoden: gleiche Schlüssel wie vorher; ohne ausbau im Zustand keine Ausnahme', () => {
    const a = erzeuge();
    expect(Object.keys(a).sort()).toEqual([
      'beiKameraBewegung', 'beiKantenKlick', 'beiMehrdeutig', 'beiVerloren', 'beiVorschau', 'bereit', 'bildAufnehmen',
      'draufsicht', 'entsorge', 'kameraZuruecksetzen', 'zeige', 'zeigeFokus',
    ]);
    zustand = { ausgewaehlt: null, wartungZeigen: true };
    expect(() => zeige(a, ausgebaut())).not.toThrow();
    expect(objekte('innenwand')).toHaveLength(1);
    expect(objekte('oeffnung')).toHaveLength(1);
    expect(objekte('rauchrohr')).toHaveLength(1);
    expect(objekte('kamin')).toHaveLength(1);
    expect(objekte('auswahlKontur')).toHaveLength(0);
  });

  it('ohne Aufstellungs-Schnittstelle (Attrappe ohne zustand) zeigt die Ansicht Innenausbau und Rauchrohr', () => {
    const a = erzeuge({});
    expect(() => zeige(a, ausgebaut())).not.toThrow();
    expect(objekte('innenwand')).toHaveLength(1);
    expect(objekte('kamin')).toHaveLength(1);
  });

  it('zustand().ausbau hebt beim nächsten zeige die passende Innenwand bzw. das Rauchrohr des Kessels hervor', () => {
    const a = erzeuge();
    zustand = { ausgewaehlt: null, wartungZeigen: true, ausbau: { art: 'innenwand', index: 0 } };
    zeige(a, ausgebaut());
    expect(hatAuswahl(objekte('innenwand')[0])).toBe(true);
    expect(hatAuswahl(objekte('kamin')[0])).toBe(false);

    zustand = { ...zustand, ausbau: { art: 'rauchrohr', index: 0 } };
    zeige(a, ausgebaut());
    expect(hatAuswahl(objekte('innenwand')[0])).toBe(false);
    expect(hatAuswahl(objekte('kamin')[0])).toBe(true);
    expect(hatAuswahl(objekte('rauchrohr')[0])).toBe(true);

    zustand = { ...zustand, ausbau: { art: 'rauchrohr', index: 9 } };
    expect(() => zeige(a, ausgebaut())).not.toThrow();
    expect(objekte('auswahlKontur')).toHaveLength(0);
  });

  it('Exportbild: Innenwand, Öffnung, Rohr, Kamin, Kragen und Mündungsmaß ja, Auswahl-Kontur nein', () => {
    const a = erzeuge();
    zustand = { ausgewaehlt: null, wartungZeigen: true, ausbau: { art: 'oeffnung', index: 0 } };
    zeige(a, ausgebaut(true));
    bild(0);
    h.protokoll.length = 0;
    a.bildAufnehmen(aufnahmeVorgabe());
    const gerendert = h.protokoll.find((p) => p.art === 'render').sichtbar;
    expect(gerendert).not.toContain('auswahlKontur');
    for (const name of ['innenwand', 'oeffnungFlaeche', 'rauchrohr', 'kamin', 'dachkragen', 'muendungsmass']) {
      expect(gerendert, name).toContain(name);
    }
    // Nach der Aufnahme ist die Auswahl wieder sichtbar.
    expect(objekte('auswahlKontur').every((o) => o.visible)).toBe(true);
    expect(objekte('auswahlKontur').length).toBeGreaterThan(0);
  });
});

describe('Kamera schließt den Kamin ein', () => {
  /** Bildpunkt eines Weltpunkts für eine Kamera und eine Bildgröße. */
  function aufBild(kamera, punkt, breite_px, hoehe_px) {
    kamera.updateMatrixWorld();
    const v = punkt.clone().project(kamera);
    return { x: ((v.x + 1) / 2) * breite_px, y: ((1 - v.y) / 2) * hoehe_px };
  }

  // 1 × 1 mit 2 Wandlagen: First (2 · 2,591 − 0,3 · tan 5° + 0,12 / cos 5°) + 6,508 · tan 20° = 7,644930,
  // Mündung 8,044930 – deutlich über dem Haus (5,182 m), die Einpassung über Platte und Wände allein ließe den Kamin oben aus dem Bild.
  const kleinHoch = () => mitGeraeten(setzeLagen(setzeAlleWaende(erzeugeKonfiguration(1, 1)), 2), { modell: 'ak30', x_dm: 0, z_dm: 0 });

  function kaminSpitze() {
    const kamin = objekte('kaminMantel')[0];
    kamin.geometry.computeBoundingBox();
    const b = kamin.geometry.boundingBox;
    return new Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
  }

  it('Exportbild: die Kaminmündung liegt innerhalb des Bildes (abzüglich Rand)', () => {
    const a = erzeuge();
    zeige(a, kleinHoch());
    bild(10000);
    const spitze = kaminSpitze();
    expect(spitze.y).toBeCloseTo(8.044930, 6);
    h.protokoll.length = 0;
    const vorgabe = aufnahmeVorgabe();
    a.bildAufnehmen(vorgabe);
    const { kamera } = h.protokoll.find((p) => p.art === 'render');
    const p = aufBild(kamera, spitze, vorgabe.breite_px, vorgabe.hoehe_px);
    expect(p.y).toBeGreaterThanOrEqual(vorgabe.rand_px - 1);
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(vorgabe.breite_px);
  });

  it('Startansicht: die Kaminmündung liegt im Bild', () => {
    const a = erzeuge();
    zeige(a, kleinHoch());
    bild(10000);
    const p = aufBild(h.kamera, kaminSpitze(), 800, 600);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(800);
  });
});
