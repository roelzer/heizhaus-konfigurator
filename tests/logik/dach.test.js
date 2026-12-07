import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  setzeAlleWaende,
  setzeDach,
  setzeLagen,
  schalteWand,
} from '../../src/logik/konfiguration.js';
import { dachAufbau, dachflaecheHoehe_m, gesamtHoehe_m } from '../../src/logik/dach.js';
import {
  wandLaenge_m, wandHoehe_m, wandDicke_m, dachDicke_m, attikaHoehe_m, dachGefaelle, kehlGefaelle,
  ablaufAbstandMin_m, speierHoehe_m, tropfkanteAbstand_m, tropfkanteHoehe_m,
} from '../../src/masse.js';

function mitDach(rasterX, rasterZ, lagen = 1) {
  return setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true), lagen);
}

const GROESSEN = [];
for (let x = 1; x <= 4; x += 1) for (let z = 1; z <= 4; z += 1) GROESSEN.push([x, z]);

/** Punkte der Innenfläche im Abstand von höchstens 0,1 m, dazu alle Ecken, Grate und Abläufe. */
function stichproben(aufbau) {
  const punkte = [];
  for (const t of aufbau.teilflaechen) {
    const schritteX = Math.ceil((t.maxX_m - t.minX_m) / 0.1);
    const schritteZ = Math.ceil((t.maxZ_m - t.minZ_m) / 0.1);
    for (let i = 0; i <= schritteX; i += 1) {
      for (let j = 0; j <= schritteZ; j += 1) {
        punkte.push([t.minX_m + ((t.maxX_m - t.minX_m) * i) / schritteX, t.minZ_m + ((t.maxZ_m - t.minZ_m) * j) / schritteZ]);
      }
    }
    punkte.push([t.ablaufX_m, t.kehleZ_m], [t.ablaufX_m, t.minZ_m], [t.ablaufX_m, t.maxZ_m]);
  }
  return punkte;
}

describe('Flachdach-Aufbau (dach.js)', () => {
  it('test_a21_dachflaeche: Höhe nach der einen Formel (2 × 1, 1 Lage)', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.teilflaechen).toHaveLength(2);
    // Ablauf des linken Felds: Feldmitte x = −3,029, Reihenmitte z = 0, Oberkante Tragschicht 2,841.
    expect(dachflaecheHoehe_m(aufbau, -3.029, 0)).toBeCloseTo(2.841, 9);
    expect(dachflaecheHoehe_m(aufbau, -2.029, 0.5)).toBeCloseTo(2.841 + 0.01 * 1 + 0.02 * 0.5, 9);
    expect(dachflaecheHoehe_m(aufbau, 0, 2.879)).toBeCloseTo(2.841 + 0.01 * 3.029 + 0.02 * 2.879, 9);
    expect(() => dachflaecheHoehe_m(aufbau, 7, 0)).toThrow(RangeError);
  });

  it('test_a21_ohne_dach: ohne Dach kein Aufbau', () => {
    expect(dachAufbau(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeNull();
    const ohne = schalteWand(mitDach(2, 1), 'hinten-0');
    expect(dachAufbau(ohne)).toBeNull();
  });

  it('test_f6_gefaelle: Kehle fällt zum Ablauf (≥ 1 %), quer ≥ 2 %, Fläche stetig, Hub ≤ 0,0909', () => {
    for (const [x, z] of GROESSEN) {
      const aufbau = dachAufbau(mitDach(x, z));
      let hoechste = -Infinity;
      for (const [px, pz] of stichproben(aufbau)) {
        hoechste = Math.max(hoechste, dachflaecheHoehe_m(aufbau, px, pz));
      }
      expect(hoechste - (wandHoehe_m + dachDicke_m), `${x}×${z} Hub`).toBeLessThanOrEqual(0.0909);
      for (const t of aufbau.teilflaechen) {
        const hAblauf = dachflaecheHoehe_m(aufbau, t.ablaufX_m, t.kehleZ_m);
        expect(hAblauf).toBeCloseTo(t.yAblauf_m, 9);
        // Entlang der Kehle (z = Reihenmitte) mit 1 % zum Ablauf, links und rechts davon.
        const dx = 0.5;
        expect(dachflaecheHoehe_m(aufbau, t.ablaufX_m + dx, t.kehleZ_m) - hAblauf).toBeGreaterThanOrEqual(kehlGefaelle * dx - 1e-9);
        expect(dachflaecheHoehe_m(aufbau, t.ablaufX_m - dx, t.kehleZ_m) - hAblauf).toBeGreaterThanOrEqual(kehlGefaelle * dx - 1e-9);
        // Quer zur Kehle (x = Ablauf) mit 2 %.
        const dz = 0.5;
        expect(dachflaecheHoehe_m(aufbau, t.ablaufX_m, t.kehleZ_m + dz) - hAblauf).toBeGreaterThanOrEqual(dachGefaelle * dz - 1e-9);
        expect(dachflaecheHoehe_m(aufbau, t.ablaufX_m, t.kehleZ_m - dz) - hAblauf).toBeGreaterThanOrEqual(dachGefaelle * dz - 1e-9);
        // Der Ablauf ist der tiefste Punkt seiner Teilfläche.
        let tiefster = Infinity;
        for (const [px, pz] of stichproben({ teilflaechen: [t] })) {
          tiefster = Math.min(tiefster, dachflaecheHoehe_m(aufbau, px, pz));
        }
        expect(tiefster, `${x}×${z}: tiefster Punkt der Teilfläche`).toBeGreaterThanOrEqual(hAblauf - 1e-9);
      }
      // Stetig an den Graten: knapp links und rechts einer Feldgrenze fast gleich hoch.
      for (const a of aufbau.teilflaechen) {
        for (const b of aufbau.teilflaechen) {
          if (a !== b && Math.abs(a.maxX_m - b.minX_m) < 1e-9 && a.minZ_m === b.minZ_m) {
            for (const pz of [a.minZ_m, a.kehleZ_m, a.maxZ_m]) {
              expect(Math.abs(dachflaecheHoehe_m(aufbau, a.maxX_m - 1e-7, pz) - dachflaecheHoehe_m(aufbau, b.minX_m + 1e-7, pz))).toBeLessThan(1e-6);
            }
          }
        }
      }
    }
  });

  it('test_f6_anschlusshoehe: ≥ 0,15 m über der Dachfläche an der Attika-Innenseite, Minimum 0,152769', () => {
    let kleinste = Infinity;
    for (const lagen of [1, 2]) {
      for (const [x, z] of GROESSEN) {
        const aufbau = dachAufbau(mitDach(x, z, lagen));
        const innenX = (x * wandLaenge_m) / 2 - wandDicke_m;
        const innenZ = (z * wandLaenge_m) / 2 - wandDicke_m;
        let hoechster = -Infinity;
        for (const [px, pz] of stichproben(aufbau)) {
          if (Math.abs(Math.abs(px) - innenX) < 1e-9 || Math.abs(Math.abs(pz) - innenZ) < 1e-9) {
            hoechster = Math.max(hoechster, dachflaecheHoehe_m(aufbau, px, pz));
          }
        }
        expect(aufbau.hoechsterPunkt_m).toBeCloseTo(hoechster, 9);
        const innen = aufbau.abdeckblech[0].innenOberkante_m;
        const anschluss = innen - hoechster;
        expect(anschluss, `${x}×${z}, ${lagen} Lagen`).toBeGreaterThanOrEqual(0.15);
        if (z >= 2) kleinste = Math.min(kleinste, anschluss);
      }
    }
    expect(Math.abs(kleinste - 0.152769)).toBeLessThan(1e-6);
  });

  it('test_f6_abdeckblech: 2–3° nach innen, Tropfkante, Attika-Oberkante', () => {
    for (const lagen of [1, 2]) {
      const aufbau = dachAufbau(mitDach(2, 1, lagen));
      expect(aufbau.oberkanteAttika_m).toBeCloseTo(lagen * wandHoehe_m + attikaHoehe_m, 9);
      expect(aufbau.abdeckblech.map((b) => b.seite).sort()).toEqual(['hinten', 'links', 'rechts', 'vorne']);
      for (const blech of aufbau.abdeckblech) {
        expect(blech.aussenOberkante_m).toBeCloseTo(aufbau.oberkanteAttika_m, 9);
        const winkel = (Math.atan((blech.aussenOberkante_m - blech.innenOberkante_m) / wandDicke_m) * 180) / Math.PI;
        expect(winkel).toBeGreaterThanOrEqual(2);
        expect(winkel).toBeLessThanOrEqual(3 + 1e-9);
        expect(blech.neigung_grad).toBeGreaterThanOrEqual(2);
        expect(blech.neigung_grad).toBeLessThanOrEqual(3);
        expect(blech.ueberstand_m).toBeGreaterThanOrEqual(tropfkanteAbstand_m);
        expect(blech.tropfkante_m).toBe(tropfkanteHoehe_m);
      }
    }
  });

  it('test_f6_ablaeufe_speier: je Feld ein Ablauf, je Reihe ein Speier', () => {
    for (const [x, z] of GROESSEN) {
      const k = mitDach(x, z);
      const aufbau = dachAufbau(k);
      const innenX = (x * wandLaenge_m) / 2 - wandDicke_m;
      const innenZ = (z * wandLaenge_m) / 2 - wandDicke_m;
      expect(aufbau.ablaeufe).toHaveLength(x * z);
      for (const a of aufbau.ablaeufe) {
        expect(innenX - Math.abs(a.x_m)).toBeGreaterThanOrEqual(ablaufAbstandMin_m);
        expect(innenZ - Math.abs(a.z_m)).toBeGreaterThanOrEqual(ablaufAbstandMin_m);
        expect(a.y_m).toBeCloseTo(dachflaecheHoehe_m(aufbau, a.x_m, a.z_m), 9);
      }
      expect(aufbau.speier).toHaveLength(z);
      for (const s of aufbau.speier) {
        const kehle = dachflaecheHoehe_m(aufbau, innenX, s.z_m);
        expect(s.unterkante_m).toBeCloseTo(kehle + speierHoehe_m, 9);
        expect(s.unterkante_m).toBeLessThan(aufbau.abdeckblech[0].innenOberkante_m);
        expect(s.x_m).toBeCloseTo(x * wandLaenge_m / 2 - wandDicke_m / 2, 9);
      }
    }
    expect(dachAufbau(mitDach(2, 1)).speier[0].unterkante_m).toBeCloseTo(2.91979, 6);
  });

  it('test_a21_attika: vier Attika-Quader, bündig außen, bis zur Oberkante', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.attika).toHaveLength(4);
    for (const q of aufbau.attika) {
      expect(q.minY_m).toBeCloseTo(wandHoehe_m + dachDicke_m, 9);
      expect(q.maxY_m).toBeCloseTo(aufbau.oberkanteAttika_m, 9);
      expect(q.minX_m).toBeGreaterThanOrEqual(-wandLaenge_m - 1e-9);
      expect(q.maxX_m).toBeLessThanOrEqual(wandLaenge_m + 1e-9);
      expect(Math.abs(q.minZ_m)).toBeLessThanOrEqual(wandLaenge_m / 2 + 1e-9);
    }
    // Außen bündig mit der Platte (2 × 1: ±6,058 in x, ±3,029 in z).
    expect(Math.min(...aufbau.attika.map((q) => q.minX_m))).toBeCloseTo(-wandLaenge_m, 9);
    expect(Math.max(...aufbau.attika.map((q) => q.maxZ_m))).toBeCloseTo(wandLaenge_m / 2, 9);
    const breiten = aufbau.attika.map((q) => Math.min(q.maxX_m - q.minX_m, q.maxZ_m - q.minZ_m));
    for (const b of breiten) expect(b).toBeCloseTo(wandDicke_m, 9);
  });

  it('test_a21_gesamthoehe: Plattenoberkante bis Oberkante Abdeckblech bzw. Wandoberkante', () => {
    expect(gesamtHoehe_m(mitDach(2, 1))).toBeCloseTo(3.091, 9);
    expect(gesamtHoehe_m(mitDach(2, 1, 2))).toBeCloseTo(5.682, 9);
    expect(gesamtHoehe_m(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeCloseTo(2.591, 9);
    expect(gesamtHoehe_m(setzeLagen(erzeugeKonfiguration(2, 1), 2))).toBeCloseTo(5.182, 9);
  });
});
