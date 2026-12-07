// Lesezugriff auf Innenwände und Öffnungen (docs/ARCHITEKTUR.md §6.3, AE-43).
// Blatt ohne Projekt-Importe außer masse.js: aufstellung.js und innenausbau.js greifen darauf zu,
// ohne dass ein Import-Kreis über konfiguration.js entsteht.
import { wandDicke_m } from '../masse.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ x1_dm: number, z1_dm: number, x2_dm: number, z2_dm: number }} Innenwand  normierte Mittellinie, ganze dm */
/** @typedef {{ modell: string, wand: string, pos_dm: number }} Oeffnung */
/** @typedef {{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }} Rechteck */

const KEINE = Object.freeze([]);
/** Innenwände und Geräte dürfen sich berühren; überlappen sie weniger als 1 mm, gilt das als Berühren (Rundung). */
const AUSBAU_TOLERANZ_M = 0.001;

/**
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<Innenwand>}  ohne das Feld: leer
 */
export function innenwaendeListe(konfig) {
  return konfig.innenwaende ?? KEINE;
}

/**
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<Oeffnung>}  ohne das Feld: leer
 */
export function oeffnungenListe(konfig) {
  return konfig.oeffnungen ?? KEINE;
}

/**
 * Grundriss des Wandkörpers: Mittellinie längs, ± halbe Wanddicke quer.
 * @param {Innenwand} wand
 * @returns {Rechteck}
 */
export function innenwandRechteck(wand) {
  const halb_m = wandDicke_m / 2;
  const laengsX = wand.z1_dm === wand.z2_dm;
  return Object.freeze({
    minX_m: wand.x1_dm / 10 - (laengsX ? 0 : halb_m),
    maxX_m: wand.x2_dm / 10 + (laengsX ? 0 : halb_m),
    minZ_m: wand.z1_dm / 10 - (laengsX ? halb_m : 0),
    maxZ_m: wand.z2_dm / 10 + (laengsX ? halb_m : 0),
  });
}

/**
 * Länge der Mittellinie (zählt so auch in der Stückliste, AE-43).
 * @param {Innenwand} wand
 * @returns {number}
 */
export function innenwandLaenge_m(wand) {
  return (wand.x2_dm - wand.x1_dm + wand.z2_dm - wand.z1_dm) / 10;
}

/**
 * Überlappen sich zwei Rechtecke um mehr als 1 mm in beiden Richtungen? Gemeinsame Prüfung für
 * „Gerät gegen Innenwand“ in beiden Richtungen (aufstellung.js und innenausbau.js), damit beide gleich urteilen.
 * @param {Rechteck} a
 * @param {Rechteck} b
 * @returns {boolean}
 */
export function rechteckeUeberlappen(a, b) {
  return Math.min(a.maxX_m, b.maxX_m) - Math.max(a.minX_m, b.minX_m) > AUSBAU_TOLERANZ_M
    && Math.min(a.maxZ_m, b.maxZ_m) - Math.max(a.minZ_m, b.minZ_m) > AUSBAU_TOLERANZ_M;
}
