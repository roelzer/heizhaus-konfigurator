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
  wandLaenge_m, wandHoehe_m, wandDicke_m, dachDicke_m, tropfkanteAbstand_m, tropfkanteHoehe_m,
} from '../../src/masse.js';

// Umbau „echtes Flachdach“ (2026-12-21). Alle Sollwerte unten von Hand aus der Regel hergeleitet:
// 2 % quer zur Traufe (kürzere Hausrichtung, bei Gleichstand z), Kehle 1 % zu Attikagullys (Enden 0,50 m von der
// Innenecke, dazwischen an jedem zweiten Modulstoß), Speier 0,60 m neben dem Gully zur Zonenmitte,
// Attika = max(Wand + 0,50; aufgerundet auf cm: höchster Punkt + 0,15 + tan 3° · 0,15).
// Maße: Wandlänge 6,058, Wandhöhe 2,591, Wanddicke 0,15, Dach 0,25, Platte 0,25. tan 3° · 0,15 = 0,0078612.

function mitDach(rasterX, rasterZ, lagen = 1) {
  return setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true), lagen);
}

const GROESSEN = [];
for (let x = 1; x <= 4; x += 1) for (let z = 1; z <= 4; z += 1) GROESSEN.push([x, z]);

const ANSCHLUSS_TAN = Math.tan((3 * Math.PI) / 180) * 0.15;

// Gully-Lagen entlang der Traufe bei n Modulen, von Hand: Innenmaß n · 3,029 − 0,15; Enden 0,50 m davor;
// Modulstöße bei −halb + j · 6,058, genommen wird jeder zweite (j = 2, 4, …).
//  n = 1: ±(2,879 − 0,5) = ±2,379
//  n = 2: ±(5,908 − 0,5) = ±5,408
//  n = 3: ±(8,937 − 0,5) = ±8,437; Stoß j = 2 bei −9,087 + 12,116 = 3,029
//  n = 4: ±(11,966 − 0,5) = ±11,466; Stoß j = 2 bei −12,116 + 12,116 = 0
const GULLY_LAGEN = {
  1: [-2.379, 2.379],
  2: [-5.408, 5.408],
  3: [-8.437, 3.029, 8.437],
  4: [-11.466, 0, 11.466],
};
const innenMass = (n) => n * 3.029 - 0.15;

/** Einfaches Modell der Dachfläche nach der Regel: Traufe-Achse, 2 % quer, 1 % zum nächsten Gully entlang. */
function modellHoehe(rasterX, rasterZ, lagen, x, z) {
  const yAblauf = lagen * 2.591 + 0.25;
  const achseZ = rasterZ <= rasterX;
  const [e, q, qn, en] = achseZ ? [x, z, rasterZ, rasterX] : [z, x, rasterX, rasterZ];
  const inQ = innenMass(qn);
  const quer = qn === 1 ? q + inQ : inQ - Math.abs(q);
  const entlang = Math.min(...GULLY_LAGEN[en].map((g) => Math.abs(e - g)));
  return yAblauf + 0.02 * quer + 0.01 * entlang;
}

/** Alle Knickpunkte (Ecken der Zonen) des Modells – dort liegt das Maximum. */
function modellHoechster(rasterX, rasterZ, lagen) {
  const achseZ = rasterZ <= rasterX;
  const [qn, en] = achseZ ? [rasterZ, rasterX] : [rasterX, rasterZ];
  const l = GULLY_LAGEN[en];
  const kanten = [-innenMass(en), innenMass(en), ...l.slice(1).map((g, i) => (g + l[i]) / 2)];
  const quers = [-innenMass(qn), 0, innenMass(qn)];
  let hoechster = -Infinity;
  for (const e of kanten) {
    for (const q of quers) {
      hoechster = Math.max(hoechster, achseZ ? modellHoehe(rasterX, rasterZ, lagen, e, q) : modellHoehe(rasterX, rasterZ, lagen, q, e));
    }
  }
  return hoechster;
}

describe('Flachdach-Aufbau (dach.js)', () => {
  it('test_a21_dachflaeche: Höhe nach der einen Formel (2 × 1, 1 Lage, Pult, Traufe hinten)', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.teilflaechen).toHaveLength(2);
    // Gully links bei x = −5,408, z = −2,879 (Traufe hinten): Oberkante Tragschicht 2,591 + 0,25 = 2,841.
    expect(dachflaecheHoehe_m(aufbau, -5.408, -2.879)).toBeCloseTo(2.841, 9);
    // 1 m entlang (1 %) und 0,5 m quer (2 %): 2,841 + 0,01 + 0,01 = 2,861.
    expect(dachflaecheHoehe_m(aufbau, -4.408, -2.379)).toBeCloseTo(2.861, 9);
    // Hinten→vorne quer 5,758 (2 %) und Zonenrand x = 0 entlang 5,408 (1 %): 2,841 + 0,05408 + 0,11516 = 3,01024.
    expect(dachflaecheHoehe_m(aufbau, 0, 2.879)).toBeCloseTo(3.01024, 9);
    // Rechter Gully spiegelbildlich.
    expect(dachflaecheHoehe_m(aufbau, 5.408, -2.879)).toBeCloseTo(2.841, 9);
    expect(() => dachflaecheHoehe_m(aufbau, 7, 0)).toThrow(RangeError);
  });

  it('test_a21_ohne_dach: ohne Dach kein Aufbau', () => {
    expect(dachAufbau(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeNull();
    const ohne = schalteWand(mitDach(2, 1), 'hinten-0');
    expect(dachAufbau(ohne)).toBeNull();
  });

  it('test_f6_pult_2x1: kürzere Richtung z → Traufe hinten, ein Pult, zwei Gullys, zwei Speier', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.gefaelleAchse).toBe('z');
    expect(aufbau.traufseiten).toEqual(['hinten']);
    expect(aufbau.ablaeufe.map((a) => [a.seite, a.x_m, a.z_m])).toEqual([
      ['hinten', expect.closeTo(-5.408, 9), expect.closeTo(-2.879, 9)],
      ['hinten', expect.closeTo(5.408, 9), expect.closeTo(-2.879, 9)],
    ]);
    // Speier: 0,60 m vom Gully zur Zonenmitte (Zone −5,908…0 → nach +x; Zone 0…5,908 → nach −x), mittig in der
    // Attika bei z = −(2,879 + 0,075) = −2,954; Unterkante 2,841 + 0,01 · 0,6 + 0,05 = 2,897.
    expect(aufbau.speier).toHaveLength(2);
    expect(aufbau.speier[0].x_m).toBeCloseTo(-4.808, 9);
    expect(aufbau.speier[1].x_m).toBeCloseTo(4.808, 9);
    for (const s of aufbau.speier) {
      expect(s.seite).toBe('hinten');
      expect(s.z_m).toBeCloseTo(-2.954, 9);
      expect(s.unterkante_m).toBeCloseTo(2.897, 9);
    }
    // Attika: höchster Punkt 3,01024 + 0,15 + 0,0078612 = 3,16810 → aufgerundet 3,17 (mehr als 2,591 + 0,50 = 3,091).
    expect(aufbau.hoechsterPunkt_m).toBeCloseTo(3.01024, 9);
    expect(aufbau.oberkanteAttika_m).toBeCloseTo(3.17, 9);
  });

  it('test_f6_grat_2x2: quer mehr als ein Modul → Grat in der Mitte, Traufe hinten und vorne, vier Gullys', () => {
    const aufbau = dachAufbau(mitDach(2, 2));
    expect(aufbau.gefaelleAchse).toBe('z');
    expect(aufbau.traufseiten).toEqual(['hinten', 'vorne']);
    expect(aufbau.teilflaechen).toHaveLength(4);
    const lagen = aufbau.ablaeufe.map((a) => `${a.seite}:${a.x_m.toFixed(3)}:${a.z_m.toFixed(3)}`).sort();
    expect(lagen).toEqual([
      'hinten:-5.408:-5.908', 'hinten:5.408:-5.908', 'vorne:-5.408:5.908', 'vorne:5.408:5.908',
    ]);
    // Grat bei z = 0, x = 0: quer 5,908 (2 %), entlang 5,408 (1 %): 2,841 + 0,11816 + 0,05408 = 3,01324.
    expect(aufbau.hoechsterPunkt_m).toBeCloseTo(3.01324, 9);
    // Beide Seiten treffen sich am Grat auf gleicher Höhe.
    expect(dachflaecheHoehe_m(aufbau, 0, -1e-12)).toBeCloseTo(dachflaecheHoehe_m(aufbau, 0, 1e-12), 9);
    expect(dachflaecheHoehe_m(aufbau, 0, 0)).toBeCloseTo(3.01324, 9);
    // Speier vorne mittig in der Attika: z = 5,908 + 0,075 = 5,983.
    const vorne = aufbau.speier.filter((s) => s.seite === 'vorne');
    expect(vorne).toHaveLength(2);
    for (const s of vorne) expect(s.z_m).toBeCloseTo(5.983, 9);
    // Attika: 3,01324 + 0,15 + 0,0078612 = 3,17110 → 3,18.
    expect(aufbau.oberkanteAttika_m).toBeCloseTo(3.18, 9);
  });

  it('test_f6_achse_x_1x2: kürzere Richtung x → Traufe links, Gullys an der linken Seite entlang z', () => {
    const aufbau = dachAufbau(mitDach(1, 2));
    expect(aufbau.gefaelleAchse).toBe('x');
    expect(aufbau.traufseiten).toEqual(['links']);
    const g = aufbau.ablaeufe.map((a) => [a.seite, a.x_m, a.z_m]);
    expect(g).toEqual([
      ['links', expect.closeTo(-2.879, 9), expect.closeTo(-5.408, 9)],
      ['links', expect.closeTo(-2.879, 9), expect.closeTo(5.408, 9)],
    ]);
    // Quer zur Traufe: rechter Rand x = +2,879 liegt 5,758 · 0,02 über dem Gully, Zonenrand z = 0 liegt 5,408 · 0,01 darüber.
    expect(dachflaecheHoehe_m(aufbau, 2.879, 0)).toBeCloseTo(3.01024, 9);
    expect(dachflaecheHoehe_m(aufbau, -2.879, -5.408)).toBeCloseTo(2.841, 9);
    // Speier durch die linke Attika: x = −2,954, z = −5,408 + 0,6 und 5,408 − 0,6.
    expect(aufbau.speier.map((s) => [s.seite, s.x_m, s.z_m])).toEqual([
      ['links', expect.closeTo(-2.954, 9), expect.closeTo(-4.808, 9)],
      ['links', expect.closeTo(-2.954, 9), expect.closeTo(4.808, 9)],
    ]);
    expect(aufbau.oberkanteAttika_m).toBeCloseTo(3.17, 9);
  });

  it('test_f6_gleichstand_traufe_ueber_z_sonst_kuerzere_richtung', () => {
    expect(dachAufbau(mitDach(1, 1)).gefaelleAchse).toBe('z');
    expect(dachAufbau(mitDach(3, 3)).traufseiten).toEqual(['hinten', 'vorne']);
    expect(dachAufbau(mitDach(2, 3)).gefaelleAchse).toBe('x');
    expect(dachAufbau(mitDach(2, 3)).traufseiten).toEqual(['links', 'rechts']);
  });

  it('test_f6_gully_lagen_4x1: Enden 0,50 m von der Innenecke, dazwischen am zweiten Modulstoß', () => {
    const aufbau = dachAufbau(mitDach(4, 1));
    expect(aufbau.ablaeufe).toHaveLength(3);
    expect(aufbau.ablaeufe.map((a) => a.x_m)).toEqual([expect.closeTo(-11.466, 9), expect.closeTo(0, 9), expect.closeTo(11.466, 9)]);
    for (const a of aufbau.ablaeufe) {
      expect(a.z_m).toBeCloseTo(-2.879, 9);
      expect(a.y_m).toBeCloseTo(2.841, 9);
    }
    // Speier: 0,60 m neben dem Gully, jeder in seiner Zone (−11,966…−5,733 | −5,733…5,733 | 5,733…11,966).
    expect(aufbau.speier).toHaveLength(3);
    expect(aufbau.speier[0].x_m).toBeCloseTo(-10.866, 9);
    expect(aufbau.speier[2].x_m).toBeCloseTo(10.866, 9);
    expect(Math.abs(aufbau.speier[1].x_m)).toBeCloseTo(0.6, 9);
    for (const s of aufbau.speier) expect(s.unterkante_m).toBeCloseTo(2.841 + 0.006 + 0.05, 9);
    // Höchster Punkt: Zonenrand x = ±5,733 (entlang 5,733), z = 2,879 (quer 5,758): 2,841 + 0,05733 + 0,11516 = 3,01349.
    expect(aufbau.hoechsterPunkt_m).toBeCloseTo(3.01349, 9);
    expect(aufbau.oberkanteAttika_m).toBeCloseTo(3.18, 9);
  });

  it('test_f6_attika_erhoehung_4x4: Grat 4 × 4 → Attika 3,30 (1 Lage) und 5,89 (2 Lagen), nicht 3,091 / 5,682', () => {
    // Höchster Punkt am Grat (z = 0) auf dem Zonenrand x = ±5,733: 2,841 + 0,02 · 11,966 + 0,01 · 5,733
    // = 2,841 + 0,23932 + 0,05733 = 3,13765; + 0,15 + 0,0078612 = 3,29551 → 3,30.
    const eins = dachAufbau(mitDach(4, 4));
    expect(eins.hoechsterPunkt_m).toBeCloseTo(3.13765, 9);
    expect(eins.oberkanteAttika_m).toBeCloseTo(3.3, 9);
    // 2 Lagen: 5,182 + 0,25 = 5,432 + 0,29665 = 5,72865; + 0,1578612 = 5,88651 → 5,89 (Wand + 0,50 wäre 5,682).
    const zwei = dachAufbau(mitDach(4, 4, 2));
    expect(zwei.hoechsterPunkt_m).toBeCloseTo(5.72865, 9);
    expect(zwei.oberkanteAttika_m).toBeCloseTo(5.89, 9);
    // 4 × 4 hat sechs Gullys (3 je Traufe, zwei Traufen).
    expect(eins.ablaeufe).toHaveLength(6);
  });

  it('test_f6_gefaelle: Fläche stimmt mit dem Modell der Regel überein; Gully ist tiefster Punkt; 2 % quer, ≥ 1 % entlang', () => {
    for (const lagen of [1, 2]) {
      for (const [rx, rz] of GROESSEN) {
        const aufbau = dachAufbau(mitDach(rx, rz, lagen));
        const inX = innenMass(rx);
        const inZ = innenMass(rz);
        // Raster aus 0,25-m-Schritten über die ganze Innenfläche plus Ränder.
        const xs = [-inX, inX];
        const zs = [-inZ, inZ];
        for (let x = -inX; x <= inX; x += 0.25) xs.push(x);
        for (let z = -inZ; z <= inZ; z += 0.25) zs.push(z);
        for (const x of xs) {
          for (const z of zs) {
            expect(dachflaecheHoehe_m(aufbau, x, z), `${rx}×${rz} L${lagen} (${x}; ${z})`).toBeCloseTo(modellHoehe(rx, rz, lagen, x, z), 9);
          }
        }
        const yAblauf = lagen * wandHoehe_m + dachDicke_m;
        for (const a of aufbau.ablaeufe) {
          expect(dachflaecheHoehe_m(aufbau, a.x_m, a.z_m)).toBeCloseTo(yAblauf, 9);
          // Entlang der Traufe in beide Richtungen mindestens 1 %.
          const achseZ = aufbau.gefaelleAchse === 'z';
          for (const d of [-0.5, 0.5]) {
            const h = achseZ ? dachflaecheHoehe_m(aufbau, a.x_m + d, a.z_m) : dachflaecheHoehe_m(aufbau, a.x_m, a.z_m + d);
            expect(h - yAblauf).toBeGreaterThanOrEqual(0.01 * 0.5 - 1e-9);
          }
        }
        for (const x of xs) for (const z of zs) {
          expect(dachflaecheHoehe_m(aufbau, x, z)).toBeGreaterThanOrEqual(yAblauf - 1e-9);
        }
      }
    }
  });

  it('test_f6_gully_anzahl_und_lagen: je Größe Anzahl und Lagen der Gullys wie von Hand hergeleitet', () => {
    for (const [rx, rz] of GROESSEN) {
      const aufbau = dachAufbau(mitDach(rx, rz));
      const achseZ = rz <= rx;
      const [qn, en] = achseZ ? [rz, rx] : [rx, rz];
      expect(aufbau.ablaeufe, `${rx}×${rz}`).toHaveLength((qn === 1 ? 1 : 2) * GULLY_LAGEN[en].length);
      const gefunden = aufbau.ablaeufe.map((a) => (achseZ ? a.x_m : a.z_m)).filter((v, i, alle) => alle.indexOf(v) === i).sort((p, q) => p - q);
      expect(gefunden).toHaveLength(GULLY_LAGEN[en].length);
      gefunden.forEach((v, i) => expect(v).toBeCloseTo(GULLY_LAGEN[en][i], 9));
      expect(aufbau.speier).toHaveLength(aufbau.ablaeufe.length);
      aufbau.speier.forEach((s, i) => {
        const g = aufbau.ablaeufe[i];
        const abstand = achseZ ? Math.abs(s.x_m - g.x_m) : Math.abs(s.z_m - g.z_m);
        expect(abstand).toBeCloseTo(0.6, 9);
        expect(s.seite).toBe(g.seite);
      });
    }
  });

  it('test_f6_anschlusshoehe: Abdichtung überall ≥ 0,15 m über der Dachfläche hochgezogen, Attika nach der Regel', () => {
    for (const lagen of [1, 2]) {
      for (const [rx, rz] of GROESSEN) {
        const aufbau = dachAufbau(mitDach(rx, rz, lagen));
        const hoechster = modellHoechster(rx, rz, lagen);
        expect(aufbau.hoechsterPunkt_m, `${rx}×${rz} L${lagen}`).toBeCloseTo(hoechster, 9);
        const innen = aufbau.abdeckblech[0].innenOberkante_m;
        expect(innen - hoechster, `${rx}×${rz} L${lagen}`).toBeGreaterThanOrEqual(0.15);
        // Attika: Wand + 0,50 oder, wenn höher, auf cm aufgerundet.
        const noetig = Math.ceil((hoechster + 0.15 + ANSCHLUSS_TAN) * 100 - 1e-6) / 100;
        const sollOberkante = Math.max(lagen * wandHoehe_m + 0.5, noetig);
        expect(aufbau.oberkanteAttika_m, `${rx}×${rz} L${lagen}`).toBeCloseTo(sollOberkante, 9);
        // Bei einem knappen Aufrunden wird nie mehr als 1 cm + 0,0079 zu viel gebaut.
        expect(aufbau.oberkanteAttika_m - (hoechster + 0.15 + ANSCHLUSS_TAN)).toBeLessThan(
          Math.max(0.0100001, lagen * wandHoehe_m + 0.5 - (hoechster + 0.15 + ANSCHLUSS_TAN) + 1e-9),
        );
      }
    }
  });

  it('test_f6_abdeckblech: 3° nach innen, Tropfkante, Attika-Oberkante', () => {
    for (const lagen of [1, 2]) {
      const aufbau = dachAufbau(mitDach(2, 1, lagen));
      // 1 Lage: 3,17; 2 Lagen: 3,01024 + 2,591 = 5,60124 + 0,1578612 = 5,75910 → 5,76.
      expect(aufbau.oberkanteAttika_m).toBeCloseTo(lagen === 1 ? 3.17 : 5.76, 9);
      expect(aufbau.abdeckblech.map((b) => b.seite).sort()).toEqual(['hinten', 'links', 'rechts', 'vorne']);
      for (const blech of aufbau.abdeckblech) {
        expect(blech.aussenOberkante_m).toBeCloseTo(aufbau.oberkanteAttika_m, 9);
        // innen = außen − 0,15 · tan 3° = außen − 0,0078612
        expect(blech.aussenOberkante_m - blech.innenOberkante_m).toBeCloseTo(0.0078612, 6);
        expect(blech.neigung_grad).toBe(3);
        expect(blech.ueberstand_m).toBe(tropfkanteAbstand_m);
        expect(blech.tropfkante_m).toBe(tropfkanteHoehe_m);
      }
    }
  });

  it('test_a21_attika: vier Attika-Quader, bündig außen, bis zur Oberkante', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.attika).toHaveLength(4);
    for (const q of aufbau.attika) {
      expect(q.minY_m).toBeCloseTo(wandHoehe_m + dachDicke_m, 9);
      expect(q.maxY_m).toBeCloseTo(3.17, 9);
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

  it('test_a21_gelaende_und_bahn: Fallrohr-Ende = Unterkante Bodenplatte, Bahnbreite 1,95', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.gelaendeY_m).toBeCloseTo(-0.25, 9);
    expect(aufbau.bahnBreite_m).toBe(1.95);
    expect(aufbau.wandDicke_m).toBe(0.15);
  });

  it('test_a21_gesamthoehe: Plattenoberkante bis Oberkante Abdeckblech bzw. Wandoberkante', () => {
    expect(gesamtHoehe_m(mitDach(2, 1))).toBeCloseTo(3.17, 9);
    expect(gesamtHoehe_m(mitDach(2, 1, 2))).toBeCloseTo(5.76, 9);
    expect(gesamtHoehe_m(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeCloseTo(2.591, 9);
    expect(gesamtHoehe_m(setzeLagen(erzeugeKonfiguration(2, 1), 2))).toBeCloseTo(5.182, 9);
  });
});
