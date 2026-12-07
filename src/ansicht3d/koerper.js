// Kleine Bausteine für three.js-Körper, die szene.js und die Modell-Dateien gemeinsam benutzen
// (Farbe aus einem Token, Kontur, Quader aus Metern, Mesh mit Namen).
import {
  BoxGeometry, Color, EdgesGeometry, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial,
} from 'three';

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
