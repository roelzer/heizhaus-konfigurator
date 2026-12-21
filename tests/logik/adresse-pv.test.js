// Adresszeile mit PV: Dach-Angabe d = 0 kein Dach, 1 Dach ohne PV, 2 PV parallel, 3 PV Ost-West (2026-12-21).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, schalteWand,
} from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';

const voll = (x, z) => setzeAlleWaende(erzeugeKonfiguration(x, z));
const mitDach = (x, z) => setzeDach(voll(x, z), true);
const W21 = 'hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0';

describe('Adresszeile mit PV', () => {
  it('test_a11_adresse_schreiben_pv: d=2 für Parallel, d=3 für Ost-West, d=1 ohne PV', () => {
    expect(schreibeKonfiguration(setzePv(mitDach(2, 1), 'parallel'))).toBe(`v=1&r=2x1&w=${W21}&d=2`);
    expect(schreibeKonfiguration(setzePv(mitDach(2, 1), 'ostwest'))).toBe(`v=1&r=2x1&w=${W21}&d=3`);
    expect(schreibeKonfiguration(mitDach(2, 1))).toBe(`v=1&r=2x1&w=${W21}&d=1`);
    expect(schreibeKonfiguration(setzePv(setzePv(mitDach(2, 1), 'ostwest'), null))).toBe(`v=1&r=2x1&w=${W21}&d=1`);
  });

  it('test_a11_adresse_lesen_pv: d=2 → Dach mit PV parallel, d=3 → Dach mit PV Ost-West', () => {
    const ow = liesKonfiguration(`v=1&r=2x1&w=${W21}&d=2`);
    expect(ow.status).toBe('ok');
    expect(ow.konfig.dach).toBe(true);
    expect(ow.konfig.pv).toBe('parallel');
    expect(ow.konfig.waende).toHaveLength(6);
    const sued = liesKonfiguration(`v=1&r=2x1&w=${W21}&d=3`);
    expect(sued.status).toBe('ok');
    expect(sued.konfig.dach).toBe(true);
    expect(sued.konfig.pv).toBe('ostwest');
    const ohne = liesKonfiguration(`v=1&r=2x1&w=${W21}&d=1`);
    expect(ohne.konfig.dach).toBe(true);
    expect(ohne.konfig.pv ?? null).toBeNull();
    expect(Object.isFrozen(ow.konfig)).toBe(true);
  });

  it('test_a11_adresse_rundreise_pv: alle 16 Größen × 2 Arten × 2 Lagen schreiben und lesen ergibt dieselbe Konfiguration', () => {
    let anzahl = 0;
    for (let x = 1; x <= 4; x += 1) {
      for (let z = 1; z <= 4; z += 1) {
        for (const art of ['parallel', 'ostwest']) {
          for (const lagen of [1, 2]) {
            const k = setzeLagen(setzePv(mitDach(x, z), art), lagen);
            const text = schreibeKonfiguration(k);
            expect(text, `${x}×${z} ${art}`).toMatch(art === 'parallel' ? /d=2/ : /d=3/);
            const ergebnis = liesKonfiguration(text);
            expect(ergebnis.status, text).toBe('ok');
            expect(ergebnis.konfig).toEqual(k);
            expect(ergebnis.konfig.pv).toBe(art);
            anzahl += 1;
          }
        }
      }
    }
    expect(anzahl).toBe(64);
  });

  it('test_a11_adresse_d4_ungueltig: d=4 und andere Werte → ungültig, Startstand', () => {
    for (const d of ['4', '5', '-1', '02', '2.0', '', 'a', '22']) {
      const e = liesKonfiguration(`v=1&r=2x1&w=${W21}&d=${d}`);
      expect(e.status, `d=${d}`).toBe('ungueltig');
      expect(e.konfig).toEqual({ rasterX: 2, rasterZ: 1, waende: [], dach: false });
    }
  });

  it('test_a11_adresse_d2_ohne_geschlossenen_umfang_ungueltig: PV braucht Dach, Dach braucht alle Wände', () => {
    for (const d of ['2', '3', '1']) {
      const luecke = liesKonfiguration(`v=1&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1&d=${d}`);
      expect(luecke.status, `d=${d} fehlende Wand`).toBe('ungueltig');
      const leer = liesKonfiguration(`v=1&r=2x1&w=&d=${d}`);
      expect(leer.status, `d=${d} ohne Wände`).toBe('ungueltig');
    }
    // Zum Vergleich: ohne Dach ist eine Lücke gültig.
    expect(liesKonfiguration('v=1&r=2x1&w=hinten-0&d=0').status).toBe('ok');
  });

  it('test_a11_adresse_pv_nach_wand_weg_schreibt_d0: ohne Wand kein Dach, also auch keine PV in der Adresse', () => {
    const k = schalteWand(setzePv(mitDach(2, 1), 'ostwest'), 'hinten-0');
    expect(k.dach).toBe(false);
    expect(schreibeKonfiguration(k)).toBe('v=1&r=2x1&w=hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=0');
  });
});
