// Rauchrohr und Kamin in 3D (A26, A27; Bauplan A3-T2, DESIGN.md §22.4). Läuft in Node ohne WebGL.
// Erwartete Werte von Hand (wie tests/logik/a3-rauchrohr.test.js):
// - Fall „gerade“ (2 × 1, ak150 bei x −3,0, mc202 bei x 2,0): Rohr Ø 300 von x −1,81 bis 1,4885 auf Achshöhe 2,10;
//   Kamin bei (2,0 | 0) von 1,94 bis zur Mündung 5,453930; Ringfugen alle 1 m ab dem Fuß → 2,94, 3,94 und 4,94.
// - ak30 ohne Zyklon: Kamin vom Boden (0) bis 5,453930 → Ringfugen bei 1, 2, 3, 4, 5.
// - First 5,053930 (Herleitung in a3-rauchrohr), Mündung 0,40 m darüber → Maß „0,40 m über fiktivem First (mind. 0,40 m)“.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Box3, Mesh, Sprite } from 'three';
import tokens from '../../design/tokens.json';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, fuegeGeraetEin, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { dachAufbau, dachflaecheHoehe_m } from '../../src/logik/dach.js';
import { baueRauchrohre } from '../../src/ansicht3d/rauchrohr-modell.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const G = (modell, x_dm, z_dm) => ({ modell, x_dm, z_dm, drehung: 0, gespiegelt: false });
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => {
    const erg = fuegeGeraetEin(k, g, geraeteListe(k).length);
    expect(erg.ok, JSON.stringify(erg.grund)).toBe(true);
    return erg.konfig;
  }, konfig);
}
const zweiMalEins = () => erzeugeKonfiguration(2, 1);
const mitDach = (k) => setzeDach(setzeAlleWaende(k), true);
const gerade = () => mitGeraeten(zweiMalEins(), G('ak150', -30, 0), G('mc202', 20, 0));
const winkel = () => mitGeraeten(zweiMalEins(), G('ak150', -30, 0), G('mc202', 0, 15));
const OHNE_TEXT = { beschriftung: false };

function huelle(objekt) {
  objekt.updateMatrixWorld(true);
  const b = new Box3();
  objekt.traverse((o) => { if (o instanceof Mesh) b.union(new Box3().setFromObject(o, true)); });
  return b;
}
function alle(objekt, name) {
  const aus = [];
  objekt.traverse((o) => { if (o.name === name) aus.push(o); });
  return aus;
}
const kinder = (gruppe, name) => gruppe.children.filter((o) => o.name === name);
function dreiecke(objekt) {
  let n = 0;
  objekt.traverse((o) => {
    if (o instanceof Mesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
  });
  return n;
}
const hex = (token) => token.wert.slice(1).toLowerCase();
function konturFarben(objekt) {
  const farben = new Set();
  objekt.traverse((o) => { if (o.name === 'kontur') farben.add(o.material.color.getHexString()); });
  return farben;
}

describe('Rauchrohr und Kamin in 3D (A26)', () => {
  it('test_a26_rohr_3d: Rohrhülle, Kamin-Oberkante; mit Dach Kragen und Maß, ohne Dach keins', () => {
    const k = gerade();
    const gruppe = baueRauchrohre(k, null, OHNE_TEXT);
    expect(gruppe.name).toBe('rauchrohre');
    const [rohr] = kinder(gruppe, 'rauchrohr');
    expect(rohr.userData.kessel).toBe(0);
    const r = huelle(rohr);
    expect(r.min.x).toBeCloseTo(-1.81, 6);
    expect(r.max.x).toBeCloseTo(1.4885, 6);
    expect(r.min.y).toBeCloseTo(1.95, 6);
    expect(r.max.y).toBeCloseTo(2.25, 6);
    expect(r.min.z).toBeCloseTo(-0.15, 6);
    expect(r.max.z).toBeCloseTo(0.15, 6);
    const [kamin] = kinder(gruppe, 'kamin');
    expect(kamin.userData.kessel).toBe(0);
    const h = huelle(alle(kamin, 'kaminMantel')[0]);
    expect(h.max.y).toBeCloseTo(5.453930, 6);
    expect(h.min.y).toBeCloseTo(1.94, 6);
    expect((h.min.x + h.max.x) / 2).toBeCloseTo(2.0, 6);
    expect((h.min.z + h.max.z) / 2).toBeCloseTo(0, 6);
    expect(kinder(gruppe, 'dachkragen')).toHaveLength(0);
    expect(kinder(gruppe, 'muendungsmass')).toHaveLength(0);

    const dach = mitDach(k);
    const mit = baueRauchrohre(dach, null, OHNE_TEXT);
    const [kragen] = kinder(mit, 'dachkragen');
    expect(kragen.userData.kessel).toBe(0);
    expect(huelle(kragen).min.y).toBeCloseTo(dachflaecheHoehe_m(dachAufbau(dach), 2.0, 0), 6);
    const [mass] = kinder(mit, 'muendungsmass');
    expect(mass.userData.kessel).toBe(0);
    expect(kragen.material.color.getHexString()).toBe(hex(tokens.rauchrohr3d.dachkragen));
  });

  it('Farben: Rohr rauchrohr3d.rohr, Kamin rauchrohr3d.kamin; Ringfugen alle 1 m ab dem Fuß, Reinigungsöffnung am Fuß', () => {
    const gruppe = baueRauchrohre(gerade(), null, OHNE_TEXT);
    const [rohr] = kinder(gruppe, 'rauchrohr');
    const [kamin] = kinder(gruppe, 'kamin');
    rohr.traverse((o) => { if (o instanceof Mesh) expect(o.material.color.getHexString()).toBe(hex(tokens.rauchrohr3d.rohr)); });
    expect(alle(kamin, 'kaminMantel')[0].material.color.getHexString()).toBe(hex(tokens.rauchrohr3d.kamin));
    const ringHoehen = alle(kamin, 'kaminRing').map((l) => l.geometry.getAttribute('position').getY(0));
    expect(ringHoehen).toHaveLength(3);
    expect(ringHoehen[0]).toBeCloseTo(2.94, 6);
    expect(ringHoehen[1]).toBeCloseTo(3.94, 6);
    expect(ringHoehen[2]).toBeCloseTo(4.94, 6);
    const [reinigung] = alle(kamin, 'reinigung');
    const b = huelle(reinigung);
    expect(b.min.y).toBeGreaterThan(1.94);
    expect(b.max.y).toBeLessThan(2.94);

    const vomBoden = baueRauchrohre(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), null, OHNE_TEXT);
    expect(alle(vomBoden, 'kaminRing').map((l) => l.geometry.getAttribute('position').getY(0)))
      .toEqual([1, 2, 3, 4, 5].map((y) => expect.closeTo(y, 6)));
  });

  it('Bogen: winklige Führung bekommt ein Bogenstück an der Ecke, Hülle reicht bis z 1,045 + 0,15', () => {
    const gruppe = baueRauchrohre(winkel(), null, OHNE_TEXT);
    const [rohr] = kinder(gruppe, 'rauchrohr');
    expect(alle(rohr, 'bogen')).toHaveLength(1);
    const r = huelle(rohr);
    expect(r.min.x).toBeCloseTo(-1.81, 6);
    expect(r.max.x).toBeCloseTo(0.15, 6);
    expect(r.max.z).toBeCloseTo(1.045, 6);
    expect(r.min.z).toBeCloseTo(-0.15, 6);
    expect(dreiecke(gruppe)).toBeLessThanOrEqual(2000);
  });

  it('fünf Bögen (eigene Rohrhöhe) bleiben unter 2000 Dreiecken je Kessel', () => {
    const hoch = setzeRauchrohr(winkel(), 0, { hoehe_dm: 25 });
    const gruppe = baueRauchrohre(mitDach(hoch), null, OHNE_TEXT);
    expect(alle(gruppe, 'bogen')).toHaveLength(3);
    expect(dreiecke(gruppe)).toBeLessThanOrEqual(2000);
  });

  it('rohr: null → nur Kamin; kein Kessel → Gruppe leer', () => {
    const k = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 0, lz_dm: 20 } });
    const gruppe = baueRauchrohre(k, null, OHNE_TEXT);
    expect(kinder(gruppe, 'rauchrohr')).toHaveLength(0);
    expect(kinder(gruppe, 'kamin')).toHaveLength(1);
    expect(baueRauchrohre(mitGeraeten(zweiMalEins(), G('mc202', 20, 0)), null, OHNE_TEXT).children).toHaveLength(0);
  });

  it('Stoß → Konturen von Rohr und Kamin in Warnfarbe; ohne Stoß Kantenfarbe', () => {
    const ohne = baueRauchrohre(gerade(), null, OHNE_TEXT);
    expect(konturFarben(kinder(ohne, 'rauchrohr')[0])).toEqual(new Set([hex(tokens.geraete3d.korpusKante)]));
    const stoss = baueRauchrohre(mitGeraeten(gerade(), G('pu5000', 0, 0)), null, OHNE_TEXT);
    expect(konturFarben(kinder(stoss, 'rauchrohr')[0])).toEqual(new Set([hex(tokens.farbe.warnung)]));
    expect(konturFarben(kinder(stoss, 'kamin')[0])).toEqual(new Set([hex(tokens.farbe.warnung)]));
  });

  it('Kamin außerhalb der Dachfläche (hinter dem Ortgang-Überstand): kein Kragen, keine Ausnahme', () => {
    // ak30 bei x = 4,0, Kamin 2,5 m weiter → x = 6,5; das Dach endet bei 6,058 + 0,15 = 6,208.
    const aussen = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', 40, 0)), 0, { kamin: { lx_dm: 25, lz_dm: 0 } });
    const gruppe = baueRauchrohre(mitDach(aussen), null, OHNE_TEXT);
    expect(kinder(gruppe, 'kamin')).toHaveLength(1);
    expect(kinder(gruppe, 'dachkragen')).toHaveLength(0);
    expect(kinder(gruppe, 'muendungsmass')).toHaveLength(1);
  });

  it('Kamin nahe der Ortgangwand (x = 6,0) steht auf dem Dach: Kragen auf der geneigten Dachfläche', () => {
    // Kamin bei x = 6,0 (ak30 bei 4,0 + 2,0), innerhalb des Dachs (bis 6,208) → Kragen sitzt auf der Dachoberseite dort.
    const k = setzeRauchrohr(mitGeraeten(zweiMalEins(), G('ak30', 40, 0)), 0, { kamin: { lx_dm: 20, lz_dm: 0 } });
    const haus = mitDach(k);
    const gruppe = baueRauchrohre(haus, null, OHNE_TEXT);
    const kragen = kinder(gruppe, 'dachkragen');
    expect(kragen).toHaveLength(1);
    const unten = huelle(kragen[0]).min.y;
    // Pult 2×1, Abstand von der vorderen Traufwand: 3,029 − 0 = 3,029 → 2,591 + 3,029 · 0,0874887 + 0,1204584 = 2,9764615.
    expect(unten).toBeCloseTo(2.9764615, 5);
    expect(unten).toBeCloseTo(dachflaecheHoehe_m(dachAufbau(haus), 6, 0), 5);
  });

  it('Auswahl art rauchrohr mit Kessel-Nummer: Auswahl-Kontur nur an Rohr und Kamin dieses Kessels', () => {
    const k = mitGeraeten(zweiMalEins(), G('ak30', -30, 0), G('ak30', 30, 0));
    const gruppe = baueRauchrohre(k, { art: 'rauchrohr', index: 1 }, OHNE_TEXT);
    const kamine = kinder(gruppe, 'kamin');
    expect(kamine.map((o) => o.userData.kessel)).toEqual([0, 1]);
    expect(alle(kamine[0], 'auswahlKontur')).toHaveLength(0);
    expect(alle(kamine[1], 'auswahlKontur').length).toBeGreaterThan(0);
    expect(alle(kinder(gruppe, 'rauchrohr')[1], 'auswahlKontur').length).toBeGreaterThan(0);
    expect(alle(kinder(gruppe, 'rauchrohr')[0], 'auswahlKontur')).toHaveLength(0);
    for (const fremd of [{ art: 'innenwand', index: 1 }, { art: 'rauchrohr', index: 5 }]) {
      expect(alle(baueRauchrohre(k, fremd, OHNE_TEXT), 'auswahlKontur')).toHaveLength(0);
    }
  });

  it('Mündungsmaß: Linie vom First bis zur Mündung, Text „0,40 m über fiktivem First (mind. 0,40 m)“', () => {
    const ctx = { font: '', fillStyle: '', textAlign: '', textBaseline: '', measureText: (t) => ({ width: t.length * 10 }), fillText() {} };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const [mass] = kinder(baueRauchrohre(mitDach(gerade()), null), 'muendungsmass');
    const [text] = mass.children.filter((o) => o instanceof Sprite);
    expect(text.userData.beschriftung).toBe('0,40 m über fiktivem First (mind. 0,40 m)');
    const [linie] = mass.children.filter((o) => o.name === 'masslinie');
    const y = linie.geometry.getAttribute('position');
    const hoehen = Array.from({ length: y.count }, (_, i) => y.getY(i));
    expect(Math.min(...hoehen)).toBeCloseTo(5.053930, 6);
    expect(Math.max(...hoehen)).toBeCloseTo(5.453930, 6);
  });
});
