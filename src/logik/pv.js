// PV-Module auf dem geneigten Dach (2026-12-21, Umbau nach Simon: Dach mit 5° statt Attika-Flachdach): Belegung,
// Anzahl und Leistung. Reine Logik ohne 3D.
// Zwei Arten wie auf Trapezblechdächern üblich: `parallel` – Module im Hochformat auf Schienen parallel zur
// Dachfläche (Standard) – und `ostwest` – Doppelreihen in Zeltform mit 10° gegen die Dachfläche, Firste in
// Fallrichtung (Vorbild K2 D-Dome / Ost-West-Systeme auf Trapezblech). Je Dachfläche ein Feld mit Randabstand zu
// Traufe, Ortgang und First; Kamine bleiben frei. Himmelsrichtung im Modell: vorne (+z) = Süden, rechts (+x) = Osten
// (Annahme, das Haus ist nicht eingenordet).
import {
  wandLaenge_m, dachNeigung_grad, pvModulLaenge_m, pvModulBreite_m, pvModulLeistung_W, pvRandabstand_m,
  pvKaminAbstand_m, pvOstWestNeigung_grad, pvModulFuge_m, pvFirstSpalt_m, pvReihenGang_m, pvUnterkante_m,
} from '../masse.js';
import { pvArt } from './pv-daten.js';
import { rauchrohre } from './rauchrohr.js';
import { dachAufbau } from './dach.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/**
 * Ein Modul. Lage und Ausdehnung im Grundriss (Projektion), Dachfläche (`feld`, Index in `dachAufbau.teilflaechen`),
 * Richtung der langen Modulseite im Grundriss, Kippung um die lange Seite gegen die Dachfläche (0 = dachparallel) und
 * die Himmelsrichtung, in die die Modulfläche schaut.
 * @typedef {{ x_m: number, z_m: number, breiteX_m: number, tiefeZ_m: number, feld: number, langAchse: 'x' | 'z',
 *   kipp_grad: number, richtung: 'ost' | 'west' | 'sued' | 'nord' }} PvModul
 */
/**
 * @typedef {Object} PvBelegung  (eingefroren)
 * @property {'parallel' | 'ostwest'} art
 * @property {ReadonlyArray<PvModul>} module
 * @property {number} anzahl
 * @property {number} leistung_kWp
 * @property {number} modulflaeche_m2  Summe der Modulflächen (nicht projiziert)
 * @property {number} unterkante_m  Abstand der Modul-Unterkante über der Dachfläche
 * @property {number} modulLaenge_m
 * @property {number} modulBreite_m
 * @property {number} neigung_grad  Neigung der Module gegen die Dachfläche (0 bei dachparallel)
 * @property {number} dachNeigung_grad
 * @property {number} randabstand_m  Abstand zu Traufe, Ortgang und First
 * @property {ReadonlyArray<{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }>} felder  belegbare Flächen
 */

const GRAD = Math.PI / 180;
/** Genauigkeit gegen Rundungsfehler beim Zählen (Meter). */
const EPS = 1e-9;
const BLICK = Object.freeze({ vorne: 'sued', hinten: 'nord', rechts: 'ost', links: 'west' });

/** Wie viele Teile der Länge `teil` mit Fuge `fuge` passen in `verfuegbar`. */
function passen(verfuegbar, teil, fuge) {
  if (verfuegbar + EPS < teil) return 0;
  return Math.floor((verfuegbar + fuge + EPS) / (teil + fuge));
}

/** Mitten von `anzahl` Teilen (Teil + Fuge), mittig in [min, max]. */
function mitten(anzahl, teil, fuge, min, max) {
  const belegt = anzahl * teil + (anzahl - 1) * fuge;
  const anfang = (min + max - belegt) / 2;
  return Array.from({ length: anzahl }, (_, i) => anfang + i * (teil + fuge) + teil / 2);
}

/** Sperrflächen um die Kamine (Quadrat um den Kamin, Seitenlänge Durchmesser + 2 × Abstand). */
function sperrflaechen(konfig) {
  return rauchrohre(konfig).map((r) => {
    const halb_m = r.durchmesser_mm / 2000 + pvKaminAbstand_m;
    return { minX_m: r.kamin.x_m - halb_m, maxX_m: r.kamin.x_m + halb_m, minZ_m: r.kamin.z_m - halb_m, maxZ_m: r.kamin.z_m + halb_m };
  });
}

function ueberlappt(a, b) {
  return a.minX_m < b.maxX_m - EPS && a.maxX_m > b.minX_m + EPS && a.minZ_m < b.maxZ_m - EPS && a.maxZ_m > b.minZ_m + EPS;
}

/**
 * Belegbares Feld einer Dachfläche im Grundriss: Fläche über den Wänden (ohne Überstand) zwischen Traufe und First
 * bzw. Pultfirst, ringsum um den Randabstand verkleinert. `quer` liegt auf der Fallachse, `entlang` parallel zur Traufe.
 */
function feldVon(konfig, aufbau, t) {
  const halbEntlang_m = ((t.achse === 'z' ? konfig.rasterX : konfig.rasterZ) * wandLaenge_m) / 2;
  const first_m = aufbau.form === 'pult' ? -t.traufe_m : 0;
  const quer = [Math.min(t.traufe_m, first_m) + pvRandabstand_m, Math.max(t.traufe_m, first_m) - pvRandabstand_m];
  const entlang = [-halbEntlang_m + pvRandabstand_m, halbEntlang_m - pvRandabstand_m];
  return { quer, entlang };
}

function grundriss(t, quer, entlang) {
  return t.achse === 'z'
    ? { minX_m: entlang[0], maxX_m: entlang[1], minZ_m: quer[0], maxZ_m: quer[1] }
    : { minX_m: quer[0], maxX_m: quer[1], minZ_m: entlang[0], maxZ_m: entlang[1] };
}

/** Modul aus Lage auf der Fallachse (q) und entlang (e) samt Ausdehnungen in beiden Richtungen. */
function modul(t, feld, q, e, querAus_m, entlangAus_m, kipp_grad, richtung) {
  return t.achse === 'z'
    ? { x_m: e, z_m: q, breiteX_m: entlangAus_m, tiefeZ_m: querAus_m, feld, langAchse: t.achse, kipp_grad, richtung }
    : { x_m: q, z_m: e, breiteX_m: querAus_m, tiefeZ_m: entlangAus_m, feld, langAchse: t.achse, kipp_grad, richtung };
}

/** Dachparallel im Hochformat: lange Seite in Fallrichtung, Module schauen zur Traufe. */
function parallel(t, feld, f) {
  const lang_m = pvModulLaenge_m * Math.cos(dachNeigung_grad * GRAD);
  const module = [];
  const reihen = passen(f.quer[1] - f.quer[0], lang_m, pvModulFuge_m);
  const spalten = passen(f.entlang[1] - f.entlang[0], pvModulBreite_m, pvModulFuge_m);
  for (const q of mitten(reihen, lang_m, pvModulFuge_m, f.quer[0], f.quer[1])) {
    for (const e of mitten(spalten, pvModulBreite_m, pvModulFuge_m, f.entlang[0], f.entlang[1])) {
      module.push(modul(t, feld, q, e, lang_m, pvModulBreite_m, 0, BLICK[t.seite]));
    }
  }
  return module;
}

/**
 * Ost-West in Zeltform: Firste der Doppelreihen in Fallrichtung (das Wasser läuft zwischen den Reihen ab), je Paar
 * schaut ein Modul zur einen, eins zur anderen Seite entlang der Traufe. Lange Modulseite entlang des Firsts.
 */
function ostWest(t, feld, f) {
  const lang_m = pvModulLaenge_m * Math.cos(dachNeigung_grad * GRAD);
  const tiefe_m = pvModulBreite_m * Math.cos(pvOstWestNeigung_grad * GRAD);
  const paar_m = tiefe_m + tiefe_m + pvFirstSpalt_m;
  const versatz_m = pvFirstSpalt_m / 2 + tiefe_m / 2;
  const [minus, plus] = t.achse === 'z' ? ['west', 'ost'] : ['nord', 'sued'];
  const module = [];
  const proReihe = passen(f.quer[1] - f.quer[0], lang_m, pvModulFuge_m);
  const paare = passen(f.entlang[1] - f.entlang[0], paar_m, pvReihenGang_m);
  for (const paar of mitten(paare, paar_m, pvReihenGang_m, f.entlang[0], f.entlang[1])) {
    for (const q of mitten(proReihe, lang_m, pvModulFuge_m, f.quer[0], f.quer[1])) {
      module.push(modul(t, feld, q, paar - versatz_m, lang_m, tiefe_m, -pvOstWestNeigung_grad, minus));
      module.push(modul(t, feld, q, paar + versatz_m, lang_m, tiefe_m, pvOstWestNeigung_grad, plus));
    }
  }
  return module;
}

/**
 * Belegung des Dachs mit PV-Modulen.
 * @param {Konfiguration} konfig
 * @returns {PvBelegung | null}  null ohne PV
 */
export function pvBelegung(konfig) {
  const art = pvArt(konfig);
  if (art === null) return null;
  const aufbau = dachAufbau(konfig);
  const sperren = sperrflaechen(konfig);
  const felder = [];
  const alle = [];
  aufbau.teilflaechen.forEach((t, i) => {
    const f = feldVon(konfig, aufbau, t);
    if (f.quer[1] <= f.quer[0] || f.entlang[1] <= f.entlang[0]) return;
    felder.push(Object.freeze(grundriss(t, f.quer, f.entlang)));
    alle.push(...(art === 'ostwest' ? ostWest(t, i, f) : parallel(t, i, f)));
  });
  const module = alle
    .filter((m) => {
      const flaeche = { minX_m: m.x_m - m.breiteX_m / 2, maxX_m: m.x_m + m.breiteX_m / 2, minZ_m: m.z_m - m.tiefeZ_m / 2, maxZ_m: m.z_m + m.tiefeZ_m / 2 };
      return !sperren.some((s) => ueberlappt(flaeche, s));
    })
    .map((m) => Object.freeze(m));
  const anzahl = module.length;
  return Object.freeze({
    art,
    module: Object.freeze(module),
    anzahl,
    leistung_kWp: (anzahl * pvModulLeistung_W) / 1000,
    modulflaeche_m2: anzahl * pvModulLaenge_m * pvModulBreite_m,
    unterkante_m: pvUnterkante_m,
    modulLaenge_m: pvModulLaenge_m,
    modulBreite_m: pvModulBreite_m,
    neigung_grad: art === 'ostwest' ? pvOstWestNeigung_grad : 0,
    dachNeigung_grad,
    randabstand_m: pvRandabstand_m,
    felder: Object.freeze(felder),
  });
}
