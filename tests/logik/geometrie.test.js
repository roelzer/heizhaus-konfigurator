import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
  kantenAbschnitte,
} from '../../src/logik/konfiguration.js';
import {
  plattenQuader,
  dachQuader,
  abschnittLinie,
  wandGrundriss,
  wandKoerper,
  rasterAbstand_m,
} from '../../src/logik/geometrie.js';

function mitWaenden(rasterX, rasterZ, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(rasterX, rasterZ));
}

function voll(rasterX, rasterZ, dach = false) {
  const k = setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ));
  return dach ? setzeDach(k, true) : k;
}

function erwartePunkte(ist, soll) {
  expect(ist).toHaveLength(soll.length);
  soll.forEach(([x, z], i) => {
    expect(ist[i].x_m).toBeCloseTo(x, 6);
    expect(ist[i].z_m).toBeCloseTo(z, 6);
  });
}

/** Fläche eines einfachen Vielecks (Gaußsche Trapezformel), Betrag. */
function flaeche(punkte) {
  let summe = 0;
  for (let i = 0; i < punkte.length; i += 1) {
    const a = punkte[i];
    const b = punkte[(i + 1) % punkte.length];
    summe += a.x_m * b.z_m - b.x_m * a.z_m;
  }
  return Math.abs(summe) / 2;
}

function abstand(a, b) {
  return Math.hypot(a.x_m - b.x_m, a.z_m - b.z_m);
}

describe('Geometrie (src/logik/geometrie.js)', () => {
  it('test_a1_plattenquader_3x2: x ±9,087, z ±6,058, y −0,25…0', () => {
    const q = plattenQuader(erzeugeKonfiguration(3, 2));
    expect(q.minX_m).toBeCloseTo(-9.087, 6);
    expect(q.maxX_m).toBeCloseTo(9.087, 6);
    expect(q.minZ_m).toBeCloseTo(-6.058, 6);
    expect(q.maxZ_m).toBeCloseTo(6.058, 6);
    expect(q.minY_m).toBeCloseTo(-0.25, 6);
    expect(q.maxY_m).toBe(0);
    expect(Object.isFrozen(q)).toBe(true);
  });

  it('test_a4_dach_buendig: Dach bündig mit Platte auf Wandhöhe; ohne Dach null', () => {
    const k = voll(2, 1, true);
    const dach = dachQuader(k);
    const platte = plattenQuader(k);
    expect(dach.minX_m).toBeCloseTo(platte.minX_m, 6);
    expect(dach.maxX_m).toBeCloseTo(platte.maxX_m, 6);
    expect(dach.minZ_m).toBeCloseTo(platte.minZ_m, 6);
    expect(dach.maxZ_m).toBeCloseTo(platte.maxZ_m, 6);
    expect(dach.minX_m).toBeCloseTo(-6.058, 6);
    expect(dach.maxZ_m).toBeCloseTo(3.029, 6);
    expect(dach.minY_m).toBeCloseTo(2.591, 6);
    expect(dach.maxY_m).toBeCloseTo(2.841, 6);
    expect(Object.isFrozen(dach)).toBe(true);
    expect(dachQuader(voll(2, 1))).toBeNull();
  });

  it('test_a3_abschnittlinie: Außenkante und Richtung nach innen je Seite', () => {
    const k = erzeugeKonfiguration(2, 1);
    const hinten1 = abschnittLinie(k, 'hinten-1');
    erwartePunkte([hinten1.start, hinten1.ende], [[0, -3.029], [6.058, -3.029]]);
    expect(hinten1.nachInnen).toEqual({ x: 0, z: 1 });
    const vorne0 = abschnittLinie(k, 'vorne-0');
    erwartePunkte([vorne0.start, vorne0.ende], [[-6.058, 3.029], [0, 3.029]]);
    expect(vorne0.nachInnen).toEqual({ x: 0, z: -1 });
    const links0 = abschnittLinie(k, 'links-0');
    erwartePunkte([links0.start, links0.ende], [[-6.058, -3.029], [-6.058, 3.029]]);
    expect(links0.nachInnen).toEqual({ x: 1, z: 0 });
    const rechts0 = abschnittLinie(k, 'rechts-0');
    erwartePunkte([rechts0.start, rechts0.ende], [[6.058, -3.029], [6.058, 3.029]]);
    expect(rechts0.nachInnen).toEqual({ x: -1, z: 0 });
    expect(Object.isFrozen(rechts0)).toBe(true);
    expect(Object.isFrozen(rechts0.start)).toBe(true);
    expect(() => abschnittLinie(k, 'rechts-1')).toThrow(Error);
  });

  it('test_a2_wand_aussenlaenge: jede Wand außen 6,058 m, 0,15 m dick, 0…2,591 m hoch', () => {
    for (const k of [voll(1, 1), voll(2, 1), voll(4, 3), mitWaenden(3, 2, ['hinten-1', 'links-1'])]) {
      for (const { id } of kantenAbschnitte(k)) {
        const [aussenStart, aussenEnde, innenEnde, innenStart] = wandGrundriss(k, id);
        expect(abstand(aussenStart, aussenEnde)).toBeCloseTo(6.058, 6);
        const { nachInnen } = abschnittLinie(k, id);
        const tiefeEnde = (innenEnde.x_m - aussenEnde.x_m) * nachInnen.x + (innenEnde.z_m - aussenEnde.z_m) * nachInnen.z;
        const tiefeStart = (innenStart.x_m - aussenStart.x_m) * nachInnen.x + (innenStart.z_m - aussenStart.z_m) * nachInnen.z;
        expect(tiefeEnde).toBeCloseTo(0.15, 6);
        expect(tiefeStart).toBeCloseTo(0.15, 6);
      }
    }
    const koerper = wandKoerper(voll(2, 1), 'vorne-1');
    expect(koerper.minY_m).toBe(0);
    expect(koerper.maxY_m).toBeCloseTo(2.591, 6);
    expect(koerper.grundriss).toEqual(wandGrundriss(voll(2, 1), 'vorne-1'));
    expect(Object.isFrozen(koerper)).toBe(true);
    expect(Object.isFrozen(koerper.grundriss)).toBe(true);
  });

  it('test_ae3_ecken: 1×1 voll – Gehrung an beiden Enden', () => {
    erwartePunkte(wandGrundriss(voll(1, 1), 'hinten-0'), [
      [-3.029, -3.029], [3.029, -3.029], [2.879, -2.879], [-2.879, -2.879],
    ]);
  });

  it('test_ae3_ecken: einzelne Wand ohne Nachbarn – gerade Enden', () => {
    erwartePunkte(wandGrundriss(mitWaenden(1, 1, ['hinten-0']), 'hinten-0'), [
      [-3.029, -3.029], [3.029, -3.029], [3.029, -2.879], [-3.029, -2.879],
    ]);
  });

  it('test_ae3_ecken: 2×1 – Gehrung nur an der Plattenecke mit Nachbar, Fuge gerade', () => {
    const k = mitWaenden(2, 1, ['hinten-0', 'hinten-1', 'links-0']);
    erwartePunkte(wandGrundriss(k, 'hinten-0'), [
      [-6.058, -3.029], [0, -3.029], [0, -2.879], [-5.908, -2.879],
    ]);
    erwartePunkte(wandGrundriss(k, 'links-0'), [
      [-6.058, -3.029], [-6.058, 3.029], [-5.908, 3.029], [-5.908, -2.879],
    ]);
  });

  it('test_ae3_ecken: Gehrung auch an den Ecken rechts und vorne (Wand ist Geist ohne Wand)', () => {
    const k = mitWaenden(2, 2, ['rechts-1', 'vorne-1', 'links-1']);
    erwartePunkte(wandGrundriss(k, 'rechts-1'), [
      [6.058, 0], [6.058, 6.058], [5.908, 5.908], [5.908, 0],
    ]);
    erwartePunkte(wandGrundriss(k, 'vorne-1'), [
      [0, 6.058], [6.058, 6.058], [5.908, 5.908], [0, 5.908],
    ]);
    // Geister-Wand (noch keine Wand) an einer Ecke mit Wand-Nachbar bekommt dieselbe Gehrung.
    erwartePunkte(wandGrundriss(k, 'vorne-0'), [
      [-6.058, 6.058], [0, 6.058], [0, 5.908], [-5.908, 5.908],
    ]);
    // Ohne Wand-Nachbarn an der Ecke bleibt die Geister-Wand gerade.
    erwartePunkte(wandGrundriss(k, 'hinten-1'), [
      [0, -6.058], [6.058, -6.058], [6.058, -5.908], [0, -5.908],
    ]);
  });

  it('test_ae3_ecken: Flächensumme 1×1 voll = 3,5448, 2×1 voll = 5,3622; Rasterabstand 6,058', () => {
    const summe = (k) => kantenAbschnitte(k).reduce((s, { id }) => s + flaeche(wandGrundriss(k, id)), 0);
    expect(summe(voll(1, 1))).toBeCloseTo(3.5448, 6);
    expect(summe(voll(2, 1))).toBeCloseTo(5.3622, 6);
    expect(rasterAbstand_m()).toBe(6.058);
  });
});
