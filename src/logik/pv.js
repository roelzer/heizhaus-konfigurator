// PV-Module auf dem Flachdach (2026-12-21): Belegung, Anzahl und Leistung. Reine Logik ohne 3D.
// Vorbild sind ballastierte Flachdach-Systeme wie K2 D-Dome 6 (Ost-West 10°) und Süd-Aufständerungen mit 15°:
// Module im Querformat, Mindestabstand zur Attika, Kamine bleiben frei. Himmelsrichtung im Modell:
// vorne (+z) = Süden, rechts (+x) = Osten (Annahme, das Haus ist nicht eingenordet). `richtung` eines Moduls ist die
// Seite im Modell, zu der es geneigt ist (Ost-West mit Firsten entlang x: 'nord'/'sued').
import {
  wandDicke_m, wandLaenge_m, pvModulLaenge_m, pvModulBreite_m, pvModulLeistung_W, pvRandabstand_m, pvKaminAbstand_m,
  pvOstWestNeigung_grad, pvSuedNeigung_grad, pvModulFuge_m, pvFirstSpalt_m, pvReihenGang_m, pvUnterkante_m,
  pvSonnenhoehe_grad,
} from '../masse.js';
import { pvArt } from './pv-daten.js';
import { rauchrohre } from './rauchrohr.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/**
 * Ein Modul: Mitte des Grundrisses (Projektion aufs Dach), Ausdehnung im Grundriss, Neigung und Blickrichtung.
 * `richtung` ist die Himmelsrichtung, in die die Modulfläche schaut; die tiefe Kante liegt auf dieser Seite.
 * @typedef {{ x_m: number, z_m: number, breiteX_m: number, tiefeZ_m: number, neigung_grad: number,
 *   richtung: 'ost' | 'west' | 'sued' | 'nord' }} PvModul
 */
/**
 * @typedef {Object} PvBelegung  (eingefroren)
 * @property {'ostwest' | 'sued'} art
 * @property {ReadonlyArray<PvModul>} module
 * @property {number} anzahl
 * @property {number} leistung_kWp
 * @property {number} modulflaeche_m2  Summe der Modulflächen (nicht projiziert)
 * @property {number} unterkante_m  Höhe der tiefen Modulkante über der Dachfläche
 * @property {number} modulLaenge_m
 * @property {number} modulBreite_m
 * @property {number} neigung_grad
 * @property {number} randabstand_m  Abstand zur Attika-Innenseite
 * @property {{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }} feld  belegbare Fläche
 */

const GRAD = Math.PI / 180;
/** Genauigkeit gegen Rundungsfehler beim Zählen (Meter). */
const EPS = 1e-9;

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
 * Belegbare Fläche: Innenfläche der Attika minus Randabstand.
 * @param {Konfiguration} konfig
 */
export function pvFeld(konfig) {
  const innenX_m = (konfig.rasterX * wandLaenge_m) / 2 - wandDicke_m - pvRandabstand_m;
  const innenZ_m = (konfig.rasterZ * wandLaenge_m) / 2 - wandDicke_m - pvRandabstand_m;
  return Object.freeze({ minX_m: -innenX_m, maxX_m: innenX_m, minZ_m: -innenZ_m, maxZ_m: innenZ_m });
}

/**
 * Ost-West: Doppelreihen mit First; je Doppelreihe schaut ein Modul zur einen, eins zur anderen Seite. Module im
 * Querformat, lange Seite entlang des Firsts. Die Firstrichtung wird so gewählt, dass mehr Module passen (das Haus ist
 * nicht eingenordet; vor Ort richtet man die Firste Nord–Süd aus).
 */
function ostWest(feld) {
  const tiefe_m = pvModulBreite_m * Math.cos(pvOstWestNeigung_grad * GRAD);
  const paar_m = tiefe_m + tiefe_m + pvFirstSpalt_m;
  const versatz_m = pvFirstSpalt_m / 2 + tiefe_m / 2;
  const breite_m = feld.maxX_m - feld.minX_m;
  const laenge_m = feld.maxZ_m - feld.minZ_m;
  const zaehle = (quer_m, entlang_m) => passen(quer_m, paar_m, pvReihenGang_m) * passen(entlang_m, pvModulLaenge_m, pvModulFuge_m);
  // Firste entlang z (Paare nebeneinander in x) oder entlang x (Paare nebeneinander in z).
  const firstEntlangZ = zaehle(breite_m, laenge_m) >= zaehle(laenge_m, breite_m);
  const module = [];
  if (firstEntlangZ) {
    const proReihe = passen(laenge_m, pvModulLaenge_m, pvModulFuge_m);
    for (const paar of mitten(passen(breite_m, paar_m, pvReihenGang_m), paar_m, pvReihenGang_m, feld.minX_m, feld.maxX_m)) {
      for (const z_m of mitten(proReihe, pvModulLaenge_m, pvModulFuge_m, feld.minZ_m, feld.maxZ_m)) {
        module.push({ x_m: paar - versatz_m, z_m, breiteX_m: tiefe_m, tiefeZ_m: pvModulLaenge_m, neigung_grad: pvOstWestNeigung_grad, richtung: 'west' });
        module.push({ x_m: paar + versatz_m, z_m, breiteX_m: tiefe_m, tiefeZ_m: pvModulLaenge_m, neigung_grad: pvOstWestNeigung_grad, richtung: 'ost' });
      }
    }
    return module;
  }
  const proReihe = passen(breite_m, pvModulLaenge_m, pvModulFuge_m);
  for (const paar of mitten(passen(laenge_m, paar_m, pvReihenGang_m), paar_m, pvReihenGang_m, feld.minZ_m, feld.maxZ_m)) {
    for (const x_m of mitten(proReihe, pvModulLaenge_m, pvModulFuge_m, feld.minX_m, feld.maxX_m)) {
      module.push({ x_m, z_m: paar - versatz_m, breiteX_m: pvModulLaenge_m, tiefeZ_m: tiefe_m, neigung_grad: pvOstWestNeigung_grad, richtung: 'nord' });
      module.push({ x_m, z_m: paar + versatz_m, breiteX_m: pvModulLaenge_m, tiefeZ_m: tiefe_m, neigung_grad: pvOstWestNeigung_grad, richtung: 'sued' });
    }
  }
  return module;
}

/**
 * Süd: Reihen entlang x, Module im Querformat nach Süden (+z) geneigt. Reihenabstand so, dass die hohe Kante einer
 * Reihe bei der Auslegungs-Sonnenhöhe keinen Schatten auf die nächste Reihe wirft.
 */
function sued(feld) {
  const neigung = pvSuedNeigung_grad * GRAD;
  const tiefe_m = pvModulBreite_m * Math.cos(neigung);
  const hub_m = pvModulBreite_m * Math.sin(neigung);
  const schatten_m = hub_m / Math.tan(pvSonnenhoehe_grad * GRAD);
  const proReihe = passen(feld.maxX_m - feld.minX_m, pvModulLaenge_m, pvModulFuge_m);
  const reihen = passen(feld.maxZ_m - feld.minZ_m, tiefe_m, schatten_m);
  const module = [];
  for (const z_m of mitten(reihen, tiefe_m, schatten_m, feld.minZ_m, feld.maxZ_m)) {
    for (const x_m of mitten(proReihe, pvModulLaenge_m, pvModulFuge_m, feld.minX_m, feld.maxX_m)) {
      module.push({ x_m, z_m, breiteX_m: pvModulLaenge_m, tiefeZ_m: tiefe_m, neigung_grad: pvSuedNeigung_grad, richtung: 'sued' });
    }
  }
  return module;
}

/**
 * Belegung des Flachdachs mit PV-Modulen.
 * @param {Konfiguration} konfig
 * @returns {PvBelegung | null}  null ohne PV
 */
export function pvBelegung(konfig) {
  const art = pvArt(konfig);
  if (art === null) return null;
  const feld = pvFeld(konfig);
  const sperren = sperrflaechen(konfig);
  const alle = art === 'ostwest' ? ostWest(feld) : sued(feld);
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
    neigung_grad: art === 'ostwest' ? pvOstWestNeigung_grad : pvSuedNeigung_grad,
    randabstand_m: pvRandabstand_m,
    feld,
  });
}
