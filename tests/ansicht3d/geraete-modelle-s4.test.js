// AE-40 (Paket S4): Asche-Stutzen am HSK-RA (DESIGN §14). Von Hand: ra30 Länge 1,3 m → Stutzen lokal von
// x = 0,65 bis 0,65 + 0,3 = 0,95 m, Ø 0,15 m, Achshöhe 0,35 m (y 0,275 bis 0,425 m); liegt in der Gebläse-Fläche.
import { describe, it, expect } from 'vitest';
import { Box3, Mesh } from 'three';
import { erzeugeKonfiguration, fuegeGeraetEin } from '../../src/logik/konfiguration.js';
import { geraeteTeile, geraetGrundflaeche, wartungsflaechen, geraeteListe } from '../../src/logik/aufstellung.js';
import { baueGeraetModell } from '../../src/ansicht3d/geraete-modelle.js';

function aufstellen(modell, drehung = 0, gespiegelt = false) {
  const erg = fuegeGeraetEin(erzeugeKonfiguration(4, 4), { modell, x_dm: 0, z_dm: 0, drehung, gespiegelt }, 0);
  expect(erg.ok, `${modell} bei ${drehung}° passt ins Haus`).toBe(true);
  const gruppe = baueGeraetModell(geraeteTeile(erg.konfig)[0]);
  gruppe.updateMatrixWorld(true);
  return { konfig: erg.konfig, gruppe };
}

function huelleVon(gruppe, name) {
  const b = new Box3();
  let n = 0;
  gruppe.traverse((o) => {
    if (o instanceof Mesh && o.userData.teil === name) { b.union(new Box3().setFromObject(o, true)); n += 1; }
  });
  return { b, n };
}

describe('Asche-Stutzen (AE-40)', () => {
  it('test_ae40_asche_stutzen_modell: ra30 in 4 Drehungen, auch gespiegelt – Stutzen in der Gebläse-Fläche, beginnt an der Grundflächenkante', () => {
    for (const gespiegelt of [false, true]) {
      for (const drehung of [0, 90, 180, 270]) {
        const { konfig, gruppe } = aufstellen('ra30', drehung, gespiegelt);
        const { b, n } = huelleVon(gruppe, 'aschestutzen');
        const was = `ra30 ${drehung}° ${gespiegelt ? 'gespiegelt' : ''}`;
        expect(n, was).toBe(1);
        const geblaese = wartungsflaechen(konfig).find((f) => f.art === 'geblaese').rechteck;
        expect(b.min.x, was).toBeGreaterThanOrEqual(geblaese.minX_m - 1e-6);
        expect(b.max.x, was).toBeLessThanOrEqual(geblaese.maxX_m + 1e-6);
        expect(b.min.z, was).toBeGreaterThanOrEqual(geblaese.minZ_m - 1e-6);
        expect(b.max.z, was).toBeLessThanOrEqual(geblaese.maxZ_m + 1e-6);
        const lang = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
        const kurz = Math.min(b.max.x - b.min.x, b.max.z - b.min.z);
        expect(lang, was).toBeCloseTo(0.3, 6);
        expect(kurz, was).toBeCloseTo(0.15, 6);
        expect(b.min.y, was).toBeCloseTo(0.275, 6);
        expect(b.max.y, was).toBeCloseTo(0.425, 6);
        // Der Stutzen beginnt an der Grundflächenkante auf der Gebläse-Seite.
        const flaeche = geraetGrundflaeche(geraeteListe(konfig)[0]);
        const abstaende = [
          Math.abs(b.min.x - flaeche.maxX_m), Math.abs(b.max.x - flaeche.minX_m),
          Math.abs(b.min.z - flaeche.maxZ_m), Math.abs(b.max.z - flaeche.minZ_m),
        ];
        expect(Math.min(...abstaende), was).toBeCloseTo(0, 6);
      }
    }
  });

  it('test_ae40_asche_stutzen_modell_ak: ak150 hat keinen Asche-Stutzen', () => {
    expect(huelleVon(aufstellen('ak150').gruppe, 'aschestutzen').n).toBe(0);
  });

  it('test_ae40_asche_stutzen_ohne_tonne: der Stutzen steht auch ohne gesetzte Tonne (nur der Kessel im Haus)', () => {
    expect(huelleVon(aufstellen('ra100').gruppe, 'aschestutzen').n).toBe(1);
  });
});
