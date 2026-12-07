// @vitest-environment jsdom
// 3D-Ansicht nach der Meilenstein-Prüfung M1+M2 (docs/befundliste-m2.md): Aufnahme-Vorgabe statt
// Export-Tokens (R10), Einpassung ins freie Rechteck (T1, T10), Exportschrift (T10), Fokus-Streifen (T8),
// Bedienhinweis erst bei echter Kamerabewegung (T11), Werte aus den Tokens (T13, Licht-Abnahme).
// Wie in ansicht.test.js ist nur der WebGLRenderer eine Attrappe. Die Tokens sind hier an einigen
// Stellen bewusst verändert: So fällt auf, wenn der Code einen Wert fest eingebaut hat, statt ihn zu lesen.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, schalteWand, setzeAlleWaende, setzeDach,
} from '../../src/logik/konfiguration.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';
import { exportAufnahmeVorgabe } from '../../src/export/layout.js';

vi.mock('../../design/tokens.json', async (importOriginal) => {
  const echt = (await importOriginal()).default;
  const t = structuredClone(echt);
  t.szene3d.kamera.sichtfeld_grad = 50;
  t.szene3d.licht.umgebung = 1.7;
  t.szene3d.licht.richtung = 2.3;
  t.szene3d.licht.richtungVon_xyz = [1, 2, -3];
  t.bewegung.wandWachsen_ms = 260;
  t.bewegung.dachSenken_ms = 520;
  t.bewegung.dachAbheben_ms = 340;
  return { default: t };
});

const h = vi.hoisted(() => ({ protokoll: [], renderer: null, szene: null, kamera: null }));

vi.mock('three', async (importOriginal) => {
  const echt = await importOriginal();
  class AttrappenRenderer {
    constructor() {
      const leinwand = document.createElement('canvas');
      leinwand.setPointerCapture = () => {};
      leinwand.releasePointerCapture = () => {};
      leinwand.hasPointerCapture = () => false;
      leinwand.getBoundingClientRect = () => ({ left: 0, top: 0, width: 912, height: 748, right: 912, bottom: 748 });
      leinwand.toDataURL = () => {
        h.protokoll.push({ art: 'toDataURL' });
        return 'data:image/png;base64,TEST';
      };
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
      const masstext = [];
      szene.traverseVisible((o) => {
        sichtbar.push(o.name);
        if (o.name === 'masstext') masstext.push(o.scale.y);
      });
      h.protokoll.push({
        art: 'render',
        breite: this.breite,
        hoehe: this.hoehe,
        hintergrund: `#${szene.background.getHexString()}`,
        sichtbar,
        masstext,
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
let ansicht;
let flaeche;

function bild(zeit_ms = uhr) {
  uhr = zeit_ms;
  const faellig = [...warteschlange.values()];
  warteschlange.clear();
  for (const rueckruf of faellig) rueckruf(zeit_ms);
}

function erzeuge(optionen) {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { get: () => flaeche.breite });
  Object.defineProperty(container, 'clientHeight', { get: () => flaeche.hoehe });
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: flaeche.breite, height: flaeche.hoehe });
  document.body.appendChild(container);
  ansicht = optionen === undefined ? erzeugeAnsicht(container) : erzeugeAnsicht(container, optionen);
  return ansicht;
}

function zeiger(typ, { x = 100, y = 100, pointerType = 'mouse', pointerId = 1, button = 0 } = {}) {
  h.renderer.domElement.dispatchEvent(new PointerEvent(typ, {
    clientX: x, clientY: y, pointerType, pointerId, button, bubbles: true, cancelable: true,
  }));
}

/** Bildpunkt eines Weltpunkts mit einer gerenderten Kamera (inklusive Bildversatz). */
function aufBild(punkt, kamera, breite, hoehe) {
  kamera.updateMatrixWorld();
  const v = punkt.clone().project(kamera);
  return { x: ((v.x + 1) / 2) * breite, y: ((1 - v.y) / 2) * hoehe };
}

function ecken(rasterX, rasterZ, oben_m) {
  const aus = [];
  for (const x of [-rasterX * 3.029, rasterX * 3.029]) {
    for (const y of [-0.25, oben_m]) {
      for (const z of [-rasterZ * 3.029, rasterZ * 3.029]) aus.push(new Vector3(x, y, z));
    }
  }
  return aus;
}

/** Desktop: Die Oberfläche meldet die Schriftfeld-Spalte (340 + 2 · 16 px) als verdeckt (W-N1). */
const DESKTOP = { verdeckung: () => ({ rechts_px: 372 }) };

const exportRender = () => h.protokoll.find((e) => e.art === 'render' && e.breite === 1600);

beforeEach(() => {
  h.protokoll.length = 0;
  warteschlange = new Map();
  naechsteId = 1;
  uhr = 0;
  flaeche = { breite: 912, hoehe: 748 };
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
  // Die Ansicht fragt nur noch die reduzierte Bewegung selbst ab (R11); die Anordnung kommt über verdeckung.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('devicePixelRatio', 1);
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

describe('bildAufnehmen(vorgabe) (R10, W2)', () => {
  // Rot, solange die Ansicht die Werte selbst aus tokens.export liest und die Vorgabe ignoriert.
  it('test_a7_vorgabe_fehlt: ohne oder mit unvollständiger Vorgabe → verständlicher Fehler, kein Bild', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    expect(() => a.bildAufnehmen()).toThrow(/Vorgabe/);
    const { schriftfeld, ...ohneSchriftfeld } = exportAufnahmeVorgabe();
    expect(schriftfeld).toBeDefined();
    expect(() => a.bildAufnehmen(ohneSchriftfeld)).toThrow(/Vorgabe/);
    const { rand_px: rand, ...ohneRand } = exportAufnahmeVorgabe();
    expect(rand).toBe(24);
    expect(() => a.bildAufnehmen(ohneRand)).toThrow(/Vorgabe ist unvollständig/);
    expect(() => a.bildAufnehmen({ ...exportAufnahmeVorgabe(), breite_px: 0 })).toThrow(/Vorgabe/);
    expect(() => a.bildAufnehmen({ ...exportAufnahmeVorgabe(), hintergrund: '' })).toThrow(/Vorgabe/);
    expect(h.protokoll.some((e) => e.art === 'toDataURL')).toBe(false);
  });

  it('test_a7_vorgabe_genutzt: Größe und Hintergrund kommen aus der Vorgabe', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(1, 1));
    bild(0);
    h.protokoll.length = 0;
    const vorgabe = {
      breite_px: 1200,
      hoehe_px: 900,
      hintergrund: '#102030',
      rand_px: 20,
      schriftfeld: { links_px: 800, oben_px: 600, breite_px: 380, hoehe_px: 280 },
    };
    const aufnahme = a.bildAufnehmen(vorgabe);
    expect(aufnahme).toEqual({ dataUrl: 'data:image/png;base64,TEST', breite_px: 1200, hoehe_px: 900 });
    const iBild = h.protokoll.findIndex((e) => e.art === 'toDataURL');
    const gerendert = h.protokoll[iBild - 1];
    expect(gerendert).toMatchObject({ art: 'render', breite: 1200, hoehe: 900, hintergrund: '#102030' });
    // Schriftfeld-Ecke (800 | 600) mit 32 px Abstand: das Modell bleibt links von x = 768.
    for (const p of ecken(1, 1, 2.591)) {
      expect(aufBild(p, gerendert.kamera, 1200, 900).x).toBeLessThanOrEqual(768 + 1e-6);
    }
  });
});

describe('Export-Einpassung (T10)', () => {
  // Rot, solange das Modell bis an den Rahmen (24 px) und über das Schriftfeld reicht.
  it('test_a7_export_einpassung: 2×1 und 4×4 mit Dach liegen links vom Schriftfeld, 48 px vom Bildrand', () => {
    for (const [x, z] of [[2, 1], [4, 4], [1, 4]]) {
      const a = erzeuge();
      a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true));
      bild(0);
      h.protokoll.length = 0;
      a.bildAufnehmen(exportAufnahmeVorgabe());
      const k = exportRender().kamera;
      for (const p of ecken(x, z, 2.841)) {
        const b = aufBild(p, k, 1600, 1000);
        expect(b.x, `${x}×${z}`).toBeGreaterThanOrEqual(48 - 1e-6);
        expect(b.x, `${x}×${z}`).toBeLessThanOrEqual(1040 - 32 + 1e-6);
        expect(b.y, `${x}×${z}`).toBeGreaterThanOrEqual(48 - 1e-6);
        expect(b.y, `${x}×${z}`).toBeLessThanOrEqual(1000 - 48 + 1e-6);
      }
      a.entsorge();
      ansicht = null;
    }
  });

  // Rot, solange die Maßzahlen im Export wie am Bildschirm 12 px groß sind.
  it('test_a7_export_masszahl_20px: Maßzahlen im Exportbild 20 px statt 12 px', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    h.protokoll.length = 0;
    a.bildAufnehmen(exportAufnahmeVorgabe());
    // Zeilenhöhe 14 · 20 / 12 px auf 1000 px Bildhöhe, Sichtfeld 50° (Tokens dieses Tests).
    const erwartet = (2 * Math.tan((25 * Math.PI) / 180) * (14 * 20 / 12)) / 1000;
    for (const wert of exportRender().masstext) expect(wert).toBeCloseTo(erwartet, 9);
    expect(exportRender().masstext).toHaveLength(2);
  });
});

describe('Startansicht im freien Rechteck (T1)', () => {
  // Rot, solange die Startansicht die ganze Fläche nutzt und das Haus unter das Schriftfeld ragt.
  it('test_a5_start_desktop: 4×4 mit Dach liegt links der Schriftfeld-Spalte (x ≤ 912 − 372 − 32)', () => {
    const a = erzeuge(DESKTOP);
    a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(4, 4)), true));
    bild(0);
    const k = h.kamera.clone();
    for (const p of ecken(4, 4, 2.841)) {
      const b = aufBild(p, k, 912, 748);
      expect(b.x).toBeGreaterThanOrEqual(32 - 1e-6);
      expect(b.x).toBeLessThanOrEqual(508 + 1e-6);
      expect(b.y).toBeGreaterThanOrEqual(32 - 1e-6);
      expect(b.y).toBeLessThanOrEqual(716 + 1e-6);
    }
  });

  it('nach der Bildaufnahme gilt der Bildversatz der Startansicht wieder', () => {
    const a = erzeuge(DESKTOP);
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    const vorher = h.kamera.view ? { ...h.kamera.view } : null;
    expect(vorher?.enabled).toBe(true);
    h.protokoll.length = 0;
    a.bildAufnehmen(exportAufnahmeVorgabe());
    const danach = h.protokoll.filter((e) => e.art === 'render').at(-1).kamera;
    expect(danach.view.enabled).toBe(true);
    expect(danach.view.offsetX).toBeCloseTo(vorher.offsetX, 9);
    expect(danach.view.offsetY).toBeCloseTo(vorher.offsetY, 9);
  });

  it('Handy: kein Bildversatz (das Modell liegt mittig)', () => {
    flaeche = { breite: 390, hoehe: 400 };
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    expect(h.kamera.view === null || h.kamera.view.enabled === false).toBe(true);
    for (const p of ecken(2, 1, 2.591)) {
      const b = aufBild(p, h.kamera.clone(), 390, 400);
      expect(b.x).toBeGreaterThanOrEqual(32 - 1e-6);
      expect(b.x).toBeLessThanOrEqual(358 + 1e-6);
    }
  });
});

describe('Fokus in 3D (T8)', () => {
  it('test_a13_fokus3d_streifen: zeigeFokus zeigt Kontur und Streifen, im Exportbild beide aus', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    a.zeigeFokus('vorne-0');
    bild(0);
    expect(h.szene.getObjectsByProperty('name', 'fokus')).toHaveLength(1);
    expect(h.szene.getObjectsByProperty('name', 'fokusStreifen')).toHaveLength(1);
    h.protokoll.length = 0;
    a.bildAufnehmen(exportAufnahmeVorgabe());
    expect(exportRender().sichtbar).not.toContain('fokusStreifen');
    a.zeigeFokus(null);
    bild(10);
    expect(h.szene.getObjectsByProperty('name', 'fokusStreifen')).toHaveLength(0);
  });
});

describe('Kamerabewegung (T11)', () => {
  // Rot, solange schon das Drücken (OrbitControls „start“) als Bewegung gemeldet wird.
  it('test_a5_bedienhinweis_klick: reiner Klick meldet keine Kamerabewegung', () => {
    const a = erzeuge();
    const bewegt = vi.fn();
    a.beiKameraBewegung(bewegt);
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    zeiger('pointerdown');
    uhr = 50;
    zeiger('pointerup');
    expect(bewegt).not.toHaveBeenCalled();
  });

  it('test_a5_bedienhinweis_zoom: Mausrad verändert die Ansicht → Kamerabewegung gemeldet', () => {
    const a = erzeuge();
    const bewegt = vi.fn();
    a.beiKameraBewegung(bewegt);
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    h.renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    expect(bewegt).toHaveBeenCalled();
  });

  it('Kamerafahrt nach Größenwechsel meldet keine Kamerabewegung (nur Nutzereingaben zählen)', () => {
    const a = erzeuge();
    const bewegt = vi.fn();
    a.beiKameraBewegung(bewegt);
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    a.zeige(erzeugeKonfiguration(4, 4));
    bild(100);
    bild(500);
    a.draufsicht();
    bild(1000);
    bild(1500);
    expect(bewegt).not.toHaveBeenCalled();
  });
});

describe('Werte aus den Tokens (T13, Licht-Abnahme)', () => {
  // Rot, solange Sichtfeld, Lichtrichtung oder Animationsdauern fest im Code stehen.
  it('test_a13_kamera_sichtfeld: Sichtfeld aus szene3d.kamera.sichtfeld_grad', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild(0);
    expect(h.kamera.fov).toBe(50);
  });

  it('test_a4_licht_abnahme: Lichtstärken, Lichtrichtung und Dachfarbe aus den Tokens', () => {
    const a = erzeuge();
    a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true));
    bild(0);
    const umgebung = h.szene.children.find((o) => o.isAmbientLight);
    const sonne = h.szene.children.find((o) => o.isDirectionalLight);
    expect(umgebung.intensity).toBe(1.7);
    expect(sonne.intensity).toBe(2.3);
    const richtung = sonne.position.clone().sub(sonne.target.position).normalize();
    const soll = new Vector3(1, 2, -3).normalize();
    expect(richtung.distanceTo(soll)).toBeLessThan(1e-9);
    const dach = h.szene.getObjectsByProperty('name', 'dach')[0];
    expect(`#${dach.material.color.getHexString()}`).toBe(tokens.szene3d.dach.wert.toLowerCase());
    expect(dach.material.type).toBe('MeshLambertMaterial');
  });

  it('test_a13_dauer_wand_dach: Wand wächst wandWachsen_ms, Dach senkt sich dachSenken_ms, hebt ab dachAbheben_ms', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(1, 1));
    bild(0);
    uhr = 1000;
    a.zeige(schalteWand(erzeugeKonfiguration(1, 1), 'vorne-0'));
    bild(1000);
    bild(1250);
    const wand = h.szene.getObjectsByProperty('name', 'wand')[0];
    expect(wand.scale.y).toBeLessThan(1);
    bild(1260);
    expect(wand.scale.y).toBe(1);

    const voll = setzeAlleWaende(erzeugeKonfiguration(1, 1));
    a.zeige(voll);
    bild(2000);
    uhr = 3000;
    a.zeige(setzeDach(voll, true));
    bild(3000);
    bild(3510);
    const dach = h.szene.getObjectsByProperty('name', 'dach')[0];
    expect(dach.position.y).toBeGreaterThan(0);
    bild(3520);
    expect(dach.position.y).toBe(0);

    uhr = 4000;
    a.zeige(voll);
    bild(4000);
    bild(4330);
    expect(h.szene.getObjectsByProperty('name', 'dachAbnehmen')).toHaveLength(1);
    bild(4340);
    expect(h.szene.getObjectsByProperty('name', 'dachAbnehmen')).toHaveLength(0);
  });
});
