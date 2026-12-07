// Verdeckte Abnahmetests (Tester) – A1 Plattenraster, A2 Wandmaße, A3 Kantenabschnitte, AE-3 Ecken.
// Erwartete Werte von Hand aus den Lastenheft-Maßen: Wand 6,058 × 2,591 m, Dicke 0,15 m, Platte 0,25 m, Dach 0,25 m.
// Zielort nach dem Aufdecken: tests/abnahme/a1_a2_a3_konfiguration_geometrie.test.js
import { describe, it, expect } from 'vitest';
import * as masse from '../../src/masse.js';
import {
  erzeugeKonfiguration, startKonfiguration, kantenAbschnitte, istWand, anzahlWaende,
  alleWaendeGesetzt, schalteWand,
} from '../../src/logik/konfiguration.js';
import {
  plattenQuader, abschnittLinie, wandGrundriss, wandKoerper, rasterAbstand_m,
} from '../../src/logik/geometrie.js';

// ---- feste Werte aus dem Lastenheft (nicht aus dem Code) ----
const WAND_L = 6.058;
const WAND_H = 2.591;
const WAND_D = 0.15;
const PLATTE_D = 0.25;
const EPS = 1e-6;

// Zufallsquelle mit festem Startwert (mulberry32), damit Läufe wiederholbar sind.
function zufall(startwert) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEITEN = ['hinten', 'rechts', 'vorne', 'links'];
/** Kanonische Ids, unabhängig vom Code aus ARCHITEKTUR §4 hergeleitet. */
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
function punktSchluessel(p) {
  return `${p.x_m.toFixed(4)}|${p.z_m.toFixed(4)}`;
}
function punkteMenge(pp) {
  return pp.map(punktSchluessel).sort();
}
function P(x, z) {
  return `${x.toFixed(4)}|${z.toFixed(4)}`;
}
function flaeche(pp) {
  let s = 0;
  for (let i = 0; i < pp.length; i++) {
    const a = pp[i];
    const b = pp[(i + 1) % pp.length];
    s += a.x_m * b.z_m - b.x_m * a.z_m;
  }
  return Math.abs(s) / 2;
}
function abstand(a, b) {
  return Math.hypot(a.x_m - b.x_m, a.z_m - b.z_m);
}

describe('A2 Containermaße', () => {
  it('test_a2_masse_iso_20_fuss_und_dicken', () => {
    expect(masse.wandLaenge_m).toBe(6.058);
    expect(masse.wandHoehe_m).toBe(2.591);
    expect(masse.wandDicke_m).toBe(0.15);
    expect(masse.plattenDicke_m).toBe(0.25);
    expect(masse.dachDicke_m).toBe(0.25);
    expect(masse.rasterMin).toBe(1);
    expect(masse.rasterMax).toBe(4);
  });

  it('test_a2_wandkoerper_ist_2591_hoch', () => {
    const k = mitWaenden(3, 2, ['rechts-1']);
    const w = wandKoerper(k, 'rechts-1');
    expect(w.minY_m).toBeCloseTo(0, 9);
    expect(w.maxY_m).toBeCloseTo(WAND_H, 9);
    expect(w.grundriss).toHaveLength(4);
  });

  it('test_a1_rasterabstand_gleich_wandlaenge', () => {
    expect(rasterAbstand_m()).toBeCloseTo(WAND_L, 9);
  });
});

describe('A1 Plattenraster', () => {
  it('test_a1_alle_16_groessen_gueltig_leer_und_eingefroren', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const k = erzeugeKonfiguration(x, z);
        expect(k.rasterX).toBe(x);
        expect(k.rasterZ).toBe(z);
        expect(k.waende).toEqual([]);
        expect(k.dach).toBe(false);
        expect(Object.isFrozen(k)).toBe(true);
        expect(anzahlWaende(k)).toBe(0);
      }
    }
  });

  it('test_a1_ungueltige_raster_werfen_rangeerror', () => {
    const falsch = [0, -1, 5, 6, 4.5, 0.999, 2.0000001, -0.5, '3', '1', null, undefined, true, NaN,
      Infinity, -Infinity, [2], {}, 3n];
    for (const v of falsch) {
      expect(() => erzeugeKonfiguration(v, 3), `rasterX=${String(v)}`).toThrow(RangeError);
      expect(() => erzeugeKonfiguration(3, v), `rasterZ=${String(v)}`).toThrow(RangeError);
    }
  });

  it('test_a1_start_ist_2x1_ohne_waende_ohne_dach', () => {
    const k = startKonfiguration();
    expect(k.rasterX).toBe(2);
    expect(k.rasterZ).toBe(1);
    expect(k.waende).toEqual([]);
    expect(k.dach).toBe(false);
    expect(Object.isFrozen(k)).toBe(true);
  });

  it('test_a1_plattenquader_3x2_4x1_1x3_3x4_massstaeblich', () => {
    const faelle = [
      [3, 2, 9.087, 6.058],
      [4, 1, 12.116, 3.029],
      [1, 3, 3.029, 9.087],
      [3, 4, 9.087, 12.116],
    ];
    for (const [x, z, hx, hz] of faelle) {
      const q = plattenQuader(erzeugeKonfiguration(x, z));
      expect(q.minX_m).toBeCloseTo(-hx, 6);
      expect(q.maxX_m).toBeCloseTo(hx, 6);
      expect(q.minZ_m).toBeCloseTo(-hz, 6);
      expect(q.maxZ_m).toBeCloseTo(hz, 6);
      expect(q.minY_m).toBeCloseTo(-PLATTE_D, 6);
      expect(q.maxY_m).toBeCloseTo(0, 9);
    }
  });

  it('test_a1_kantenlaengen_sind_vielfache_der_wandlaenge_fuer_alle_groessen', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const q = plattenQuader(erzeugeKonfiguration(x, z));
        expect(q.maxX_m - q.minX_m).toBeCloseTo(x * WAND_L, 6);
        expect(q.maxZ_m - q.minZ_m).toBeCloseTo(z * WAND_L, 6);
        expect(q.maxX_m + q.minX_m).toBeCloseTo(0, 6); // Ursprung = Plattenmitte
        expect(q.maxZ_m + q.minZ_m).toBeCloseTo(0, 6);
      }
    }
  });
});

describe('A3 Kantenabschnitte', () => {
  it('test_a3_abschnitte_3x2_feste_reihenfolge_mit_seite_und_index', () => {
    const a = kantenAbschnitte(erzeugeKonfiguration(3, 2));
    expect(a).toEqual([
      { id: 'hinten-0', seite: 'hinten', index: 0 },
      { id: 'hinten-1', seite: 'hinten', index: 1 },
      { id: 'hinten-2', seite: 'hinten', index: 2 },
      { id: 'rechts-0', seite: 'rechts', index: 0 },
      { id: 'rechts-1', seite: 'rechts', index: 1 },
      { id: 'vorne-0', seite: 'vorne', index: 0 },
      { id: 'vorne-1', seite: 'vorne', index: 1 },
      { id: 'vorne-2', seite: 'vorne', index: 2 },
      { id: 'links-0', seite: 'links', index: 0 },
      { id: 'links-1', seite: 'links', index: 1 },
    ]);
  });

  it('test_a3_abschnittanzahl_und_ids_fuer_alle_16_groessen', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const ids = kantenAbschnitte(erzeugeKonfiguration(x, z)).map((a) => a.id);
        expect(ids).toHaveLength(2 * (x + z));
        expect(ids).toEqual(erwarteteIds(x, z));
      }
    }
  });

  it('test_a3_abschnittlinie_liegt_auf_der_richtigen_aussenkante', () => {
    const faelle = [
      // [x, z, id, Endpunkte, nachInnen]
      [3, 2, 'rechts-1', [P(9.087, 0), P(9.087, 6.058)], { x: -1, z: 0 }],
      [3, 2, 'hinten-2', [P(3.029, -6.058), P(9.087, -6.058)], { x: 0, z: 1 }],
      [1, 3, 'links-0', [P(-3.029, -9.087), P(-3.029, -3.029)], { x: 1, z: 0 }],
      [4, 1, 'vorne-3', [P(6.058, 3.029), P(12.116, 3.029)], { x: 0, z: -1 }],
      [4, 3, 'links-2', [P(-12.116, 3.029), P(-12.116, 9.087)], { x: 1, z: 0 }],
    ];
    for (const [x, z, id, ende, innen] of faelle) {
      const l = abschnittLinie(erzeugeKonfiguration(x, z), id);
      expect(punkteMenge([l.start, l.ende]), id).toEqual([...ende].sort());
      expect(l.nachInnen.x).toBeCloseTo(innen.x, 9);
      expect(l.nachInnen.z).toBeCloseTo(innen.z, 9);
    }
  });

  it('test_a3_abschnitte_jeder_groesse_zerlegen_jede_seite_luecken_und_ueberlappungsfrei', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const k = erzeugeKonfiguration(x, z);
        const hx = (x * WAND_L) / 2;
        const hz = (z * WAND_L) / 2;
        for (const { id, seite, index } of kantenAbschnitte(k)) {
          const l = abschnittLinie(k, id);
          expect(abstand(l.start, l.ende)).toBeCloseTo(WAND_L, 6);
          const xs = [l.start.x_m, l.ende.x_m].sort((a, b) => a - b);
          const zs = [l.start.z_m, l.ende.z_m].sort((a, b) => a - b);
          if (seite === 'hinten' || seite === 'vorne') {
            const zSoll = seite === 'hinten' ? -hz : hz;
            expect(l.start.z_m).toBeCloseTo(zSoll, 6);
            expect(l.ende.z_m).toBeCloseTo(zSoll, 6);
            expect(xs[0]).toBeCloseTo(-hx + index * WAND_L, 6); // Index wächst mit x
          } else {
            const xSoll = seite === 'links' ? -hx : hx;
            expect(l.start.x_m).toBeCloseTo(xSoll, 6);
            expect(l.ende.x_m).toBeCloseTo(xSoll, 6);
            expect(zs[0]).toBeCloseTo(-hz + index * WAND_L, 6); // Index wächst mit z
          }
          expect(Math.hypot(l.nachInnen.x, l.nachInnen.z)).toBeCloseTo(1, 9);
          const mx = (l.start.x_m + l.ende.x_m) / 2 + 0.1 * l.nachInnen.x;
          const mz = (l.start.z_m + l.ende.z_m) / 2 + 0.1 * l.nachInnen.z;
          expect(Math.abs(mx) < hx && Math.abs(mz) < hz, `${id} nachInnen zeigt nach innen`).toBe(true);
        }
      }
    }
  });

  it('test_a3_klick_setzt_genau_eine_wand_auf_genau_diesem_abschnitt_und_entfernt_sie_wieder', () => {
    const k0 = erzeugeKonfiguration(3, 2);
    const k1 = schalteWand(k0, 'rechts-1');
    for (const { id } of kantenAbschnitte(k1)) {
      expect(istWand(k1, id), id).toBe(id === 'rechts-1');
    }
    expect(anzahlWaende(k1)).toBe(1);
    expect(istWand(k0, 'rechts-1')).toBe(false); // Eingabe unverändert
    expect(anzahlWaende(k0)).toBe(0);
    const k2 = schalteWand(k1, 'rechts-1');
    expect(istWand(k2, 'rechts-1')).toBe(false);
    expect(anzahlWaende(k2)).toBe(0);
    expect(istWand(k1, 'rechts-1')).toBe(true);
    expect(Object.isFrozen(k1)).toBe(true);
    expect(Object.isFrozen(k2)).toBe(true);
  });

  it('test_a3_unbekannte_oder_falsch_geschriebene_kanten_id_wirft_error', () => {
    const k = erzeugeKonfiguration(3, 2);
    const falsch = ['rechts-2', 'links-2', 'hinten-3', 'vorne-3', 'vorne--1', 'oben-0', 'Rechts-0',
      'rechts-01', 'rechts-0 ', ' rechts-0', '', 'rechts', 'rechts-1.0', '__proto__', 'toString',
      'constructor', 'rechts-1,vorne-0', undefined, null, 3];
    for (const id of falsch) {
      expect(() => schalteWand(k, id), `Id ${JSON.stringify(id)}`).toThrow(Error);
    }
  });

  it('test_a3_waende_kanonisch_sortiert_ohne_doppelte_bei_beliebiger_klickreihenfolge', () => {
    const rnd = zufall(42);
    for (let n = 0; n < 300; n++) {
      const x = 1 + Math.floor(rnd() * 4);
      const z = 1 + Math.floor(rnd() * 4);
      const alle = erwarteteIds(x, z);
      const gewaehlt = alle.filter(() => rnd() < 0.5);
      const gemischt = [...gewaehlt].sort(() => rnd() - 0.5);
      const k = mitWaenden(x, z, gemischt);
      expect(k.waende).toEqual(alle.filter((id) => gewaehlt.includes(id)));
      expect(anzahlWaende(k)).toBe(gewaehlt.length);
      expect(alleWaendeGesetzt(k)).toBe(gewaehlt.length === alle.length);
    }
  });
});

describe('A2 / AE-3 Wandgrundriss mit Gehrung', () => {
  it('test_a2_ae3_gehrung_1x3_ecke_links_vorne', () => {
    const k = mitWaenden(1, 3, ['links-2', 'vorne-0']);
    const l2 = wandGrundriss(k, 'links-2');
    expect(punkteMenge([l2[0], l2[1]])).toEqual([P(-3.029, 3.029), P(-3.029, 9.087)].sort());
    expect(punkteMenge([l2[2], l2[3]])).toEqual([P(-2.879, 3.029), P(-2.879, 8.937)].sort());
    const v0 = wandGrundriss(k, 'vorne-0');
    expect(punkteMenge([v0[0], v0[1]])).toEqual([P(-3.029, 9.087), P(3.029, 9.087)].sort());
    expect(punkteMenge([v0[2], v0[3]])).toEqual([P(-2.879, 8.937), P(3.029, 8.937)].sort());
    expect(flaeche(l2)).toBeCloseTo(0.89745, 6);
    expect(flaeche(v0)).toBeCloseTo(0.89745, 6);
  });

  it('test_a2_ae3_ohne_nachbarwand_gerades_ende', () => {
    const k = mitWaenden(1, 3, ['vorne-0']);
    const v0 = wandGrundriss(k, 'vorne-0');
    expect(punkteMenge([v0[2], v0[3]])).toEqual([P(-3.029, 8.937), P(3.029, 8.937)].sort());
    expect(flaeche(v0)).toBeCloseTo(WAND_L * WAND_D, 6);
  });

  it('test_a2_ae3_stoss_zwischen_abschnitten_derselben_seite_gerade', () => {
    const k = mitWaenden(4, 1, ['hinten-1', 'hinten-2']);
    const h1 = wandGrundriss(k, 'hinten-1');
    expect(punkteMenge([h1[0], h1[1]])).toEqual([P(-6.058, -3.029), P(0, -3.029)].sort());
    expect(punkteMenge([h1[2], h1[3]])).toEqual([P(-6.058, -2.879), P(0, -2.879)].sort());
  });

  it('test_a2_ae3_flaechensumme_4x1_voll', () => {
    // 10 Wände × 6,058 × 0,15 = 9,087; 4 Ecken × 2 Gehrungsenden × 0,15²/2 = 0,09 → 8,997
    const k = mitWaenden(4, 1, erwarteteIds(4, 1));
    const summe = erwarteteIds(4, 1).reduce((s, id) => s + flaeche(wandGrundriss(k, id)), 0);
    expect(summe).toBeCloseTo(8.997, 6);
  });

  it('test_a2_eigenschaft_aussenlaenge_6058_dicke_015_und_flaeche_nach_eckregel_300_zufallsfaelle', () => {
    const rnd = zufall(42);
    for (let n = 0; n < 300; n++) {
      const x = 1 + Math.floor(rnd() * 4);
      const z = 1 + Math.floor(rnd() * 4);
      const alle = erwarteteIds(x, z);
      // Grenzfälle ausdrücklich: leer+1, voll
      const gewaehlt = n === 0 ? [alle[0]] : n === 1 ? alle : alle.filter(() => rnd() < 0.6);
      if (gewaehlt.length === 0) continue;
      const k = mitWaenden(x, z, gewaehlt);
      const hat = new Set(gewaehlt);
      let gehrungsEnden = 0;
      const ecken = [
        [`hinten-0`, `links-0`],
        [`hinten-${x - 1}`, `rechts-0`],
        [`vorne-${x - 1}`, `rechts-${z - 1}`],
        [`vorne-0`, `links-${z - 1}`],
      ];
      for (const [a, b] of ecken) if (hat.has(a) && hat.has(b)) gehrungsEnden += 2;
      let summe = 0;
      for (const id of gewaehlt) {
        const g = wandGrundriss(k, id);
        const l = abschnittLinie(k, id);
        expect(abstand(g[0], g[1]), `${x}x${z} ${id} Außenlänge`).toBeCloseTo(WAND_L, 6);
        expect(punkteMenge([g[0], g[1]])).toEqual(punkteMenge([l.start, l.ende]));
        // Innenpunkte liegen 0,15 m nach innen versetzt (senkrechter Abstand zur Außenkante)
        for (const p of [g[2], g[3]]) {
          const d = (p.x_m - l.start.x_m) * l.nachInnen.x + (p.z_m - l.start.z_m) * l.nachInnen.z;
          expect(d).toBeCloseTo(WAND_D, 6);
        }
        // innenStart gehört zu außenStart (höchstens Gehrungsversatz)
        expect(abstand(g[0], g[3])).toBeLessThanOrEqual(Math.hypot(WAND_D, WAND_D) + EPS);
        expect(abstand(g[1], g[2])).toBeLessThanOrEqual(Math.hypot(WAND_D, WAND_D) + EPS);
        const wk = wandKoerper(k, id);
        expect(wk.maxY_m - wk.minY_m).toBeCloseTo(WAND_H, 6);
        summe += flaeche(g);
      }
      const soll = gewaehlt.length * WAND_L * WAND_D - gehrungsEnden * (WAND_D * WAND_D) / 2;
      expect(summe, `${x}x${z} ${gewaehlt.join(',')}`).toBeCloseTo(soll, 6);
    }
  });
});
