// @vitest-environment jsdom
// Verhalten der 3D-Ansicht (ARCHITEKTUR §6, AE-6, AE-10; DESIGN.md §4, §7). jsdom hat kein WebGL:
// Nur der WebGLRenderer ist eine Attrappe, die jedes Rendern mit Größe, Hintergrund, sichtbaren
// Objekten und Kamera aufzeichnet. Szene, Kamera, OrbitControls und Raycaster laufen echt.
// Bildwechsel (requestAnimationFrame) und Uhr steuert der Test selbst.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
} from '../../src/logik/konfiguration.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';
import { exportLayout } from '../../src/export/layout.js';

/**
 * Aufnahme-Vorgabe in der Form aus ARCHITEKTUR §6 (`exportAufnahmeVorgabe`): Größe, Schriftfeld,
 * Hintergrund und Rand des Exportbilds. Hier aus exportLayout() und den Tokens gebaut, damit der
 * Test auch ohne die Hilfsfunktion der Oberfläche läuft.
 */
function aufnahmeVorgabe() {
  const { bild, schriftfeld } = exportLayout();
  return {
    breite_px: bild.breite_px,
    hoehe_px: bild.hoehe_px,
    hintergrund: tokens.export.hintergrund,
    rand_px: tokens.export.rand_px,
    schriftfeld,
  };
}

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
      leinwand.toDataURL = (typ) => {
        h.protokoll.push({ art: 'toDataURL', typ });
        return 'data:image/png;base64,TEST';
      };
      this.domElement = leinwand;
      this.pixeldichte = 1;
      // Wie three.js: Startgröße = Standardgröße einer Leinwand.
      this.breite = 300;
      this.hoehe = 150;
      h.renderer = this;
    }

    // Wie three.js 0.187: setPixelRatio ruft setSize mit der zuletzt gesetzten Größe auf.
    setPixelRatio(wert) {
      this.pixeldichte = wert;
      this.setSize(this.breite, this.hoehe, false);
    }

    getPixelRatio() { return this.pixeldichte; }

    getSize(ziel) { return ziel.set(this.breite, this.hoehe); }

    setSize(breite, hoehe) {
      this.breite = breite;
      this.hoehe = hoehe;
      h.protokoll.push({
        art: 'setSize',
        breite,
        hoehe,
        puffer: [Math.floor(breite * this.pixeldichte), Math.floor(hoehe * this.pixeldichte)],
      });
    }

    render(szene, kamera) {
      h.szene = szene;
      h.kamera = kamera;
      const sichtbar = [];
      szene.traverseVisible((o) => sichtbar.push(o.name));
      h.protokoll.push({
        art: 'render',
        breite: this.breite,
        hoehe: this.hoehe,
        pixeldichte: this.pixeldichte,
        hintergrund: `#${szene.background.getHexString()}`,
        sichtbar,
        kamera: kamera.clone(),
      });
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
let flaeche;
let groessenRueckruf;

function bild(zeit_ms = uhr) {
  uhr = zeit_ms;
  const faellig = [...warteschlange.values()];
  warteschlange.clear();
  for (const rueckruf of faellig) rueckruf(zeit_ms);
}

function erzeuge() {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { get: () => flaeche.breite });
  Object.defineProperty(container, 'clientHeight', { get: () => flaeche.hoehe });
  container.getBoundingClientRect = () => ({ left: 10, top: 20, width: 800, height: 600, right: 810, bottom: 620 });
  document.body.appendChild(container);
  ansicht = erzeugeAnsicht(container);
  return ansicht;
}

function zeiger(typ, { x = 0, y = 0, pointerType = 'mouse', pointerId = 1, button = 0 } = {}) {
  h.renderer.domElement.dispatchEvent(new PointerEvent(typ, {
    clientX: 10 + x, clientY: 20 + y, pointerType, pointerId, button, bubbles: true, cancelable: true,
  }));
}

/** Bildschirmpunkt (relativ zur Fläche) eines Weltpunkts mit der zuletzt gerenderten Kamera. */
function aufBildschirm(x, y, z, kamera = h.kamera, breite = 800, hoehe = 600) {
  kamera.updateMatrixWorld();
  const v = new Vector3(x, y, z).project(kamera);
  return { x: ((v.x + 1) / 2) * breite, y: ((1 - v.y) / 2) * hoehe };
}

function objekte(name) {
  return h.szene.getObjectsByProperty('name', name);
}

function mitWaenden(rasterX, rasterZ, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(rasterX, rasterZ));
}

async function zustandVon(versprechen) {
  let zustand = 'offen';
  versprechen.then(() => { zustand = 'erfüllt'; }, () => { zustand = 'abgelehnt'; });
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  return zustand;
}

beforeEach(() => {
  h.protokoll.length = 0;
  warteschlange = new Map();
  naechsteId = 1;
  uhr = 0;
  reduziert = false;
  flaeche = { breite: 800, hoehe: 600 };
  groessenRueckruf = null;
  vi.stubGlobal('requestAnimationFrame', (rueckruf) => {
    const id = naechsteId;
    naechsteId += 1;
    warteschlange.set(id, rueckruf);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id) => { warteschlange.delete(id); });
  vi.stubGlobal('ResizeObserver', class {
    constructor(rueckruf) { groessenRueckruf = rueckruf; }

    observe() {}

    disconnect() {}
  });
  vi.stubGlobal('matchMedia', (abfrage) => ({
    matches: reduziert && abfrage === '(prefers-reduced-motion: reduce)',
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('devicePixelRatio', 2);
  vi.spyOn(performance, 'now').mockImplementation(() => uhr);
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '',
    measureText: (text) => ({ width: text.length * 10 }),
    fillText() {},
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

describe('bereit und Kontextverlust', () => {
  it('bereit wird nach dem ersten gerenderten Bild erfüllt', async () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    expect(await zustandVon(a.bereit)).toBe('offen');
    bild(0);
    expect(await zustandVon(a.bereit)).toBe('erfüllt');
  });

  it('test_ae9_kontextverlust_vor_erstem_bild: bereit bleibt offen, beiVerloren meldet', async () => {
    const a = erzeuge();
    const verloren = vi.fn();
    a.beiVerloren(verloren);
    a.zeige(erzeugeKonfiguration(2, 1));
    const ereignis = new Event('webglcontextlost', { cancelable: true });
    h.renderer.domElement.dispatchEvent(ereignis);
    bild(0);
    expect(ereignis.defaultPrevented).toBe(true);
    expect(verloren).toHaveBeenCalledTimes(1);
    expect(h.protokoll.filter((p) => p.art === 'render')).toHaveLength(0);
    expect(await zustandVon(a.bereit)).toBe('offen');
    expect(() => a.bildAufnehmen(aufnahmeVorgabe())).toThrow(Error);
  });
});

describe('bildAufnehmen (AE-6)', () => {
  it('ohne gezeigte Konfiguration → Fehler', () => {
    const a = erzeuge();
    expect(() => a.bildAufnehmen(aufnahmeVorgabe())).toThrow(Error);
  });

  it('test_a7_bildaufnahme: 1600 × 1000, Pixeldichte 1, weiß, ohne Markierung/Vorschau/Fokus, mit Beschriftung', () => {
    const a = erzeuge();
    a.zeige(mitWaenden(2, 1, ['hinten-0']));
    a.zeigeFokus('vorne-0');
    bild(0);
    // Maus über vorne-1 → 3D-Vorschau aktiv
    const p = aufBildschirm(3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(10);
    expect(objekte('vorschau')).toHaveLength(1);
    h.protokoll.length = 0;

    const aufnahme = a.bildAufnehmen(aufnahmeVorgabe());

    expect(aufnahme).toEqual({ dataUrl: 'data:image/png;base64,TEST', breite_px: 1600, hoehe_px: 1000 });
    const iBild = h.protokoll.findIndex((e) => e.art === 'toDataURL');
    expect(h.protokoll[iBild].typ).toBe('image/png');
    const gerendert = h.protokoll[iBild - 1];
    expect(gerendert.art).toBe('render');
    expect(gerendert.breite).toBe(1600);
    expect(gerendert.hoehe).toBe(1000);
    expect(gerendert.pixeldichte).toBe(1);
    expect(gerendert.hintergrund).toBe(tokens.export.hintergrund.toLowerCase());
    for (const name of ['markierung', 'trefferband', 'geist', 'vorschau', 'fokus']) {
      expect(gerendert.sichtbar, name).not.toContain(name);
    }
    for (const name of ['platte', 'wand', 'masskette', 'seitenLabel', 'bodenraster']) {
      expect(gerendert.sichtbar, name).toContain(name);
    }
  });

  it('test_a7_schriftfeld_frei_aufnahme: gleiche Blickrichtung, Modell liegt nicht unter dem Schriftfeld', () => {
    const a = erzeuge();
    a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(4, 1)), true));
    bild(0);
    const blickVorher = h.kamera.getWorldDirection(new Vector3());
    h.protokoll.length = 0;

    a.bildAufnehmen(aufnahmeVorgabe());

    const gerendert = h.protokoll.find((e) => e.art === 'render' && e.breite === 1600);
    const k = gerendert.kamera;
    expect(k.aspect).toBeCloseTo(1.6, 9);
    const blick = k.getWorldDirection(new Vector3());
    expect(blick.angleTo(blickVorher)).toBeLessThan(1e-9);
    // Hüllquader 4 × 1 mit Dach: x ±12,116, y −0,25 … 2,841, z ±3,029. Keine Ecke im Schriftfeld
    // (1040 … 1560 | 568 … 960) und alle Ecken im Bild.
    for (const x of [-12.116, 12.116]) {
      for (const y of [-0.25, 2.841]) {
        for (const z of [-3.029, 3.029]) {
          const e = aufBildschirm(x, y, z, k, 1600, 1000);
          const imFeld = e.x > 1040 && e.x < 1560 && e.y > 568 && e.y < 960;
          expect(imFeld, `Ecke ${x}|${y}|${z} bei ${e.x.toFixed(0)}|${e.y.toFixed(0)}`).toBe(false);
          expect(e.x).toBeGreaterThan(0);
          expect(e.x).toBeLessThan(1600);
          expect(e.y).toBeGreaterThan(0);
          expect(e.y).toBeLessThan(1000);
        }
      }
    }
  });

  it('test_a7_bildaufnahme_zurueck: danach alles wie vorher und sofort neu gerendert', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    const positionVorher = h.kamera.position.clone();
    h.protokoll.length = 0;

    a.bildAufnehmen(aufnahmeVorgabe());

    const iBild = h.protokoll.findIndex((e) => e.art === 'toDataURL');
    const danach = h.protokoll.slice(iBild + 1);
    expect(danach.filter((e) => e.art === 'setSize').at(-1)).toMatchObject({ breite: 800, hoehe: 600, puffer: [1600, 1200] });
    const neu = danach.find((e) => e.art === 'render');
    expect(neu.breite).toBe(800);
    expect(neu.pixeldichte).toBe(2);
    expect(neu.hintergrund).toBe(tokens.szene3d.hintergrund.wert.toLowerCase());
    expect(neu.sichtbar).toContain('markierung');
    expect(neu.kamera.aspect).toBeCloseTo(800 / 600, 9);
    expect(neu.kamera.position.distanceTo(positionVorher)).toBeLessThan(1e-9);
    expect(neu.kamera.view === null || neu.kamera.view.enabled === false).toBe(true);
  });

  it('test_a7_keine_riesige_zeichenflaeche: zu keinem Zeitpunkt mehr als 1600 × 1000 bzw. Fenster × Pixeldichte', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    h.protokoll.length = 0;
    a.bildAufnehmen(aufnahmeVorgabe());
    const groessen = h.protokoll.filter((e) => e.art === 'setSize');
    expect(groessen.length).toBeGreaterThan(0);
    for (const { puffer } of groessen) {
      // Größer als beide Grenzen (1600 × 1000 Export, 800·2 × 600·2 Fenster) darf es nie werden.
      expect(puffer[0], JSON.stringify(puffer)).toBeLessThanOrEqual(1600);
      expect(puffer[1], JSON.stringify(puffer)).toBeLessThanOrEqual(1200);
    }
  });

  it('test_a7_modell_bildfuellend: 2×1 füllt das Exportbild weitgehend, Schriftfeld und Rahmen frei', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    h.protokoll.length = 0;
    a.bildAufnehmen(aufnahmeVorgabe());
    const k = h.protokoll.find((e) => e.art === 'render' && e.breite === 1600).kamera;
    const xs = [];
    for (const x of [-6.058, 6.058]) {
      for (const y of [-0.25, 2.591]) {
        for (const z of [-3.029, 3.029]) {
          const e = aufBildschirm(x, y, z, k, 1600, 1000);
          xs.push(e.x);
          const imFeld = e.x > 1040 && e.x < 1560 && e.y > 568 && e.y < 960;
          expect(imFeld, `Ecke ${x}|${y}|${z}`).toBe(false);
          expect(e.x).toBeGreaterThanOrEqual(24);
          expect(e.x).toBeLessThanOrEqual(1576);
          expect(e.y).toBeGreaterThanOrEqual(24);
          expect(e.y).toBeLessThanOrEqual(976);
        }
      }
    }
    // Designer T10 verlangt bewusst Rand um das Haus und lesbare Maßzahlen (Haus nicht blattfüllend):
    // Die Einpassung ergibt für 2×1 rund 53 % der Bildbreite. Mindestanteil deshalb 50 %
    // (Projektleiter-Entscheidung Befundrunde M2; vorher 55 %). Vor der ersten Korrektur
    // (Bildmitte, nur Zurückfahren) waren es 20 % – ein Rückfall dorthin fällt weiter auf.
    const anteil = (Math.max(...xs) - Math.min(...xs)) / 1600;
    expect(anteil).toBeGreaterThanOrEqual(0.5);
  });

  it('laufende Animationen werden vor der Aufnahme abgeschlossen', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    bild(10);
    expect(objekte('wand')[0].scale.y).toBeLessThan(0.5);
    a.bildAufnehmen(aufnahmeVorgabe());
    expect(objekte('wand')[0].scale.y).toBe(1);
  });
});

describe('Animationen (DESIGN.md §4, AE-10)', () => {
  it('test_a13_wand_waechst: neue Wand wächst 200 ms von unten, danach kein Rendern mehr', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    expect(warteschlange.size).toBe(0);
    uhr = 1000;
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    bild(1000);
    const wand = objekte('wand')[0];
    expect(wand.scale.y).toBeLessThan(0.01);
    expect(warteschlange.size).toBeGreaterThan(0);
    bild(1100);
    expect(wand.scale.y).toBeGreaterThan(0.5);
    expect(wand.scale.y).toBeLessThan(1);
    bild(1200);
    expect(wand.scale.y).toBe(1);
    bild(1216);
    expect(warteschlange.size).toBe(0);
  });

  it('bestehende Wände wachsen nicht erneut', () => {
    const a = erzeuge();
    a.zeige(mitWaenden(2, 1, ['hinten-0']));
    bild(0);
    uhr = 500;
    a.zeige(mitWaenden(2, 1, ['hinten-0', 'vorne-0']));
    bild(500);
    const hinten = objekte('wand').find((w) => w.userData.kantenId === 'hinten-0');
    expect(hinten.scale.y).toBe(1);
  });

  it('test_a13_reduzierte_bewegung: Wand steht sofort, keine Folgebilder', () => {
    reduziert = true;
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    bild(0);
    expect(objekte('wand')[0].scale.y).toBe(1);
    expect(warteschlange.size).toBe(0);
  });

  it('test_a13_dach_senkt_sich: Dach kommt von oben und liegt nach 300 ms bündig', () => {
    const a = erzeuge();
    const voll = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    a.zeige(voll);
    bild(0);
    uhr = 2000;
    a.zeige(setzeDach(voll, true));
    bild(2000);
    const dach = objekte('dach')[0];
    expect(dach.position.y).toBeGreaterThan(0.5);
    bild(2150);
    expect(dach.position.y).toBeGreaterThan(0);
    bild(2300);
    expect(dach.position.y).toBe(0);
    bild(2316);
    expect(warteschlange.size).toBe(0);
  });

  it('test_a9_dach_hebt_ab: Dach hebt sich 200 ms ab und ist danach weg', () => {
    const a = erzeuge();
    const mitDach = setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
    a.zeige(mitDach);
    bild(0);
    uhr = 3000;
    a.zeige(setzeDach(mitDach, false));
    bild(3000);
    expect(objekte('dach')).toHaveLength(0);
    const abheben = objekte('dachAbnehmen');
    expect(abheben).toHaveLength(1);
    bild(3100);
    expect(abheben[0].position.y).toBeGreaterThan(0);
    bild(3200);
    expect(objekte('dachAbnehmen')).toHaveLength(0);
  });

  it('Wand entfernen bei Dach: Dach verschwindet sofort (kein Abheben)', () => {
    const a = erzeuge();
    const mitDach = setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
    a.zeige(mitDach);
    bild(0);
    a.zeige(schalteWand(mitDach, 'vorne-0'));
    bild(10);
    expect(objekte('dach')).toHaveLength(0);
    expect(objekte('dachAbnehmen')).toHaveLength(0);
  });

  it('test_a1_kamerafahrt: neue Plattengröße → Kamera fährt in 450 ms, Start springt', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    const start = h.kamera.position.clone();
    expect(warteschlange.size).toBe(0);
    uhr = 5000;
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(5000);
    expect(h.kamera.position.distanceTo(start)).toBeLessThan(1e-6);
    bild(5200);
    const mitte = h.kamera.position.clone();
    expect(mitte.distanceTo(start)).toBeGreaterThan(0.1);
    bild(5450);
    const ende = h.kamera.position.clone();
    expect(ende.distanceTo(mitte)).toBeGreaterThan(0.1);
    bild(5466);
    expect(h.kamera.position.distanceTo(ende)).toBeLessThan(1e-9);
    expect(warteschlange.size).toBe(0);
  });

  it('Fensteränderung während der Kamerafahrt: kein Sprung, am Ende Grenzen zur neuen Größe', () => {
    // Vergleichslauf ohne Änderung: Position nach 200 ms Fahrt.
    let a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    uhr = 5000;
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(5000);
    bild(5200);
    const ohneAenderung = h.kamera.position.clone();
    a.entsorge();

    // Gleiche Fahrt, nach 100 ms wird die Fläche quadratisch.
    uhr = 0;
    a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    uhr = 5000;
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(5000);
    uhr = 5100;
    flaeche = { breite: 600, hoehe: 600 };
    groessenRueckruf();
    bild(5100);
    bild(5200);
    expect(h.kamera.position.distanceTo(ohneAenderung)).toBeLessThan(1e-9);
    bild(5450);
    bild(5466);
    const nahAmEnde = h.kamera.near;
    a.entsorge();

    // Referenz: 4×4 direkt auf der quadratischen Fläche eingepasst.
    a = erzeuge();
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(0);
    expect(nahAmEnde).toBeCloseTo(h.kamera.near, 9);
  });

  it('Kamerafahrt endet, sobald der Nutzer selbst dreht', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    uhr = 100;
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(200);
    zeiger('pointerdown', { x: 5, y: 5 });
    const gestoppt = h.kamera.position.clone();
    bild(600);
    expect(h.kamera.position.distanceTo(gestoppt)).toBeLessThan(1e-9);
    zeiger('pointerup', { x: 5, y: 5 });
  });

  it('Draufsicht fährt ebenfalls (Ansicht-Knöpfe)', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    const start = h.kamera.position.clone();
    uhr = 1000;
    a.draufsicht();
    bild(1000);
    expect(h.kamera.position.distanceTo(start)).toBeLessThan(1e-6);
    bild(1450);
    expect(h.kamera.position.x).toBeCloseTo(0, 3);
    expect(h.kamera.position.z).toBeCloseTo(0, 3);
  });
});

describe('beiVorschau – Mauszeiger-Schild', () => {
  function bereitMitSchild(konfig = erzeugeKonfiguration(2, 1)) {
    reduziert = true;
    const a = erzeuge();
    const meldungen = [];
    a.beiVorschau((v) => meldungen.push(v));
    a.zeige(konfig);
    bild(0);
    return { a, meldungen };
  }

  it('test_a3_vorschau_schweben: Maus über freier Kante → setzen mit Position relativ zum Container, höchstens einmal je Bild', () => {
    const { meldungen } = bereitMitSchild();
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    zeiger('pointermove', { x: p.x + 1, y: p.y });
    expect(meldungen).toEqual([]);
    bild(16);
    expect(meldungen).toEqual([{ kantenId: 'vorne-0', art: 'setzen', x_px: expect.closeTo(p.x + 1, 9), y_px: expect.closeTo(p.y, 9) }]);
    expect(objekte('vorschau')).toHaveLength(1);
  });

  it('test_a3_vorschau_nach_klick: nach zeige() mit Wand dort → entfernen', () => {
    const { a, meldungen } = bereitMitSchild();
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(16);
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    bild(32);
    expect(meldungen.at(-1)).toEqual({ kantenId: 'vorne-0', art: 'entfernen', x_px: expect.closeTo(p.x, 9), y_px: expect.closeTo(p.y, 9) });
  });

  it('Klick mit der Maus: Schild weg beim Drücken (Kamera-Start), nach dem Loslassen neu geprüft', () => {
    const { a, meldungen } = bereitMitSchild();
    const geklickt = [];
    a.beiKantenKlick((id) => {
      geklickt.push(id);
      a.zeige(mitWaenden(2, 1, [id]));
    });
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(16);
    zeiger('pointerdown', p);
    expect(meldungen.at(-1)).toBe(null);
    uhr = 100;
    zeiger('pointerup', p);
    expect(geklickt).toEqual(['vorne-0']);
    bild(116);
    expect(meldungen.at(-1)).toEqual({ kantenId: 'vorne-0', art: 'entfernen', x_px: expect.closeTo(p.x, 9), y_px: expect.closeTo(p.y, 9) });
  });

  it('Schild wartet bis zum Ende der Wand-Animation, damit „entfernen“ stimmt', () => {
    const { a, meldungen } = bereitMitSchild();
    reduziert = false;
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(16);
    uhr = 100;
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    bild(116);
    bild(200);
    expect(meldungen.at(-1).art).toBe('setzen');
    bild(300);
    bild(316);
    expect(meldungen.at(-1)).toEqual({ kantenId: 'vorne-0', art: 'entfernen', x_px: expect.closeTo(p.x, 9), y_px: expect.closeTo(p.y, 9) });
  });

  it('Maus verlässt die Kante (über der Platte) → null; verlässt die Fläche → kein zweites null', () => {
    const { meldungen } = bereitMitSchild();
    const kante = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', kante);
    bild(16);
    const mitte = aufBildschirm(0, 0, 0);
    zeiger('pointermove', mitte);
    bild(32);
    expect(meldungen.at(-1)).toBe(null);
    zeiger('pointerleave', mitte);
    expect(meldungen.filter((m) => m === null)).toHaveLength(1);
  });

  it('test_a3_vorschau_verlassen: pointerleave → sofort null, ausstehende Prüfung bringt es nicht zurück', () => {
    const { meldungen } = bereitMitSchild();
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(16);
    zeiger('pointermove', p);
    zeiger('pointerleave', p);
    expect(meldungen.at(-1)).toBe(null);
    bild(32);
    expect(meldungen.at(-1)).toBe(null);
    expect(objekte('vorschau')).toHaveLength(0);
  });

  it('test_a3_vorschau_touch: Finger → null, kein Schild', () => {
    const { meldungen } = bereitMitSchild();
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', p);
    bild(16);
    zeiger('pointerdown', { ...p, pointerType: 'touch', pointerId: 5 });
    expect(meldungen.at(-1)).toBe(null);
    bild(32);
    expect(meldungen.at(-1)).toBe(null);
    // Druck-Vorschau in 3D ist trotzdem da (DESIGN.md §6.2)
    expect(objekte('vorschau')).toHaveLength(1);
    zeiger('pointercancel', { ...p, pointerType: 'touch', pointerId: 5 });
  });

  it('Stift schwebt nicht (nur Maus)', () => {
    const { meldungen } = bereitMitSchild();
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', { ...p, pointerType: 'pen' });
    bild(16);
    expect(meldungen).toEqual([]);
  });

  it('unbekannte Zeigerart wird wie die Maus behandelt (kein Fehler)', () => {
    const { a, meldungen } = bereitMitSchild();
    const geklickt = [];
    a.beiKantenKlick((id) => geklickt.push(id));
    const p = aufBildschirm(-3.029, 0.01, 3.029);
    zeiger('pointermove', { ...p, pointerType: 'kinect' });
    bild(16);
    expect(meldungen.at(-1)).toMatchObject({ kantenId: 'vorne-0', art: 'setzen' });
    zeiger('pointerdown', { ...p, pointerType: 'kinect' });
    uhr = 50;
    zeiger('pointerup', { ...p, pointerType: 'kinect' });
    expect(geklickt).toEqual(['vorne-0']);
  });
});

describe('entsorge', () => {
  it('räumt ausstehende Bilder und Prüfungen ab', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    a.zeige(mitWaenden(2, 1, ['vorne-0']));
    zeiger('pointermove', { x: 300, y: 300 });
    a.entsorge();
    ansicht = null;
    expect(warteschlange.size).toBe(0);
  });
});
