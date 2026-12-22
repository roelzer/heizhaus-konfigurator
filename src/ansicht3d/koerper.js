// Kleine Bausteine für three.js-Körper, die szene.js und die Modell-Dateien gemeinsam benutzen
// (Farbe aus einem Token, Kontur, Quader aus Metern, Mesh mit Namen, Teile und Hülle der Gerätemodelle).
import {
  BoxGeometry, Color, CylinderGeometry, EdgesGeometry, Group, LineBasicMaterial, LineDashedMaterial, LineSegments,
  MathUtils, Mesh, MeshLambertMaterial,
} from 'three';
import tokens from '../../design/tokens.json';
import { METER_JE_MUSTERPIXEL } from './linien.js';

const g3 = tokens.geraete3d;
const tt = g3.teile;

/** @typedef {import('../logik/geometrie.js').Quader} Quader */

/** @param {{ wert: string }} token */
export function farbe(token) {
  return new Color(token.wert);
}

/**
 * Konturlinien eines Körpers (Kanten ab 1° Knick).
 * @param {import('three').BufferGeometry} geometrie
 * @param {{ wert: string }} token
 * @param {number} [deckkraft]
 * @returns {LineSegments}
 */
export function kontur(geometrie, token, deckkraft = 1) {
  const material = new LineBasicMaterial({
    color: farbe(token),
    transparent: deckkraft < 1,
    opacity: deckkraft,
  });
  const linien = new LineSegments(new EdgesGeometry(geometrie), material);
  linien.name = 'kontur';
  return linien;
}

/**
 * @param {Quader} q
 * @returns {BoxGeometry}
 */
export function quaderGeometrie(q) {
  const geometrie = new BoxGeometry(q.maxX_m - q.minX_m, q.maxY_m - q.minY_m, q.maxZ_m - q.minZ_m);
  geometrie.translate((q.minX_m + q.maxX_m) / 2, (q.minY_m + q.maxY_m) / 2, (q.minZ_m + q.maxZ_m) / 2);
  return geometrie;
}

/**
 * @param {string} name
 * @param {import('three').BufferGeometry} geometrie
 * @param {import('three').Material} material
 * @param {object} [userData]
 * @returns {Mesh}
 */
export function baueMesh(name, geometrie, material, userData) {
  const mesh = new Mesh(geometrie, material);
  mesh.name = name;
  Object.assign(mesh.userData, userData);
  return mesh;
}

/**
 * Beleuchteter Körper mit Konturlinie als Kind.
 * @param {string} name
 * @param {import('three').BufferGeometry} geometrie
 * @param {{ wert: string }} flaechenToken
 * @param {{ wert: string }} kantenToken
 * @param {object} [userData]
 * @returns {Mesh}
 */
export function koerperMitKontur(name, geometrie, flaechenToken, kantenToken, userData) {
  const mesh = baueMesh(name, geometrie, new MeshLambertMaterial({ color: farbe(flaechenToken) }), userData);
  mesh.add(kontur(geometrie, kantenToken));
  return mesh;
}

/**
 * Segmentzahl eines Zylinders: große Durchmesser runder, kleine sparsam (tokens.geraete3d.teile).
 * @param {number} radius_m
 * @returns {number}
 */
export function segmente(radius_m) {
  return 2 * radius_m >= tt.segmenteGrossAb_m ? tt.segmenteGross : tt.segmenteKlein;
}

/**
 * Konturlinien eines Geräteteils; geschätzte Geräte gestrichelt (DESIGN.md §14, tokens.geraete3d.geschaetztKante).
 * @param {import('three').BufferGeometry} geometrie
 * @param {boolean} geschaetzt
 * @param {string} name  Teilname für `userData.teil`
 * @returns {LineSegments}
 */
export function konturLinien(geometrie, geschaetzt, name) {
  const kanten = new EdgesGeometry(geometrie);
  let linien;
  if (geschaetzt) {
    const material = new LineDashedMaterial({
      color: farbe(g3.korpusKante),
      dashSize: g3.geschaetztKante.strich_px * METER_JE_MUSTERPIXEL,
      gapSize: g3.geschaetztKante.luecke_px * METER_JE_MUSTERPIXEL,
    });
    linien = new LineSegments(kanten, material);
    linien.computeLineDistances();
  } else {
    linien = new LineSegments(kanten, new LineBasicMaterial({ color: farbe(g3.korpusKante) }));
  }
  linien.name = 'kontur';
  linien.userData.teil = name;
  return linien;
}

/**
 * Teil eines Geräts: beleuchteter Körper mit Kontur; `userData.teil` auf Körper und Kontur.
 * @param {string} name
 * @param {import('three').BufferGeometry} geometrie
 * @param {{ wert: string }} farbToken
 * @param {boolean} geschaetzt
 * @param {import('three').Material | null} [material]
 * @returns {Mesh}
 */
export function teilMesh(name, geometrie, farbToken, geschaetzt, material = null) {
  const mesh = new Mesh(geometrie, material ?? new MeshLambertMaterial({ color: farbe(farbToken) }));
  mesh.name = name;
  mesh.userData.teil = name;
  mesh.add(konturLinien(geometrie, geschaetzt, name));
  return mesh;
}

/** Quader aus Grenzen in Metern. */
export const quader = (x0, x1, y0, y1, z0, z1) => quaderGeometrie({
  minX_m: x0, maxX_m: x1, minY_m: y0, maxY_m: y1, minZ_m: z0, maxZ_m: z1,
});

/** Liegender Zylinder entlang x von x0 bis x1, Achse in Höhe y und Querlage z. */
export function zylinderX(radius_m, x0, x1, y, z) {
  const g = new CylinderGeometry(radius_m, radius_m, x1 - x0, segmente(radius_m));
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}

/** Stehender Zylinder von y0 bis y1 um (x, z). */
export function zylinderY(radius_m, y0, y1, x, z) {
  const g = new CylinderGeometry(radius_m, radius_m, y1 - y0, segmente(radius_m));
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}

/** Liegender Zylinder entlang z von z0 bis z1, Achse bei (x, y). */
export function zylinderZ(radius_m, z0, z1, x, y) {
  const g = new CylinderGeometry(radius_m, radius_m, z1 - z0, segmente(radius_m));
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

/**
 * Stellt die Teile eines Geräts an seine Stelle im Haus (Mitte, Drehung, Spiegelung).
 * Spiegeln klappt das Modell um die Längsachse (lokal z → −z).
 * @param {{ index: number, modell: string, typ: string, mitte: { x_m: number, z_m: number }, drehung: number, gespiegelt: boolean }} teil
 *   ein Eintrag aus `geraeteTeile(konfig)`
 * @param {import('three').Object3D[]} teile  Körper im lokalen System des Geräts
 * @returns {Group}  Name `geraet`, `userData { geraetIndex, modell, typ }`
 */
export function geraetGruppe(teil, teile) {
  const modell = new Group();
  modell.name = 'modell';
  modell.scale.z = teil.gespiegelt ? -1 : 1;
  // Eine angedockte Förderschnecke liegt auf ihrer Zellenradschleuse.
  modell.position.y = teil.unterkante_m ?? 0;
  for (const t of teile) modell.add(t);
  const gruppe = new Group();
  gruppe.name = 'geraet';
  gruppe.userData = { geraetIndex: teil.index, modell: teil.modell, typ: teil.typ };
  gruppe.position.set(teil.mitte.x_m, 0, teil.mitte.z_m);
  gruppe.rotation.y = MathUtils.degToRad(teil.drehung);
  gruppe.add(modell);
  return gruppe;
}
