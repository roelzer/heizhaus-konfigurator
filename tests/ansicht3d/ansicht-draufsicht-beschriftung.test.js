// @vitest-environment jsdom
// Schlussabnahme Runde 3 (docs/befundliste-m2.md F 23 und 25):
// 23 – Die Draufsicht passt das Modell wie die Startansicht ins freie Rechteck (Fläche minus
//      einpassRand_px ringsum, am Desktop minus Schriftfeld-Spalte rechts), samt Dachhöhe, Maßketten und
//      der Beschriftung in voller Bildgröße – für alle 16 Plattengrößen.
// 25 – Seitenbuchstabe und Maßzahl überdecken sich weder in der Startansicht noch in der Draufsicht
//      (Abstand der Kästen mindestens abstand.xxs), und Wände/Dach verdecken die Beschriftung nicht.
// Wie in ansicht.test.js ist nur der WebGLRenderer eine Attrappe; Kamera, Szene und Sprites sind echt.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';
import { exportAufnahmeVorgabe } from '../../src/export/layout.js';

const h = vi.hoisted(() => ({ renders: [] }));

vi.mock('three', async (importOriginal) => {
  const echt = await importOriginal();
  class AttrappenRenderer {
    constructor() {
      const leinwand = document.createElement('canvas');
      leinwand.getBoundingClientRect = () => ({ left: 0, top: 0, width: 912, height: 748, right: 912, bottom: 748 });
      leinwand.toDataURL = () => 'data:image/png;base64,TEST';
      this.domElement = leinwand;
      this.breite = 912;
      this.hoehe = 748;
    }

    setPixelRatio() {}

    getPixelRatio() { return 1; }

    getSize(ziel) { return ziel.set(this.breite, this.hoehe); }

    setSize(breite, hoehe) {
      this.breite = breite;
      this.hoehe = hoehe;
    }

    render(szene, kamera) {
      h.renders.push({ szene, kamera: kamera.clone(), breite: this.breite });
    }

    dispose() {}
  }
  return { ...echt, WebGLRenderer: AttrappenRenderer };
});

/** Fläche wie am Desktop (1280 × 800 minus Leiste und Kopf) mit der Schriftfeld-Spalte 340 + 2 · 16 px. */
const BREITE = 912;
const HOEHE = 748;
const DESKTOP = { verdeckung: () => ({ rechts_px: 372 }) };
/** freiesRechteck(912, 748, 372): Rand 32 px, Breite 912 − 64 − 372 = 476, Höhe 748 − 64 = 684. */
const FREI = { links: 32, oben: 32, rechts: 32 + 476, unten: 32 + 684 };
/** Halbe Plattenlänge je Raster: 6,058 / 2. */
const HALB = 3.029;
const GROESSEN = [1, 2, 3, 4].flatMap((x) => [1, 2, 3, 4].map((z) => [x, z]));

let warteschlange;
let ansicht;

function bild() {
  const faellig = [...warteschlange.values()];
  warteschlange.clear();
  for (const rueckruf of faellig) rueckruf(0);
}

function erzeuge() {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { get: () => BREITE });
  Object.defineProperty(container, 'clientHeight', { get: () => HOEHE });
  document.body.appendChild(container);
  ansicht = erzeugeAnsicht(container, DESKTOP);
  return ansicht;
}

function aufBild(punkt, kamera, breite = BREITE, hoehe = HOEHE) {
  kamera.updateMatrixWorld();
  const v = punkt.clone().project(kamera);
  return { x: ((v.x + 1) / 2) * breite, y: ((1 - v.y) / 2) * hoehe };
}

/**
 * Bildkasten eines Text-Sprites: feste Höhe userData.hoehe_px (mal `faktor` im Exportbild), Breite nach
 * Seitenverhältnis; `center` ist der Ankerpunkt im Kasten (three.js: x 0 = linker Rand, y 0 = unterer Rand).
 */
function kasten(sprite, kamera, { breite: bildBreite = BREITE, hoehe: bildHoehe = HOEHE, faktor = 1 } = {}) {
  const p = aufBild(sprite.getWorldPosition(new Vector3()), kamera, bildBreite, bildHoehe);
  const hoehe = sprite.userData.hoehe_px * faktor;
  const breite = hoehe * sprite.userData.seitenverhaeltnis;
  return {
    text: sprite.userData.text,
    links: p.x - sprite.center.x * breite,
    rechts: p.x + (1 - sprite.center.x) * breite,
    oben: p.y - (1 - sprite.center.y) * hoehe,
    unten: p.y + sprite.center.y * hoehe,
  };
}

function letzteAnsicht() {
  const { szene, kamera } = h.renders.at(-1);
  const sprites = [];
  szene.traverse((o) => { if (o.isSprite && o.userData.text !== undefined) sprites.push(o); });
  return { szene, kamera, sprites };
}

const TAN5 = Math.tan((5 * Math.PI) / 180);

/**
 * Eckpunkte des geneigten Dachs samt Überstand, von Hand: Fall quer über die kürzere Richtung (bei Gleichstand z);
 * Pult (quer 1 Modul): quer von −(halb + 0,15) bis halb + 0,30, Sattel: ± (halb + 0,30); entlang ± (halb + 0,15).
 * Tiefste Unterseite an der Traufkante 2,591 − 0,30 · tan 5°; höchste Oberseite 2,591 + Abstand · tan 5° + 0,1204584
 * mit Abstand 2 · halb + 0,15 (Pult) bzw. halb (Sattel).
 */
function dachEcken(rasterX, rasterZ) {
  const achseZ = rasterZ <= rasterX;
  const quer = achseZ ? rasterZ : rasterX;
  const entlang = achseZ ? rasterX : rasterZ;
  const hq = quer * HALB;
  const he = entlang * HALB;
  const pult = quer === 1;
  const qMin = pult ? -hq - 0.15 : -hq - 0.3;
  const qMax = hq + 0.3;
  const yMin = 2.591 - 0.3 * TAN5;
  const yMax = 2.591 + (pult ? 2 * hq + 0.15 : hq) * TAN5 + 0.12 / Math.cos((5 * Math.PI) / 180);
  const aus = [];
  for (const e of [-he - 0.15, he + 0.15]) {
    for (const q of [qMin, qMax]) {
      for (const y of [yMin, yMax]) aus.push(achseZ ? new Vector3(e, y, q) : new Vector3(q, y, e));
    }
  }
  return aus;
}

/** Modellecken: Platte (Unterseite −0,25 m) bis Wandhöhe 2,591 m; mit Dach zusätzlich die Ecken des geneigten Dachs. */
function ecken(rasterX, rasterZ, oben_m, mitDach = false) {
  const aus = mitDach ? dachEcken(rasterX, rasterZ) : [];
  for (const x of [-rasterX * HALB, rasterX * HALB]) {
    for (const y of [-0.25, oben_m]) {
      for (const z of [-rasterZ * HALB, rasterZ * HALB]) aus.push(new Vector3(x, y, z));
    }
  }
  return aus;
}

function imFreienRechteck({ x, y, links = x, rechts = x, oben = y, unten = y }) {
  // Toleranz ein Tausendstel Pixel: Bei 1-tiefen Häusern mit Dach ist der Text „6,058 m“ die einengende Marke und ragt
  // um höchstens 5,4e-5 px über den Rand (gemessen; Ursache vermutlich Gleitkomma-Rundung bei Float32-Sprite-Daten, in der
  // Größenordnung 1000 px · 6e-8) – ein Zwanzigtausendstel Pixel, nicht sichtbar, kein Verhalten. Alles darüber (auch 0,01 px) bleibt ein Fehler.
  const t = 1e-3;
  return links >= FREI.links - t && rechts <= FREI.rechts + t && oben >= FREI.oben - t && unten <= FREI.unten + t;
}

/** Lücke zwischen zwei Kästen (positiv = getrennt, negativ = überlappend). */
function luecke(a, b) {
  return Math.max(b.links - a.rechts, a.links - b.rechts, b.oben - a.unten, a.oben - b.unten);
}

beforeEach(() => {
  h.renders.length = 0;
  warteschlange = new Map();
  let naechsteId = 1;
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
  // Reduzierte Bewegung: Kamera springt sofort, kein Warten auf Animationen.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('devicePixelRatio', 1);
  // Breite wie Consolas/Segoe UI bei 24 px (doppelte Auflösung): rund 14 px je Zeichen, eher großzügig.
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '',
    measureText: (text) => ({ width: text.length * 16 }),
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

function konfigurationen(rasterX, rasterZ) {
  const leer = erzeugeKonfiguration(rasterX, rasterZ);
  return [
    { name: 'ohne Wände', konfig: leer, oben_m: 2.591 },
    { name: 'mit Dach', konfig: setzeDach(setzeAlleWaende(leer), true), oben_m: 2.591, mitDach: true },
  ];
}

describe('Draufsicht im freien Rechteck (Befund 23)', () => {
  // Rot, solange die Draufsicht nur über die Umkugel und die ganze Fläche eingepasst wird: 2×1 ragt
  // dann links aus dem Rechteck und rechts unter das Schriftfeld, die Maßzahl links wird abgeschnitten.
  it('test_a5_draufsicht_einpassen: alle 16 Größen, mit und ohne Dach – Ecken und Beschriftung im freien Rechteck', () => {
    const fehler = [];
    for (const [x, z] of GROESSEN) {
      for (const { name, konfig, oben_m, mitDach } of konfigurationen(x, z)) {
        const a = erzeuge();
        a.zeige(konfig);
        bild();
        a.draufsicht();
        bild();
        const { kamera, sprites } = letzteAnsicht();
        // Draufsicht: Blick (fast) senkrecht nach unten.
        const blick = kamera.getWorldDirection(new Vector3());
        if (blick.y > -0.999) fehler.push(`${x}×${z} ${name}: kein Blick von oben (${blick.y})`);
        for (const e of ecken(x, z, oben_m, mitDach)) {
          if (!imFreienRechteck(aufBild(e, kamera))) fehler.push(`${x}×${z} ${name}: Ecke ${e.toArray()}`);
        }
        for (const s of sprites) {
          if (!imFreienRechteck(kasten(s, kamera))) fehler.push(`${x}×${z} ${name}: Text „${s.userData.text}“`);
        }
        a.entsorge();
        ansicht = null;
      }
    }
    expect(fehler).toEqual([]);
  });

  it('test_a5_startansicht_beschriftung: auch in der Startansicht liegt die Beschriftung ganz im freien Rechteck', () => {
    const fehler = [];
    for (const [x, z] of GROESSEN) {
      for (const { name, konfig } of konfigurationen(x, z)) {
        const a = erzeuge();
        a.zeige(konfig);
        bild();
        const { kamera, sprites } = letzteAnsicht();
        for (const s of sprites) {
          if (!imFreienRechteck(kasten(s, kamera))) fehler.push(`${x}×${z} ${name}: Text „${s.userData.text}“`);
        }
        a.entsorge();
        ansicht = null;
      }
    }
    expect(fehler).toEqual([]);
  });

  it('Zurücksetzen nach der Draufsicht führt wieder in die Startansicht (schräg von oben)', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild();
    const start = letzteAnsicht().kamera.position.clone();
    a.draufsicht();
    bild();
    a.kameraZuruecksetzen();
    bild();
    expect(letzteAnsicht().kamera.position.distanceTo(start)).toBeLessThan(1e-6);
  });
});

describe('Exportbild mit der neuen Lage der Beschriftung', () => {
  // Rot, solange die Export-Einpassung nur die Ankerpunkte der Texte kennt: Seit Buchstabe und linke
  // Maßzahl an ihrem Punkt hängen statt mittig zu sitzen, reichen sie bei 4×4 von oben bis in den Rahmen.
  it('test_a7_export_beschriftung_im_rahmen: Start- und Draufsicht, alle 16 Größen – Texte innerhalb des Rahmens, nicht im Schriftfeld', () => {
    const vorgabe = exportAufnahmeVorgabe();
    const innen = tokens.export.rand_px + tokens.export.rahmen_px;
    const faktor = tokens.schrift.groesse.mass3dExport.px / tokens.schrift.groesse.mass3d.px;
    const feld = vorgabe.schriftfeld;
    const fehler = [];
    for (const [x, z] of GROESSEN) {
      for (const drauf of [false, true]) {
        const a = erzeuge();
        a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true));
        bild();
        if (drauf) {
          a.draufsicht();
          bild();
        }
        a.bildAufnehmen(vorgabe);
        const { szene, kamera } = h.renders.findLast((r) => r.breite === vorgabe.breite_px);
        const sprites = [];
        szene.traverse((o) => { if (o.isSprite && o.userData.text !== undefined) sprites.push(o); });
        for (const s of sprites) {
          const k = kasten(s, kamera, { breite: vorgabe.breite_px, hoehe: vorgabe.hoehe_px, faktor });
          const imRahmen = k.links >= innen && k.rechts <= vorgabe.breite_px - innen
            && k.oben >= innen && k.unten <= vorgabe.hoehe_px - innen;
          const imFeld = k.rechts > feld.links_px && k.links < feld.links_px + feld.breite_px
            && k.unten > feld.oben_px && k.oben < feld.oben_px + feld.hoehe_px;
          if (!imRahmen || imFeld) fehler.push(`${x}×${z} ${drauf ? 'Draufsicht' : 'Start'}: „${s.userData.text}“`);
        }
        a.entsorge();
        ansicht = null;
      }
    }
    expect(fehler).toEqual([]);
  });
});

describe('Seitenbuchstabe und Maßzahl (Befund 25)', () => {
  const MINDEST_px = tokens.abstand.xxs;

  function pruefeAbstand(kamera, sprites, wo, fehler) {
    const nach = new Map(sprites.map((s) => [s.userData.text, s]));
    const masszahlen = sprites.filter((s) => s.name === 'masstext');
    // Reihenfolge aus masskettenLage: zuerst vorne (Länge), dann links (Breite).
    const paare = [['V', masszahlen[0]], ['L', masszahlen[1]]];
    for (const [buchstabe, masszahl] of paare) {
      const abstand = luecke(kasten(nach.get(buchstabe), kamera), kasten(masszahl, kamera));
      if (abstand < MINDEST_px) fehler.push(`${wo}: ${buchstabe} ↔ „${masszahl.userData.text}“ ${abstand.toFixed(1)} px`);
    }
  }

  // Rot, solange Buchstabe und Maßzahl mittig auf derselben Linie liegen: In der Startansicht liegt der
  // Buchstabe nur rund 0,35 · 1,2 m tiefer im Bild – weniger als eine Zeilenhöhe.
  it('test_a13_seitenbuchstabe_masszahl_abstand: Start- und Draufsicht, alle 16 Größen, Abstand ≥ abstand.xxs', () => {
    const fehler = [];
    for (const [x, z] of GROESSEN) {
      const a = erzeuge();
      a.zeige(erzeugeKonfiguration(x, z));
      bild();
      let { kamera, sprites } = letzteAnsicht();
      pruefeAbstand(kamera, sprites, `${x}×${z} Start`, fehler);
      a.draufsicht();
      bild();
      ({ kamera, sprites } = letzteAnsicht());
      pruefeAbstand(kamera, sprites, `${x}×${z} Draufsicht`, fehler);
      a.entsorge();
      ansicht = null;
    }
    expect(fehler).toEqual([]);
  });

  // Rot, solange die Beschriftung den Tiefentest mitmacht: Die Oberkante der vorderen Wand liegt in der
  // Startansicht näher an der Kamera als die Maßzahl 1 m vor der Platte und schneidet sie an.
  // Rot, solange die linke Maßzahl mittig auf ihrer Linie sitzt: Dann reicht sie in der Draufsicht halb
  // über das dunkle Dach (dunkle Schrift auf dunklem Grund). Links neben der Linie bleibt sie außerhalb.
  it('test_a13_linke_masszahl_ausserhalb: Draufsicht mit Dach – linke Maßzahl ganz links vom Dach, alle 16 Größen', () => {
    const fehler = [];
    for (const [x, z] of GROESSEN) {
      const a = erzeuge();
      a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true));
      bild();
      a.draufsicht();
      bild();
      const { kamera, sprites } = letzteAnsicht();
      const links = kasten(sprites.filter((s) => s.name === 'masstext')[1], kamera);
      const dachLinks = Math.min(...ecken(x, z, 2.841).filter((e) => e.y > 0).map((e) => aufBild(e, kamera).x));
      if (links.rechts > dachLinks) fehler.push(`${x}×${z}: Maßzahl bis ${links.rechts.toFixed(1)} px, Dach ab ${dachLinks.toFixed(1)} px`);
      a.entsorge();
      ansicht = null;
    }
    expect(fehler).toEqual([]);
  });

  // Nur die Maßzahlen: Buchstaben der abgewandten Seiten dürfen hinter dem Haus verschwinden – über dem
  // dunklen Dach wären sie ohnehin kaum lesbar und wirkten, als gehörten sie zur Vorderseite.
  it('test_a13_masszahl_nicht_verdeckt: Maßzahlen werden über Wänden und Dach gezeichnet, Buchstaben nicht', () => {
    const a = erzeuge();
    a.zeige(setzeDach(setzeAlleWaende(erzeugeKonfiguration(4, 4)), true));
    bild();
    const { szene, sprites } = letzteAnsicht();
    expect(sprites).toHaveLength(6);
    let groessteReihenfolge = -Infinity;
    szene.traverse((o) => {
      if (!o.isSprite && (o.isMesh || o.isLineSegments)) groessteReihenfolge = Math.max(groessteReihenfolge, o.renderOrder);
    });
    const masszahlen = sprites.filter((s) => s.name === 'masstext');
    expect(masszahlen).toHaveLength(2);
    for (const s of masszahlen) {
      expect(s.material.depthTest).toBe(false);
      expect(s.material.depthWrite).toBe(false);
      expect(s.renderOrder).toBeGreaterThan(groessteReihenfolge);
    }
    for (const s of sprites.filter((o) => o.name === 'seitenLabel')) expect(s.material.depthTest).toBe(true);
  });
});
