// PV-Belegung auf dem geneigten Dach (pv.js), Umbau 2026-12-21: „Parallel“ (dachparallel, Hochformat, Module schauen
// zur Traufe) und „Ost-West“ (Zeltform 10° gegen die Dachfläche, Firste in Fallrichtung). Süd-Aufständerung entfällt.
// Sollwerte von Hand hergeleitet aus der Anforderung:
//  Modul 1,722 × 1,134 m, 440 Wp; Fuge in der Reihe 0,02; Firstspalt 0,05; Reihengang 0,30; Randabstand 0,60 m
//  ringsum ab Wandaußenseite (Traufe, Ortgang, First bzw. Pultfirst); Feld = Fläche über den Wänden einer Dachfläche.
//  Feldmaße (Grundriss): quer (Fallrichtung) Q = Strecke Traufwand → First − 1,20; entlang E = Hauslänge − 1,20.
//   Pult (quer 1 Modul): Q = 6,058 − 1,20 = 4,858 · Sattel (quer n ≥ 2): je Hälfte Q = n · 3,029 − 1,20.
//  Parallel: Modul steht mit der langen Seite in Fallrichtung, im Grundriss 1,722 · cos 5° = 1,715447 lang.
//   Reihen = floor((Q + 0,02) / (1,715447 + 0,02)), Spalten = floor((E + 0,02) / (1,134 + 0,02)).
//  Ost-West: Modultiefe im Grundriss 1,134 · cos 10° = 1,116772, Doppelreihe 2 · 1,116772 + 0,05 = 2,283544.
//   Paare = floor((E + 0,30) / (2,283544 + 0,30)); Module = Paare · Reihen · 2 (Reihen wie oben, Länge in Fallrichtung).
//  Reihen: Q = 4,858 → 2 (4,878 / 1,7354 = 2,81) · Q = 10,916 → 6 (6,30) · Q = 7,887 → 4 (4,56)
//  Spalten: E = 4,858 → 4 (4,228) · E = 10,916 → 9 (9,48) · E = 16,974 → 14 (14,73) · E = 23,032 → 19 (19,98: 20 Module
//   brauchten 20 · 1,134 + 19 · 0,02 = 23,06 m)
//  Paare: E = 4,858 → 1 (1,996: zwei brauchten 4,867) · 10,916 → 4 (4,34) · 16,974 → 6 (6,69) · 23,032 → 9 (9,03)
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, fuegeGeraetEin, aendereRaster,
} from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { pvBelegung } from '../../src/logik/pv.js';
import { rauchrohre } from '../../src/logik/rauchrohr.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const mitDach = (x, z, lagen = 1) => setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true), lagen);
const mitPv = (x, z, art, lagen = 1) => setzePv(mitDach(x, z, lagen), art);

const FAELLE = [
  // [x, z, Module Parallel, Module Ost-West]
  [1, 1, 8, 4], // Pult:   2 · 4 · 1 Ebene | 1 Paar · 2 Reihen · 2
  [2, 1, 18, 16], // Pult:   2 · 9 | 4 Paare · 2 · 2
  [1, 2, 18, 16], // Pult, Fall nach x: gleiche Zahlen gedreht
  [4, 1, 38, 36], // Pult:   2 · 19 | 9 · 2 · 2
  [2, 2, 36, 32], // Sattel: 2 Hälften · 2 · 9 | 2 · (4 · 2 · 2)
  [3, 2, 56, 48], // Sattel: 2 · (2 · 14) | 2 · (6 · 2 · 2)
  [2, 3, 56, 48],
  [3, 3, 112, 96], // Sattel: 2 · (4 · 14) | 2 · (6 · 4 · 2)
  [4, 4, 228, 216], // Sattel: 2 · (6 · 19) | 2 · (9 · 6 · 2)
];

const flaeche = (m) => ({
  minX: m.x_m - m.breiteX_m / 2, maxX: m.x_m + m.breiteX_m / 2, minZ: m.z_m - m.tiefeZ_m / 2, maxZ: m.z_m + m.tiefeZ_m / 2,
});
const ueberlappt = (a, c) => a.minX < c.maxX - 1e-9 && a.maxX > c.minX + 1e-9 && a.minZ < c.maxZ - 1e-9 && a.maxZ > c.minZ + 1e-9;

/** Belegbare Fläche nach Hand: Pult (quer 1): (6,058 − 1,2) · (E); Sattel: 2 · (n · 3,029 − 1,2) · E. */
function feldFlaeche(x, z) {
  const quer = Math.min(x, z);
  const entlang = Math.max(x, z) * 6.058 - 1.2;
  return quer === 1 ? (6.058 - 1.2) * entlang : 2 * (quer * 3.029 - 1.2) * entlang;
}

describe('PV-Belegung (pv.js)', () => {
  it('test_pv_ohne_pv_keine_belegung: ohne PV (auch mit Dach) liefert pvBelegung null', () => {
    expect(pvBelegung(mitDach(2, 1))).toBeNull();
    expect(pvBelegung(erzeugeKonfiguration(2, 1))).toBeNull();
  });

  it('test_pv_anzahl_parallel: Modulanzahl und Leistung von Hand (440 Wp je Modul)', () => {
    for (const [x, z, parallel] of FAELLE) {
      const b = pvBelegung(mitPv(x, z, 'parallel'));
      expect(b.art).toBe('parallel');
      expect(b.anzahl, `${x}×${z} parallel`).toBe(parallel);
      expect(b.module).toHaveLength(parallel);
      expect(b.leistung_kWp, `${x}×${z}`).toBeCloseTo(parallel * 0.44, 9);
      expect(b.neigung_grad).toBe(0);
      expect(b.dachNeigung_grad).toBe(5);
    }
    // 2×1: 18 Module → 7,92 kWp.
    expect(pvBelegung(mitPv(2, 1, 'parallel')).leistung_kWp).toBeCloseTo(7.92, 9);
  });

  it('test_pv_anzahl_ostwest: Modulanzahl und Leistung von Hand (440 Wp je Modul)', () => {
    for (const [x, z, , ow] of FAELLE) {
      const b = pvBelegung(mitPv(x, z, 'ostwest'));
      expect(b.art).toBe('ostwest');
      expect(b.anzahl, `${x}×${z} Ost-West`).toBe(ow);
      expect(b.module).toHaveLength(ow);
      expect(b.leistung_kWp, `${x}×${z}`).toBeCloseTo(ow * 0.44, 9);
      expect(b.neigung_grad).toBe(10);
    }
    // 2×1: 16 Module → 7,04 kWp.
    expect(pvBelegung(mitPv(2, 1, 'ostwest')).leistung_kWp).toBeCloseTo(7.04, 9);
  });

  it('test_pv_sued_gibt_es_nicht_mehr: die Süd-Aufständerung ist abgelöst', () => {
    expect(() => setzePv(mitDach(2, 1), 'sued')).toThrow(TypeError);
  });

  it('test_pv_parallel_richtung: Module schauen zur Traufe, dachparallel (Kippung 0)', () => {
    // Pult 2×1: Traufe vorne (+z) → alle Module schauen nach Süden.
    const pult = pvBelegung(mitPv(2, 1, 'parallel'));
    expect(pult.module.every((m) => m.richtung === 'sued' && m.kipp_grad === 0)).toBe(true);
    // Pult 1×2: Fall nach +x, Traufe rechts → Osten.
    expect(pvBelegung(mitPv(1, 2, 'parallel')).module.every((m) => m.richtung === 'ost')).toBe(true);
    // Sattel 2×2: Vorderseite (z > 0) schaut nach Süden, Rückseite (z < 0) nach Norden, je 18.
    const sattel = pvBelegung(mitPv(2, 2, 'parallel'));
    expect(sattel.module.filter((m) => m.z_m > 0).every((m) => m.richtung === 'sued')).toBe(true);
    expect(sattel.module.filter((m) => m.z_m < 0).every((m) => m.richtung === 'nord')).toBe(true);
    expect(sattel.module.filter((m) => m.z_m > 0)).toHaveLength(18);
    expect(sattel.module.filter((m) => m.z_m < 0)).toHaveLength(18);
    // Sattel 2×3: Fall nach x, Traufen rechts (Ost) und links (West).
    const quer = pvBelegung(mitPv(2, 3, 'parallel'));
    expect(quer.module.filter((m) => m.x_m > 0).every((m) => m.richtung === 'ost')).toBe(true);
    expect(quer.module.filter((m) => m.x_m < 0).every((m) => m.richtung === 'west')).toBe(true);
  });

  it('test_pv_parallel_hochformat: lange Modulseite in Fallrichtung (Grundriss 1,722 · cos 5°), Breite 1,134 entlang der Traufe', () => {
    const lang = 1.722 * Math.cos((5 * Math.PI) / 180);
    for (const m of pvBelegung(mitPv(2, 1, 'parallel')).module) {
      expect(m.tiefeZ_m).toBeCloseTo(lang, 6);
      expect(m.breiteX_m).toBeCloseTo(1.134, 9);
    }
    for (const m of pvBelegung(mitPv(1, 2, 'parallel')).module) {
      expect(m.breiteX_m).toBeCloseTo(lang, 6);
      expect(m.tiefeZ_m).toBeCloseTo(1.134, 9);
    }
  });

  it('test_pv_ostwest_richtungen: gleich viele Module nach beiden Seiten, 10° Neigung, Firste in Fallrichtung', () => {
    for (const [x, z] of FAELLE) {
      const b = pvBelegung(mitPv(x, z, 'ostwest'));
      const zaehle = (r) => b.module.filter((m) => m.richtung === r).length;
      expect(zaehle('ost') + zaehle('west') + zaehle('nord') + zaehle('sued')).toBe(b.anzahl);
      expect(zaehle('ost')).toBe(zaehle('west'));
      expect(zaehle('nord')).toBe(zaehle('sued'));
      expect(b.module.every((m) => Math.abs(m.kipp_grad) === 10)).toBe(true);
    }
    // 2×1: Fall nach z, Firste entlang z → Module schauen nach Ost und West, je 8.
    const eins = pvBelegung(mitPv(2, 1, 'ostwest'));
    expect(eins.module.filter((m) => m.richtung === 'ost')).toHaveLength(8);
    expect(eins.module.filter((m) => m.richtung === 'west')).toHaveLength(8);
    // Lange Seite in Fallrichtung (z): 1,722 · cos 5° = 1,715447 tief, 1,134 · cos 10° = 1,116772 breit.
    for (const m of eins.module) {
      expect(m.tiefeZ_m).toBeCloseTo(1.715447, 6);
      expect(m.breiteX_m).toBeCloseTo(1.116772, 6);
    }
    // Sattel 2×2: je Hälfte 16 → 16 Ost, 16 West.
    const sattel = pvBelegung(mitPv(2, 2, 'ostwest'));
    expect(sattel.module.filter((m) => m.richtung === 'ost')).toHaveLength(16);
    expect(sattel.module.filter((m) => m.richtung === 'west')).toHaveLength(16);
  });

  it('test_pv_ostwest_masse_paar: Abstände in der Doppelreihe von Hand (Firstspalt 0,05, Reihengang 0,30)', () => {
    // 2×1: vier Paare. Zwischen den beiden Modulen eines Paars: Mitte-Mitte = 1,116772 + 0,05 = 1,166772.
    // Zwischen zwei Paaren: Mitte des einen Ost-Moduls bis zur Mitte des nächsten West-Moduls
    // = 1,116772 + 0,30 = 1,416772.
    const b = pvBelegung(mitPv(2, 1, 'ostwest'));
    const xs = [...new Set(b.module.map((m) => Math.round(m.x_m * 1e6)))].sort((a, c) => a - c).map((v) => v / 1e6);
    expect(xs).toHaveLength(8);
    const abstaende = xs.slice(1).map((v, i) => v - xs[i]);
    const erwartet = [1.166772, 1.416772, 1.166772, 1.416772, 1.166772, 1.416772, 1.166772];
    erwartet.forEach((w, i) => expect(abstaende[i], `Abstand ${i}`).toBeCloseTo(w, 5));
  });

  it('test_pv_modulmasse: Fläche, Länge, Breite und Randabstand wie in den Maßen', () => {
    const b = pvBelegung(mitPv(2, 1, 'ostwest'));
    expect(b.modulLaenge_m).toBe(1.722);
    expect(b.modulBreite_m).toBe(1.134);
    expect(b.randabstand_m).toBe(0.6);
    // 16 · 1,722 · 1,134 = 31,2442… m²
    expect(b.modulflaeche_m2).toBeCloseTo(16 * 1.722 * 1.134, 9);
    expect(b.unterkante_m).toBeCloseTo(0.1, 9);
    expect(pvBelegung(mitPv(2, 1, 'parallel')).modulflaeche_m2).toBeCloseTo(18 * 1.722 * 1.134, 9);
  });

  it('test_pv_feld: belegbare Fläche je Dachfläche = Fläche über den Wänden minus 0,60 m ringsum', () => {
    // Pult 2×1: x ± (6,058 − 0,60) = ± 5,458; z von −3,029 + 0,60 bis 3,029 − 0,60 = ± 2,429.
    const pult = pvBelegung(mitPv(2, 1, 'parallel')).felder;
    expect(pult).toHaveLength(1);
    expect(pult[0].minX_m).toBeCloseTo(-5.458, 9);
    expect(pult[0].maxX_m).toBeCloseTo(5.458, 9);
    expect(pult[0].minZ_m).toBeCloseTo(-2.429, 9);
    expect(pult[0].maxZ_m).toBeCloseTo(2.429, 9);
    // Sattel 2×2: je Hälfte z von 0,60 (First) bis 6,058 − 0,60 = 5,458, x ± 5,458.
    const sattel = [...pvBelegung(mitPv(2, 2, 'ostwest')).felder].sort((a, c) => a.minZ_m - c.minZ_m);
    expect(sattel).toHaveLength(2);
    expect(sattel[0].minZ_m).toBeCloseTo(-5.458, 9);
    expect(sattel[0].maxZ_m).toBeCloseTo(-0.6, 9);
    expect(sattel[1].minZ_m).toBeCloseTo(0.6, 9);
    expect(sattel[1].maxZ_m).toBeCloseTo(5.458, 9);
    for (const f of sattel) {
      expect(f.minX_m).toBeCloseTo(-5.458, 9);
      expect(f.maxX_m).toBeCloseTo(5.458, 9);
    }
    // Fall nach x (1×2): x ± 2,429, z ± 5,458.
    const quer = pvBelegung(mitPv(1, 2, 'parallel')).felder[0];
    expect(quer.minX_m).toBeCloseTo(-2.429, 9);
    expect(quer.maxX_m).toBeCloseTo(2.429, 9);
    expect(quer.minZ_m).toBeCloseTo(-5.458, 9);
    expect(quer.maxZ_m).toBeCloseTo(5.458, 9);
  });

  it('test_pv_randabstand_und_keine_ueberlappung: jedes Modul liegt in einem Feld (≥ 0,60 m von Traufe, Ortgang, First), keine zwei überlappen', () => {
    for (const art of ['parallel', 'ostwest']) {
      for (const [x, z] of FAELLE) {
        const b = pvBelegung(mitPv(x, z, art));
        const fl = b.module.map(flaeche);
        for (const f of fl) {
          const imFeld = b.felder.some((fe) => f.minX >= fe.minX_m - 1e-9 && f.maxX <= fe.maxX_m + 1e-9
            && f.minZ >= fe.minZ_m - 1e-9 && f.maxZ <= fe.maxZ_m + 1e-9);
          expect(imFeld, `${art} ${x}×${z}`).toBe(true);
          // Die Felder selbst liegen innen: 0,60 m von der Wandaußenseite.
          expect(Math.abs(f.minX), `${art} ${x}×${z}`).toBeLessThanOrEqual((x * 6.058) / 2 - 0.6 + 1e-9);
          expect(Math.abs(f.maxX)).toBeLessThanOrEqual((x * 6.058) / 2 - 0.6 + 1e-9);
          expect(Math.abs(f.minZ)).toBeLessThanOrEqual((z * 6.058) / 2 - 0.6 + 1e-9);
          expect(Math.abs(f.maxZ)).toBeLessThanOrEqual((z * 6.058) / 2 - 0.6 + 1e-9);
        }
        // Bei Sattel liegt kein Modul näher als 0,60 m am First (auf der Mittellinie).
        if (Math.min(x, z) >= 2) {
          const achseZ = z <= x;
          for (const f of fl) {
            const [a, c] = achseZ ? [f.minZ, f.maxZ] : [f.minX, f.maxX];
            expect(a >= 0.6 - 1e-9 || c <= -0.6 + 1e-9, `${art} ${x}×${z} First`).toBe(true);
          }
        }
        for (let i = 0; i < fl.length; i += 1) {
          for (let j = i + 1; j < fl.length; j += 1) {
            expect(ueberlappt(fl[i], fl[j]), `${art} ${x}×${z}: Modul ${i} und ${j}`).toBe(false);
          }
        }
      }
    }
  });

  it('test_pv_gleichmaessig_mittig: die Belegung ist zur Dachmitte symmetrisch (Schwerpunkt bei 0)', () => {
    for (const art of ['parallel', 'ostwest']) {
      for (const [x, z] of FAELLE) {
        const b = pvBelegung(mitPv(x, z, art));
        const mx = b.module.reduce((s, m) => s + m.x_m, 0) / b.anzahl;
        const mz = b.module.reduce((s, m) => s + m.z_m, 0) / b.anzahl;
        expect(Math.abs(mx), `${art} ${x}×${z}`).toBeLessThan(1e-9);
        expect(Math.abs(mz), `${art} ${x}×${z}`).toBeLessThan(1e-9);
      }
    }
  });

  it('test_pv_kamin_freihaltung_ostwest: ein Kessel auf 2×1 → 10 statt 16 Module, keines im 1,00-m-Sperrfeld', () => {
    const roh = mitDach(2, 1);
    const e = fuegeGeraetEin(roh, { modell: 'ak150', x_dm: -30, z_dm: 0, drehung: 0, gespiegelt: false }, 0);
    expect(e.ok).toBe(true);
    const [r] = rauchrohre(e.konfig);
    // Sperrfeld: Kaminradius 0,15 + 1,00 m um die Kaminmitte.
    const halb = r.durchmesser_mm / 2000 + 1.0;
    expect(halb).toBeCloseTo(1.15, 9);
    const b = pvBelegung(setzePv(e.konfig, 'ostwest'));
    for (const m of b.module) {
      const f = flaeche(m);
      const trifft = f.minX < r.kamin.x_m + halb && f.maxX > r.kamin.x_m - halb && f.minZ < r.kamin.z_m + halb && f.maxZ > r.kamin.z_m - halb;
      expect(trifft).toBe(false);
    }
    // Von Hand (Kamin x = −0,86, z = 0 → Sperrfeld x −2,01…0,29, z −1,15…1,15): von 4 Paaren · 2 Reihen
    // trifft das Feld die Module mit x −2,43…−1,32, −1,27…−0,15 und 0,15…1,27, je zwei Reihen → 6 entfallen.
    expect(r.kamin.x_m).toBeCloseTo(-0.86, 9);
    expect(r.kamin.z_m).toBeCloseTo(0, 9);
    expect(b.anzahl).toBe(10);
    expect(b.leistung_kWp).toBeCloseTo(4.4, 9);
    // Ohne Kessel sind es 16: der Kessel allein verursacht den Unterschied.
    expect(pvBelegung(mitPv(2, 1, 'ostwest')).anzahl).toBe(16);
  });

  it('test_pv_kamin_freihaltung_parallel: derselbe Kessel auf 2×1 parallel → 12 statt 18 Module', () => {
    const e = fuegeGeraetEin(mitDach(2, 1), { modell: 'ak150', x_dm: -30, z_dm: 0, drehung: 0, gespiegelt: false }, 0);
    const [r] = rauchrohre(e.konfig);
    const halb = 1.15;
    const b = pvBelegung(setzePv(e.konfig, 'parallel'));
    // Neun Spalten (Breite 1,134, Fuge 0,02, Rand bei −5,458, Belegung 10,366 mittig → Start −5,183):
    //  Spalte 2: −2,875…−1,741, 3: −1,721…−0,587, 4: −0,567…0,567, 5: 0,587…1,721.
    // Sperrfeld x −2,01…0,29 trifft die Spalten 2, 3 und 4 (je beide Reihen) → 6 entfallen, 12 bleiben.
    expect(b.anzahl).toBe(12);
    expect(b.leistung_kWp).toBeCloseTo(5.28, 9);
    for (const m of b.module) {
      const f = flaeche(m);
      expect(f.minX < r.kamin.x_m + halb && f.maxX > r.kamin.x_m - halb && f.minZ < r.kamin.z_m + halb && f.maxZ > r.kamin.z_m - halb).toBe(false);
    }
  });

  it('test_pv_eigenschaft_zufall: 300 zufällige Häuser – Fläche ≤ Feld, kWp = Module · 0,44, Lagen ändern nichts, Drehen um 90° auch nicht', () => {
    const zufall = erzeugeZufall(42);
    for (let i = 0; i < 300; i += 1) {
      const x = 1 + Math.floor(zufall() * 4);
      const z = 1 + Math.floor(zufall() * 4);
      const lagen = 1 + Math.floor(zufall() * 2);
      const art = zufall() < 0.5 ? 'ostwest' : 'parallel';
      const b = pvBelegung(mitPv(x, z, art, lagen));
      const summe = b.module.reduce((s, m) => s + m.breiteX_m * m.tiefeZ_m, 0);
      expect(summe, `${art} ${x}×${z}`).toBeLessThanOrEqual(feldFlaeche(x, z) + 1e-9);
      expect(b.leistung_kWp).toBeCloseTo(b.anzahl * 0.44, 9);
      expect(b.anzahl).toBeGreaterThan(0);
      expect(b.anzahl).toBe(pvBelegung(mitPv(x, z, art, 1)).anzahl);
      // Haus um 90° gedreht (x und z vertauscht) → gleiche Anzahl.
      expect(pvBelegung(mitPv(z, x, art)).anzahl, `${art} ${x}×${z} gedreht`).toBe(b.anzahl);
    }
  });

  it('test_pv_eigenschaft_groesser_nie_weniger: ein Raster mehr in x oder z ergibt nie weniger Module', () => {
    for (const art of ['parallel', 'ostwest']) {
      for (let x = 1; x <= 4; x += 1) {
        for (let z = 1; z <= 4; z += 1) {
          const n = pvBelegung(mitPv(x, z, art)).anzahl;
          if (x < 4) expect(pvBelegung(mitPv(x + 1, z, art)).anzahl, `${art} ${x}×${z} → x+1`).toBeGreaterThanOrEqual(n);
          if (z < 4) expect(pvBelegung(mitPv(x, z + 1, art)).anzahl, `${art} ${x}×${z} → z+1`).toBeGreaterThanOrEqual(n);
        }
      }
    }
  });
});

describe('PV-Auswahl im Datenmodell (pv-daten.js)', () => {
  it('test_pv_setzen_ohne_dach_wirft: ohne Dach geht keine PV', () => {
    const k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    expect(() => setzePv(k, 'ostwest')).toThrow(/dach/i);
    expect(() => setzePv(k, 'parallel')).toThrow(/dach/i);
    expect(() => setzePv(erzeugeKonfiguration(2, 1), 'parallel')).toThrow(Error);
  });

  it('test_pv_setzen_unbekannte_art_wirft_typeerror', () => {
    expect(() => setzePv(mitDach(2, 1), 'west')).toThrow(TypeError);
    expect(() => setzePv(mitDach(2, 1), '')).toThrow(TypeError);
    expect(() => setzePv(mitDach(2, 1), undefined)).toThrow(TypeError);
  });

  it('test_pv_setzen_und_abnehmen: mit Dach setzbar, gleicher Wert → dasselbe Objekt, null nimmt PV ab', () => {
    const k = mitDach(2, 1);
    const ow = setzePv(k, 'ostwest');
    expect(ow.pv).toBe('ostwest');
    expect(ow.dach).toBe(true);
    expect(setzePv(ow, 'ostwest')).toBe(ow);
    expect(setzePv(ow, 'parallel').pv).toBe('parallel');
    const ohne = setzePv(ow, null);
    expect(ohne.pv ?? null).toBeNull();
    expect(ohne.dach).toBe(true);
    expect(pvBelegung(ohne)).toBeNull();
    // PV null ohne Dach ist erlaubt und ändert nichts.
    const nackt = erzeugeKonfiguration(2, 1);
    expect(setzePv(nackt, null)).toBe(nackt);
    // Die Ausgangskonfiguration bleibt unverändert.
    expect(k.pv ?? null).toBeNull();
  });

  it('test_pv_dach_ab_nimmt_pv_mit: Dach abnehmen entfernt die PV, neues Dach kommt ohne PV zurück', () => {
    const ow = mitPv(2, 1, 'ostwest');
    const ohneDach = setzeDach(ow, false);
    expect(ohneDach.dach).toBe(false);
    expect(ohneDach.pv ?? null).toBeNull();
    expect(pvBelegung(ohneDach)).toBeNull();
    const wieder = setzeDach(ohneDach, true);
    expect(wieder.pv ?? null).toBeNull();
    expect(pvBelegung(wieder)).toBeNull();
  });

  it('test_pv_raster_aendern_nimmt_pv_mit: neue Rastergröße → Dach und PV weg, Wände bleiben', () => {
    const k = mitPv(3, 2, 'parallel');
    const klein = aendereRaster(k, 2, 2);
    expect(klein.dach).toBe(false);
    expect(klein.pv ?? null).toBeNull();
    expect(pvBelegung(klein)).toBeNull();
    // gleiche Größe: dasselbe Objekt, PV bleibt
    expect(aendereRaster(k, 3, 2)).toBe(k);
    expect(aendereRaster(k, 3, 2).pv).toBe('parallel');
  });
});
