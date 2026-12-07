// Flachdach-Aufbau mit Gefälle, Attika, Abdeckblech, Abläufen und Speiern (F6, AE-19, AE-33).
// Alle Höhen der Dachfläche kommen aus dachflaecheHoehe_m; Logik, 3D-Modell und Tests rechnen
// deshalb dieselbe Fläche. Koordinaten und Einheiten wie geometrie.js (Meter, Plattenoberkante y = 0).
import {
  wandLaenge_m, wandHoehe_m, wandDicke_m, dachDicke_m, attikaHoehe_m, dachGefaelle, kehlGefaelle,
  abdeckNeigung_grad, tropfkanteAbstand_m, tropfkanteHoehe_m, speierHoehe_m,
} from '../masse.js';
import { wandLagen } from './aufstellung.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./geometrie.js').Quader} Quader */
/**
 * Eine ebene Teilfläche je Wandlängen-Feld (Reihe × Feld). Kehle bei z = Reihenmitte, Ablauf bei x = Feldmitte.
 * @typedef {{ ablaufX_m: number, kehleZ_m: number, minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number, yAblauf_m: number }} Teilflaeche
 */
/**
 * @typedef {Object} Dachaufbau  (eingefroren)
 * @property {ReadonlyArray<Teilflaeche>} teilflaechen  Reihe für Reihe, in jeder Reihe von links nach rechts
 * @property {ReadonlyArray<Quader>} attika
 * @property {ReadonlyArray<{ seite: string, innenOberkante_m: number, aussenOberkante_m: number, neigung_grad: number, ueberstand_m: number, tropfkante_m: number }>} abdeckblech
 * @property {ReadonlyArray<{ x_m: number, z_m: number, y_m: number }>} ablaeufe
 * @property {ReadonlyArray<{ x_m: number, z_m: number, unterkante_m: number }>} speier
 * @property {number} hoechsterPunkt_m  höchster Punkt der Dachfläche an der Attika-Innenseite
 * @property {number} oberkanteAttika_m  Oberkante des Abdeckblechs außen
 */

/** Toleranz für „liegt auf dem Rand einer Teilfläche“ (Meter). */
const RAND_TOLERANZ_M = 1e-9;

function hoeheIn(teilflaeche, x_m, z_m) {
  return teilflaeche.yAblauf_m
    + kehlGefaelle * Math.abs(x_m - teilflaeche.ablaufX_m)
    + dachGefaelle * Math.abs(z_m - teilflaeche.kehleZ_m);
}

function enthaelt(t, x_m, z_m) {
  return x_m >= t.minX_m - RAND_TOLERANZ_M && x_m <= t.maxX_m + RAND_TOLERANZ_M
    && z_m >= t.minZ_m - RAND_TOLERANZ_M && z_m <= t.maxZ_m + RAND_TOLERANZ_M;
}

/**
 * Höhe der Dachfläche (Oberkante Gefälleschicht) an einem Punkt der Innenfläche. Einzige Formel (AE-33):
 * Oberkante Tragschicht am Ablauf + Kehlgefälle · |Abstand zum Ablauf in x| + Flächengefälle · |Abstand zur Kehle in z|.
 * @param {{ teilflaechen: ReadonlyArray<Teilflaeche> }} aufbau
 * @param {number} x_m
 * @param {number} z_m
 * @returns {number}
 * @throws {RangeError} wenn der Punkt außerhalb der Dachfläche liegt
 */
export function dachflaecheHoehe_m(aufbau, x_m, z_m) {
  const teilflaeche = aufbau.teilflaechen.find((t) => enthaelt(t, x_m, z_m));
  if (teilflaeche === undefined) {
    throw new RangeError(`Der Punkt (${x_m}; ${z_m}) liegt nicht auf der Dachfläche.`);
  }
  return hoeheIn(teilflaeche, x_m, z_m);
}

function quader(minX_m, maxX_m, minY_m, maxY_m, minZ_m, maxZ_m) {
  return Object.freeze({ minX_m, maxX_m, minY_m, maxY_m, minZ_m, maxZ_m });
}

/** Grenzen der Felder entlang einer Achse: außen an der Attika-Innenseite, sonst am Grat. */
function felder(anzahl, innen_m) {
  const halb_m = (anzahl * wandLaenge_m) / 2;
  return Array.from({ length: anzahl }, (_, i) => {
    const anfang_m = -halb_m + i * wandLaenge_m;
    return {
      min_m: i === 0 ? -innen_m : anfang_m,
      max_m: i === anzahl - 1 ? innen_m : anfang_m + wandLaenge_m,
      mitte_m: anfang_m + wandLaenge_m / 2,
    };
  });
}

/**
 * Dachaufbau der Konfiguration (AE-19, AE-33).
 * @param {Konfiguration} konfig
 * @returns {Dachaufbau | null}  null ohne Dach
 */
export function dachAufbau(konfig) {
  if (!konfig.dach) return null;
  const halbX_m = (konfig.rasterX * wandLaenge_m) / 2;
  const halbZ_m = (konfig.rasterZ * wandLaenge_m) / 2;
  const innenX_m = halbX_m - wandDicke_m;
  const innenZ_m = halbZ_m - wandDicke_m;
  const wandOberkante_m = wandLagen(konfig) * wandHoehe_m;
  const yAblauf_m = wandOberkante_m + dachDicke_m;
  const oberkanteAttika_m = wandOberkante_m + attikaHoehe_m;

  const reihenX = felder(konfig.rasterX, innenX_m);
  const reihenZ = felder(konfig.rasterZ, innenZ_m);
  const teilflaechen = [];
  for (const reihe of reihenZ) {
    for (const feld of reihenX) {
      teilflaechen.push(Object.freeze({
        ablaufX_m: feld.mitte_m,
        kehleZ_m: reihe.mitte_m,
        minX_m: feld.min_m,
        maxX_m: feld.max_m,
        minZ_m: reihe.min_m,
        maxZ_m: reihe.max_m,
        yAblauf_m,
      }));
    }
  }

  const attika = [
    quader(-halbX_m, halbX_m, yAblauf_m, oberkanteAttika_m, -halbZ_m, -innenZ_m),
    quader(-halbX_m, halbX_m, yAblauf_m, oberkanteAttika_m, innenZ_m, halbZ_m),
    quader(-halbX_m, -innenX_m, yAblauf_m, oberkanteAttika_m, -innenZ_m, innenZ_m),
    quader(innenX_m, halbX_m, yAblauf_m, oberkanteAttika_m, -innenZ_m, innenZ_m),
  ];

  const innenOberkante_m = oberkanteAttika_m - Math.tan((abdeckNeigung_grad * Math.PI) / 180) * wandDicke_m;
  const abdeckblech = ['hinten', 'rechts', 'vorne', 'links'].map((seite) => Object.freeze({
    seite,
    innenOberkante_m,
    aussenOberkante_m: oberkanteAttika_m,
    neigung_grad: abdeckNeigung_grad,
    ueberstand_m: tropfkanteAbstand_m,
    tropfkante_m: tropfkanteHoehe_m,
  }));

  const ablaeufe = teilflaechen.map((t) => Object.freeze({ x_m: t.ablaufX_m, z_m: t.kehleZ_m, y_m: t.yAblauf_m }));

  // Notüberlauf je Reihe durch die rechte Attika, am Kehlende; die Unterkante liegt über der Kehle an der Innenseite.
  const speier = reihenZ.map((reihe) => Object.freeze({
    x_m: halbX_m - wandDicke_m / 2,
    z_m: reihe.mitte_m,
    unterkante_m: dachflaecheHoehe_m({ teilflaechen }, innenX_m, reihe.mitte_m) + speierHoehe_m,
  }));

  // Die Höhe ist je Teilfläche konvex in x und z; das Maximum am Rand liegt deshalb in einer Ecke.
  let hoechsterPunkt_m = -Infinity;
  for (const t of teilflaechen) {
    for (const x_m of [t.minX_m, t.maxX_m]) {
      for (const z_m of [t.minZ_m, t.maxZ_m]) {
        const amRand = Math.abs(Math.abs(x_m) - innenX_m) < RAND_TOLERANZ_M || Math.abs(Math.abs(z_m) - innenZ_m) < RAND_TOLERANZ_M;
        if (amRand) hoechsterPunkt_m = Math.max(hoechsterPunkt_m, hoeheIn(t, x_m, z_m));
      }
    }
  }

  return Object.freeze({
    teilflaechen: Object.freeze(teilflaechen),
    attika: Object.freeze(attika),
    abdeckblech: Object.freeze(abdeckblech),
    ablaeufe: Object.freeze(ablaeufe),
    speier: Object.freeze(speier),
    hoechsterPunkt_m,
    oberkanteAttika_m,
  });
}

/**
 * Gesamthöhe von der Plattenoberkante bis Oberkante Abdeckblech, ohne Dach bis Wandoberkante.
 * @param {Konfiguration} konfig
 * @returns {number}
 */
export function gesamtHoehe_m(konfig) {
  const wandOberkante_m = wandLagen(konfig) * wandHoehe_m;
  return konfig.dach ? wandOberkante_m + attikaHoehe_m : wandOberkante_m;
}
