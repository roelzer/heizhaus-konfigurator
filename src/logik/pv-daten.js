// PV-Auswahl im Datenmodell (2026-12-21): lesen und setzen des Felds `pv` der Konfiguration.
// Die Konfiguration selbst entsteht weiter nur in konfiguration.js (`mit`); hier stehen nur die Regeln.
import { mit } from './konfiguration.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {'parallel' | 'ostwest'} PvArt  Montageart der PV-Module (dachparallel oder Ost-West aufgeständert) */

/** PV-Arten in fester Reihenfolge. */
export const PV_ARTEN = Object.freeze(['parallel', 'ostwest']);

/**
 * @param {Konfiguration} konfig
 * @returns {PvArt | null}  PV-Montageart oder null ohne PV
 */
export function pvArt(konfig) {
  return konfig.pv ?? null;
}

/**
 * Setzt PV-Module auf das Dach oder nimmt sie ab. Ohne Dach gibt es keine PV (Dach abnehmen nimmt sie mit).
 * @param {Konfiguration} konfig
 * @param {PvArt | null} art  null = keine PV
 * @returns {Konfiguration}  gleicher Wert → dasselbe Objekt
 * @throws {TypeError} bei unbekannter Art
 * @throws {Error} ohne Flachdach
 */
export function setzePv(konfig, art) {
  if (art !== null && !PV_ARTEN.includes(art)) {
    throw new TypeError(`Unbekannte PV-Montageart „${String(art)}“.`);
  }
  if (art !== null && !konfig.dach) {
    throw new Error('PV-Module gehen erst, wenn das Flachdach aufgesetzt ist.');
  }
  if (pvArt(konfig) === art) return konfig;
  return mit(konfig, { pv: art });
}
