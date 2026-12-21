// Szeneninhalt Auftrag 2 (A15, A18, A19, A21, A22; ARCHITEKTUR §6.2, DESIGN.md §12.1, §14, §15).
// Node ohne WebGL: geprüft werden Namen, Zuordnungen (`userData`) und Hüllquader. Erwartete Werte von Hand.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Box3, Sprite } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, fuegeGeraetEin, schalteWand,
} from '../../src/logik/konfiguration.js';
import { baueSzenenInhalt } from '../../src/ansicht3d/szene.js';
import { hoehenkettenLage } from '../../src/ansicht3d/beschriftung.js';

const voll = (x, z, lagen = 1, dach = false) => {
  const k = setzeLagen(setzeAlleWaende(erzeugeKonfiguration(x, z)), lagen);
  return dach ? setzeDach(k, true) : k;
};

function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g, i) => {
    const erg = fuegeGeraetEin(k, { drehung: 0, gespiegelt: false, ...g }, i);
    expect(erg.ok, `${g.modell} passt`).toBe(true);
    return erg.konfig;
  }, konfig);
}

const inhalt = (konfig, optionen = {}) => baueSzenenInhalt(konfig, { beschriftung: false, ...optionen });
const kinder = (gruppe, name) => gruppe.children.filter((o) => o.name === name);
const box = (objekt) => new Box3().setFromObject(objekt, true);
const huelle = (objekte) => objekte.reduce((b, o) => b.union(box(o)), new Box3());

describe('Wände je Lage (A22)', () => {
  it('test_a22_waende_2_lagen: 2×1 voll mit 2 Lagen → doppelt so viele Wände, die obere liegt bei y 2,591 bis 5,182', () => {
    const eine = kinder(inhalt(voll(2, 1)), 'wand');
    const zwei = kinder(inhalt(voll(2, 1, 2)), 'wand');
    expect(eine).toHaveLength(6);
    expect(zwei).toHaveLength(12);
    const oben = zwei.filter((w) => w.userData.lage === 1);
    expect(oben).toHaveLength(6);
    const b = huelle(oben);
    expect(b.min.y).toBeCloseTo(2.591, 6);
    expect(b.max.y).toBeCloseTo(5.182, 6);
    const unten = huelle(zwei.filter((w) => w.userData.lage === 0));
    expect(unten.min.y).toBeCloseTo(0, 6);
    expect(unten.max.y).toBeCloseTo(2.591, 6);
    // Zwischen den Lagen liegt je Wand eine Fugenlinie auf Höhe 2,591 m; bei 1 Lage gibt es keine.
    const fugen = kinder(inhalt(voll(2, 1, 2)), 'lagenfuge');
    expect(fugen).toHaveLength(6);
    expect(box(fugen[0]).min.y).toBeCloseTo(2.591, 6);
    expect(kinder(inhalt(voll(2, 1)), 'lagenfuge')).toHaveLength(0);
  });

  it('test_a22_waende_1_lage: bei 1 Lage tragen alle Wände lage 0 und bleiben Trefferkörper der Kante', () => {
    for (const wand of kinder(inhalt(voll(1, 1)), 'wand')) {
      expect(wand.userData).toMatchObject({ lage: 0, trefferArt: 'wand' });
      expect(wand.userData.kantenId).toMatch(/^(hinten|rechts|vorne|links)-0$/);
    }
  });

  it('test_a22_obere_lage_schaltet_dieselbe_kante: beide Lagen einer Wand tragen dieselbe kantenId und Trefferart', () => {
    const waende = kinder(inhalt(voll(1, 1, 2)), 'wand').filter((w) => w.userData.kantenId === 'vorne-0');
    expect(waende.map((w) => w.userData.lage).sort()).toEqual([0, 1]);
    expect(waende.every((w) => w.userData.trefferArt === 'wand')).toBe(true);
  });

  it('test_a22_geist_ueber_beide_lagen: die Geister-Wand einer freien Kante ist bei 2 Lagen 5,182 m hoch', () => {
    const k = setzeLagen(erzeugeKonfiguration(1, 1), 2);
    const geist = kinder(inhalt(k), 'geist').find((g) => g.userData.kantenId === 'vorne-0');
    const b = box(geist);
    expect(b.min.y).toBeCloseTo(0, 6);
    expect(b.max.y).toBeCloseTo(5.182, 6);
  });
});

describe('Dachaufbau in der Szene (A21)', () => {
  const AUFBAU = ['dachgefaelle', 'bahnnaht', 'attika', 'abdeckblech', 'gully', 'rinnenkessel', 'fallrohr', 'speier'];
  const PLANZEICHEN = ['gefaellepfeil', 'kehllinie', 'gefaelleText'];

  it('test_a21_dachaufbau: 2×1 voll + Dach → ein dach bei y 2,591 bis 2,841, Attika bis 3,17, 2 Gullys mit Kessel und Fallrohr, 2 Speier', () => {
    const gruppe = inhalt(voll(2, 1, 1, true));
    const dach = kinder(gruppe, 'dach');
    expect(dach).toHaveLength(1);
    expect(box(dach[0]).min.y).toBeCloseTo(2.591, 6);
    expect(box(dach[0]).max.y).toBeCloseTo(2.841, 6);
    expect(dach[0].userData.trefferArt).toBe('dach');
    // Attika: höchster Punkt 3,01024 + 0,15 + 0,0078612 = 3,16810 → aufgerundet 3,17.
    expect(huelle(kinder(gruppe, 'attika')).max.y).toBeCloseTo(3.17, 6);
    // Je Gully zwei Körper (Rost, Rohr durch die Attika), ein Rinnenkessel, ein Fallrohr; je Gully ein Speier.
    expect(kinder(gruppe, 'gully')).toHaveLength(4);
    expect(kinder(gruppe, 'rinnenkessel')).toHaveLength(2);
    expect(kinder(gruppe, 'fallrohr')).toHaveLength(2);
    expect(kinder(gruppe, 'speier')).toHaveLength(2);
    // Eine Linie für alle Bahnnähte; Planzeichen gibt es nicht mehr.
    expect(kinder(gruppe, 'bahnnaht')).toHaveLength(1);
    for (const name of PLANZEICHEN) expect(kinder(gruppe, name), name).toHaveLength(0);
  });

  it('test_a21_ohne_dach: ohne Dach gibt es keines der Dachaufbau-Teile', () => {
    const gruppe = inhalt(voll(2, 1));
    for (const name of [...AUFBAU, 'dach']) expect(kinder(gruppe, name), name).toHaveLength(0);
  });

  it('test_a21_dach_auf_oberster_lage: bei 2 Lagen liegt die Tragschicht bei 5,182 bis 5,432 und die Attika darüber bis 5,73', () => {
    const gruppe = inhalt(voll(1, 1, 2, true));
    const dach = box(kinder(gruppe, 'dach')[0]);
    expect(dach.min.y).toBeCloseTo(5.182, 6);
    expect(dach.max.y).toBeCloseTo(5.432, 6);
    // 1×1: Gully bei x = ±2,379 (Traufe hinten); höchster Punkt z = +2,879, x = 0: 5,432 + 0,02 · 5,758 + 0,01 · 2,379
    // = 5,432 + 0,11516 + 0,02379 = 5,57095; + 0,15 + 0,0078612 = 5,72881 → aufgerundet 5,73 (Wand + 0,50 wären 5,682).
    expect(huelle(kinder(gruppe, 'attika')).max.y).toBeCloseTo(5.73, 6);
  });
});

describe('Geräte und Wartungsflächen (A15, A18)', () => {
  const haus = erzeugeKonfiguration(2, 1);

  it('test_a15_geraete_in_szene: je Gerät eine Gruppe mit Index und Modell, an der Mitte des Geräts', () => {
    const k = mitGeraeten(haus, { modell: 'ak150', x_dm: -20, z_dm: 0 }, { modell: 'at400', x_dm: 40, z_dm: 10 });
    const geraete = kinder(inhalt(k), 'geraet');
    expect(geraete.map((g) => [g.userData.geraetIndex, g.userData.modell])).toEqual([[0, 'ak150'], [1, 'at400']]);
    expect(geraete[1].position.x).toBeCloseTo(4, 9);
    expect(geraete[1].position.z).toBeCloseTo(1, 9);
  });

  it('test_a18_wartung: ak150 → 3 Wartungsflächen, 1 Wandstreifen, 1 Mindestmaß-Fläche; ra30 → 3 und kein Mindestmaß', () => {
    const ak = inhalt(mitGeraeten(haus, { modell: 'ak150', x_dm: 0, z_dm: 0 }));
    expect(kinder(ak, 'wartungsflaeche').map((f) => f.userData.art).sort()).toEqual(['aschetuer', 'einschub', 'geblaese']);
    expect(kinder(ak, 'wandstreifen')).toHaveLength(1);
    expect(kinder(ak, 'mindestmass')).toHaveLength(1);
    expect(kinder(ak, 'wartung-verstellt')).toHaveLength(0);
    const ra = inhalt(mitGeraeten(haus, { modell: 'ra30', x_dm: 0, z_dm: 0 }));
    expect(kinder(ra, 'wartungsflaeche')).toHaveLength(3);
    expect(kinder(ra, 'mindestmass')).toHaveLength(0);
  });

  it('test_a18_wartung_lage: Einschubfläche des ak150 bei (0, 0) liegt bei x −2,518 bis −1,19, der Wandstreifen am äußeren Ende (0,4 m)', () => {
    const gruppe = inhalt(mitGeraeten(haus, { modell: 'ak150', x_dm: 0, z_dm: 0 }));
    const einschub = box(kinder(gruppe, 'wartungsflaeche').find((f) => f.userData.art === 'einschub'));
    expect(einschub.min.x).toBeCloseTo(-2.518, 6);
    expect(einschub.max.x).toBeCloseTo(-1.19, 6);
    expect(einschub.min.z).toBeCloseTo(-0.781, 6);
    expect(einschub.max.z).toBeCloseTo(0.781, 6);
    expect(einschub.max.y).toBeCloseTo(tokens.wartung3d.hoehe_m, 6);
    const streifen = box(kinder(gruppe, 'wandstreifen')[0]);
    expect(streifen.min.x).toBeCloseTo(-2.518, 6);
    expect(streifen.max.x).toBeCloseTo(-2.118, 6);
    expect(streifen.max.y).toBeGreaterThan(einschub.max.y);
  });

  it('test_a18_wartung_verstellt: ak150 an der linken Wand → der verstellte Teil der Einschubfläche (x −6,518 bis −5,908) ist rot markiert', () => {
    const gruppe = inhalt(mitGeraeten(haus, { modell: 'ak150', x_dm: -40, z_dm: 0 }));
    const verstellt = kinder(gruppe, 'wartung-verstellt');
    expect(verstellt).toHaveLength(1);
    expect(verstellt[0].userData).toMatchObject({ geraetIndex: 0, art: 'einschub' });
    const b = box(verstellt[0]);
    expect(b.min.x).toBeCloseTo(-6.518, 6);
    expect(b.max.x).toBeCloseTo(-5.908, 6);
  });

  it('test_a18_wartung_aus: ohne wartungZeigen fehlen alle Wartungsteile, die Geräte bleiben', () => {
    const k = mitGeraeten(haus, { modell: 'ak150', x_dm: -40, z_dm: 0 });
    const gruppe = inhalt(k, { wartungZeigen: false });
    for (const name of ['wartungsflaeche', 'wandstreifen', 'mindestmass', 'wartung-verstellt']) {
      expect(kinder(gruppe, name), name).toHaveLength(0);
    }
    expect(kinder(gruppe, 'geraet')).toHaveLength(1);
  });

  it('test_a18_mindestmass_rot: unterschrittenes Mindestmaß (P6) färbt die Kontur rot, sonst blau', () => {
    // ak300 braucht 2,0 m Gang an der Ascheseite; im 2×1-Haus bleiben bei z = 0 nur 1,937 m.
    const knapp = inhalt(mitGeraeten(haus, { modell: 'ak300', x_dm: 0, z_dm: 0 }));
    const rot = kinder(knapp, 'mindestmass')[0].children[0].material.color.getHexString();
    expect(`#${rot}`).toBe(tokens.wartung3d.mindestmassUnterschritten.wert.toLowerCase());
    const weit = inhalt(mitGeraeten(erzeugeKonfiguration(4, 4), { modell: 'ak300', x_dm: 0, z_dm: 0 }));
    const blau = kinder(weit, 'mindestmass')[0].children[0].material.color.getHexString();
    expect(`#${blau}`).toBe(tokens.wartung3d.mindestmass.wert.toLowerCase());
  });

  it('test_a19_warnkontur: ein zu hohes Gerät (P2) bekommt eine Kontur in warnKontur, ein unauffälliges nicht', () => {
    const farben = (gruppe) => {
      const aus = new Set();
      gruppe.traverse((o) => { if (o.isLineSegments) aus.add(`#${o.material.color.getHexString()}`); });
      return aus;
    };
    const zuHoch = kinder(inhalt(mitGeraeten(haus, { modell: 'ak150', x_dm: 0, z_dm: 0 })), 'geraet')[0];
    expect(farben(zuHoch)).toEqual(new Set([tokens.geraete3d.warnKontur.wert.toLowerCase()]));
    const passt = kinder(inhalt(mitGeraeten(haus, { modell: 'ra30', x_dm: 0, z_dm: 0 })), 'geraet')[0];
    expect(farben(passt)).toEqual(new Set([tokens.geraete3d.korpusKante.wert.toLowerCase()]));
  });

  it('ein Gerät ändert nichts an Platte, Wänden und Bodenraster', () => {
    const leer = inhalt(voll(2, 1));
    const mit = inhalt(mitGeraeten(voll(2, 1), { modell: 'at40', x_dm: 0, z_dm: 0 }));
    for (const name of ['platte', 'wand', 'bodenraster']) {
      expect(kinder(mit, name).length, name).toBe(kinder(leer, name).length);
    }
    expect(schalteWand(voll(2, 1), 'vorne-0')).toBeDefined();
  });
});

describe('Höhenmaßkette (A19)', () => {
  const gezeichnet = [];

  function leinwand() {
    const ctx = {
      font: '', fillStyle: '', textAlign: '', textBaseline: '',
      measureText: (text) => ({ width: text.length * 10 }),
      fillText(text) { gezeichnet.push(text); },
    };
    return { width: 300, height: 150, getContext: () => ctx };
  }

  afterEach(() => { vi.unstubAllGlobals(); gezeichnet.length = 0; });

  it('test_a19_hoehenmass: 1 Lage mit Dach → „3,170 m“ an der vorderen linken Ecke, 1 m außerhalb der Platte', () => {
    const lage = hoehenkettenLage(voll(2, 1, 1, true), 1.0);
    // Attika 3,17 (Herleitung siehe dach.test.js).
    expect(lage.text).toBe('3,170 m');
    expect(lage.hoehe_m).toBeCloseTo(3.17, 9);
    expect(lage.punkt.x_m).toBeCloseTo(-7.058, 9);
    expect(lage.punkt.z_m).toBeCloseTo(4.029, 9);
  });

  it('test_a19_hoehenmass_lagen: 2 Lagen mit Dach „5,730 m“, ohne Dach „5,182 m“; ohne Wände keine Kette', () => {
    expect(hoehenkettenLage(voll(1, 1, 2, true), 1.0).text).toBe('5,730 m'); // 5,73 wie im Test Dach auf oberster Lage
    expect(hoehenkettenLage(voll(1, 1, 2), 1.0).text).toBe('5,182 m');
    expect(hoehenkettenLage(erzeugeKonfiguration(2, 1), 1.0)).toBeNull();
  });

  it('test_a19_hoehenkette_szene: senkrechte Linie von 0 bis 3,17 m, Text als Beschriftung (nicht als Plattentext)', () => {
    vi.stubGlobal('document', { createElement: leinwand });
    const gruppe = baueSzenenInhalt(voll(2, 1, 1, true));
    const ketten = kinder(gruppe, 'hoehenkette');
    expect(ketten).toHaveLength(1);
    const linie = box(ketten[0].children.find((o) => o.isLineSegments));
    expect(linie.min.y).toBeCloseTo(0, 6);
    expect(linie.max.y).toBeCloseTo(3.17, 6);
    expect(linie.min.x).toBeCloseTo(-7.058, 6);
    const text = ketten[0].children.find((o) => o instanceof Sprite);
    expect(text.userData.beschriftung).toBe('3,170 m');
    expect(text.userData.text).toBeUndefined();
    // Die Plattenbeschriftung (2 Maßketten) bleibt unverändert.
    expect(kinder(gruppe, 'masskette')).toHaveLength(2);
  });

  it('ohne Wände entsteht keine Höhenkette', () => {
    vi.stubGlobal('document', { createElement: leinwand });
    expect(kinder(baueSzenenInhalt(erzeugeKonfiguration(2, 1)), 'hoehenkette')).toHaveLength(0);
  });
});
