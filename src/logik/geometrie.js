// Geometrie in Metern, abgeleitet aus der Konfiguration (docs/ARCHITEKTUR.md §4/§6).
// Koordinaten wie three.js: x nach rechts, y nach oben, z nach vorne; Ursprung = Plattenmitte,
// Plattenoberkante y = 0. Alle Rückgaben sind eingefroren.
import { wandLaenge_m, wandHoehe_m, wandDicke_m, plattenDicke_m, dachDicke_m } from '../masse.js';
import { kantenAbschnitte, istKante, istWand, wandLagen } from './konfiguration.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./konfiguration.js').KantenId} KantenId */
/** @typedef {{ minX_m: number, maxX_m: number, minY_m: number, maxY_m: number, minZ_m: number, maxZ_m: number }} Quader */
/** @typedef {{ x_m: number, z_m: number }} Punkt */

/** Einheitsvektor von der Außenkante ins Platteninnere, je Seite. */
const NACH_INNEN = Object.freeze({
  hinten: Object.freeze({ x: 0, z: 1 }),
  vorne: Object.freeze({ x: 0, z: -1 }),
  links: Object.freeze({ x: 1, z: 0 }),
  rechts: Object.freeze({ x: -1, z: 0 }),
});

function punkt(x_m, z_m) {
  return Object.freeze({ x_m, z_m });
}

function findeAbschnitt(konfig, kantenId) {
  if (!istKante(konfig, kantenId)) {
    throw new Error(`Unbekannte Kante „${String(kantenId)}“ für Platte ${konfig.rasterX} × ${konfig.rasterZ}.`);
  }
  return kantenAbschnitte(konfig).find((a) => a.id === kantenId);
}

/**
 * Plattenkörper.
 * @param {Konfiguration} konfig
 * @returns {Quader}  y von −plattenDicke_m bis 0
 */
export function plattenQuader(konfig) {
  const halbeLaenge_m = (konfig.rasterX * wandLaenge_m) / 2;
  const halbeBreite_m = (konfig.rasterZ * wandLaenge_m) / 2;
  return Object.freeze({
    minX_m: -halbeLaenge_m,
    maxX_m: halbeLaenge_m,
    minY_m: -plattenDicke_m,
    maxY_m: 0,
    minZ_m: -halbeBreite_m,
    maxZ_m: halbeBreite_m,
  });
}

/**
 * Dachkörper (Tragschicht), bündig mit der Platte, auf der obersten Wandlage.
 * @param {Konfiguration} konfig
 * @returns {Quader | null}  null ohne Dach
 */
export function dachQuader(konfig) {
  if (!konfig.dach) return null;
  const platte = plattenQuader(konfig);
  const wandOberkante_m = wandLagen(konfig) * wandHoehe_m;
  return Object.freeze({ ...platte, minY_m: wandOberkante_m, maxY_m: wandOberkante_m + dachDicke_m });
}

/**
 * Außenkante eines Abschnitts. Start liegt bei hinten/vorne auf der kleineren x-, bei links/rechts
 * auf der kleineren z-Koordinate.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {{ start: Punkt, ende: Punkt, nachInnen: { x: number, z: number } }}
 * @throws {Error} bei unbekannter Kante
 */
export function abschnittLinie(konfig, kantenId) {
  const { seite, index } = findeAbschnitt(konfig, kantenId);
  const platte = plattenQuader(konfig);
  const versatz_m = index * wandLaenge_m;
  let start;
  let ende;
  if (seite === 'hinten' || seite === 'vorne') {
    const z_m = seite === 'hinten' ? platte.minZ_m : platte.maxZ_m;
    start = punkt(platte.minX_m + versatz_m, z_m);
    ende = punkt(platte.minX_m + versatz_m + wandLaenge_m, z_m);
  } else {
    const x_m = seite === 'links' ? platte.minX_m : platte.maxX_m;
    start = punkt(x_m, platte.minZ_m + versatz_m);
    ende = punkt(x_m, platte.minZ_m + versatz_m + wandLaenge_m);
  }
  return Object.freeze({ start, ende, nachInnen: NACH_INNEN[seite] });
}

/**
 * Abschnitte der Nachbarseite, die an derselben Plattenecke enden.
 * null, wenn das Ende keine Plattenecke ist (Stoß zwischen Abschnitten derselben Seite).
 */
function eckNachbarn(konfig, seite, index) {
  const { rasterX, rasterZ } = konfig;
  const letzter = seite === 'hinten' || seite === 'vorne' ? rasterX - 1 : rasterZ - 1;
  const nachbarn = {
    hinten: ['links-0', 'rechts-0'],
    vorne: [`links-${rasterZ - 1}`, `rechts-${rasterZ - 1}`],
    links: ['hinten-0', 'vorne-0'],
    rechts: [`hinten-${rasterX - 1}`, `vorne-${rasterX - 1}`],
  }[seite];
  return {
    amStart: index === 0 ? nachbarn[0] : null,
    amEnde: index === letzter ? nachbarn[1] : null,
  };
}

/**
 * Grundriss einer Wand (auch einer Geister-Wand) nach Eckregel AE-3: Außenseite bündig mit der
 * Plattenkante, Dicke nach innen; steht an der Plattenecke eine Nachbarwand, wird das innere Ende
 * um wandDicke_m verkürzt (Gehrung 45°), sonst bleibt es gerade.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {[Punkt, Punkt, Punkt, Punkt]}  außenStart, außenEnde, innenEnde, innenStart
 * @throws {Error} bei unbekannter Kante
 */
export function wandGrundriss(konfig, kantenId) {
  const { seite, index } = findeAbschnitt(konfig, kantenId);
  const { start, ende, nachInnen } = abschnittLinie(konfig, kantenId);
  const richtung = { x: (ende.x_m - start.x_m) / wandLaenge_m, z: (ende.z_m - start.z_m) / wandLaenge_m };
  const { amStart, amEnde } = eckNachbarn(konfig, seite, index);
  const kuerzungStart_m = amStart !== null && istWand(konfig, amStart) ? wandDicke_m : 0;
  const kuerzungEnde_m = amEnde !== null && istWand(konfig, amEnde) ? wandDicke_m : 0;
  const innenStart = punkt(
    start.x_m + nachInnen.x * wandDicke_m + richtung.x * kuerzungStart_m,
    start.z_m + nachInnen.z * wandDicke_m + richtung.z * kuerzungStart_m,
  );
  const innenEnde = punkt(
    ende.x_m + nachInnen.x * wandDicke_m - richtung.x * kuerzungEnde_m,
    ende.z_m + nachInnen.z * wandDicke_m - richtung.z * kuerzungEnde_m,
  );
  return Object.freeze([start, ende, innenEnde, innenStart]);
}

/**
 * Wandkörper für Wand und Geister-Wand.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @param {number} [lage=0]  0 = untere Lage; y von lage · wandHoehe_m bis (lage + 1) · wandHoehe_m
 * @returns {{ grundriss: [Punkt, Punkt, Punkt, Punkt], minY_m: number, maxY_m: number }}
 * @throws {RangeError} wenn es die Lage im Haus nicht gibt
 */
export function wandKoerper(konfig, kantenId, lage = 0) {
  if (!(Number.isInteger(lage) && lage >= 0 && lage < wandLagen(konfig))) {
    throw new RangeError(`Die Lage ${String(lage)} gibt es bei ${wandLagen(konfig)} Wandlage(n) nicht.`);
  }
  return Object.freeze({ grundriss: wandGrundriss(konfig, kantenId), minY_m: lage * wandHoehe_m, maxY_m: (lage + 1) * wandHoehe_m });
}

/** @returns {number} Abstand des Bodenrasters in Metern (= Wandlänge). */
export function rasterAbstand_m() {
  return wandLaenge_m;
}
