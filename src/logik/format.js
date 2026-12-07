// Deutsches Zahlenformat für alle sichtbaren Maße (docs/ARCHITEKTUR.md §5/§6).
// Das schmale Leerzeichen U+202F entsteht nur hier und in der Stückliste: zwischen Zahl und Einheit
// und beidseits von „ד, damit Maße in Schriftfeld und Export nicht umbrechen.
import { wandLaenge_m, wandHoehe_m } from '../masse.js';

/** Schmales geschütztes Leerzeichen (U+202F). */
export const SCHMAL = '\u202F';

const MAL = `${SCHMAL}×${SCHMAL}`;

/**
 * Zahl mit Tausenderpunkt und genau `stellen` Nachkommastellen.
 * @param {number} wert
 * @param {number} stellen
 * @returns {string}  z. B. (1815.0037, 2) → '1.815,00'
 * @throws {RangeError} wenn `wert` keine endliche Zahl ist (sonst stünde „NaN“ im Schriftfeld)
 */
export function formatiereZahl(wert, stellen) {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) {
    throw new RangeError(`Keine gültige Zahl zum Formatieren: ${String(wert)}.`);
  }
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: stellen,
    maximumFractionDigits: stellen,
  }).format(wert);
}

/** @param {number} wert_m @returns {string} z. B. '12,116 m' */
export function formatiereLaenge(wert_m) {
  return `${formatiereZahl(wert_m, 3)}${SCHMAL}m`;
}

/** @param {number} wert_m2 @returns {string} z. B. '73,40 m²' */
export function formatiereFlaeche(wert_m2) {
  return `${formatiereZahl(wert_m2, 2)}${SCHMAL}m²`;
}

/** @param {number} wert_m3 @returns {string} z. B. '226,88 m³' */
export function formatiereRaum(wert_m3) {
  return `${formatiereZahl(wert_m3, 2)}${SCHMAL}m³`;
}

/**
 * Maßpaar ohne Einheit, z. B. für die Stückliste, die die Einheit getrennt führt.
 * @param {number} a_m @param {number} b_m @returns {string} z. B. '12,116 × 6,058'
 */
export function formatiereMassPaarZahl(a_m, b_m) {
  return `${formatiereZahl(a_m, 3)}${MAL}${formatiereZahl(b_m, 3)}`;
}

/** @param {number} a_m @param {number} b_m @returns {string} z. B. '12,116 × 6,058 m' */
export function formatiereMassPaar(a_m, b_m) {
  return `${formatiereMassPaarZahl(a_m, b_m)}${SCHMAL}m`;
}

/**
 * Geräte-Maße in ganzen Millimetern, bewusst ohne Tausenderpunkt (Design §12.2/§16).
 * @param {number} b_mm @param {number} l_mm @param {number} h_mm
 * @returns {string} z. B. '1400 × 2180 × 1780 mm'
 */
export function formatiereMassMm(b_mm, l_mm, h_mm) {
  return `${b_mm}${MAL}${l_mm}${MAL}${h_mm}${SCHMAL}mm`;
}

/** @param {number} rasterX @param {number} rasterZ @returns {string} z. B. '2 × 1' */
export function formatiereKennung(rasterX, rasterZ) {
  return `${rasterX}${MAL}${rasterZ}`;
}

/** @returns {string} Wandmaß Länge × Höhe, z. B. '6,058 × 2,591 m' */
export function wandMassText() {
  return formatiereMassPaar(wandLaenge_m, wandHoehe_m);
}
