// @vitest-environment jsdom
// Bedienung der Geräte in der 3D-Ansicht (A15–A19, A23; ARCHITEKTUR §6.2, DESIGN.md §13, §14, §20).
// Gleiche Attrappe wie ansicht.test.js: nur der WebGLRenderer ist ersetzt, Szene, Kamera, OrbitControls und
// Raycaster laufen echt. Bildwechsel und Uhr steuert der Test selbst.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, fuegeGeraetEin,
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
      h.protokoll.push({ art: 'render', sichtbar, position: kamera.position.clone() });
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

function zeiger(typ, { x = 0, y = 0, pointerType = 'mouse', pointerId = 1, button = 0 } = {}) {
  h.renderer.domElement.dispatchEvent(new PointerEvent(typ, {
    clientX: 10 + x, clientY: 20 + y, pointerType, pointerId, button, bubbles: true, cancelable: true,
  }));
}

/** Bildschirmpunkt (relativ zur Fläche) eines Weltpunkts mit der zuletzt gerenderten Kamera. */
function aufBildschirm(x, y, z) {
  h.kamera.updateMatrixWorld();
  const v = new Vector3(x, y, z).project(h.kamera);
  return { x: ((v.x + 1) / 2) * 800, y: ((1 - v.y) / 2) * 600 };
}

const objekte = (name) => h.szene.getObjectsByProperty('name', name);
const geraet = (index) => objekte('geraet').find((g) => g.userData.geraetIndex === index);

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

describe('Auswahl (A17)', () => {
  it('test_a17_auswahl: Tippen auf ein Gerät meldet seinen Index, Tippen ins Leere meldet null', () => {
    const a = erzeuge();
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    bild(0);
    const aufGeraet = aufBildschirm(0, 0, 0);
    zeiger('pointerdown', aufGeraet);
    zeiger('pointerup', aufGeraet);
    expect(aufstellung.beiAuswahl).toHaveBeenLastCalledWith(0);
    const leer = { x: 5, y: 5 };
    zeiger('pointerdown', leer);
    zeiger('pointerup', leer);
    expect(aufstellung.beiAuswahl).toHaveBeenLastCalledWith(null);
    expect(aufstellung.beiAuswahl).toHaveBeenCalledTimes(2);
  });

  it('test_a17_hover: Maus über dem Gerät meldet beiGeraetVorschau mit Bildschirmpunkt, daneben null', () => {
    const a = erzeuge();
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    bild(0);
    const p = aufBildschirm(0, 0, 0);
    zeiger('pointermove', p);
    bild(10);
    expect(aufstellung.beiGeraetVorschau).toHaveBeenLastCalledWith({ index: 0, x_px: p.x, y_px: p.y });
    zeiger('pointermove', { x: 5, y: 5 });
    bild(20);
    expect(aufstellung.beiGeraetVorschau).toHaveBeenLastCalledWith(null);
  });

  it('zustand() wird bei jedem zeige() abgefragt; ungültige Auswahl zeigt nichts Ausgewähltes', () => {
    const a = erzeuge();
    const k = mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 });
    zeige(a, k);
    zustand = { ausgewaehlt: 5, wartungZeigen: true };
    zeige(a, k);
    expect(aufstellung.zustand).toHaveBeenCalledTimes(2);
    expect(objekte('auswahlKontur')).toHaveLength(0);
  });

  it('test_a17_auswahl_darstellung: Kontur, Bodenrahmen, vier Abstandsmaße; Wartungsfläche doppelt so deckend', () => {
    const a = erzeuge();
    const k = mitGeraeten(haus(), { modell: 'ak150', x_dm: 0, z_dm: 0 });
    zeige(a, k);
    const vorher = objekte('wartungsflaeche')[0].children[0].material.opacity;
    zustand = { ausgewaehlt: 0, wartungZeigen: true };
    zeige(a, k);
    expect(objekte('auswahlKontur')).toHaveLength(1);
    expect(objekte('bodenrahmen')).toHaveLength(1);
    expect(objekte('abstandsmass')).toHaveLength(4);
    const nachher = objekte('wartungsflaeche')[0].children[0].material.opacity;
    expect(nachher).toBeCloseTo(2 * vorher, 9);
    // Abstand links: Gerätemitte 0, Grundfläche A/2 = 1,19 m; Innenrand −11,966 → 10,776 m.
    const links = objekte('abstandsmass').find((m) => m.userData.seite === 'links');
    expect(links.children.find((o) => o.isSprite).userData.beschriftung).toBe('10,78 m');
    const gang = objekte('mindestmassText')[0];
    expect(gang.userData.beschriftung).toBe('Gang mind. 1,40 m');
  });

  it('test_a17_zugeordnet: bei ausgewähltem Kessel bekommt der zugeordnete Aschebehälter einen Rahmen', () => {
    const a = erzeuge();
    const k = mitGeraeten(haus(), { modell: 'ak150', x_dm: 0, z_dm: 0 }, { modell: 'at400', x_dm: 0, z_dm: -30 });
    zeige(a, k);
    expect(objekte('zugeordnetRahmen')).toHaveLength(0);
    zustand = { ausgewaehlt: 0, wartungZeigen: true };
    zeige(a, k);
    expect(objekte('zugeordnetRahmen')).toHaveLength(1);
  });

  it('test_a19_hoehenlinie: ein zu hohes Gerät bekommt eine Höhenlinie bei 2,3 m, ein niedriges nicht', () => {
    const a = erzeuge();
    zeige(a, mitGeraeten(haus(), { modell: 'ak150', x_dm: -40, z_dm: 0 }, { modell: 'ra30', x_dm: 40, z_dm: 0 }));
    const linien = objekte('hoehenlinie');
    expect(linien).toHaveLength(1);
    expect(linien[0].userData.geraetIndex).toBe(0);
    const y = linien[0].children.find((o) => o.isLineSegments).geometry.getAttribute('position').getY(0);
    expect(y).toBeCloseTo(2.3, 6);
  });

  it('test_a18_schalter: wartungZeigen aus → keine Wartungsflächen, die Geräte bleiben', () => {
    const a = erzeuge();
    zustand = { ausgewaehlt: null, wartungZeigen: false };
    zeige(a, mitGeraeten(haus(), { modell: 'ak150', x_dm: 0, z_dm: 0 }));
    expect(objekte('wartungsflaeche')).toHaveLength(0);
    expect(objekte('geraet')).toHaveLength(1);
  });

  it('test_a7_bildaufnahme_geraete: Auswahl, Bodenrahmen, Abstandsmaße und Höhenlinie fehlen im Bild, Geräte und Wartungsflächen nicht', () => {
    const a = erzeuge();
    zustand = { ausgewaehlt: 0, wartungZeigen: true };
    zeige(a, mitGeraeten(haus(), { modell: 'ak150', x_dm: 0, z_dm: 0 }, { modell: 'at400', x_dm: 0, z_dm: -30 }));
    bild(0);
    h.protokoll.length = 0;
    a.bildAufnehmen(aufnahmeVorgabe());
    const gerendert = h.protokoll.find((p) => p.art === 'render').sichtbar;
    for (const name of ['auswahlKontur', 'bodenrahmen', 'abstandsmass', 'hoehenlinie', 'zugeordnetRahmen', 'mindestmassText']) {
      expect(gerendert, name).not.toContain(name);
    }
    for (const name of ['geraet', 'wartungsflaeche', 'hoehenkette']) expect(gerendert, name).toContain(name);
  });
});

describe('Ziehen mit der Maus (A17, A23)', () => {
  function vorbereiten() {
    const a = erzeuge();
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    bild(0);
    return a;
  }

  it('test_a17_ziehen_rastet: das Gerät folgt im 10-cm-Raster; Loslassen meldet die Lage in Dezimetern', () => {
    vorbereiten();
    const kameraVorher = h.kamera.position.clone();
    zeiger('pointerdown', aufBildschirm(0, 0, 0));
    zeiger('pointermove', aufBildschirm(1.04, 0, 0.26));
    expect(geraet(0).position.x).toBeCloseTo(1.0, 9);
    expect(geraet(0).position.z).toBeCloseTo(0.3, 9);
    expect(objekte('geraetGeist')).toHaveLength(0);
    zeiger('pointerup', aufBildschirm(1.04, 0, 0.26));
    expect(aufstellung.beiVerschieben).toHaveBeenCalledTimes(1);
    expect(aufstellung.beiVerschieben).toHaveBeenCalledWith({ index: 0, x_dm: 10, z_dm: 3 });
    bild(10);
    // Die Kamera blieb während des Ziehens gesperrt.
    expect(h.kamera.position.distanceTo(kameraVorher)).toBeCloseTo(0, 9);
    expect(aufstellung.beiAuswahl).not.toHaveBeenCalled();
  });

  it('test_a23_ziehen_ungueltig: in die Wand gezogen → rotes Geister-Gerät, das echte bleibt; Loslassen meldet trotzdem, ohne zeige() springt es zurück', () => {
    vorbereiten();
    zeiger('pointerdown', aufBildschirm(0, 0, 0));
    zeiger('pointermove', aufBildschirm(11.54, 0, 0));
    expect(objekte('geraetGeist')).toHaveLength(1);
    expect(geraet(0).position.x).toBeCloseTo(0, 9);
    zeiger('pointerup', aufBildschirm(11.54, 0, 0));
    expect(aufstellung.beiVerschieben).toHaveBeenCalledWith({ index: 0, x_dm: 115, z_dm: 0 });
    expect(objekte('geraetGeist')).toHaveLength(0);
    expect(geraet(0).position.x).toBeCloseTo(0, 9);
  });

  it('Loslassen an der Startstelle meldet kein Verschieben, sondern ist ein Tippen (Auswahl)', () => {
    vorbereiten();
    const p = aufBildschirm(0, 0, 0);
    zeiger('pointerdown', p);
    zeiger('pointerup', p);
    expect(aufstellung.beiVerschieben).not.toHaveBeenCalled();
    expect(aufstellung.beiAuswahl).toHaveBeenCalledWith(0);
  });

  it('Abbruch des Zeigers beim Ziehen meldet nichts und setzt das Gerät zurück', () => {
    vorbereiten();
    zeiger('pointerdown', aufBildschirm(0, 0, 0));
    zeiger('pointermove', aufBildschirm(1.04, 0, 0.26));
    zeiger('pointercancel', aufBildschirm(1.04, 0, 0.26));
    expect(aufstellung.beiVerschieben).not.toHaveBeenCalled();
    expect(geraet(0).position.x).toBeCloseTo(0, 9);
  });

  it('Finger ziehen kein Gerät in 3D: keine Verschiebung, keine Sperre der Kamera (AE-38)', () => {
    vorbereiten();
    const fingerA = { pointerType: 'touch', pointerId: 7 };
    zeiger('pointerdown', { ...aufBildschirm(0, 0, 0), ...fingerA });
    zeiger('pointermove', { ...aufBildschirm(1.04, 0, 0.26), ...fingerA });
    zeiger('pointerup', { ...aufBildschirm(1.04, 0, 0.26), ...fingerA });
    expect(aufstellung.beiVerschieben).not.toHaveBeenCalled();
    expect(objekte('geraetGeist')).toHaveLength(0);
    expect(geraet(0).position.x).toBeCloseTo(0, 9);
  });
});

describe('Einschweben (A16)', () => {
  it('test_a16_einschweben: ein neues Gerät startet bei einschwebenHoehe_m und sinkt in einschweben_ms auf den Boden', () => {
    const a = erzeuge();
    zeige(a, haus());
    bild(0);
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    expect(geraet(0).position.y).toBeCloseTo(tokens.geraete3d.einschwebenHoehe_m, 9);
    bild(0);
    bild(tokens.geraete3d.einschweben_ms);
    expect(geraet(0).position.y).toBeCloseTo(0, 9);
  });

  it('test_a16_einschweben_index: nur das eingefügte Gerät schwebt ein (Rückgängig an alter Stelle)', () => {
    const a = erzeuge();
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 40, z_dm: 0 }));
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: -40, z_dm: 0 }, { modell: 'ra30', x_dm: 40, z_dm: 0 }));
    expect(geraet(0).position.y).toBeCloseTo(tokens.geraete3d.einschwebenHoehe_m, 9);
    expect(geraet(1).position.y).toBeCloseTo(0, 9);
  });

  it('test_a16_reduzierte_bewegung: sofort am Boden', () => {
    reduziert = true;
    const a = erzeuge();
    zeige(a, haus());
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    expect(geraet(0).position.y).toBeCloseTo(0, 9);
  });

  it('test_a16_kein_einschweben_beim_entfernen_und_beim_ersten_zeigen: nichts schwebt', () => {
    const a = erzeuge();
    const zwei = mitGeraeten(haus(), { modell: 'ra30', x_dm: -40, z_dm: 0 }, { modell: 'ra30', x_dm: 40, z_dm: 0 });
    zeige(a, zwei);
    expect(geraet(0).position.y).toBeCloseTo(0, 9);
    expect(geraet(1).position.y).toBeCloseTo(0, 9);
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 40, z_dm: 0 }));
    expect(geraet(0).position.y).toBeCloseTo(0, 9);
  });

  it('test_a16_wartung_blendet_am_ende_ein: die Wartungsflächen des neuen Geräts erscheinen erst nach dem Einschweben', () => {
    const a = erzeuge();
    zeige(a, haus());
    zeige(a, mitGeraeten(haus(), { modell: 'ak150', x_dm: 0, z_dm: 0 }));
    expect(objekte('wartungsflaeche').every((f) => !f.visible)).toBe(true);
    bild(0);
    bild(tokens.geraete3d.einschweben_ms);
    expect(objekte('wartungsflaeche').every((f) => f.visible)).toBe(true);
  });
});

describe('Wandlagen und Dachaufbau in der Ansicht (A21, A22)', () => {
  it('test_a22_kamera_ohne_fahrt: beim Lagenwechsel passt sich die Kamera sofort an, ohne Fahrt', () => {
    const a = erzeuge();
    zeige(a, haus(1));
    bild(0);
    const vorher = h.protokoll.at(-1).position.clone();
    zeige(a, haus(2));
    bild(0);
    const sofort = h.protokoll.at(-1).position.clone();
    bild(2000);
    const spaeter = h.protokoll.at(-1).position.clone();
    expect(sofort.distanceTo(spaeter)).toBeCloseTo(0, 9);
    expect(sofort.length()).toBeGreaterThan(vorher.length());
  });

  it('test_a21_dach_senkt_mit_aufbau: Attika und Gefälle senken sich mit der Tragschicht', () => {
    const a = erzeuge();
    zeige(a, haus());
    zeige(a, haus(1, true));
    const hub = objekte('dach')[0].position.y;
    expect(hub).toBeGreaterThan(0);
    for (const name of ['attika', 'dachgefaelle', 'abdeckblech', 'ablauf']) {
      for (const teil of objekte(name)) expect(teil.position.y, name).toBeCloseTo(hub, 9);
    }
    bild(0);
    bild(tokens.bewegung.dachSenken_ms);
    for (const name of ['dach', 'attika', 'dachgefaelle']) {
      for (const teil of objekte(name)) expect(teil.position.y, name).toBeCloseTo(0, 9);
    }
  });

  it('test_a21_dachtext_bleibt_auf_dach: die Gefälletexte tragen ihre Höhe in der Position und senken sich relativ dazu', () => {
    const a = erzeuge();
    zeige(a, haus());
    zeige(a, haus(1, true));
    const texte = objekte('gefaelleText');
    expect(texte.length).toBeGreaterThan(0);
    const hub = objekte('dach')[0].position.y;
    const start = texte.map((t) => t.position.y);
    bild(0);
    bild(tokens.bewegung.dachSenken_ms);
    // Endhöhe = Starthöhe − Hub; die Dachfläche liegt über dem Ablauf (2,591 + 0,25 = 2,841 m).
    texte.forEach((t, i) => {
      expect(t.position.y).toBeCloseTo(start[i] - hub, 9);
      expect(t.position.y).toBeGreaterThan(2.841);
    });
  });

  it('test_a21_dachtext_reduzierte_bewegung: bei reduzierter Bewegung liegen die Texte sofort auf der Dachfläche', () => {
    reduziert = true;
    const a = erzeuge();
    zeige(a, haus());
    zeige(a, haus(1, true));
    for (const t of objekte('gefaelleText')) expect(t.position.y).toBeGreaterThan(2.841);
  });

  it('test_a21_dach_abheben_mit_aufbau: beim Abnehmen heben alle Dachteile ab und verschwinden danach', () => {
    const a = erzeuge();
    zeige(a, haus(1, true));
    zeige(a, haus());
    expect(objekte('attika').length).toBeGreaterThan(0);
    bild(0);
    bild(tokens.bewegung.dachAbheben_ms);
    for (const name of ['dach', 'attika', 'dachgefaelle', 'abdeckblech']) expect(objekte(name), name).toHaveLength(0);
  });
});

describe('ohne aufstellung (AE-23)', () => {
  it('test_ae23_ohne_aufstellung: Geräte und Wartungsflächen sichtbar, aber nicht auswählbar, nichts wirft', () => {
    const a = erzeuge({});
    const kantenKlick = vi.fn();
    a.beiKantenKlick(kantenKlick);
    zeige(a, mitGeraeten(haus(), { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    bild(0);
    expect(objekte('geraet')).toHaveLength(1);
    expect(objekte('wartungsflaeche')).toHaveLength(3);
    const p = aufBildschirm(0, 0, 0);
    zeiger('pointerdown', p);
    zeiger('pointermove', aufBildschirm(1.04, 0, 0.26));
    zeiger('pointerup', aufBildschirm(1.04, 0, 0.26));
    expect(kantenKlick).not.toHaveBeenCalled();
    expect(geraet(0).position.x).toBeCloseTo(0, 9);
    expect(objekte('auswahlKontur')).toHaveLength(0);
  });
});
