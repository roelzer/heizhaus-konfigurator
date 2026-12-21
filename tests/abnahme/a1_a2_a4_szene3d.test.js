// Verdeckte Abnahmetests (Tester) – 3D-Szeneninhalt ohne WebGL (three.js baut Geometrie auch in Node):
// A1 Platte maßstäblich, A2 Wände 6,058 × 2,591 m, A3 freie Kanten markiert, A4 Dach bündig.
// Geprüft über die öffentliche Schnittstelle baueSzenenInhalt (Namen platte/wand/markierung/trefferband/dach).
// Zielort nach dem Aufdecken: tests/abnahme/a1_a2_a4_szene3d.test.js
import { describe, it, expect } from 'vitest';
import { Box3 } from 'three';
import {
  erzeugeKonfiguration, schalteWand, setzeAlleWaende, setzeDach,
} from '../../src/logik/konfiguration.js';
import { baueSzenenInhalt } from '../../src/ansicht3d/szene.js';

const SEITEN = ['hinten', 'rechts', 'vorne', 'links'];
function erwarteteIds(x, z) {
  const ids = [];
  for (const s of SEITEN) {
    const n = s === 'hinten' || s === 'vorne' ? x : z;
    for (let i = 0; i < n; i++) ids.push(`${s}-${i}`);
  }
  return ids;
}
function mitWaenden(x, z, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(x, z));
}
function objekte(gruppe, name, filter = () => true) {
  const aus = [];
  gruppe.traverse((o) => { if (o.name === name && filter(o)) aus.push(o); });
  return aus;
}
function box(objs) {
  const b = new Box3();
  for (const o of objs) {
    o.updateWorldMatrix(true, true);
    b.union(new Box3().setFromObject(o));
  }
  return b;
}
const echteWand = (o) => o.userData?.trefferArt !== 'geist';

describe('A1 Platte maßstäblich in 3D', () => {
  it('test_a1_platte_3x2_hat_18174_mal_12116_m_und_025_m_dicke', () => {
    const g = baueSzenenInhalt(erzeugeKonfiguration(3, 2), { beschriftung: false });
    const b = box(objekte(g, 'platte'));
    expect(b.min.x).toBeCloseTo(-9.087, 3);
    expect(b.max.x).toBeCloseTo(9.087, 3);
    expect(b.min.z).toBeCloseTo(-6.058, 3);
    expect(b.max.z).toBeCloseTo(6.058, 3);
    expect(b.min.y).toBeCloseTo(-0.25, 3);
    expect(b.max.y).toBeCloseTo(0, 3);
  });

  it('test_a1_platte_1x4_und_4x1', () => {
    const b1 = box(objekte(baueSzenenInhalt(erzeugeKonfiguration(1, 4), { beschriftung: false }), 'platte'));
    expect(b1.max.x - b1.min.x).toBeCloseTo(6.058, 3);
    expect(b1.max.z - b1.min.z).toBeCloseTo(24.232, 3);
    const b2 = box(objekte(baueSzenenInhalt(erzeugeKonfiguration(4, 1), { beschriftung: false }), 'platte'));
    expect(b2.max.x - b2.min.x).toBeCloseTo(24.232, 3);
    expect(b2.max.z - b2.min.z).toBeCloseTo(6.058, 3);
  });
});

describe('A2/A3 Wände und Markierungen in 3D', () => {
  it('test_a2_wand_hinten_2_auf_3x2_aussenmasse_6058_lang_2591_hoch_015_dick', () => {
    const g = baueSzenenInhalt(mitWaenden(3, 2, ['hinten-2']), { beschriftung: false });
    const b = box(objekte(g, 'wand', (o) => echteWand(o) && o.userData?.kantenId === 'hinten-2'));
    expect(b.isEmpty()).toBe(false);
    expect(b.min.x).toBeCloseTo(3.029, 3);
    expect(b.max.x).toBeCloseTo(9.087, 3);
    expect(b.min.z).toBeCloseTo(-6.058, 3);
    expect(b.max.z).toBeCloseTo(-5.908, 3);
    expect(b.min.y).toBeCloseTo(0, 3);
    expect(b.max.y).toBeCloseTo(2.591, 3);
  });

  it('test_a3_genau_die_gesetzten_waende_und_markierungen_nur_an_freien_kanten', () => {
    const gesetzt = ['hinten-0', 'rechts-1', 'vorne-2', 'links-0'];
    const g = baueSzenenInhalt(mitWaenden(3, 2, gesetzt), { beschriftung: false });
    const wandIds = new Set(objekte(g, 'wand', echteWand).map((o) => o.userData.kantenId));
    expect([...wandIds].sort()).toEqual([...gesetzt].sort());
    const markIds = new Set(objekte(g, 'markierung').map((o) => o.userData.kantenId));
    const frei = erwarteteIds(3, 2).filter((id) => !gesetzt.includes(id));
    expect([...markIds].sort()).toEqual([...frei].sort());
    const bandIds = new Set(objekte(g, 'trefferband').map((o) => o.userData.kantenId));
    expect([...bandIds].sort()).toEqual([...frei].sort());
  });

  it('test_a3_eigenschaft_alle_groessen_waende_plus_markierungen_ergeben_alle_abschnitte', () => {
    let startwert = 42;
    const rnd = () => { startwert = (startwert * 16807) % 2147483647; return startwert / 2147483647; };
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const alle = erwarteteIds(x, z);
        const gesetzt = alle.filter(() => rnd() < 0.5);
        const g = baueSzenenInhalt(mitWaenden(x, z, gesetzt), { beschriftung: false });
        const wandIds = [...new Set(objekte(g, 'wand', echteWand).map((o) => o.userData.kantenId))].sort();
        const markIds = [...new Set(objekte(g, 'markierung').map((o) => o.userData.kantenId))].sort();
        expect(wandIds).toEqual([...gesetzt].sort());
        expect(markIds).toEqual(alle.filter((id) => !gesetzt.includes(id)).sort());
      }
    }
  });
});

describe('A4 Dach in 3D', () => {
  it('test_a4_dach_liegt_geneigt_mit_ueberstand_auf_den_waenden_1x3', () => {
    // Geneigtes Dach (2026-12-21): 1×3 fällt quer über die kürzere Richtung x (ein Modul → Pult), Traufe rechts (+x),
    // Pultfirst links. Überstand 0,30 m an der Traufe, 0,15 m am Pultfirst und an den Ortgängen.
    //  x: −(3,029 + 0,15) … 3,029 + 0,30 = −3,179 … 3,329 · z: ±(9,087 + 0,15) = ±9,237
    //  tiefste Unterseite an der Traufkante 2,591 − 0,30 · tan 5° = 2,5647534
    //  höchste Oberseite am Pultfirst-Rand 2,591 + 6,208 · tan 5° + 0,12 / cos 5° = 3,254588
    const k = setzeDach(setzeAlleWaende(erzeugeKonfiguration(1, 3)), true);
    const g = baueSzenenInhalt(k, { beschriftung: false });
    const d = box(objekte(g, 'dach'));
    expect(d.isEmpty()).toBe(false);
    expect(d.min.x).toBeCloseTo(-3.179, 3);
    expect(d.max.x).toBeCloseTo(3.329, 3);
    expect(d.min.z).toBeCloseTo(-9.237, 3);
    expect(d.max.z).toBeCloseTo(9.237, 3);
    expect(d.min.y).toBeCloseTo(2.5647534, 3);
    expect(d.max.y).toBeCloseTo(3.254588, 3);
    expect(objekte(g, 'markierung')).toHaveLength(0);
  });

  it('test_a4_dach_ist_nicht_flach_und_hat_keine_attika', () => {
    // Simon 2026-12-21: ein Flachdach ist nicht komplett flach. Das Dach ist um mehr als einen Dezimeter geneigt
    // (6,208 · tan 5° = 0,543 m Höhenunterschied) und die Szene kennt kein Attika und keine Gullys mehr.
    const g = baueSzenenInhalt(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true), { beschriftung: false });
    const d = box(objekte(g, 'dach'));
    expect(d.max.y - d.min.y).toBeGreaterThan(0.6);
    for (const name of ['attika', 'gully', 'abdeckblech', 'speier']) expect(objekte(g, name), name).toHaveLength(0);
  });

  it('test_a4_ohne_dach_kein_dachkoerper_und_nach_wand_entfernen_weg', () => {
    const voll = setzeAlleWaende(erzeugeKonfiguration(2, 2));
    expect(objekte(baueSzenenInhalt(voll, { beschriftung: false }), 'dach')).toHaveLength(0);
    const ohne = schalteWand(setzeDach(voll, true), 'links-1');
    expect(objekte(baueSzenenInhalt(ohne, { beschriftung: false }), 'dach')).toHaveLength(0);
  });
});
