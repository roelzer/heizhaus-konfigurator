// Bildschirm-Anordnung (DESIGN.md §3, ARCHITEKTUR §6, W-N1): einzige Stelle, die entscheidet, ob
// Desktop, Handy oder niedriges Fenster gilt, und wie viel der 3D-Fläche rechts verdeckt ist.
// Rein: Die Medienabfragen liest app.js, die 3D-Ansicht bekommt nur die Verdeckung.
import tokens from '../../design/tokens.json';

/** @typedef {'desktop'|'handy'|'niedrig'} Anordnung */

const DESKTOP_VERDECKUNG = Object.freeze({
  rechts_px: tokens.masse.schriftfeldBildschirmBreite_px + 2 * tokens.abstand.m,
});
const KEINE_VERDECKUNG = Object.freeze({ rechts_px: 0 });

/**
 * Niedrige Fenster haben Vorrang (Handy quer), dann breite → Desktop, sonst Handy.
 * @param {{ breit: boolean, niedrig: boolean }} medien
 * @returns {Anordnung}
 */
export function anordnungAus({ breit, niedrig }) {
  if (niedrig) return 'niedrig';
  return breit ? 'desktop' : 'handy';
}

/**
 * Verdeckter Streifen rechts in der 3D-Fläche: am Desktop die Spalte des schwebenden Schriftfelds.
 * @param {Anordnung} anordnung
 * @returns {{ rechts_px: number }}  eingefroren
 */
export function verdeckungFuer(anordnung) {
  return anordnung === 'desktop' ? DESKTOP_VERDECKUNG : KEINE_VERDECKUNG;
}
