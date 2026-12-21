// Grundgeometrie eines Geräts im Grundriss: Halbmaße, lokale ↔ Welt-Koordinaten, Grundfläche.
// Eigene Datei, damit Aufstellung (aufstellung.js) und Andocken (andocken.js) sie teilen, ohne sich
// gegenseitig zu importieren (Architekturregel R7: keine Kreise).
import { eintrag } from '../katalog/katalog.js';

/** @typedef {import('./konfiguration.js').Geraet} Geraet */
/** @typedef {{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }} Rechteck  Grundriss, Welt-Koordinaten */

export const COS = Object.freeze([1, 0, -1, 0]);
export const SIN = Object.freeze([0, 1, 0, -1]);

/** Katalogwert in Metern. */
export const mm = (feld) => feld.wert / 1000;
/** Vermeidet −0 (sonst unterscheiden sich 0 und −0 in Vergleichen und Adressen). */
export const ganz = (zahl) => zahl + 0;

export function rechteck(minX_m, maxX_m, minZ_m, maxZ_m) {
  return Object.freeze({ minX_m, maxX_m, minZ_m, maxZ_m });
}

/**
 * Maße eines Geräts in Millimetern: Katalog, beim Verteiler aus der Verteiler-Planung die eigenen Maße.
 * @param {Pick<Geraet, 'modell' | 'masse'>} g
 * @returns {{ laenge_mm: number, breite_mm: number, hoehe_mm: number, eigene: boolean }}
 */
export function geraetMasse_mm(g) {
  if (g.masse !== undefined) {
    return { laenge_mm: g.masse.laenge_cm * 10, breite_mm: g.masse.breite_cm * 10, hoehe_mm: g.masse.hoehe_cm * 10, eigene: true };
  }
  const e = eintrag(g.modell);
  return { laenge_mm: e.laenge_mm.wert, breite_mm: e.breite_mm.wert, hoehe_mm: e.hoehe_mm.wert, eigene: false };
}

const HALBMASSE = new Map();

/**
 * Lokale Halbmaße der Grundfläche: x entlang der Gerätelänge, z entlang der Breite (AE-30, AE-36).
 * @param {string} modell
 * @param {{ laenge_cm: number, breite_cm: number, hoehe_cm: number }} [masse]  eigene Maße (nur Verteiler)
 */
export function halbMasse(modell, masse = undefined) {
  if (masse !== undefined) return { hx_m: masse.laenge_cm / 200, hz_m: masse.breite_cm / 200 };
  let werte = HALBMASSE.get(modell);
  if (werte === undefined) {
    const e = eintrag(modell);
    werte = e.typ === 'kessel'
      ? { hx_m: Math.max(mm(e.aufstellLaenge_mm), mm(e.laenge_mm)) / 2, hz_m: mm(e.aufstellBreite_mm) / 2 }
      : { hx_m: mm(e.laenge_mm) / 2, hz_m: mm(e.breite_mm) / 2 };
    HALBMASSE.set(modell, werte);
  }
  return werte;
}

/**
 * Lokaler Punkt des Geräts → Welt (three.js rotation.y; gespiegelt kehrt lokal z um).
 * @param {Geraet} g
 * @param {number} lx_m  entlang der Gerätelänge, +x = Gebläse-Ende
 * @param {number} lz_m  quer
 * @returns {{ x_m: number, z_m: number }}
 */
export function lokalZuWelt(g, lx_m, lz_m) {
  const i = g.drehung / 90;
  const z_m = g.gespiegelt ? -lz_m : lz_m;
  return { x_m: g.x_dm / 10 + lx_m * COS[i] + z_m * SIN[i], z_m: g.z_dm / 10 - lx_m * SIN[i] + z_m * COS[i] };
}

/**
 * Welt → lokaler Punkt des Geräts (Umkehrung von lokalZuWelt).
 * @param {Geraet} g
 * @param {number} x_m
 * @param {number} z_m
 * @returns {{ x_m: number, z_m: number }}
 */
export function weltZuLokal(g, x_m, z_m) {
  const i = g.drehung / 90;
  const dx_m = x_m - g.x_dm / 10;
  const dz_m = z_m - g.z_dm / 10;
  const lz_m = dx_m * SIN[i] + dz_m * COS[i];
  return { x_m: dx_m * COS[i] - dz_m * SIN[i], z_m: g.gespiegelt ? -lz_m : lz_m };
}

/** Lokales Rechteck des Geräts als Rechteck in Welt-Koordinaten (Drehungen in 90°-Schritten bleiben Rechtecke). */
export function lokalesRechteck(g, x0_m, x1_m, z0_m, z1_m) {
  const ecken = [[x0_m, z0_m], [x0_m, z1_m], [x1_m, z0_m], [x1_m, z1_m]].map(([x, z]) => lokalZuWelt(g, x, z));
  const xs = ecken.map((p) => p.x_m);
  const zs = ecken.map((p) => p.z_m);
  return rechteck(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs));
}

/**
 * Grundfläche eines Geräts in Welt-Koordinaten (Kessel: Aufstellmaß, AE-30/AE-36).
 * @param {Geraet} geraet
 * @returns {Rechteck}
 */
export function geraetGrundflaeche(geraet) {
  const { hx_m, hz_m } = halbMasse(geraet.modell, geraet.masse);
  return lokalesRechteck(geraet, -hx_m, hx_m, -hz_m, hz_m);
}
