// Szeneninhalt in Metern (DESIGN.md §6.1/§6.2, ARCHITEKTUR §6). Läuft in Node ohne WebGL:
// geprüft werden Geometrie, Namen und Treffer-Kennzeichen der three.js-Objekte.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Box3, Vector3, MathUtils, setConsoleFunction } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
} from '../../src/logik/konfiguration.js';
import {
  baueSzenenInhalt,
  baueVorschau,
  baueFokus,
  entsorgeSzenenInhalt,
} from '../../src/ansicht3d/szene.js';
import { einpassung, startPosition, draufsichtPosition, maxNeigung_rad } from '../../src/ansicht3d/kamera.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';

const s3d = tokens.szene3d;

function mitWaenden(rasterX, rasterZ, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(rasterX, rasterZ));
}

function inhalt(konfig) {
  return baueSzenenInhalt(konfig, { beschriftung: false });
}

function kinder(gruppe, name) {
  return gruppe.children.filter((o) => o.name === name);
}

function ids(objekte) {
  return new Set(objekte.map((o) => o.userData.kantenId));
}

function box(objekt) {
  return new Box3().setFromObject(objekt);
}

function erwarteBox(b, [minX, maxX], [minY, maxY], [minZ, maxZ]) {
  expect(b.min.x).toBeCloseTo(minX, 6);
  expect(b.max.x).toBeCloseTo(maxX, 6);
  expect(b.min.y).toBeCloseTo(minY, 6);
  expect(b.max.y).toBeCloseTo(maxY, 6);
  expect(b.min.z).toBeCloseTo(minZ, 6);
  expect(b.max.z).toBeCloseTo(maxZ, 6);
}

function hexVon(material) {
  return `#${material.color.getHexString()}`.toLowerCase();
}

describe('baueSzenenInhalt', () => {
  it('test_a1_platte_3x2: Platte 18,174 × 0,25 × 12,116 m, Oberkante y = 0', () => {
    const platten = kinder(inhalt(erzeugeKonfiguration(3, 2)), 'platte');
    expect(platten).toHaveLength(1);
    erwarteBox(box(platten[0]), [-9.087, 9.087], [-0.25, 0], [-6.058, 6.058]);
    expect(platten[0].userData.trefferArt).toBe('platte');
  });

  it('test_a2_wand_mesh: 1×1 nur vorne-0 → genau eine Wand außen bündig, Dicke nach innen', () => {
    const waende = kinder(inhalt(mitWaenden(1, 1, ['vorne-0'])), 'wand');
    expect(waende).toHaveLength(1);
    expect(waende[0].userData).toMatchObject({ kantenId: 'vorne-0', trefferArt: 'wand' });
    erwarteBox(box(waende[0]), [-3.029, 3.029], [0, 2.591], [2.879, 3.029]);
  });

  it('test_a2_wand_gehrung: an der Ecke mit Nachbarwand ist die Innenseite verkürzt', () => {
    const gruppe = inhalt(mitWaenden(1, 1, ['vorne-0', 'links-0']));
    const vorne = kinder(gruppe, 'wand').find((o) => o.userData.kantenId === 'vorne-0');
    // Außen bleibt die volle Länge; innen (z = 2,879) beginnt die Wand erst bei x = −2,879.
    erwarteBox(box(vorne), [-3.029, 3.029], [0, 2.591], [2.879, 3.029]);
    const innen = vorne.geometry.attributes.position;
    let kleinstesInnenX = Infinity;
    for (let i = 0; i < innen.count; i += 1) {
      if (Math.abs(innen.getZ(i) - 2.879) < 1e-6) kleinstesInnenX = Math.min(kleinstesInnenX, innen.getX(i));
    }
    expect(kleinstesInnenX).toBeCloseTo(-2.879, 6);
  });

  it('test_a3_markierung_frei: Markierung, Band und Geist genau an den freien Abschnitten', () => {
    const gruppe = inhalt(mitWaenden(2, 1, ['hinten-0', 'links-0']));
    const frei = new Set(['hinten-1', 'rechts-0', 'vorne-0', 'vorne-1']);
    expect(ids(kinder(gruppe, 'markierung'))).toEqual(frei);
    expect(ids(kinder(gruppe, 'trefferband'))).toEqual(frei);
    expect(ids(kinder(gruppe, 'geist'))).toEqual(frei);
    expect(ids(kinder(gruppe, 'wand'))).toEqual(new Set(['hinten-0', 'links-0']));
    for (const o of kinder(gruppe, 'trefferband')) expect(o.userData.trefferArt).toBe('band');
    for (const o of kinder(gruppe, 'geist')) expect(o.userData.trefferArt).toBe('geist');
    for (const o of kinder(gruppe, 'markierung')) expect(o.userData.trefferArt).toBeUndefined();
  });

  it('test_a3_markierung_masse: Streifen und Band nach Tokens, Abstand an den Enden', () => {
    const gruppe = inhalt(erzeugeKonfiguration(1, 1));
    const markierung = kinder(gruppe, 'markierung').find((o) => o.userData.kantenId === 'vorne-0');
    const band = kinder(gruppe, 'trefferband').find((o) => o.userData.kantenId === 'vorne-0');
    // Länge = Wandlänge − 2 × Lücke = 6,058 − 2 × 0,25 = 5,558 m; außen bündig bei z = 3,029.
    const laenge_m = 5.558;
    const bm = box(markierung);
    expect(bm.max.x - bm.min.x).toBeCloseTo(laenge_m, 6);
    expect(bm.min.x).toBeCloseTo(-laenge_m / 2, 6);
    expect(bm.max.z).toBeCloseTo(3.029, 6);
    expect(bm.max.z - bm.min.z).toBeCloseTo(s3d.markierungBreite_m, 6);
    expect(bm.min.y).toBeCloseTo(s3d.markierungHoehe_m, 6);
    expect(s3d.markierungBreite_m).toBe(0.3);
    expect(s3d.markierungHoehe_m).toBe(0.02);

    const bb = box(band);
    expect(bb.max.x - bb.min.x).toBeCloseTo(laenge_m, 6);
    // Halb außen, halb innen: 3,029 ± 0,6 m.
    expect(bb.min.z).toBeCloseTo(3.029 - tokens.masse.trefferBandKante_m / 2, 6);
    expect(bb.max.z).toBeCloseTo(3.029 + tokens.masse.trefferBandKante_m / 2, 6);
    expect(bb.min.y).toBeCloseTo(s3d.trefferbandHoehe_m, 6);
    expect(s3d.trefferbandHoehe_m).toBe(0.01);
  });

  it('test_a3_markierung_seite: Markierung rechts liegt entlang z, außen bündig bei x = +3,029', () => {
    const markierung = kinder(inhalt(erzeugeKonfiguration(1, 1)), 'markierung')
      .find((o) => o.userData.kantenId === 'rechts-0');
    erwarteBox(box(markierung), [2.729, 3.029], [0.02, 0.02], [-2.779, 2.779]);
  });

  it('test_a3_darstellung: Markierung unbeleuchtet in Token-Farbe, Trefferkörper unsichtbar', () => {
    const gruppe = inhalt(mitWaenden(1, 1, ['vorne-0']));
    const markierung = kinder(gruppe, 'markierung')[0];
    expect(markierung.material.type).toBe('MeshBasicMaterial');
    expect(hexVon(markierung.material)).toBe(s3d.markierungFrei.wert.toLowerCase());
    for (const name of ['trefferband', 'geist']) {
      for (const o of kinder(gruppe, name)) {
        expect(o.material.colorWrite).toBe(false);
        expect(o.material.depthWrite).toBe(false);
      }
    }
    const wand = kinder(gruppe, 'wand')[0];
    expect(hexVon(wand.material)).toBe(s3d.wand.wert.toLowerCase());
  });

  it('test_a3_geist_koerper: Geister-Wand hat die Maße der späteren Wand', () => {
    const geist = kinder(inhalt(erzeugeKonfiguration(1, 1)), 'geist')
      .find((o) => o.userData.kantenId === 'vorne-0');
    erwarteBox(box(geist), [-3.029, 3.029], [0, 2.591], [2.879, 3.029]);
  });

  it('test_a4_dach_mesh: Dach nur mit Dach, mit Überstand (0,15 Ortgang und Pultfirst, 0,30 Traufe vorne) und 5° Neigung', () => {
    const voll = setzeAlleWaende(erzeugeKonfiguration(1, 1));
    const mitDach = kinder(inhalt(setzeDach(voll, true)), 'dach');
    expect(mitDach).toHaveLength(1);
    expect(mitDach[0].userData.trefferArt).toBe('dach');
    // 1×1: Pult, Traufe vorne. x ± (3,029 + 0,15); z von −(3,029 + 0,15) bis 3,029 + 0,30; Unterseite an der Traufkante
    // 2,591 − 0,30 · tan 5° = 2,5647534, Oberseite am hinteren Rand 2,591 + 6,208 · tan 5° + 0,1204584 = 3,254588.
    erwarteBox(box(mitDach[0]), [-3.179, 3.179], [2.5647534, 3.254588], [-3.179, 3.329]);
    expect(kinder(inhalt(voll), 'dach')).toHaveLength(0);
  });

  it('test_a10_alle_waende_szene: alle Wände → 6 Wände, keine Markierung, kein Band, kein Geist', () => {
    const gruppe = inhalt(setzeAlleWaende(erzeugeKonfiguration(2, 1)));
    expect(kinder(gruppe, 'wand')).toHaveLength(6);
    expect(kinder(gruppe, 'markierung')).toHaveLength(0);
    expect(kinder(gruppe, 'trefferband')).toHaveLength(0);
    expect(kinder(gruppe, 'geist')).toHaveLength(0);
  });

  it('test_a1_bodenraster: Rasterlinien im Abstand einer Wandlänge, bündig mit den Plattenkanten', () => {
    const raster = kinder(inhalt(erzeugeKonfiguration(1, 1)), 'bodenraster');
    expect(raster).toHaveLength(1);
    const pos = raster[0].geometry.attributes.position;
    const xWerte = new Set();
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getX(i) === pos.getX(i ^ 1)) xWerte.add(Number(pos.getX(i).toFixed(6)));
    }
    expect(xWerte.has(-3.029)).toBe(true);
    expect(xWerte.has(3.029)).toBe(true);
    expect(xWerte.has(9.087)).toBe(true);
    expect(xWerte.has(0)).toBe(false);
    expect(raster[0].userData.trefferArt).toBeUndefined();
  });

  it('test_a2_konturen: Platte, Wand und Dach haben Konturlinien in Token-Farbe', () => {
    const gruppe = inhalt(setzeDach(setzeAlleWaende(erzeugeKonfiguration(1, 1)), true));
    const farbe = (name) => hexVon(kinder(gruppe, name)[0].children.find((c) => c.isLineSegments).material);
    expect(farbe('platte')).toBe(s3d.platteKante.wert.toLowerCase());
    expect(farbe('wand')).toBe(s3d.wandKante.wert.toLowerCase());
    expect(farbe('dach')).toBe(s3d.dachKante.wert.toLowerCase());
  });
});

describe('Vorschau und Fokus', () => {
  it('test_a2_vorschau_setzen: freie Kante → Geister-Wand Orange 35 % mit Kontur, nicht treffbar', () => {
    const vorschau = baueVorschau(erzeugeKonfiguration(1, 1), 'vorne-0');
    expect(vorschau.name).toBe('vorschau');
    erwarteBox(box(vorschau), [-3.029, 3.029], [0, 2.591], [2.879, 3.029]);
    const flaeche = vorschau.children.find((c) => c.isMesh);
    expect(hexVon(flaeche.material)).toBe(s3d.vorschauSetzen.wert.toLowerCase());
    expect(flaeche.material.opacity).toBe(0.35);
    expect(flaeche.material.transparent).toBe(true);
    const kontur = vorschau.children.find((c) => c.isLineSegments);
    expect(hexVon(kontur.material)).toBe(s3d.vorschauSetzen.wert.toLowerCase());
    vorschau.traverse((o) => expect(o.userData.trefferArt).toBeUndefined());
  });

  it('test_a3_vorschau_entfernen: gesetzte Wand → rote Überlagerung 30 %', () => {
    const vorschau = baueVorschau(mitWaenden(1, 1, ['vorne-0']), 'vorne-0');
    const flaeche = vorschau.children.find((c) => c.isMesh);
    expect(hexVon(flaeche.material)).toBe(s3d.vorschauEntfernen.wert.toLowerCase());
    expect(flaeche.material.opacity).toBe(0.3);
  });

  it('test_a3_fokus: blaue Kontur um den Abschnitt', () => {
    const fokus = baueFokus(erzeugeKonfiguration(1, 1), 'links-0');
    expect(fokus.name).toBe('fokus');
    expect(hexVon(fokus.material)).toBe(s3d.fokus3d.wert.toLowerCase());
    erwarteBox(box(fokus), [-3.029, -2.879], [0, 2.591], [-3.029, 3.029]);
  });

  it('unbekannte Kante ist ein Fehler', () => {
    expect(() => baueVorschau(erzeugeKonfiguration(1, 1), 'vorne-1')).toThrow(Error);
  });
});

describe('entsorgeSzenenInhalt', () => {
  it('gibt alle Geometrien und Materialien frei', () => {
    const gruppe = inhalt(setzeDach(setzeAlleWaende(erzeugeKonfiguration(1, 1)), true));
    const offen = new Set();
    gruppe.traverse((o) => {
      for (const teil of [o.geometry, o.material].filter(Boolean)) {
        offen.add(teil);
        teil.addEventListener('dispose', () => offen.delete(teil));
      }
    });
    expect(offen.size).toBeGreaterThan(4);
    entsorgeSzenenInhalt(gruppe);
    expect(offen.size).toBe(0);
  });
});

describe('Kamera', () => {
  // Würfel 6 × 6 × 6 m um (0 | 3 | 0): Kugelradius = √27 ≈ 5,196 m.
  const modell = new Box3(new Vector3(-3, 0, -3), new Vector3(3, 6, 3));
  const radius_m = Math.sqrt(27);

  it('test_a5_start: schräg von vorne rechts, 30° von oben, Modell ganz im Bild', () => {
    const e = einpassung(modell, 50, 16 / 9);
    expect(e.ziel.toArray()).toEqual([0, 3, 0]);
    const richtung = startPosition(e).sub(e.ziel);
    // Kugel passt senkrecht ins Bild: Abstand = r / sin(25°) ≈ 12,295 m.
    expect(richtung.length()).toBeCloseTo(radius_m / Math.sin(MathUtils.degToRad(25)), 6);
    richtung.normalize();
    expect(richtung.y).toBeCloseTo(0.5, 6);
    expect(richtung.x).toBeGreaterThan(0);
    expect(richtung.x).toBeCloseTo(richtung.z, 6);
  });

  it('test_a5_hochformat: im Hochformat bestimmt die Breite den Abstand', () => {
    const e = einpassung(modell, 50, 0.5);
    const halbBreite = Math.atan(Math.tan(MathUtils.degToRad(25)) * 0.5);
    expect(e.abstand_m).toBeCloseTo(radius_m / Math.sin(halbBreite), 6);
  });

  it('test_a5_grenzen: Zoom 100 % bis 15 %, Neigung höchstens 85°', () => {
    const e = einpassung(modell, 50, 16 / 9);
    const tan25 = Math.tan(MathUtils.degToRad(25));
    expect(e.minAbstand_m).toBeCloseTo(radius_m / tan25, 6);
    expect(e.maxAbstand_m).toBeCloseTo(radius_m / (0.15 * tan25), 6);
    expect(e.minAbstand_m).toBeLessThan(e.abstand_m);
    expect(e.maxAbstand_m).toBeGreaterThan(e.abstand_m);
    expect(maxNeigung_rad).toBeCloseTo(MathUtils.degToRad(85), 9);
  });

  it('test_a5_draufsicht: senkrecht über dem Ziel', () => {
    const e = einpassung(modell, 50, 16 / 9);
    const p = draufsichtPosition(e);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(3 + e.abstand_m, 6);
  });
});

describe('erzeugeAnsicht ohne WebGL', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setConsoleFunction(null);
  });

  it('test_a8_kein_webgl: wirft die vereinbarte Meldung mit Ursache', () => {
    const leinwand = {
      style: {},
      setAttribute() {},
      addEventListener() {},
      removeEventListener() {},
      getContext: () => null,
    };
    vi.stubGlobal('document', { createElement: () => leinwand, createElementNS: () => leinwand });
    // three.js meldet den Fehlschlag über seinen eigenen Protokoll-Haken; hier wird die Meldung geprüft.
    const meldungen = [];
    setConsoleFunction((art, text) => meldungen.push({ art, text }));
    const container = { appendChild: vi.fn(), clientWidth: 800, clientHeight: 600 };
    let fehler;
    try {
      erzeugeAnsicht(container);
    } catch (e) {
      fehler = e;
    }
    expect(fehler).toBeInstanceOf(Error);
    expect(fehler.message).toBe('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.');
    expect(fehler.cause).toBeInstanceOf(Error);
    expect(container.appendChild).not.toHaveBeenCalled();
    // Genau eine Fehlermeldung von three.js; der genaue Wortlaut gehört three.js (kann sich mit
    // jeder Version ändern), geprüft wird nur der Kern.
    expect(meldungen).toHaveLength(1);
    expect(meldungen[0].art).toBe('error');
    expect(meldungen[0].text).toContain('WebGL context');
  });
});
