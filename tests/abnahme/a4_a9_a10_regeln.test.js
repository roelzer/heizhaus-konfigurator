// Verdeckte Abnahmetests (Tester) – A4 Flachdach, A9 Dach abnehmen, A10 Alle Wände, AE-4 Größenwechsel.
// Eigenschaftstest gegen ein eigenes, unabhängiges Mengenmodell (fester Startwert 42).
// Zielort nach dem Aufdecken: tests/abnahme/a4_a9_a10_regeln.test.js
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, kantenAbschnitte, istWand, alleWaendeGesetzt, anzahlWaende,
  schalteWand, setzeAlleWaende, aendereRaster, dachMoeglich, setzeDach,
} from '../../src/logik/konfiguration.js';
import { dachQuader, plattenQuader } from '../../src/logik/geometrie.js';

const WAND_H = 2.591;
const DACH_D = 0.25;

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
function voll(x, z, dach = false) {
  const k = mitWaenden(x, z, erwarteteIds(x, z));
  return dach ? setzeDach(k, true) : k;
}

describe('A4 Flachdach nur bei geschlossenem Umfang', () => {
  it('test_a4_dach_gesperrt_solange_eine_kante_frei_ist_3x2', () => {
    const neun = mitWaenden(3, 2, erwarteteIds(3, 2).filter((id) => id !== 'vorne-2'));
    expect(anzahlWaende(neun)).toBe(9);
    expect(dachMoeglich(neun)).toBe(false);
    expect(() => setzeDach(neun, true)).toThrow(Error);
    const zehn = schalteWand(neun, 'vorne-2');
    expect(dachMoeglich(zehn)).toBe(true);
    const mitDach = setzeDach(zehn, true);
    expect(mitDach.dach).toBe(true);
    expect(zehn.dach).toBe(false); // Eingabe unverändert
    expect(Object.isFrozen(mitDach)).toBe(true);
  });

  it('test_a4_leere_platte_1x1_kein_dach', () => {
    const k = erzeugeKonfiguration(1, 1);
    expect(dachMoeglich(k)).toBe(false);
    expect(() => setzeDach(k, true)).toThrow(Error);
  });

  it('test_a4_wand_entfernen_nimmt_dach_weg_1x3', () => {
    const k = voll(1, 3, true);
    const ohne = schalteWand(k, 'links-1');
    expect(ohne.dach).toBe(false);
    expect(anzahlWaende(ohne)).toBe(7);
    expect(istWand(ohne, 'links-1')).toBe(false);
    expect(dachQuader(ohne)).toBeNull();
    expect(k.dach).toBe(true);
  });

  it('test_a4_dachquader_buendig_auf_den_waenden_4x1', () => {
    const k = voll(4, 1, true);
    const d = dachQuader(k);
    const p = plattenQuader(k);
    expect(d.minX_m).toBeCloseTo(-12.116, 6);
    expect(d.maxX_m).toBeCloseTo(12.116, 6);
    expect(d.minZ_m).toBeCloseTo(-3.029, 6);
    expect(d.maxZ_m).toBeCloseTo(3.029, 6);
    expect(d.minX_m).toBeCloseTo(p.minX_m, 9); // ohne Überstand
    expect(d.maxZ_m).toBeCloseTo(p.maxZ_m, 9);
    expect(d.minY_m).toBeCloseTo(WAND_H, 6); // liegt auf den Wänden
    expect(d.maxY_m).toBeCloseTo(WAND_H + DACH_D, 6);
    expect(dachQuader(voll(4, 1, false))).toBeNull();
  });
});

describe('A9 Flachdach abnehmen', () => {
  it('test_a9_dach_abnehmen_laesst_alle_waende_stehen_3x2', () => {
    const k = voll(3, 2, true);
    const ab = setzeDach(k, false);
    expect(ab.dach).toBe(false);
    expect(ab.waende).toEqual(k.waende);
    expect(anzahlWaende(ab)).toBe(10);
    expect(alleWaendeGesetzt(ab)).toBe(true);
    expect(dachMoeglich(ab)).toBe(true);
    expect(dachQuader(ab)).toBeNull();
    expect(k.dach).toBe(true);
  });

  it('test_a9_dach_abnehmen_ohne_dach_aendert_nichts_dasselbe_objekt', () => {
    const k = mitWaenden(2, 3, ['links-2']);
    expect(setzeDach(k, false)).toBe(k);
  });
});

describe('A10 Alle Wände setzen', () => {
  it('test_a10_alle_waende_3x2_vorhandene_bleiben_dach_danach_moeglich', () => {
    const k = mitWaenden(3, 2, ['links-0', 'hinten-2']);
    const a = setzeAlleWaende(k);
    expect(a.waende).toEqual(erwarteteIds(3, 2));
    expect(a.dach).toBe(false);
    expect(dachMoeglich(a)).toBe(true);
    expect(anzahlWaende(k)).toBe(2);
    expect(Object.isFrozen(a)).toBe(true);
  });

  it('test_a10_alle_waende_auf_leerer_1x1_und_4x3', () => {
    expect(anzahlWaende(setzeAlleWaende(erzeugeKonfiguration(1, 1)))).toBe(4);
    expect(anzahlWaende(setzeAlleWaende(erzeugeKonfiguration(4, 3)))).toBe(14);
  });

  it('test_a10_schon_voll_liefert_dasselbe_objekt_und_laesst_dach', () => {
    const mitDach = voll(4, 3, true);
    expect(setzeAlleWaende(mitDach)).toBe(mitDach);
    expect(setzeAlleWaende(mitDach).dach).toBe(true);
    const ohneDach = voll(1, 4, false);
    expect(setzeAlleWaende(ohneDach)).toBe(ohneDach);
  });
});

describe('AE-4 / A1 Größenwechsel', () => {
  it('test_a1_ae4_verkleinern_3x2_auf_2x2_behaelt_nur_weiter_vorhandene_abschnitte', () => {
    const k = mitWaenden(3, 2, ['hinten-2', 'rechts-1', 'vorne-0', 'links-1', 'links-0']);
    const n = aendereRaster(k, 2, 2);
    expect(n.rasterX).toBe(2);
    expect(n.rasterZ).toBe(2);
    expect(n.waende).toEqual(['rechts-1', 'vorne-0', 'links-0', 'links-1']);
    expect(n.dach).toBe(false);
  });

  it('test_a1_ae4_verkleinern_4x3_voll_mit_dach_auf_2x3_dach_immer_weg', () => {
    const n = aendereRaster(voll(4, 3, true), 2, 3);
    expect(n.waende).toEqual(erwarteteIds(2, 3));
    expect(alleWaendeGesetzt(n)).toBe(true);
    expect(n.dach).toBe(false);
  });

  it('test_a1_ae4_vergroessern_behaelt_waende_und_nimmt_dach', () => {
    const k = mitWaenden(1, 2, ['rechts-1', 'vorne-0']);
    const n = aendereRaster(k, 3, 4);
    expect(n.waende).toEqual(['rechts-1', 'vorne-0']);
    expect(kantenAbschnitte(n)).toHaveLength(14);
    const d = aendereRaster(voll(1, 2, true), 1, 3);
    expect(d.dach).toBe(false);
    expect(anzahlWaende(d)).toBe(6);
  });

  it('test_a1_ae4_breite_verkleinern_2x4_auf_2x2', () => {
    const n = aendereRaster(mitWaenden(2, 4, ['links-3', 'rechts-2', 'hinten-1']), 2, 2);
    expect(n.waende).toEqual(['hinten-1']);
  });

  it('test_a1_ae4_gleiche_groesse_dasselbe_objekt', () => {
    const k = voll(3, 2, true);
    expect(aendereRaster(k, 3, 2)).toBe(k);
  });

  it('test_a1_ae4_ungueltige_groesse_rangeerror', () => {
    const k = erzeugeKonfiguration(3, 2);
    for (const [x, z] of [[0, 2], [3, 5], [2.5, 1], ['2', 1], [null, 2], [4, -1], [NaN, 1]]) {
      expect(() => aendereRaster(k, x, z), `${x}x${z}`).toThrow(RangeError);
    }
  });
});

describe('Eigenschaften über viele Bedienfolgen (A3, A4, A9, A10, AE-4)', () => {
  it('test_a4_eigenschaft_dach_nur_bei_vollem_umfang_und_modellgleichheit_500_folgen', () => {
    const rnd = zufall(42);
    for (let folge = 0; folge < 500; folge++) {
      let x = 1 + Math.floor(rnd() * 4);
      let z = 1 + Math.floor(rnd() * 4);
      let k = erzeugeKonfiguration(x, z);
      const modell = { x, z, w: new Set(), dach: false };
      for (let schritt = 0; schritt < 30; schritt++) {
        const altObjekt = k;
        const vorher = JSON.stringify(k);
        const r = rnd();
        const alle = erwarteteIds(modell.x, modell.z);
        if (r < 0.45) {
          const id = alle[Math.floor(rnd() * alle.length)];
          k = schalteWand(k, id);
          if (modell.w.has(id)) {
            modell.w.delete(id);
            modell.dach = false;
          } else modell.w.add(id);
        } else if (r < 0.55) {
          k = setzeAlleWaende(k);
          for (const id of alle) modell.w.add(id);
        } else if (r < 0.72) {
          const voll_ = modell.w.size === alle.length;
          if (voll_) {
            k = setzeDach(k, true);
            modell.dach = true;
          } else {
            expect(() => setzeDach(k, true)).toThrow(Error);
          }
        } else if (r < 0.8) {
          k = setzeDach(k, false);
          modell.dach = false;
        } else {
          const nx = 1 + Math.floor(rnd() * 4);
          const nz = 1 + Math.floor(rnd() * 4);
          const alt = k;
          k = aendereRaster(k, nx, nz);
          if (nx === modell.x && nz === modell.z) {
            expect(k).toBe(alt);
          } else {
            const neu = new Set(erwarteteIds(nx, nz));
            modell.w = new Set([...modell.w].filter((id) => neu.has(id)));
            modell.x = nx;
            modell.z = nz;
            modell.dach = false;
          }
        }
        // alte Konfiguration bleibt unverändert
        expect(JSON.stringify(altObjekt)).toBe(vorher);
        // Modellgleichheit
        const alleNeu = erwarteteIds(modell.x, modell.z);
        expect(k.rasterX).toBe(modell.x);
        expect(k.rasterZ).toBe(modell.z);
        expect(k.waende).toEqual(alleNeu.filter((id) => modell.w.has(id)));
        expect(k.dach).toBe(modell.dach);
        // Invarianten
        expect(Object.isFrozen(k)).toBe(true);
        expect(Object.isFrozen(k.waende)).toBe(true);
        expect(anzahlWaende(k)).toBe(modell.w.size);
        expect(alleWaendeGesetzt(k)).toBe(modell.w.size === alleNeu.length);
        if (k.dach) expect(alleWaendeGesetzt(k)).toBe(true);
        if (!k.dach) expect(dachMoeglich(k)).toBe(modell.w.size === alleNeu.length);
        for (const id of alleNeu) expect(istWand(k, id)).toBe(modell.w.has(id));
        x = modell.x;
        z = modell.z;
      }
    }
  });

  it('test_a4_eigenschaft_alte_objekte_bleiben_eingefroren_und_unveraendert', () => {
    const rnd = zufall(4242);
    for (let n = 0; n < 200; n++) {
      const x = 1 + Math.floor(rnd() * 4);
      const z = 1 + Math.floor(rnd() * 4);
      const k = mitWaenden(x, z, erwarteteIds(x, z).filter(() => rnd() < 0.5));
      const schnappschuss = JSON.stringify(k);
      schalteWand(k, erwarteteIds(x, z)[0]);
      setzeAlleWaende(k);
      aendereRaster(k, 1 + ((x) % 4), z);
      setzeDach(k, false);
      expect(JSON.stringify(k)).toBe(schnappschuss);
      expect(() => {
        'use strict';
        k.waende.push('hinten-0');
      }).toThrow();
    }
  });
});
