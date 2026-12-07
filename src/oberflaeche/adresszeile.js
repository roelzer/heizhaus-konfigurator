// Adresszeile (A11, ARCHITEKTUR.md AE-16): Lesen über die strenge Logik, Schreiben nur mit
// history.replaceState – nie pushState, nie location.hash =, damit kein Verlaufseintrag pro Klick entsteht.
import { liesKonfiguration, schreibeKonfiguration } from '../logik/adresse.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

/**
 * Liest den Stand aus dem Hash-Teil der Adresse.
 * @returns {{ konfig: Konfiguration, status: 'leer'|'ok'|'ungueltig' }}
 */
export function liesAdresse() {
  return liesKonfiguration(window.location.hash);
}

/**
 * Schreibt den Stand still in die Adresse (ohne Verlaufseintrag); unverändert → nichts tun.
 * @param {Konfiguration} konfig
 * @returns {void}
 */
export function schreibeAdresse(konfig) {
  const hash = `#${schreibeKonfiguration(konfig)}`;
  if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
}
