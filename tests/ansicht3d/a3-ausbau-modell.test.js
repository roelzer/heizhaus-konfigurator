// Innenwände und Öffnungen in 3D (A24, A25; Bauplan A3-T2, DESIGN.md §22.2/§22.3, AE-48). Läuft in Node ohne WebGL.
// Erwartete Werte von Hand:
// - Platte 2 × 1: x ±6,058, z ±3,029. Wanddicke 0,15 → Mittellinie der vorderen Wand z = 3,029 − 0,075 = 2,954,
//   der linken Wand x = −6,058 + 0,075 = −5,983. Lichte Höhe 2,30 m je Lage.
// - Öffnungsflächen 1 cm vor der Wand: Mittellinie ± (0,075 + 0,01) = ± 0,085.
// - rt3522 (3,50 × 2,20) an vorne-0, pos 30 dm: Mitte x = −6,058 + 3,0 = −3,058 → x −4,808 … −1,308.
//   Wickelkasten 0,40 × 0,40 innen (zur Plattenmitte, also −z) an der inneren Fläche z 2,869 → z 2,469 … 2,869;
//   Unterkante min(2,20; 2,30 − 0,40) = 1,90, Oberkante 2,30.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Box3, LineSegments, Mesh, Sprite } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeLagen, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
} from '../../src/logik/konfiguration.js';
import { baueInnenausbau } from '../../src/ansicht3d/ausbau-modell.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
const haus = (lagen = 1) => setzeLagen(setzeAlleWaende(erzeugeKonfiguration(2, 1)), lagen);
const mitWand = (konfig, wand) => ok(fuegeInnenwandHinzu(konfig, wand));
const mitOeffnung = (konfig, modell, wand, pos_dm) => ok(fuegeOeffnungHinzu(konfig, { modell, wand, pos_dm }));
const QUER = { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 };

function huelle(objekt) {
  objekt.updateMatrixWorld(true);
  const b = new Box3();
  objekt.traverse((o) => { if (o instanceof Mesh) b.union(new Box3().setFromObject(o, true)); });
  return b;
}
function erwarteHuelle(b, [x0, x1], [y0, y1], [z0, z1]) {
  expect(b.min.x).toBeCloseTo(x0, 6);
  expect(b.max.x).toBeCloseTo(x1, 6);
  expect(b.min.y).toBeCloseTo(y0, 6);
  expect(b.max.y).toBeCloseTo(y1, 6);
  expect(b.min.z).toBeCloseTo(z0, 6);
  expect(b.max.z).toBeCloseTo(z1, 6);
}
function alle(objekt, name) {
  const aus = [];
  objekt.traverse((o) => { if (o.name === name) aus.push(o); });
  return aus;
}
/** Zahl der Linienstücke (je zwei Punkte) aller Linien mit diesem Namen. */
function linienStuecke(objekt, name) {
  return alle(objekt, name).reduce((n, l) => n + l.geometry.getAttribute('position').count / 2, 0);
}
const kinder = (gruppe, name) => gruppe.children.filter((o) => o.name === name);

describe('Innenwand in 3D (A24)', () => {
  it('test_a24_innenwand_3d: Quader aus der Mittellinie, Wanddicke quer, Höhe = lichte Raumhöhe', () => {
    const gruppe = baueInnenausbau(mitWand(haus(), QUER), null);
    expect(gruppe.name).toBe('innenausbau');
    const [wand] = kinder(gruppe, 'innenwand');
    expect(wand.userData.innenwand).toBe(0);
    erwarteHuelle(huelle(wand), [-0.075, 0.075], [0, 2.3], [-2, 2]);
    expect(wand.material.color.getHexString()).toBe(tokens.innenausbau3d.innenwand.wert.slice(1).toLowerCase());
    const [linie] = wand.children.filter((o) => o instanceof LineSegments);
    expect(linie.material.color.getHexString()).toBe(tokens.szene3d.wandKante.wert.slice(1).toLowerCase());
  });

  it('längs liegende Wand und zwei Wandlagen: Rechteck quer in z, Höhe 2 × 2,30', () => {
    const k = mitWand(mitWand(haus(2), QUER), { x1_dm: -20, z1_dm: 5, x2_dm: 10, z2_dm: 5 });
    const waende = kinder(baueInnenausbau(k, null), 'innenwand');
    expect(waende.map((w) => w.userData.innenwand)).toEqual([0, 1]);
    erwarteHuelle(huelle(waende[1]), [-2, 1], [0, 4.6], [0.425, 0.575]);
  });

  it('ohne Innenwände und Öffnungen ist die Gruppe leer', () => {
    expect(baueInnenausbau(haus(), null).children).toHaveLength(0);
  });

  it('Auswahl einer Innenwand: nur diese bekommt eine Auswahl-Kontur in geraete3d.auswahl', () => {
    const k = mitWand(mitWand(haus(), QUER), { x1_dm: -20, z1_dm: 5, x2_dm: 10, z2_dm: 5 });
    const waende = kinder(baueInnenausbau(k, { art: 'innenwand', index: 1 }), 'innenwand');
    expect(alle(waende[0], 'auswahlKontur')).toHaveLength(0);
    const [auswahl] = alle(waende[1], 'auswahlKontur');
    expect(auswahl.material.color.getHexString()).toBe(tokens.geraete3d.auswahl.wert.slice(1).toLowerCase());
    // Gleiche Nummer, andere Art: keine Innenwand hervorgehoben.
    const andere = baueInnenausbau(k, { art: 'oeffnung', index: 1 });
    expect(alle(andere, 'auswahlKontur')).toHaveLength(0);
  });
});

describe('Öffnungen in 3D (A25)', () => {
  it('test_a25_oeffnung_3d: Rolltor an vorne-0 – Fläche auf beiden Wandseiten, Wickelkasten innen oben', () => {
    const k = mitOeffnung(haus(), 'rt3522', 'vorne-0', 30);
    const [oeffnung] = kinder(baueInnenausbau(k, null), 'oeffnung');
    expect(oeffnung.userData).toEqual({ oeffnung: 0, typ: 'rolltor' });
    const flaechen = alle(oeffnung, 'oeffnungFlaeche');
    expect(flaechen).toHaveLength(2);
    const lagen = flaechen.map((f) => huelle(f)).sort((a, b) => a.min.z - b.min.z);
    erwarteHuelle(lagen[0], [-4.808, -1.308], [0, 2.2], [2.869, 2.869]);
    erwarteHuelle(lagen[1], [-4.808, -1.308], [0, 2.2], [3.039, 3.039]);
    expect(flaechen[0].material.color.getHexString()).toBe(tokens.innenausbau3d.tor.wert.slice(1).toLowerCase());
    const [kasten] = alle(oeffnung, 'rolltorKasten');
    erwarteHuelle(huelle(kasten), [-4.808, -1.308], [1.9, 2.3], [2.469, 2.869]);
    // Lamellen alle 0,10 m: 0,1 … 2,1 → 21 Linien je Seite.
    expect(linienStuecke(oeffnung, 'torLinien')).toBe(42);
  });

  it('Rolltor bei zwei Wandlagen: Wickelkasten direkt über der Öffnung (Unterkante = Oberkante 2,20)', () => {
    const k = mitOeffnung(haus(2), 'rt3522', 'vorne-0', 30);
    const [kasten] = alle(baueInnenausbau(k, null), 'rolltorKasten');
    erwarteHuelle(huelle(kasten), [-4.808, -1.308], [2.2, 2.6], [2.469, 2.869]);
  });

  it('Sektionaltor: Paneelfugen alle 0,50 m (0,5 … 2,0 → 4 je Seite), kein Wickelkasten', () => {
    const k = mitOeffnung(haus(), 'st3022', 'vorne-0', 30);
    const gruppe = baueInnenausbau(k, null);
    expect(linienStuecke(gruppe, 'torLinien')).toBe(8);
    expect(alle(gruppe, 'rolltorKasten')).toHaveLength(0);
  });

  it('Tür in der linken Außenwand: Flächen bei x −5,983 ± 0,085, Blatt-Farbe, Zarge und Griff', () => {
    const k = mitOeffnung(haus(), 'tu1021', 'links-0', 30);
    const [oeffnung] = kinder(baueInnenausbau(k, null), 'oeffnung');
    expect(oeffnung.userData).toEqual({ oeffnung: 0, typ: 'tuer' });
    const lagen = alle(oeffnung, 'oeffnungFlaeche').map((f) => huelle(f)).sort((a, b) => a.min.x - b.min.x);
    expect(lagen).toHaveLength(2);
    erwarteHuelle(lagen[0], [-6.068, -6.068], [0, 2.1], [-0.529, 0.471]);
    erwarteHuelle(lagen[1], [-5.898, -5.898], [0, 2.1], [-0.529, 0.471]);
    const [flaeche] = alle(oeffnung, 'oeffnungFlaeche');
    expect(flaeche.material.color.getHexString()).toBe(tokens.innenausbau3d.tuerBlatt.wert.slice(1).toLowerCase());
    const [zarge] = flaeche.children.filter((o) => o.name === 'kontur');
    expect(zarge.material.color.getHexString()).toBe(tokens.innenausbau3d.tuerZarge.wert.slice(1).toLowerCase());
    expect(linienStuecke(oeffnung, 'tuerGriff')).toBe(2);
  });

  it('Tür in einer Innenwand: Mitte auf der Innenwand, Flächen bei x ± 0,085', () => {
    const k = mitOeffnung(mitWand(haus(), QUER), 'tu1021', 'innen-0', 20);
    const lagen = alle(baueInnenausbau(k, null), 'oeffnungFlaeche').map((f) => huelle(f)).sort((a, b) => a.min.x - b.min.x);
    erwarteHuelle(lagen[0], [-0.085, -0.085], [0, 2.1], [-0.5, 0.5]);
    erwarteHuelle(lagen[1], [0.085, 0.085], [0, 2.1], [-0.5, 0.5]);
  });

  it('Zuluft: Gitter ab Unterkante 0,30 m, Lamellen alle 0,03 m (9 je Seite)', () => {
    const k = mitOeffnung(haus(), 'zl3030', 'vorne-0', 10);
    const gruppe = baueInnenausbau(k, null);
    const lagen = alle(gruppe, 'oeffnungFlaeche').map((f) => huelle(f)).sort((a, b) => a.min.z - b.min.z);
    erwarteHuelle(lagen[0], [-5.208, -4.908], [0.3, 0.6], [2.869, 2.869]);
    expect(alle(gruppe, 'oeffnungFlaeche')[0].material.color.getHexString())
      .toBe(tokens.innenausbau3d.lueftungGitter.wert.slice(1).toLowerCase());
    expect(linienStuecke(gruppe, 'gitterLinien')).toBe(18);
  });

  it('Auswahl einer Öffnung: Auswahl-Kontur nur an dieser; Kürzel „ZL“ nur bei Auswahl und mit Beschriftung', () => {
    const k = mitOeffnung(mitOeffnung(haus(), 'zl3030', 'vorne-0', 10), 'al3030', 'hinten-0', 10);
    const ohne = baueInnenausbau(k, null, { beschriftung: false });
    expect(alle(ohne, 'auswahlKontur')).toHaveLength(0);
    const gewaehlt = kinder(baueInnenausbau(k, { art: 'oeffnung', index: 0 }, { beschriftung: false }), 'oeffnung');
    expect(alle(gewaehlt[0], 'auswahlKontur').length).toBeGreaterThan(0);
    expect(alle(gewaehlt[1], 'auswahlKontur')).toHaveLength(0);
    expect(alle(gewaehlt[0], 'oeffnungKuerzel')).toHaveLength(0);

    const ctx = { font: '', fillStyle: '', textAlign: '', textBaseline: '', measureText: (t) => ({ width: t.length * 10 }), fillText() {} };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const mitText = kinder(baueInnenausbau(k, { art: 'oeffnung', index: 1 }), 'oeffnung');
    const [kuerzel] = alle(mitText[1], 'oeffnungKuerzel');
    expect(kuerzel).toBeInstanceOf(Sprite);
    expect(kuerzel.userData.beschriftung).toBe('AL');
    expect(alle(mitText[0], 'oeffnungKuerzel')).toHaveLength(0);
  });

  it('ungültige Auswahl (fremde Art, Nummer außerhalb) hebt nichts hervor und wirft nicht', () => {
    const k = mitOeffnung(mitWand(haus(), QUER), 'tu1021', 'innen-0', 20);
    for (const auswahl of [{ art: 'rauchrohr', index: 0 }, { art: 'oeffnung', index: 7 }, { art: 'innenwand', index: -1 }]) {
      expect(alle(baueInnenausbau(k, auswahl, { beschriftung: false }), 'auswahlKontur')).toHaveLength(0);
    }
  });
});
