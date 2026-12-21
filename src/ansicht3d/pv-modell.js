// PV-Module auf dem Flachdach als three.js-Objekte (2026-12-21). Lage, Neigung und Anzahl kommen aus der Logik
// (`pvBelegung`), die Höhe der Dachfläche aus `dachflaecheHoehe_m`; Farben aus design/tokens.json (pv3d).
import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial,
} from 'three';
import tokens from '../../design/tokens.json';
import { dachflaecheHoehe_m } from '../logik/dach.js';
import { farbe, kontur, quaderGeometrie, koerperMitKontur } from './koerper.js';

const p3 = tokens.pv3d;
const GRAD = Math.PI / 180;
/** Schienenhöhe über der Dachfläche (Meter). */
const SCHIENE_HOEHE_M = 0.04;

/** @typedef {import('../logik/pv.js').PvBelegung} PvBelegung */
/** @typedef {import('../logik/pv.js').PvModul} PvModul */

/** Zellraster auf der Moduloberseite in lokalen Koordinaten (lang entlang `langAchse`). */
function zellenLinien(laenge_m, breite_m, langAchse) {
  const y = p3.dicke_m / 2 + 0.001;
  const punkte = [];
  const linie = (a0, b0, a1, b1) => {
    const [x0, z0, x1, z1] = langAchse === 'x' ? [a0, b0, a1, b1] : [b0, a0, b1, a1];
    punkte.push(x0, y, z0, x1, y, z1);
  };
  for (let i = 1; i < p3.zellenLaengs; i += 1) {
    const a = -laenge_m / 2 + (i * laenge_m) / p3.zellenLaengs;
    linie(a, -breite_m / 2, a, breite_m / 2);
  }
  for (let j = 1; j < p3.zellenQuer; j += 1) {
    const b = -breite_m / 2 + (j * breite_m) / p3.zellenQuer;
    linie(-laenge_m / 2, b, laenge_m / 2, b);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linien = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(p3.zellen) }));
  linien.name = 'pvZellen';
  return linien;
}

/** Ein Modul: Platte mit Alu-Kontur und Zellraster, geneigt zur Blickrichtung. */
function modul(aufbau, m, belegung, index) {
  const { modulLaenge_m: pvModulLaenge_m, modulBreite_m: pvModulBreite_m, unterkante_m } = belegung;
  const ostWest = m.richtung === 'ost' || m.richtung === 'west';
  // Lokal: lange Seite entlang z (Ost-West) bzw. x (Süd), kurze Seite ist die geneigte.
  const geometrie = ostWest
    ? new BoxGeometry(pvModulBreite_m, p3.dicke_m, pvModulLaenge_m)
    : new BoxGeometry(pvModulLaenge_m, p3.dicke_m, pvModulBreite_m);
  const mesh = new Mesh(geometrie, new MeshLambertMaterial({ color: farbe(p3.modul) }));
  mesh.name = 'pvPlatte';
  mesh.add(kontur(geometrie, p3.rahmen));
  mesh.add(zellenLinien(pvModulLaenge_m, pvModulBreite_m, ostWest ? 'z' : 'x'));

  const gruppe = new Group();
  gruppe.name = 'pvModul';
  gruppe.userData = { modul: index, richtung: m.richtung };
  gruppe.add(mesh);
  const neigung = m.neigung_grad * GRAD;
  if (m.richtung === 'ost') gruppe.rotation.z = -neigung;
  else if (m.richtung === 'west') gruppe.rotation.z = neigung;
  else if (m.richtung === 'nord') gruppe.rotation.x = -neigung;
  else gruppe.rotation.x = neigung;
  const mitteY_m = dachflaecheHoehe_m(aufbau, m.x_m, m.z_m) + unterkante_m + (pvModulBreite_m * Math.sin(neigung)) / 2;
  gruppe.position.set(m.x_m, mitteY_m, m.z_m);
  return gruppe;
}

/** Basisschiene bzw. Ballastwanne unter der tiefen Kante, bei Süd zusätzlich das Windblech an der hohen Kante. */
function gestell(aufbau, m, belegung) {
  const { modulBreite_m: pvModulBreite_m, unterkante_m } = belegung;
  const teile = [];
  const boden_m = dachflaecheHoehe_m(aufbau, m.x_m, m.z_m);
  const b = p3.schieneBreite_m / 2;
  const neigung = m.neigung_grad * GRAD;
  const hoch_m = boden_m + unterkante_m + pvModulBreite_m * Math.sin(neigung);
  // Basisschiene unter der tiefen Kante (Seite, zu der das Modul geneigt ist).
  const [ax, az] = { ost: [1, 0], west: [-1, 0], sued: [0, 1], nord: [0, -1] }[m.richtung];
  const kanteX = m.x_m + (ax * m.breiteX_m) / 2;
  const kanteZ = m.z_m + (az * m.tiefeZ_m) / 2;
  const entlangX = ax === 0;
  teile.push(koerperMitKontur('pvGestell', quaderGeometrie(entlangX
    ? { minX_m: m.x_m - m.breiteX_m / 2, maxX_m: m.x_m + m.breiteX_m / 2, minY_m: boden_m, maxY_m: boden_m + SCHIENE_HOEHE_M, minZ_m: kanteZ - b, maxZ_m: kanteZ + b }
    : { minX_m: kanteX - b, maxX_m: kanteX + b, minY_m: boden_m, maxY_m: boden_m + SCHIENE_HOEHE_M, minZ_m: m.z_m - m.tiefeZ_m / 2, maxZ_m: m.z_m + m.tiefeZ_m / 2 }),
  p3.gestell, tokens.szene3d.dachKante, {}));
  // Süd-Aufständerung: Windblech unter der hohen Kante schließt die Reihe nach Norden.
  if (belegung.art === 'sued') {
    const hoch = m.z_m - m.tiefeZ_m / 2;
    teile.push(koerperMitKontur('pvGestell', quaderGeometrie({
      minX_m: m.x_m - m.breiteX_m / 2, maxX_m: m.x_m + m.breiteX_m / 2, minY_m: boden_m, maxY_m: hoch_m - p3.dicke_m, minZ_m: hoch, maxZ_m: hoch + 0.01,
    }), p3.gestell, tokens.szene3d.dachKante, {}));
  }
  return teile;
}

/**
 * Baut die PV-Module mit Gestell. Kinder: `pvModul` (Gruppe je Modul) und `pvGestell`.
 * @param {import('../logik/dach.js').Dachaufbau} aufbau
 * @param {PvBelegung} belegung
 * @returns {Group}
 */
export function bauePv(aufbau, belegung) {
  const gruppe = new Group();
  gruppe.name = 'pv';
  belegung.module.forEach((m, i) => {
    gruppe.add(...gestell(aufbau, m, belegung));
    gruppe.add(modul(aufbau, m, belegung, i));
  });
  return gruppe;
}
