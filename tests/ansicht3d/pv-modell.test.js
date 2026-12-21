// PV-Module in 3D (2026-12-21): Anzahl, Neigungsrichtung und Lage über der Dachfläche. Läuft in Node ohne WebGL.
// Erwartet von Hand: 2×1 Ost-West 16 Module (4 Doppelreihen × 2 Module), Süd 12 Module (2 Reihen × 6).
import { describe, it, expect } from 'vitest';
import { Box3, Vector3 } from 'three';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { dachAufbau, dachflaecheHoehe_m } from '../../src/logik/dach.js';
import { pvBelegung } from '../../src/logik/pv.js';
import { bauePv } from '../../src/ansicht3d/pv-modell.js';
import { baueSzenenInhalt as baueSzene } from '../../src/ansicht3d/szene.js';

const haus = (art) => setzePv(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true), art);

function modell(art) {
  const konfig = haus(art);
  const aufbau = dachAufbau(konfig);
  const belegung = pvBelegung(konfig);
  const gruppe = bauePv(aufbau, belegung);
  gruppe.updateMatrixWorld(true);
  return { aufbau, belegung, gruppe };
}

/** Normale der Moduloberseite in Weltkoordinaten. */
function normale(modulGruppe) {
  return new Vector3(0, 1, 0).applyQuaternion(modulGruppe.quaternion);
}

describe('bauePv', () => {
  it('Ost-West 2×1: 16 Module, je zur Hälfte nach +x (ost) und −x (west) geneigt, 10°', () => {
    const { gruppe } = modell('ostwest');
    const module = gruppe.children.filter((o) => o.name === 'pvModul');
    expect(module).toHaveLength(16);
    for (const m of module) {
      const n = normale(m);
      const erwartet = m.userData.richtung === 'ost' ? 1 : -1;
      expect(Math.sign(n.x)).toBe(erwartet);
      expect(n.z).toBeCloseTo(0, 9);
      expect(Math.acos(n.y) * 180 / Math.PI).toBeCloseTo(10, 6);
    }
    expect(module.filter((m) => m.userData.richtung === 'ost')).toHaveLength(8);
  });

  it('Süd 2×1: 12 Module nach +z (vorne = Süden) mit 15°, je Modul Schiene und Windblech', () => {
    const { gruppe } = modell('sued');
    const module = gruppe.children.filter((o) => o.name === 'pvModul');
    expect(module).toHaveLength(12);
    for (const m of module) {
      const n = normale(m);
      expect(n.z).toBeGreaterThan(0);
      expect(Math.acos(n.y) * 180 / Math.PI).toBeCloseTo(15, 6);
    }
    expect(gruppe.children.filter((o) => o.name === 'pvGestell')).toHaveLength(24);
  });

  it('jedes Modul schwebt über der Dachfläche (Unterkante ≥ Dach + 0,10 m − Plattendicke/2) und bleibt im Feld', () => {
    for (const art of ['ostwest', 'sued']) {
      const { aufbau, belegung, gruppe } = modell(art);
      for (const m of gruppe.children.filter((o) => o.name === 'pvModul')) {
        const b = new Box3().setFromObject(m);
        const dach = dachflaecheHoehe_m(aufbau, m.position.x, m.position.z);
        // Die Platte ist 0,035 m dick; ihre Unterseite an der tiefen Kante liegt bei Dach + 0,10 − 0,0175·cos(t).
        expect(b.min.y).toBeGreaterThan(dach + belegung.unterkante_m - 0.02);
        expect(b.min.x).toBeGreaterThanOrEqual(belegung.feld.minX_m - 0.02);
        expect(b.max.x).toBeLessThanOrEqual(belegung.feld.maxX_m + 0.02);
        expect(b.min.z).toBeGreaterThanOrEqual(belegung.feld.minZ_m - 0.02);
        expect(b.max.z).toBeLessThanOrEqual(belegung.feld.maxZ_m + 0.02);
      }
    }
  });

  it('Szene: mit PV kommen pvModul und pvGestell dazu, ohne PV keine', () => {
    const name = (szene, n) => szene.getObjectByName(n) !== undefined;
    const ohne = baueSzene(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true), { beschriftung: false });
    expect(name(ohne, 'pvModul')).toBe(false);
    const mit = baueSzene(haus('ostwest'), { beschriftung: false });
    expect(name(mit, 'pvModul')).toBe(true);
    expect(name(mit, 'pvGestell')).toBe(true);
  });
});
