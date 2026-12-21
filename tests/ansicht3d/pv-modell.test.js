// PV-Module in 3D (2026-12-21, geneigtes 5°-Dach): Anzahl, Neigungsrichtung und Lage über der Dachfläche.
// Läuft in Node ohne WebGL. Erwartet von Hand (Herleitung der Anzahlen siehe tests/logik/pv.test.js):
//  2×1 (Pult, Traufe vorne): parallel 18 Module, Ost-West 16 Module (4 Doppelreihen × 2 Reihen × 2).
//  Normalen: Dachnormale bei 5° Neigung zur Traufe = (0, cos 5°, sin 5°) = (0; 0,9961947; 0,0871557).
//   Parallel = Dachnormale. Ost-West: zusätzlich 10° um die Fallrichtung zur Seite:
//   (± sin 10°, cos 10° · cos 5°, cos 10° · sin 5°) = (± 0,1736482; 0,9810603; 0,0858317).
//  Abstand über dem Dach (senkrecht zur Fläche 0,10 m Unterkante, Modul 0,035 dick) lotrecht gemessen = Abstand / cos 5°:
//   parallel Unterseite 0,10 / cos 5° = 0,10038, Oberseite 0,135 / cos 5° = 0,13551;
//   Ost-West tiefste Ecke (0,10 + 0,0175 · (1 − cos 10°)) / cos 5° = 0,10065, höchste Ecke
//   (0,10 + 1,134 · sin 10° + 0,0175 + 0,0175 · cos 10°) / cos 5° = 0,33292.
import { describe, it, expect } from 'vitest';
import { Box3, Vector3, Quaternion } from 'three';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { dachAufbau, dachflaecheHoehe_m } from '../../src/logik/dach.js';
import { pvBelegung } from '../../src/logik/pv.js';
import { bauePv } from '../../src/ansicht3d/pv-modell.js';
import { baueSzenenInhalt as baueSzene } from '../../src/ansicht3d/szene.js';

const haus = (art, x = 2, z = 1) => setzePv(setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true), art);

function modell(art, x = 2, z = 1) {
  const konfig = haus(art, x, z);
  const aufbau = dachAufbau(konfig);
  const belegung = pvBelegung(konfig);
  const gruppe = bauePv(aufbau, belegung);
  gruppe.updateMatrixWorld(true);
  return { aufbau, belegung, gruppe };
}

const module = (gruppe) => gruppe.children.filter((o) => o.name === 'pvModul');

/** Platte eines Moduls. */
function platte(modulGruppe) {
  let gefunden = null;
  modulGruppe.traverse((o) => { if (o.name === 'pvPlatte') gefunden = o; });
  return gefunden;
}

/** Normale der Moduloberseite in Weltkoordinaten (Platte, nicht nur der Rahmen). */
function normale(modulGruppe) {
  const q = new Quaternion();
  platte(modulGruppe).getWorldQuaternion(q);
  return new Vector3(0, 1, 0).applyQuaternion(q);
}

/** Eckpunkte der Platte in Weltkoordinaten. */
function weltPunkte(modulGruppe) {
  const p = platte(modulGruppe);
  const pos = p.geometry.getAttribute('position');
  const aus = [];
  for (let i = 0; i < pos.count; i += 1) aus.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(p.matrixWorld));
  return aus;
}

const COS5 = Math.cos((5 * Math.PI) / 180);

describe('bauePv', () => {
  it('Ost-West 2×1: 16 Module, je 8 nach +x (ost) und −x (west), Normale 10° zur Seite auf dem 5°-Dach', () => {
    const { gruppe } = modell('ostwest');
    const alle = module(gruppe);
    expect(alle).toHaveLength(16);
    for (const m of alle) {
      const n = normale(m);
      const vorzeichen = m.userData.richtung === 'ost' ? 1 : -1;
      expect(n.x).toBeCloseTo(vorzeichen * 0.1736482, 6);
      expect(n.y).toBeCloseTo(0.9810603, 6);
      expect(n.z).toBeCloseTo(0.0858317, 6);
    }
    expect(alle.filter((m) => m.userData.richtung === 'ost')).toHaveLength(8);
    expect(alle.filter((m) => m.userData.richtung === 'west')).toHaveLength(8);
  });

  it('Parallel 2×1: 18 Module liegen dachparallel, Normale = Dachnormale (0; 0,9961947; 0,0871557), schauen nach vorne (Süden)', () => {
    const { gruppe } = modell('parallel');
    const alle = module(gruppe);
    expect(alle).toHaveLength(18);
    for (const m of alle) {
      const n = normale(m);
      expect(n.x).toBeCloseTo(0, 6);
      expect(n.y).toBeCloseTo(0.9961947, 6);
      expect(n.z).toBeCloseTo(0.0871557, 6);
      expect(m.userData.richtung).toBe('sued');
    }
    // Je Modul ein Gestell.
    expect(gruppe.children.filter((o) => o.name === 'pvGestell')).toHaveLength(18);
  });

  it('Parallel Sattel 2×2: Vorderseite schaut nach +z, Rückseite nach −z (Normale kippt zur jeweiligen Traufe), je 18', () => {
    const { gruppe } = modell('parallel', 2, 2);
    const alle = module(gruppe);
    expect(alle).toHaveLength(36);
    const vorne = alle.filter((m) => m.position.z > 0);
    const hinten = alle.filter((m) => m.position.z < 0);
    expect(vorne).toHaveLength(18);
    expect(hinten).toHaveLength(18);
    for (const m of vorne) expect(normale(m).z).toBeCloseTo(0.0871557, 6);
    for (const m of hinten) expect(normale(m).z).toBeCloseTo(-0.0871557, 6);
    for (const m of alle) expect(normale(m).y).toBeCloseTo(0.9961947, 6);
  });

  it('Parallel bei Fall nach +x (1×2): Normale kippt nach +x (Osten)', () => {
    const { gruppe } = modell('parallel', 1, 2);
    expect(module(gruppe)).toHaveLength(18);
    for (const m of module(gruppe)) {
      const n = normale(m);
      expect(n.x).toBeCloseTo(0.0871557, 6);
      expect(n.y).toBeCloseTo(0.9961947, 6);
      expect(n.z).toBeCloseTo(0, 6);
    }
  });

  it('jedes Modul schwebt lotrecht 0,10…0,13 m (parallel) bzw. 0,10…0,33 m (Ost-West) über der Dachfläche und bleibt im Feld', () => {
    const erwartet = {
      parallel: { min: 0.10 / COS5, max: 0.135 / COS5 },
      ostwest: { min: (0.1 + 0.0175 * (1 - Math.cos((10 * Math.PI) / 180))) / COS5, max: (0.1 + 1.134 * Math.sin((10 * Math.PI) / 180) + 0.0175 + 0.0175 * Math.cos((10 * Math.PI) / 180)) / COS5 },
    };
    expect(erwartet.parallel.min).toBeCloseTo(0.10038, 5);
    expect(erwartet.ostwest.max).toBeCloseTo(0.33292, 5);
    for (const art of ['parallel', 'ostwest']) {
      const { aufbau, belegung, gruppe } = modell(art);
      for (const m of module(gruppe)) {
        const punkte = weltPunkte(m);
        const abstaende = punkte.map((p) => p.y - dachflaecheHoehe_m(aufbau, p.x, p.z));
        expect(Math.min(...abstaende), art).toBeCloseTo(erwartet[art].min, 3);
        expect(Math.max(...abstaende), art).toBeCloseTo(erwartet[art].max, 3);
        // im Feld (die Dachneigung verschiebt die obere Kante um höchstens 0,33 · sin 5° = 0,03 m)
        const b = new Box3().setFromPoints(punkte);
        const feld = belegung.felder[0];
        expect(b.min.x).toBeGreaterThanOrEqual(feld.minX_m - 0.05);
        expect(b.max.x).toBeLessThanOrEqual(feld.maxX_m + 0.05);
        expect(b.min.z).toBeGreaterThanOrEqual(feld.minZ_m - 0.05);
        expect(b.max.z).toBeLessThanOrEqual(feld.maxZ_m + 0.05);
      }
    }
  });

  it('Szene: mit PV kommen pvModul und pvGestell dazu, ohne PV keine', () => {
    const name = (szene, n) => szene.getObjectByName(n) !== undefined;
    const ohne = baueSzene(setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true), { beschriftung: false });
    expect(name(ohne, 'pvModul')).toBe(false);
    expect(name(ohne, 'pvGestell')).toBe(false);
    for (const art of ['parallel', 'ostwest']) {
      const mit = baueSzene(haus(art), { beschriftung: false });
      expect(name(mit, 'pvModul'), art).toBe(true);
      expect(name(mit, 'pvGestell'), art).toBe(true);
    }
  });
});
