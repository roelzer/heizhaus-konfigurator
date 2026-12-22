// Bildschirm-Anordnung (DESIGN.md §3, ARCHITEKTUR §6, W-N1): einzige Stelle, die entscheidet, ob
// Desktop, Handy oder niedriges Fenster gilt, und wie viel der 3D-Fläche rechts verdeckt ist.
// Rein: Die Medienabfragen liest app.js, die 3D-Ansicht bekommt nur die Verdeckung.

/** @typedef {'desktop'|'handy'|'niedrig'} Anordnung */

// §23.2.2 (Profi-Oberfläche): Das Schriftfeld ist im Panel angedockt, die 3D-Fläche ist frei.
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
 * Verdeckter Streifen rechts in der 3D-Fläche. Seit §23 schwebt nichts mehr über der Modellmitte (Schriftfeld
 * im Panel angedockt), darum in jeder Anordnung 0. Die Schnittstelle bleibt für die 3D-Ansicht bestehen.
 * @param {Anordnung} _anordnung
 * @returns {{ rechts_px: number }}  eingefroren
 */
export function verdeckungFuer(_anordnung) {
  return KEINE_VERDECKUNG;
}
