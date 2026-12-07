// Lage der Beschriftung am Boden (DESIGN.md §6.1): Maßketten vor der Vorder- und neben der linken
// Kante, Seitenbuchstaben vor der Mitte jeder Seite. Rein: Meter und Texte, kein three.js.
// `ausrichtung` sagt, wo der Text im Bild an seinem Punkt hängt ('ueber' = steht darauf, 'unter' = hängt
// darunter, 'linksUnter' = hängt darunter und endet am Punkt, 'mitte'). Buchstabe und Maßzahl derselben
// Seite zeigen in entgegengesetzte Richtungen: Von vorne schräg oben (Startansicht) und von oben
// (Draufsicht) liegt der Buchstabe vorne tiefer und links höher im Bild als die Maßzahl – so wachsen beide
// Texte voneinander weg statt übereinander (Befund 25). Die linke Maßzahl endet an ihrer Linie, damit sie
// außen bleibt und nicht über Wand oder Dach reicht.
import { plattenQuader } from '../logik/geometrie.js';
import { formatiereLaenge } from '../logik/format.js';
import { anzahlWaende } from '../logik/konfiguration.js';
import { gesamtHoehe_m } from '../logik/dach.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/geometrie.js').Punkt} Punkt */

function punkt(x_m, z_m) {
  return Object.freeze({ x_m, z_m });
}

/**
 * Maßketten: zuerst vorne (Länge, entlang x), dann links (Breite, entlang z).
 * @param {Konfiguration} konfig
 * @param {number} abstand_m  Abstand von der Plattenaußenkante
 * @returns {Array<{ start: Punkt, ende: Punkt, text: string, ausrichtung: 'ueber'|'linksUnter' }>}
 */
export function masskettenLage(konfig, abstand_m) {
  const p = plattenQuader(konfig);
  const vorneZ_m = p.maxZ_m + abstand_m;
  const linksX_m = p.minX_m - abstand_m;
  return [
    Object.freeze({
      start: punkt(p.minX_m, vorneZ_m),
      ende: punkt(p.maxX_m, vorneZ_m),
      text: formatiereLaenge(p.maxX_m - p.minX_m),
      ausrichtung: 'ueber',
    }),
    Object.freeze({
      start: punkt(linksX_m, p.minZ_m),
      ende: punkt(linksX_m, p.maxZ_m),
      text: formatiereLaenge(p.maxZ_m - p.minZ_m),
      ausrichtung: 'linksUnter',
    }),
  ];
}

/**
 * Seitenbuchstaben in der Reihenfolge V, R, H, L (Namen wie im Grundriss-Schema).
 * @param {Konfiguration} konfig
 * @param {number} abstand_m  Abstand von der Plattenaußenkante
 * @returns {Array<{ seite: 'vorne'|'rechts'|'hinten'|'links', buchstabe: 'V'|'R'|'H'|'L', punkt: Punkt,
 *   ausrichtung: 'ueber'|'unter'|'mitte' }>}
 */
export function seitenLabelLage(konfig, abstand_m) {
  const p = plattenQuader(konfig);
  const mitteX_m = (p.minX_m + p.maxX_m) / 2;
  const mitteZ_m = (p.minZ_m + p.maxZ_m) / 2;
  return [
    Object.freeze({ seite: 'vorne', buchstabe: 'V', punkt: punkt(mitteX_m, p.maxZ_m + abstand_m), ausrichtung: 'unter' }),
    Object.freeze({ seite: 'rechts', buchstabe: 'R', punkt: punkt(p.maxX_m + abstand_m, mitteZ_m), ausrichtung: 'mitte' }),
    Object.freeze({ seite: 'hinten', buchstabe: 'H', punkt: punkt(mitteX_m, p.minZ_m - abstand_m), ausrichtung: 'mitte' }),
    Object.freeze({ seite: 'links', buchstabe: 'L', punkt: punkt(p.minX_m - abstand_m, mitteZ_m), ausrichtung: 'ueber' }),
  ];
}

/**
 * Höhenmaßkette (DESIGN.md §12.1): senkrecht an der vorderen linken Ecke, `abstand_m` außerhalb der Platte,
 * Höhe bis Oberkante Abdeckblech bzw. Wandoberkante (aus der Logik).
 * @param {Konfiguration} konfig
 * @param {number} abstand_m  Abstand von der Plattenaußenkante
 * @returns {{ punkt: Punkt, hoehe_m: number, text: string } | null}  null, solange keine Wand steht
 */
export function hoehenkettenLage(konfig, abstand_m) {
  if (anzahlWaende(konfig) === 0) return null;
  const p = plattenQuader(konfig);
  const hoehe_m = gesamtHoehe_m(konfig);
  return Object.freeze({
    punkt: punkt(p.minX_m - abstand_m, p.maxZ_m + abstand_m),
    hoehe_m,
    text: formatiereLaenge(hoehe_m),
  });
}
