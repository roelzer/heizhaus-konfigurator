// AE-40 (Paket S4): Schätz-Kennzeichen des Einschubabstands und Asche-Stutzen je Kessel in `geraeteTeile`.
// Erwartete Werte von Hand aus dem Katalog: Einschubabstand geschätzt nur bei ak75, ak100, ra30–ra100;
// HSK-RA: Asche-Überstand hinten 700 mm, Tonne at40 400 mm lang → Stutzen 700 − 400 = 300 mm = 0,3 m.
import { describe, it, expect } from 'vitest';
import { modelle, eintrag } from '../../src/katalog/katalog.js';
import { erzeugeKonfiguration, fuegeGeraetEin } from '../../src/logik/konfiguration.js';
import { geraeteTeile } from '../../src/logik/aufstellung.js';

const KESSEL = modelle().filter((m) => eintrag(m).typ === 'kessel');
const GESCHAETZT = ['ak75', 'ak100', 'ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100'];
const RA = ['ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100'];

function teilVon(modell) {
  const erg = fuegeGeraetEin(erzeugeKonfiguration(4, 4), { modell, x_dm: 0, z_dm: 0, drehung: 0 }, 0);
  expect(erg.ok, `${modell} passt ins Haus`).toBe(true);
  return geraeteTeile(erg.konfig)[0];
}

describe('geraeteTeile (AE-40)', () => {
  it('test_ae40_einschub_geschaetzt: alle 19 Kessel – true genau für ak75, ak100, ra30–ra100', () => {
    expect(KESSEL).toHaveLength(19);
    for (const modell of KESSEL) {
      expect(teilVon(modell).einschubGeschaetzt, modell).toBe(GESCHAETZT.includes(modell));
    }
  });

  it('test_ae40_einschub_geschaetzt_nur_kessel: Multizyklon und Aschebehälter haben das Feld nicht', () => {
    expect(teilVon('mc202').einschubGeschaetzt).toBeUndefined();
    expect(teilVon('at400').einschubGeschaetzt).toBeUndefined();
  });

  it('test_ae40_asche_stutzen_feld: ra30–ra100 hinten mit 0,3 m, alle ak* seitlich ohne Stutzen', () => {
    for (const modell of RA) {
      const teil = teilVon(modell);
      expect(teil.aschebehaelterLage, modell).toBe('hinten');
      expect(teil.ascheStutzenLaenge_m, modell).toBe(0.3);
    }
    for (const modell of KESSEL.filter((m) => !RA.includes(m))) {
      const teil = teilVon(modell);
      expect(teil.aschebehaelterLage, modell).toBe('seitlich');
      expect(teil.ascheStutzenLaenge_m, modell).toBeNull();
    }
  });
});
