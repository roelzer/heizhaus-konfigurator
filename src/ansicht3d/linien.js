// Linien mit Strichmuster und Schraffur für Flächen am Boden und auf dem Dach (DESIGN.md §14, §15).
// three.js rechnet gestrichelte Linien in Szenen-Metern, die Tokens geben Strich und Lücke aber in
// Bildschirm-Pixeln an. Die Striche werden darum hier als einzelne Linienstücke erzeugt – mit einer
// festen Umrechnung (Darstellungs-Näherung, keine Fachgröße), damit auch Strich-Punkt-Muster möglich sind.
import { BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three';

/** Szenen-Meter je Token-Pixel eines Strichmusters. */
export const METER_JE_MUSTERPIXEL = 0.02;

/** Unterhalb dieser Länge (Meter) gilt ein Rest als aufgebraucht. */
const KLEINSTER_REST = 1e-9;

function material(farbToken, deckkraft) {
  return new LineBasicMaterial({
    color: new Color(farbToken.wert),
    transparent: deckkraft < 1,
    opacity: deckkraft,
  });
}

function alsLinien(koordinaten, farbToken, deckkraft, name) {
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(koordinaten, 3));
  const linien = new LineSegments(geometrie, material(farbToken, deckkraft));
  linien.name = name;
  return linien;
}

/**
 * Linienzug mit Strichmuster. Das Muster läuft über Ecken hinweg weiter.
 * @param {Array<[number, number, number]>} punkte  Eckpunkte des Linienzugs (x, y, z in Metern)
 * @param {readonly number[]} muster_px  abwechselnd Strich, Lücke, Strich, … in Token-Pixeln; `[]` = durchgezogen
 * @param {{ wert: string }} farbToken
 * @param {{ geschlossen?: boolean, deckkraft?: number, name?: string }} [optionen]
 * @returns {LineSegments}
 * @throws {RangeError} bei einem Muster mit Länge ≤ 0
 */
export function musterLinie(punkte, muster_px, farbToken, { geschlossen = false, deckkraft = 1, name = 'linie' } = {}) {
  const weg = geschlossen ? [...punkte, punkte[0]] : punkte;
  const muster = muster_px.map((p) => p * METER_JE_MUSTERPIXEL);
  if (muster.some((laenge) => !(laenge > 0))) throw new RangeError('Das Strichmuster braucht Längen über 0.');
  const koordinaten = [];
  let nr = 0;
  let rest = muster.length === 0 ? Infinity : muster[0];
  for (let i = 0; i + 1 < weg.length; i += 1) {
    const [ax, ay, az] = weg[i];
    const [bx, by, bz] = weg[i + 1];
    const laenge = Math.hypot(bx - ax, by - ay, bz - az);
    let pos = 0;
    while (pos < laenge - KLEINSTER_REST) {
      const schritt = Math.min(rest, laenge - pos);
      if (muster.length === 0 || nr % 2 === 0) {
        const t0 = pos / laenge;
        const t1 = (pos + schritt) / laenge;
        koordinaten.push(
          ax + (bx - ax) * t0, ay + (by - ay) * t0, az + (bz - az) * t0,
          ax + (bx - ax) * t1, ay + (by - ay) * t1, az + (bz - az) * t1,
        );
      }
      pos += schritt;
      rest -= schritt;
      if (rest <= KLEINSTER_REST && muster.length > 0) {
        nr = (nr + 1) % muster.length;
        rest = muster[nr];
      }
    }
  }
  return alsLinien(koordinaten, farbToken, deckkraft, name);
}

/**
 * Schraffur eines Rechtecks am Boden: parallele Linien im Winkel 45° bzw. −45° zur x-Achse, am Rechteck
 * abgeschnitten, auf einem festen Raster ab dem Ursprung (benachbarte Flächen schraffieren so fluchtend).
 * Mit beiden Winkeln entsteht die Kreuzschraffur.
 * @param {{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }} rechteck
 * @param {number} y_m  Höhe der Linien
 * @param {number} abstand_m  Abstand der Linien (senkrecht gemessen)
 * @param {readonly number[]} winkel_grad  45 und/oder −45
 * @param {{ wert: string }} farbToken
 * @param {{ deckkraft?: number, name?: string }} [optionen]
 * @returns {LineSegments}
 * @throws {RangeError} bei einem anderen Winkel oder Abstand ≤ 0
 */
export function schraffur(rechteck, y_m, abstand_m, winkel_grad, farbToken, { deckkraft = 1, name = 'schraffur' } = {}) {
  if (!(abstand_m > 0)) throw new RangeError('Der Schraffur-Abstand muss größer als 0 sein.');
  const { minX_m, maxX_m, minZ_m, maxZ_m } = rechteck;
  const koordinaten = [];
  // Senkrechter Abstand zweier Linien x·s − z = c ist Δc / √2.
  const schritt = abstand_m * Math.SQRT2;
  for (const winkel of winkel_grad) {
    if (winkel !== 45 && winkel !== -45) {
      throw new RangeError(`Schraffur gibt es nur mit 45° oder −45°, nicht mit ${String(winkel)}°.`);
    }
    const s = winkel === 45 ? 1 : -1;
    const werte = [minX_m * s - minZ_m, minX_m * s - maxZ_m, maxX_m * s - minZ_m, maxX_m * s - maxZ_m];
    const cMax = Math.max(...werte);
    for (let c = Math.ceil(Math.min(...werte) / schritt) * schritt; c <= cMax; c += schritt) {
      const schnittpunkte = [
        [minX_m, minX_m * s - c],
        [maxX_m, maxX_m * s - c],
        [(minZ_m + c) / s, minZ_m],
        [(maxZ_m + c) / s, maxZ_m],
      ].filter(([x, z]) => x >= minX_m - KLEINSTER_REST && x <= maxX_m + KLEINSTER_REST
        && z >= minZ_m - KLEINSTER_REST && z <= maxZ_m + KLEINSTER_REST)
        .sort((a, b) => a[0] - b[0]);
      if (schnittpunkte.length < 2) continue;
      const von = schnittpunkte[0];
      const bis = schnittpunkte[schnittpunkte.length - 1];
      if (Math.hypot(bis[0] - von[0], bis[1] - von[1]) < KLEINSTER_REST) continue;
      koordinaten.push(von[0], y_m, von[1], bis[0], y_m, bis[1]);
    }
  }
  return alsLinien(koordinaten, farbToken, deckkraft, name);
}
