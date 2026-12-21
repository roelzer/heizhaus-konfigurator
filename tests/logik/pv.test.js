// PV-Belegung auf dem Flachdach (pv.js), Umbau „echtes Flachdach“ 2026-12-21. Sollwerte von Hand hergeleitet.
// Maße: Modul 1,722 × 1,134 m, 440 Wp, Randabstand 0,60 m zur Attika-Innenseite, Fuge in der Reihe 0,02 m,
// Ost-West 10° (First-Spalt 0,05 m, Gang zwischen Doppelreihen 0,30 m), Süd 15°, Kaminabstand 1,00 m,
// Sonnenhöhe für die Reihenabstände 16,6°.
//
// Handrechnung (belegbare Fläche = Innenmaß − 2 · 0,60; Innenmaß = n · 6,058 − 0,30):
//  Ost-West: Modultiefe im Grundriss 1,134 · cos 10° = 1,116773; Doppelreihe 2 · 1,116773 + 0,05 = 2,283546.
//    Anzahl Doppelreihen quer = floor((Breite + 0,30) / (2,283546 + 0,30)); Module je Reihe = floor((Länge + 0,02) / 1,742);
//    gewählt wird die Firstrichtung mit mehr Modulen; Module = 2 · Doppelreihen · je Reihe.
//  Süd: Tiefe 1,134 · cos 15° = 1,095354, Hub 1,134 · sin 15° = 0,293496, Schattenlänge = Hub / tan 16,6° = 0,98453;
//    Reihen = floor((Tiefe des Felds + 0,98453) / (1,095354 + 0,98453)); je Reihe floor((Breite + 0,02) / 1,742).
//  Feld 1×1: 4,558 × 4,558 · 2×1: 10,616 × 4,558 · 1×2: 4,558 × 10,616 · 2×2: 10,616 × 10,616 · 4×4: 22,732 × 22,732.
//   1×1 OW: 1 Doppelreihe (4,858 / 2,583546 = 1,88), 2 Module je Reihe (4,578 / 1,742 = 2,63) → 4 Module
//   1×1 Süd: 2 Reihen (5,543 / 2,0799 = 2,67) · 2 → 4
//   2×1 OW: 4 Doppelreihen (10,916 / 2,583546 = 4,22) · 2 Module (4,578 / 1,742) · 2 = 16 (quer wäre 1 · 6 = 6)
//   2×1 Süd: 2 Reihen · 6 Module (10,636 / 1,742 = 6,1) = 12
//   1×2 OW: Firste quer gedreht: 4 Doppelreihen · 2 · 2 = 16 · 1×2 Süd: 5 Reihen (11,60 / 2,0799 = 5,58) · 2 = 10
//   2×2 OW: 4 · 6 · 2 = 48 · Süd: 5 Reihen · 6 = 30
//   4×1 OW: 8 Doppelreihen (23,03 / 2,583546 = 8,91) quer zu z? Feld 22,732 × 4,558: Firste entlang z → 8 · 2 · 2 = 32 ·
//           Süd: 2 Reihen · 13 (22,752 / 1,742 = 13,06) = 26
//   4×4 OW: 8 Doppelreihen · 13 · 2 = 208 · Süd: 11 Reihen (23,7165 / 2,0799 = 11,40) · 13 = 143
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, fuegeGeraetEin, aendereRaster,
} from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { pvBelegung, pvFeld } from '../../src/logik/pv.js';
import { rauchrohre } from '../../src/logik/rauchrohr.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const mitDach = (x, z, lagen = 1) => setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true), lagen);
const mitPv = (x, z, art, lagen = 1) => setzePv(mitDach(x, z, lagen), art);

const FAELLE = [
  // [x, z, Module Ost-West, Module Süd]
  [1, 1, 4, 4],
  [2, 1, 16, 12],
  [1, 2, 16, 10],
  [2, 2, 48, 30],
  [4, 1, 32, 26],
  [4, 4, 208, 143],
];

const flaeche = (m) => ({
  minX: m.x_m - m.breiteX_m / 2, maxX: m.x_m + m.breiteX_m / 2, minZ: m.z_m - m.tiefeZ_m / 2, maxZ: m.z_m + m.tiefeZ_m / 2,
});

describe('PV-Belegung (pv.js)', () => {
  it('test_pv_ohne_pv_keine_belegung: ohne PV (auch mit Dach) liefert pvBelegung null', () => {
    expect(pvBelegung(mitDach(2, 1))).toBeNull();
    expect(pvBelegung(erzeugeKonfiguration(2, 1))).toBeNull();
  });

  it('test_pv_anzahl_ostwest: Modulanzahl und Leistung von Hand (440 Wp je Modul)', () => {
    for (const [x, z, ow] of FAELLE) {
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

  it('test_pv_anzahl_sued: Modulanzahl und Leistung von Hand', () => {
    for (const [x, z, , sued] of FAELLE) {
      const b = pvBelegung(mitPv(x, z, 'sued'));
      expect(b.art).toBe('sued');
      expect(b.anzahl, `${x}×${z} Süd`).toBe(sued);
      expect(b.leistung_kWp, `${x}×${z}`).toBeCloseTo(sued * 0.44, 9);
      expect(b.neigung_grad).toBe(15);
      for (const m of b.module) {
        expect(m.richtung).toBe('sued');
        expect(m.neigung_grad).toBe(15);
      }
    }
    expect(pvBelegung(mitPv(2, 1, 'sued')).leistung_kWp).toBeCloseTo(5.28, 9);
  });

  it('test_pv_ostwest_richtungen: gleich viele Module nach beiden Seiten, 10° Neigung', () => {
    for (const [x, z] of FAELLE) {
      const b = pvBelegung(mitPv(x, z, 'ostwest'));
      const zaehle = (r) => b.module.filter((m) => m.richtung === r).length;
      expect(b.module.every((m) => ['ost', 'west', 'nord', 'sued'].includes(m.richtung))).toBe(true);
      expect(zaehle('ost') + zaehle('west') + zaehle('nord') + zaehle('sued')).toBe(b.anzahl);
      expect(zaehle('ost')).toBe(zaehle('west'));
      expect(zaehle('nord')).toBe(zaehle('sued'));
      expect(b.module.every((m) => m.neigung_grad === 10)).toBe(true);
    }
    // 2×1: Firste entlang z → Module schauen nach Ost und West.
    const eins = pvBelegung(mitPv(2, 1, 'ostwest'));
    expect(eins.module.filter((m) => m.richtung === 'ost')).toHaveLength(8);
    expect(eins.module.filter((m) => m.richtung === 'west')).toHaveLength(8);
  });

  it('test_pv_modulmasse: Fläche, Länge, Breite und Randabstand wie in den Maßen', () => {
    const b = pvBelegung(mitPv(2, 1, 'ostwest'));
    expect(b.modulLaenge_m).toBe(1.722);
    expect(b.modulBreite_m).toBe(1.134);
    expect(b.randabstand_m).toBe(0.6);
    // 16 · 1,722 · 1,134 = 31,2442… m²
    expect(b.modulflaeche_m2).toBeCloseTo(16 * 1.722 * 1.134, 9);
    expect(b.unterkante_m).toBeCloseTo(0.1, 9);
  });

  it('test_pv_feld: belegbare Fläche = Innenmaß der Attika minus 0,60 m Randabstand', () => {
    // 2×1: x: 6,058 − 0,15 − 0,60 = 5,308; z: 3,029 − 0,15 − 0,60 = 2,279.
    const f = pvFeld(mitPv(2, 1, 'sued'));
    expect(f.minX_m).toBeCloseTo(-5.308, 9);
    expect(f.maxX_m).toBeCloseTo(5.308, 9);
    expect(f.minZ_m).toBeCloseTo(-2.279, 9);
    expect(f.maxZ_m).toBeCloseTo(2.279, 9);
    expect(pvBelegung(mitPv(2, 1, 'sued')).feld).toEqual(f);
  });

  it('test_pv_randabstand_und_keine_ueberlappung: jedes Modul liegt ≥ 0,60 m von der Attika-Innenseite, keine zwei überlappen', () => {
    for (const art of ['ostwest', 'sued']) {
      for (const [x, z] of FAELLE) {
        const b = pvBelegung(mitPv(x, z, art));
        const innenX = (x * 6.058) / 2 - 0.15;
        const innenZ = (z * 6.058) / 2 - 0.15;
        const fl = b.module.map(flaeche);
        for (const f of fl) {
          expect(f.minX, `${art} ${x}×${z}`).toBeGreaterThanOrEqual(-innenX + 0.6 - 1e-9);
          expect(f.maxX, `${art} ${x}×${z}`).toBeLessThanOrEqual(innenX - 0.6 + 1e-9);
          expect(f.minZ, `${art} ${x}×${z}`).toBeGreaterThanOrEqual(-innenZ + 0.6 - 1e-9);
          expect(f.maxZ, `${art} ${x}×${z}`).toBeLessThanOrEqual(innenZ - 0.6 + 1e-9);
        }
        for (let i = 0; i < fl.length; i += 1) {
          for (let j = i + 1; j < fl.length; j += 1) {
            const a = fl[i];
            const c = fl[j];
            const ueberlappt = a.minX < c.maxX - 1e-9 && a.maxX > c.minX + 1e-9 && a.minZ < c.maxZ - 1e-9 && a.maxZ > c.minZ + 1e-9;
            expect(ueberlappt, `${art} ${x}×${z}: Modul ${i} und ${j}`).toBe(false);
          }
        }
      }
    }
  });

  it('test_pv_gleichmaessig_mittig: die Belegung ist zur Dachmitte symmetrisch (Schwerpunkt bei 0)', () => {
    for (const art of ['ostwest', 'sued']) {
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
      const ueberlappt = f.minX < r.kamin.x_m + halb && f.maxX > r.kamin.x_m - halb && f.minZ < r.kamin.z_m + halb && f.maxZ > r.kamin.z_m - halb;
      expect(ueberlappt).toBe(false);
    }
    // Von Hand (Kamin x = −0,86, z = 0 → Sperrfeld x −2,01…0,29, z −1,15…1,15): von 4 Doppelreihen · 2 Reihen
    // trifft das Feld die Module mit x −2,43…−1,32, −1,27…−0,15 und 0,15…1,27, je zwei Reihen → 6 entfallen.
    expect(r.kamin.x_m).toBeCloseTo(-0.86, 9);
    expect(r.kamin.z_m).toBeCloseTo(0, 9);
    expect(b.anzahl).toBe(10);
    expect(b.leistung_kWp).toBeCloseTo(4.4, 9);
    // Ohne Kessel sind es 16: der Kessel allein verursacht den Unterschied.
    expect(pvBelegung(mitPv(2, 1, 'ostwest')).anzahl).toBe(16);
  });

  it('test_pv_kamin_freihaltung_sued: derselbe Kessel auf 2×1 Süd → 6 statt 12 Module', () => {
    const e = fuegeGeraetEin(mitDach(2, 1), { modell: 'ak150', x_dm: -30, z_dm: 0, drehung: 0, gespiegelt: false }, 0);
    const [r] = rauchrohre(e.konfig);
    const halb = 1.15;
    const b = pvBelegung(setzePv(e.konfig, 'sued'));
    // Zwei Reihen (z −1,59…−0,49 und 0,49…1,59), je 6 Module (x-Streifen −5,216…−3,494, −3,474…−1,752, −1,732…−0,01,
    // 0,01…1,732, 1,752…3,474, 3,494…5,216): das Sperrfeld x −2,01…0,29 trifft je Reihe die mittleren drei.
    expect(b.anzahl).toBe(6);
    expect(b.leistung_kWp).toBeCloseTo(2.64, 9);
    for (const m of b.module) {
      const f = flaeche(m);
      expect(f.minX < r.kamin.x_m + halb && f.maxX > r.kamin.x_m - halb && f.minZ < r.kamin.z_m + halb && f.maxZ > r.kamin.z_m - halb).toBe(false);
    }
  });

  it('test_pv_eigenschaft_zufall: 300 zufällige Häuser – Grundrissfläche der Module ≤ belegbare Fläche, kWp = Module · 0,44, Lagen ändern nichts', () => {
    const zufall = erzeugeZufall(42);
    for (let i = 0; i < 300; i += 1) {
      const x = 1 + Math.floor(zufall() * 4);
      const z = 1 + Math.floor(zufall() * 4);
      const lagen = 1 + Math.floor(zufall() * 2);
      const art = zufall() < 0.5 ? 'ostwest' : 'sued';
      const b = pvBelegung(mitPv(x, z, art, lagen));
      const feld = (x * 6.058 - 0.3 - 1.2) * (z * 6.058 - 0.3 - 1.2);
      const summe = b.module.reduce((s, m) => s + m.breiteX_m * m.tiefeZ_m, 0);
      expect(summe, `${art} ${x}×${z}`).toBeLessThanOrEqual(feld + 1e-9);
      expect(b.leistung_kWp).toBeCloseTo(b.anzahl * 0.44, 9);
      expect(b.anzahl).toBeGreaterThan(0);
      expect(b.anzahl).toBe(pvBelegung(mitPv(x, z, art, 1)).anzahl);
    }
  });
});

describe('PV-Auswahl im Datenmodell (pv-daten.js)', () => {
  it('test_pv_setzen_ohne_dach_wirft: ohne Flachdach geht keine PV', () => {
    const k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    expect(() => setzePv(k, 'ostwest')).toThrow(/Flachdach/);
    expect(() => setzePv(k, 'sued')).toThrow(Error);
    expect(() => setzePv(erzeugeKonfiguration(2, 1), 'sued')).toThrow(Error);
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
    expect(setzePv(ow, 'sued').pv).toBe('sued');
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
    const k = mitPv(3, 2, 'sued');
    const klein = aendereRaster(k, 2, 2);
    expect(klein.dach).toBe(false);
    expect(klein.pv ?? null).toBeNull();
    expect(pvBelegung(klein)).toBeNull();
    // gleiche Größe: dasselbe Objekt, PV bleibt
    expect(aendereRaster(k, 3, 2)).toBe(k);
    expect(aendereRaster(k, 3, 2).pv).toBe('sued');
  });
});
