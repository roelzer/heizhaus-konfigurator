// Flach geneigtes Dach aus Sandwich-Trapezblech (Umbau 2026-12-21 nach Simon: „ein Flachdach ist doch nicht komplett
// flach … hat natürlich trotzdem einen Winkel“). So sitzen Dächer real auf Container- und Modul-Heizhäusern:
// Pultdach mit wenigen Grad Neigung, Dachüberstand, vorgehängte Rinne an der Traufe, Fallrohre außen, Giebeldreiecke
// an den Ortgängen. Ist das Haus quer mehr als ein Wandmodul tief, wird es ein flaches Satteldach (First in der Mitte),
// damit das Dach nicht meterhoch wird.
//
// Alle Höhen der Dachoberseite kommen aus dachflaecheHoehe_m; Logik, 3D-Modell und Tests rechnen dieselbe Fläche.
// Koordinaten wie geometrie.js (Meter, Plattenoberkante y = 0). Die Neigung fällt quer über die kürzere Hausrichtung;
// beim Pultdach liegt die Traufe vorne (+z, im Modell Süden) bzw. rechts (+x).
import {
  wandLaenge_m, wandHoehe_m, wandDicke_m, plattenDicke_m, dachNeigung_grad, dachpaneelDicke_m, dachUeberstandTraufe_m,
  dachUeberstandOrtgang_m, trapezRippe_m, fallrohrEckAbstand_m,
} from '../masse.js';
import { wandLagen } from './aufstellung.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {'hinten' | 'rechts' | 'vorne' | 'links'} Seite */
/**
 * Eine Dachfläche (Ebene). `achse` ist die Fallrichtung, `traufe_m` die Lage der Wandaußenseite an der Traufe auf
 * dieser Achse, `richtung` +1, wenn die Traufe auf der größeren Koordinate liegt. Grundriss inklusive Überstand.
 * @typedef {{ achse: 'x' | 'z', seite: Seite, traufe_m: number, richtung: 1 | -1, minX_m: number, maxX_m: number,
 *   minZ_m: number, maxZ_m: number, yTraufe_m: number }} Teilflaeche
 */
/**
 * Giebel- bzw. Stirnwandfeld zwischen Wandoberkante und Dachunterseite. Punkte (u, y): u läuft entlang `achse`,
 * die Wand liegt quer dazu zwischen `aussen_m` (Außenseite) und `innen_m`.
 * @typedef {{ seite: Seite, achse: 'x' | 'z', aussen_m: number, innen_m: number, punkte: ReadonlyArray<[number, number]> }} Giebel
 */
/**
 * @typedef {Object} Dachaufbau  (eingefroren)
 * @property {'pult' | 'sattel'} form
 * @property {'x' | 'z'} gefaelleAchse  Fallrichtung (quer über die kürzere Hausrichtung)
 * @property {number} neigung_grad
 * @property {ReadonlyArray<Seite>} traufseiten
 * @property {ReadonlyArray<Teilflaeche>} teilflaechen
 * @property {ReadonlyArray<Giebel>} giebel
 * @property {ReadonlyArray<{ seite: Seite, von_m: number, bis_m: number, lage_m: number, y_m: number }>} rinnen
 *   Rinne entlang der Traufe: von/bis entlang, lage = Koordinate der Dachkante auf der Fallachse, y = Oberkante Dach dort
 * @property {ReadonlyArray<{ seite: Seite, x_m: number, z_m: number, oben_m: number }>} fallrohre
 *   Lage an der Wandaußenseite der Traufe; oben = Unterkante der Rinne
 * @property {number} wandOberkante_m
 * @property {number} paneelDicke_m  senkrecht zur Dachfläche
 * @property {number} rippe_m  Rippenabstand des Trapezblechs
 * @property {number} gelaendeY_m  Unterkante der Bodenplatte (Ende der Fallrohre)
 * @property {number} hoechsterPunkt_m  höchster Punkt der Dachoberseite (First bzw. Pultfirst mit Überstand)
 */

const GRAD = Math.PI / 180;
/** Toleranz für „liegt auf dem Rand einer Teilfläche“ (Meter). */
const RAND_TOLERANZ_M = 1e-9;

function neigung() {
  return Math.tan(dachNeigung_grad * GRAD);
}

/** Senkrechte Dicke des Paneels (die Dicke steht senkrecht zur geneigten Fläche). */
function dickeSenkrecht_m() {
  return dachpaneelDicke_m / Math.cos(dachNeigung_grad * GRAD);
}

/** Abstand eines Punkts von der Traufwand nach innen (auf der Fallachse). */
function abstandTraufe(t, x_m, z_m) {
  const q = t.achse === 'z' ? z_m : x_m;
  return t.richtung * (t.traufe_m - q);
}

/** Unterseite des Dachs an einem Punkt der Teilfläche. */
function unterseite(t, x_m, z_m) {
  return t.yTraufe_m + neigung() * abstandTraufe(t, x_m, z_m);
}

function enthaelt(t, x_m, z_m) {
  return x_m >= t.minX_m - RAND_TOLERANZ_M && x_m <= t.maxX_m + RAND_TOLERANZ_M
    && z_m >= t.minZ_m - RAND_TOLERANZ_M && z_m <= t.maxZ_m + RAND_TOLERANZ_M;
}

function finde(aufbau, x_m, z_m) {
  const t = aufbau.teilflaechen.find((f) => enthaelt(f, x_m, z_m));
  if (t === undefined) throw new RangeError(`Der Punkt (${x_m}; ${z_m}) liegt nicht auf der Dachfläche.`);
  return t;
}

/**
 * Höhe der Dachoberseite (Oberkante Trapezblech) an einem Punkt des Dachs, Überstand eingeschlossen. Einzige Formel:
 * Wandoberkante + tan(Neigung) · Abstand von der Traufwand + Paneeldicke / cos(Neigung).
 * @param {{ teilflaechen: ReadonlyArray<Teilflaeche> }} aufbau
 * @param {number} x_m
 * @param {number} z_m
 * @returns {number}
 * @throws {RangeError} wenn der Punkt außerhalb der Dachfläche liegt
 */
export function dachflaecheHoehe_m(aufbau, x_m, z_m) {
  return unterseite(finde(aufbau, x_m, z_m), x_m, z_m) + dickeSenkrecht_m();
}

/**
 * Höhe der Dachunterseite an einem Punkt (für Giebel und lichte Höhen).
 * @param {{ teilflaechen: ReadonlyArray<Teilflaeche> }} aufbau
 * @param {number} x_m
 * @param {number} z_m
 * @returns {number}
 */
export function dachUnterseite_m(aufbau, x_m, z_m) {
  return unterseite(finde(aufbau, x_m, z_m), x_m, z_m);
}

/**
 * Fallrohr-Lagen entlang einer Traufe mit `anzahl` Wandmodulen: an beiden Enden, dazwischen an jedem zweiten
 * Modulstoß (dort sitzen die Eckpfosten der Container, an denen das Rohr befestigt wird).
 */
function fallrohrLagen(anzahl, halb_m) {
  const lagen = [-halb_m + fallrohrEckAbstand_m];
  for (let j = 2; j < anzahl; j += 2) lagen.push(-halb_m + j * wandLaenge_m);
  lagen.push(halb_m - fallrohrEckAbstand_m);
  return lagen;
}

/**
 * Dachaufbau der Konfiguration.
 * @param {Konfiguration} konfig
 * @returns {Dachaufbau | null}  null ohne Dach
 */
export function dachAufbau(konfig) {
  if (!konfig.dach) return null;
  const halbX_m = (konfig.rasterX * wandLaenge_m) / 2;
  const halbZ_m = (konfig.rasterZ * wandLaenge_m) / 2;
  const wandOberkante_m = wandLagen(konfig) * wandHoehe_m;

  const achse = konfig.rasterZ <= konfig.rasterX ? 'z' : 'x';
  const querAnzahl = achse === 'z' ? konfig.rasterZ : konfig.rasterX;
  const entlangAnzahl = achse === 'z' ? konfig.rasterX : konfig.rasterZ;
  const halbQuer_m = achse === 'z' ? halbZ_m : halbX_m;
  const halbEntlang_m = achse === 'z' ? halbX_m : halbZ_m;
  const [minusSeite, plusSeite] = achse === 'z' ? ['hinten', 'vorne'] : ['links', 'rechts'];
  const form = querAnzahl === 1 ? 'pult' : 'sattel';

  // Ebenen auf der Fallachse: Pult fällt zur Plus-Seite, Sattel von der Mitte zu beiden Seiten.
  const ebenen = form === 'pult'
    ? [{ von_m: -halbQuer_m - dachUeberstandOrtgang_m, bis_m: halbQuer_m + dachUeberstandTraufe_m, traufe_m: halbQuer_m, richtung: 1, seite: plusSeite }]
    : [
      { von_m: -halbQuer_m - dachUeberstandTraufe_m, bis_m: 0, traufe_m: -halbQuer_m, richtung: -1, seite: minusSeite },
      { von_m: 0, bis_m: halbQuer_m + dachUeberstandTraufe_m, traufe_m: halbQuer_m, richtung: 1, seite: plusSeite },
    ];
  const entlangVon_m = -halbEntlang_m - dachUeberstandOrtgang_m;
  const entlangBis_m = halbEntlang_m + dachUeberstandOrtgang_m;
  const teilflaechen = ebenen.map((e) => Object.freeze(achse === 'z'
    ? { achse, seite: e.seite, traufe_m: e.traufe_m, richtung: e.richtung, minX_m: entlangVon_m, maxX_m: entlangBis_m, minZ_m: e.von_m, maxZ_m: e.bis_m, yTraufe_m: wandOberkante_m }
    : { achse, seite: e.seite, traufe_m: e.traufe_m, richtung: e.richtung, minX_m: e.von_m, maxX_m: e.bis_m, minZ_m: entlangVon_m, maxZ_m: entlangBis_m, yTraufe_m: wandOberkante_m }));
  const aufbauTeil = { teilflaechen };
  const punkt = (quer_m, entlang_m) => (achse === 'z' ? [entlang_m, quer_m] : [quer_m, entlang_m]);
  const unten = (quer_m) => dachUnterseite_m(aufbauTeil, ...punkt(quer_m, 0));

  // Giebeldreiecke an beiden Ortgängen (Wände quer zur Traufe) und beim Pult die Stirnwand unter dem Pultfirst.
  const giebel = [];
  const ortgangSeiten = achse === 'z' ? [['links', -halbX_m], ['rechts', halbX_m]] : [['hinten', -halbZ_m], ['vorne', halbZ_m]];
  const querPunkte = form === 'pult' ? [-halbQuer_m, halbQuer_m] : [-halbQuer_m, 0, halbQuer_m];
  for (const [seite, aussen_m] of ortgangSeiten) {
    const punkte = [[-halbQuer_m, wandOberkante_m], ...querPunkte.map((q) => [q, unten(q)]), [halbQuer_m, wandOberkante_m]];
    giebel.push(Object.freeze({
      seite, achse, aussen_m, innen_m: aussen_m - wandDicke_m * Math.sign(aussen_m), punkte: Object.freeze(punkte),
    }));
  }
  if (form === 'pult') {
    const hoch_m = unten(-halbQuer_m);
    giebel.push(Object.freeze({
      seite: minusSeite,
      achse: achse === 'z' ? 'x' : 'z',
      aussen_m: -halbQuer_m,
      innen_m: -halbQuer_m + wandDicke_m,
      punkte: Object.freeze([[-halbEntlang_m, wandOberkante_m], [-halbEntlang_m, hoch_m], [halbEntlang_m, hoch_m], [halbEntlang_m, wandOberkante_m]]),
    }));
  }

  const rinnen = teilflaechen.map((t) => {
    const lage_m = t.richtung > 0 ? t.traufe_m + dachUeberstandTraufe_m : t.traufe_m - dachUeberstandTraufe_m;
    const [x, z] = punkt(lage_m, 0);
    return Object.freeze({ seite: t.seite, von_m: entlangVon_m, bis_m: entlangBis_m, lage_m, y_m: dachflaecheHoehe_m(aufbauTeil, x, z) });
  });

  const fallrohre = [];
  for (const t of teilflaechen) {
    const rinne = rinnen.find((r) => r.seite === t.seite);
    for (const lage of fallrohrLagen(entlangAnzahl, halbEntlang_m)) {
      const [x_m, z_m] = punkt(t.traufe_m, lage);
      fallrohre.push(Object.freeze({ seite: t.seite, x_m, z_m, oben_m: rinne.y_m }));
    }
  }

  let hoechsterPunkt_m = -Infinity;
  for (const t of teilflaechen) {
    for (const x_m of [t.minX_m, t.maxX_m]) {
      for (const z_m of [t.minZ_m, t.maxZ_m]) hoechsterPunkt_m = Math.max(hoechsterPunkt_m, dachflaecheHoehe_m(aufbauTeil, x_m, z_m));
    }
  }

  return Object.freeze({
    form,
    gefaelleAchse: achse,
    neigung_grad: dachNeigung_grad,
    traufseiten: Object.freeze(teilflaechen.map((t) => t.seite)),
    teilflaechen: Object.freeze(teilflaechen),
    giebel: Object.freeze(giebel),
    rinnen: Object.freeze(rinnen),
    fallrohre: Object.freeze(fallrohre),
    wandOberkante_m,
    paneelDicke_m: dachpaneelDicke_m,
    rippe_m: trapezRippe_m,
    gelaendeY_m: -plattenDicke_m,
    hoechsterPunkt_m,
  });
}

/**
 * Rauminhalt über der Wandoberkante bis Oberkante Dach, nur über der Grundfläche (DIN 277: Brutto-Rauminhalt bis
 * Oberkante Dachbelag, Überstände zählen nicht). Je Ebene: Fläche · Paneeldicke senkrecht + tan(Neigung) · Länge · s²/2.
 * @param {Dachaufbau} aufbau
 * @param {number} rasterX
 * @param {number} rasterZ
 * @returns {number}
 */
export function volumenUeberWand_m3(aufbau, rasterX, rasterZ) {
  const laengeX_m = rasterX * wandLaenge_m;
  const laengeZ_m = rasterZ * wandLaenge_m;
  const entlang_m = aufbau.gefaelleAchse === 'z' ? laengeX_m : laengeZ_m;
  const quer_m = aufbau.gefaelleAchse === 'z' ? laengeZ_m : laengeX_m;
  const s_m = aufbau.form === 'pult' ? quer_m : quer_m / 2;
  const ebenen = aufbau.form === 'pult' ? 1 : 2;
  return ebenen * (entlang_m * s_m * dickeSenkrecht_m() + neigung() * entlang_m * (s_m * s_m) / 2);
}

/**
 * Geneigte Blechfläche des Dachs mit Überständen: Grundriss jeder Ebene / cos(Neigung).
 * @param {Dachaufbau} aufbau
 * @returns {number}
 */
export function dachflaecheGeneigt_m2(aufbau) {
  const grundriss_m2 = aufbau.teilflaechen.reduce((summe, t) => summe + (t.maxX_m - t.minX_m) * (t.maxZ_m - t.minZ_m), 0);
  return grundriss_m2 / Math.cos(aufbau.neigung_grad * GRAD);
}

/**
 * Gesamthöhe von der Plattenoberkante bis zum höchsten Punkt des Dachs, ohne Dach bis Wandoberkante.
 * @param {Konfiguration} konfig
 * @returns {number}
 */
export function gesamtHoehe_m(konfig) {
  if (konfig.dach) return dachAufbau(konfig).hoechsterPunkt_m;
  return wandLagen(konfig) * wandHoehe_m;
}
