// Datenmodell des Konfigurators – der einzige Ort, an dem eine Konfiguration entsteht
// (docs/ARCHITEKTUR.md §4). Alle Funktionen sind rein und geben eingefrorene Werte zurück;
// ohne Änderung kommt dasselbe Objekt zurück, damit die Oberfläche Änderungen per `===` erkennt.
import {
  rasterMin, rasterMax, startRasterX, startRasterZ, wandLagenMax, geraeteMax, innenwaendeMax, oeffnungenMax,
} from '../masse.js';
import { eintrag } from '../katalog/katalog.js';
import { wandLagen, geraeteListe, pruefeLage, freieLage } from './aufstellung.js';
import { innenwaendeListe, oeffnungenListe } from './ausbau-daten.js';
import {
  pruefeInnenwand, pruefeOeffnung, normiereInnenwand, normiereOeffnung, oeffnungenUmnummeriert, eingepassteInnenwand,
} from './innenausbau.js';
import { normiereRauchrohr } from './rauchrohr.js';

export { wandLagen, geraeteListe, innenwaendeListe, oeffnungenListe };

/** @typedef {'hinten' | 'rechts' | 'vorne' | 'links'} Seite */
/** @typedef {string} KantenId  Format `${Seite}-${index}`, z. B. 'vorne-0' (fest, auch für die Adresszeile). */
/** @typedef {{ id: KantenId, seite: Seite, index: number }} Abschnitt */
/** @typedef {import('../katalog/katalog.js').Modell} Modell */
/**
 * Ein Gerät; die Lage ist der Mittelpunkt der Grundfläche in ganzen Dezimetern zur Plattenmitte.
 * @typedef {Object} Geraet  (eingefroren)
 * @property {Modell} modell  Schlüssel im Katalog, z. B. 'ak150'
 * @property {number} x_dm
 * @property {number} z_dm
 * @property {0 | 90 | 180 | 270} drehung  um die Gerätemitte, gemessen wie three.js rotation.y
 * @property {boolean} gespiegelt  Ascheseite lokal −z statt +z
 * @property {import('./rauchrohr.js').Rauchrohr} [rauchrohr]  nur Kessel; fehlt = automatisch (AE-44)
 */
/**
 * @typedef {Object} Konfiguration  (eingefroren)
 * @property {number} rasterX  Länge in Wandlängen (x), 1…4
 * @property {number} rasterZ  Breite in Wandlängen (z), 1…4
 * @property {KantenId[]} waende  sortiert wie kantenAbschnitte(), ohne Doppelte
 * @property {boolean} dach  true nur, wenn jeder Abschnitt eine Wand hat; Feld `pv` nur mit Dach (lesen/setzen: pv-daten.js)
 * @property {1 | 2} [lagen]  Wandlagen; fehlt das Feld, gilt 1 (nur über wandLagen lesen)
 * @property {ReadonlyArray<Geraet>} [geraete]  Geräte in Einsetz-Reihenfolge; fehlt das Feld, gibt es keine (nur über geraeteListe lesen)
 * @property {ReadonlyArray<Innenwand>} [innenwaende]  nur über innenwaendeListe lesen (AE-43)
 * @property {ReadonlyArray<Oeffnung>} [oeffnungen]  nur über oeffnungenListe lesen (AE-43)
 */
/** @typedef {import('./ausbau-daten.js').Innenwand} Innenwand  Mittellinie in ganzen dm zur Plattenmitte, normiert */
/** @typedef {import('./ausbau-daten.js').Oeffnung} Oeffnung  pos_dm = Mitte ab Wandanfang; wand = KantenId oder 'innen-<n>' */
/**
 * @typedef {{ ok: true, konfig: Konfiguration }
 *   | { ok: false, grund: 'aussen' | 'geraet' | 'innenwand' | 'oeffnung' | 'keine-wand' | 'zu-viele', mit: number | null, konfig: Konfiguration }} AusbauErgebnis
 *   bei ok: false ist konfig die unveränderte Eingabe
 */

/** Reihenfolge der Seiten; bestimmt die kanonische Reihenfolge der Wände. */
const SEITEN = ['hinten', 'rechts', 'vorne', 'links'];

function pruefeRaster(wert, name) {
  if (!(Number.isInteger(wert) && wert >= rasterMin && wert <= rasterMax)) {
    throw new RangeError(`${name} muss eine ganze Zahl von ${rasterMin} bis ${rasterMax} sein (erhalten: ${String(wert)}).`);
  }
}

function abschnitteFuer(rasterX, rasterZ) {
  const abschnitte = [];
  for (const seite of SEITEN) {
    // hinten/vorne laufen entlang x, links/rechts entlang z.
    const anzahl = seite === 'hinten' || seite === 'vorne' ? rasterX : rasterZ;
    for (let index = 0; index < anzahl; index += 1) {
      abschnitte.push(Object.freeze({ id: `${seite}-${index}`, seite, index }));
    }
  }
  return Object.freeze(abschnitte);
}

/**
 * Baut eine eingefrorene Konfiguration; Wände werden in kanonische Reihenfolge gebracht.
 * Die Felder `lagen`, `geraete`, `innenwaende` und `oeffnungen` stehen nur im Objekt, wenn sie vom Start
 * abweichen: So bleibt eine Konfiguration ohne sie gleich zu der aus Auftrag 1 (Adresse v=1, Tests).
 */
function baue(rasterX, rasterZ, waende, dach, lagen = 1, geraete = [], innenwaende = [], oeffnungen = [], pv = null) {
  const vorhanden = new Set(waende);
  const sortiert = abschnitteFuer(rasterX, rasterZ).map((a) => a.id).filter((id) => vorhanden.has(id));
  const konfig = { rasterX, rasterZ, waende: Object.freeze(sortiert), dach };
  if (lagen !== 1) konfig.lagen = lagen;
  if (geraete.length > 0) konfig.geraete = Object.isFrozen(geraete) ? geraete : Object.freeze([...geraete]);
  if (innenwaende.length > 0) konfig.innenwaende = Object.isFrozen(innenwaende) ? innenwaende : Object.freeze([...innenwaende]);
  if (oeffnungen.length > 0) konfig.oeffnungen = Object.isFrozen(oeffnungen) ? oeffnungen : Object.freeze([...oeffnungen]);
  return Object.freeze(dach && pv !== null ? { ...konfig, pv } : konfig);
}

/** Kopie mit geänderten Feldern; alles andere bleibt, wie es ist (auch für pv-daten.js). */
export function mit(konfig, aenderung) {
  return baue(
    konfig.rasterX, konfig.rasterZ, aenderung.waende ?? konfig.waende, aenderung.dach ?? konfig.dach,
    aenderung.lagen ?? wandLagen(konfig), aenderung.geraete ?? geraeteListe(konfig),
    aenderung.innenwaende ?? innenwaendeListe(konfig), aenderung.oeffnungen ?? oeffnungenListe(konfig), 'pv' in aenderung ? aenderung.pv : (konfig.pv ?? null),
  );
}

/**
 * Neue Konfiguration ohne Wände und ohne Dach.
 * @param {number} rasterX
 * @param {number} rasterZ
 * @returns {Konfiguration}
 * @throws {RangeError} wenn ein Raster keine ganze Zahl von rasterMin bis rasterMax ist
 */
export function erzeugeKonfiguration(rasterX, rasterZ) {
  pruefeRaster(rasterX, 'Die Länge');
  pruefeRaster(rasterZ, 'Die Breite');
  return baue(rasterX, rasterZ, [], false);
}

/** @returns {Konfiguration} Startgröße 2 × 1, leer. */
export function startKonfiguration() { return erzeugeKonfiguration(startRasterX, startRasterZ); }

/**
 * Alle Kantenabschnitte in fester Reihenfolge (hinten, rechts, vorne, links; je Index aufsteigend).
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<Abschnitt>}  Länge 2·(rasterX+rasterZ)
 */
export function kantenAbschnitte(konfig) {
  return abschnitteFuer(konfig.rasterX, konfig.rasterZ);
}

/** Erlaubte Rasterzahlen je Richtung; einmal gebaut, weil sie sich zur Laufzeit nie ändern. */
const RASTER_GRENZEN = Object.freeze({
  x: Object.freeze({ min: rasterMin, max: rasterMax }),
  z: Object.freeze({ min: rasterMin, max: rasterMax }),
});

/**
 * Erlaubte Rasterzahlen je Richtung (K2): Die Oberfläche fragt hier, statt Grenzen abzutasten.
 * @returns {{ x: { min: number, max: number }, z: { min: number, max: number } }}  eingefroren
 */
export function rasterGrenzen() { return RASTER_GRENZEN; }

/**
 * Gibt es diesen Abschnitt bei dieser Plattengröße? Einzige Stelle für diese Prüfung (K4).
 * @param {Konfiguration} konfig
 * @param {unknown} kantenId
 * @returns {boolean}
 */
export function istKante(konfig, kantenId) {
  return kantenAbschnitte(konfig).some((a) => a.id === kantenId);
}

/**
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {boolean}
 */
export function istWand(konfig, kantenId) {
  return konfig.waende.includes(kantenId);
}

/** @param {Konfiguration} konfig @returns {number} */
export function anzahlWaende(konfig) {
  return konfig.waende.length;
}

/** @param {Konfiguration} konfig @returns {boolean} jeder Abschnitt hat eine Wand */
export function alleWaendeGesetzt(konfig) {
  // waende enthält nur gültige Ids ohne Doppelte, daher genügt der Längenvergleich.
  return konfig.waende.length === 2 * (konfig.rasterX + konfig.rasterZ);
}

/**
 * Setzt oder entfernt die Wand an einem Abschnitt. Entfernen nimmt das Dach weg.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {Konfiguration}
 * @throws {Error} bei unbekannter Kante
 */
export function schalteWand(konfig, kantenId) {
  if (!istKante(konfig, kantenId)) {
    throw new Error(`Unbekannte Kante „${String(kantenId)}“ für Platte ${konfig.rasterX} × ${konfig.rasterZ}.`);
  }
  if (istWand(konfig, kantenId)) {
    // Öffnungen in dieser Wand entfallen mit ihr (§6.3).
    return mit(konfig, {
      waende: konfig.waende.filter((id) => id !== kantenId),
      dach: false,
      oeffnungen: oeffnungenListe(konfig).filter((o) => o.wand !== kantenId),
    });
  }
  return mit(konfig, { waende: [...konfig.waende, kantenId] });
}

/**
 * Belegt alle freien Abschnitte; vorhandene Wände und das Dach bleiben, wie sie sind.
 * @param {Konfiguration} konfig
 * @returns {Konfiguration}  schon voll → dasselbe Objekt
 */
export function setzeAlleWaende(konfig) {
  if (alleWaendeGesetzt(konfig)) return konfig;
  return mit(konfig, { waende: kantenAbschnitte(konfig).map((a) => a.id) });
}

/**
 * Ändert die Plattengröße (AE-4): Wände auf weiter existierenden Abschnitten bleiben,
 * die übrigen entfallen, das Dach ist danach immer weg. Ebenso entfallen Geräte und Innenwände, die nicht mehr in die
 * neue Fläche passen, und Öffnungen ohne Wand; Öffnungen in Innenwänden rücken mit deren Nummer nach.
 * @param {Konfiguration} konfig
 * @param {number} rasterX
 * @param {number} rasterZ
 * @returns {Konfiguration}  gleiche Größe → dasselbe Objekt
 * @throws {RangeError} bei ungültigem Raster
 */
export function aendereRaster(konfig, rasterX, rasterZ) {
  pruefeRaster(rasterX, 'Die Länge');
  pruefeRaster(rasterZ, 'Die Breite');
  if (rasterX === konfig.rasterX && rasterZ === konfig.rasterZ) return konfig;
  // baue() verwirft Ids, die es im neuen Raster nicht gibt.
  // Geräte, die nicht mehr vollständig in die neue Innenfläche passen, entfallen; die übrigen bleiben stehen.
  const neueGroesse = baue(rasterX, rasterZ, [], false);
  const bleiben = geraeteListe(konfig).filter((g) => pruefeLage(neueGroesse, null, g).ok);
  let neu = baue(rasterX, rasterZ, konfig.waende, false, wandLagen(konfig), bleiben);
  // Eine Innenwand passte vorher zu den bleibenden Geräten; entscheidend ist deshalb nur die Lage in der neuen Fläche.
  const neueNummer = new Map();
  const waendeNeu = [];
  innenwaendeListe(konfig).forEach((w, i) => {
    if (!pruefeInnenwand(neu, null, w).ok) return;
    neueNummer.set(`innen-${i}`, `innen-${waendeNeu.length}`);
    waendeNeu.push(w);
  });
  neu = mit(neu, { innenwaende: waendeNeu });
  // Die Öffnungen überlappten sich vorher nicht; geprüft wird nur, ob ihre Wand noch steht und sie hineinpasst.
  return mit(neu, { oeffnungen: oeffnungenUmnummeriert(oeffnungenListe(konfig), neueNummer).filter((o) => pruefeOeffnung(neu, null, o).ok) });
}

/** @param {Konfiguration} konfig @returns {boolean} Dach nur bei geschlossenem Umfang */
export function dachMoeglich(konfig) {
  return alleWaendeGesetzt(konfig);
}

/**
 * Setzt das Dach auf oder nimmt es ab (A9: Abnehmen lässt alle Wände stehen).
 * @param {Konfiguration} konfig
 * @param {boolean} an
 * @returns {Konfiguration}  ohne Änderung dasselbe Objekt
 * @throws {TypeError} wenn `an` kein Wahrheitswert ist
 * @throws {Error} bei `an=true` ohne geschlossenen Umfang
 */
export function setzeDach(konfig, an) {
  if (typeof an !== 'boolean') {
    throw new TypeError('setzeDach erwartet true oder false.');
  }
  if (an && !dachMoeglich(konfig)) {
    throw new Error('Das Flachdach geht erst, wenn an jeder Kante eine Wand steht.');
  }
  if (konfig.dach === an) return konfig;
  return mit(konfig, { dach: an });
}

/**
 * Setzt die Wandlagen des ganzen Hauses; Wände, Dach und Geräte bleiben (A22).
 * @param {Konfiguration} konfig
 * @param {number} lagen  1 oder 2
 * @returns {Konfiguration}  gleicher Wert → dasselbe Objekt
 * @throws {RangeError} wenn `lagen` nicht 1 oder 2 ist
 */
export function setzeLagen(konfig, lagen) {
  if (!(Number.isInteger(lagen) && lagen >= 1 && lagen <= wandLagenMax)) {
    throw new RangeError(`Die Wandlagen müssen eine ganze Zahl von 1 bis ${wandLagenMax} sein (erhalten: ${String(lagen)}).`);
  }
  if (lagen === wandLagen(konfig)) return konfig;
  return mit(konfig, { lagen });
}

const DREHUNGEN = [0, 90, 180, 270];

/** Prüft ein Gerät aus fremder Hand und liefert die eingefrorene, vollständige Fassung. */
function normiereGeraet(geraet) {
  if (geraet === null || typeof geraet !== 'object') {
    throw new TypeError('Ein Gerät muss ein Objekt mit Modell, Lage und Drehung sein.');
  }
  eintrag(geraet.modell); // wirft bei unbekanntem Modell
  for (const name of ['x_dm', 'z_dm']) {
    if (!Number.isInteger(geraet[name])) {
      throw new RangeError(`${name} muss eine ganze Zahl (Dezimeter) sein (erhalten: ${String(geraet[name])}).`);
    }
  }
  if (!DREHUNGEN.includes(geraet.drehung)) {
    throw new RangeError(`Die Drehung muss 0, 90, 180 oder 270 sein (erhalten: ${String(geraet.drehung)}).`);
  }
  const gespiegelt = geraet.gespiegelt ?? false;
  if (typeof gespiegelt !== 'boolean') throw new TypeError('gespiegelt muss true oder false sein.');
  const rauchrohr = geraet.rauchrohr === undefined ? undefined : normiereRauchrohr(geraet.modell, geraet.rauchrohr);
  const neu = { modell: geraet.modell, x_dm: geraet.x_dm + 0, z_dm: geraet.z_dm + 0, drehung: geraet.drehung, gespiegelt };
  return Object.freeze(rauchrohr === undefined ? neu : { ...neu, rauchrohr });
}

function pruefeGeraeteIndex(konfig, index) {
  const anzahl = geraeteListe(konfig).length;
  if (!Number.isInteger(index) || index < 0 || index >= anzahl) {
    throw new RangeError(`Es gibt kein Gerät mit der Nummer ${String(index)} (vorhanden: ${anzahl}).`);
  }
}

function abgewiesen(konfig, grund, mit = null) {
  return { ok: false, grund, mit, konfig };
}

/** @returns {number} Höchstzahl der Geräte je Haus (für Sperre und Hinweistext). */
export function geraeteMaxAnzahl() { return geraeteMax; }

/**
 * Setzt ein Gerät mit gegebener Lage an Stelle `index` ein (für Rückgängig und die Lösungsknöpfe).
 * @param {Konfiguration} konfig
 * @param {Geraet} geraet
 * @param {number} index  0 … Anzahl der Geräte (Anzahl = ans Ende)
 * @returns {{ ok: true, konfig: Konfiguration } | { ok: false, grund: 'wand' | 'aussen' | 'geraet' | 'zu-viele', mit: number | null, konfig: Konfiguration }}
 *   `mit` ist der Index des überlappten Geräts in der Liste vor dem Einsetzen
 * @throws {Error} bei unbekanntem Modell, ungültigen Werten oder Index außerhalb
 */
export function fuegeGeraetEin(konfig, geraet, index) {
  const liste = geraeteListe(konfig);
  if (!Number.isInteger(index) || index < 0 || index > liste.length) {
    throw new RangeError(`Einfügestelle ${String(index)} liegt außerhalb der Geräteliste (0 bis ${liste.length}).`);
  }
  const neu = normiereGeraet(geraet);
  if (liste.length >= geraeteMax) return abgewiesen(konfig, 'zu-viele');
  const lage = pruefeLage(konfig, null, neu);
  if (!lage.ok) return abgewiesen(konfig, lage.grund, lage.mit);
  return { ok: true, konfig: mit(konfig, { geraete: [...liste.slice(0, index), neu, ...liste.slice(index)] }) };
}

/**
 * Setzt ein Gerät dieses Modells an die erste freie Lage ans Ende der Liste.
 * @param {Konfiguration} konfig
 * @param {string} modell
 * @returns {{ ok: true, konfig: Konfiguration } | { ok: false, grund: 'kein-platz' | 'zu-viele', mit: null, konfig: Konfiguration }}
 * @throws {Error} bei unbekanntem Modell
 */
export function fuegeGeraetHinzu(konfig, modell) {
  eintrag(modell);
  const liste = geraeteListe(konfig);
  if (liste.length >= geraeteMax) return abgewiesen(konfig, 'zu-viele');
  const lage = freieLage(konfig, modell);
  if (lage === null) return abgewiesen(konfig, 'kein-platz');
  return fuegeGeraetEin(konfig, { modell, ...lage }, liste.length);
}

/** Ersetzt das Gerät an `index` durch `neu`, wenn die Lage gültig ist; sonst bleibt alles wie es war. */
function ersetzeGeraet(konfig, index, neu) {
  const liste = geraeteListe(konfig);
  const lage = pruefeLage(konfig, index, neu);
  if (!lage.ok) return abgewiesen(konfig, lage.grund, lage.mit);
  return { ok: true, konfig: mit(konfig, { geraete: liste.map((g, i) => (i === index ? neu : g)) }) };
}

/**
 * Verschiebt ein Gerät auf eine neue Lage (Dezimeter).
 * @param {Konfiguration} konfig
 * @param {number} index
 * @param {number} x_dm
 * @param {number} z_dm
 * @returns {{ ok: true, konfig: Konfiguration } | { ok: false, grund: 'wand' | 'aussen' | 'geraet', mit: number | null, konfig: Konfiguration }}
 * @throws {RangeError} bei unbekanntem Index oder nicht ganzzahliger Lage
 */
export function verschiebeGeraet(konfig, index, x_dm, z_dm) {
  pruefeGeraeteIndex(konfig, index);
  const alt = geraeteListe(konfig)[index];
  const neu = normiereGeraet({ ...alt, x_dm, z_dm });
  if (neu.x_dm === alt.x_dm && neu.z_dm === alt.z_dm) return { ok: true, konfig };
  return ersetzeGeraet(konfig, index, neu);
}

/**
 * Dreht ein Gerät um 90° im Uhrzeigersinn um seine Mitte (Drehung − 90).
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {{ ok: true, konfig: Konfiguration } | { ok: false, grund: 'wand' | 'aussen' | 'geraet', mit: number | null, konfig: Konfiguration }}
 * @throws {RangeError} bei unbekanntem Index
 */
export function dreheGeraet(konfig, index) {
  pruefeGeraeteIndex(konfig, index);
  const alt = geraeteListe(konfig)[index];
  return ersetzeGeraet(konfig, index, normiereGeraet({ ...alt, drehung: (alt.drehung + 270) % 360 }));
}

/**
 * Spiegelt nur das gewählte Gerät (Ascheseite links statt rechts); ein zugeordneter Behälter wandert nicht mit.
 * Die Grundfläche ist mittig symmetrisch, das Spiegeln gelingt deshalb immer.
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {{ ok: true, konfig: Konfiguration }}
 * @throws {RangeError} bei unbekanntem Index
 */
export function spiegleGeraet(konfig, index) {
  pruefeGeraeteIndex(konfig, index);
  const alt = geraeteListe(konfig)[index];
  return { ok: true, konfig: tauscheGeraet(konfig, index, normiereGeraet({ ...alt, gespiegelt: !alt.gespiegelt })) };
}

function tauscheGeraet(konfig, index, neu) {
  return mit(konfig, { geraete: geraeteListe(konfig).map((g, i) => (i === index ? neu : g)) });
}

/**
 * Rauchrohr-Anpassung eines Kessels (AE-44); null oder {} = automatisch. Die Lage des Kessels ändert sich nicht.
 * @returns {Konfiguration}
 * @throws {TypeError} wenn das Gerät kein Kessel ist; {RangeError} bei unbekanntem Index oder ungültigen Werten
 */
export function setzeRauchrohr(konfig, index, rauchrohr) {
  pruefeGeraeteIndex(konfig, index);
  return tauscheGeraet(konfig, index, normiereGeraet({ ...geraeteListe(konfig)[index], rauchrohr: rauchrohr ?? {} }));
}

/**
 * Nimmt ein Gerät aus dem Haus.
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {Konfiguration}
 * @throws {RangeError} bei unbekanntem Index
 */
export function entferneGeraet(konfig, index) {
  pruefeGeraeteIndex(konfig, index);
  return mit(konfig, { geraete: geraeteListe(konfig).filter((_, i) => i !== index) });
}

// ---------------------------------------------------------------- Innenausbau (A24, A25, AE-43)

/** @returns {number} Höchstzahl der Innenwände je Haus */
export function innenwaendeMaxAnzahl() { return innenwaendeMax; }

/** @returns {number} Höchstzahl der Öffnungen je Haus */
export function oeffnungenMaxAnzahl() { return oeffnungenMax; }

function pruefeListenIndex(liste, index, was) {
  if (!Number.isInteger(index) || index < 0 || index >= liste.length) {
    throw new RangeError(`Es gibt keine ${was} mit der Nummer ${String(index)} (vorhanden: ${liste.length}).`);
  }
}

/** Setzt die Innenwand ein (index null = ans Ende) oder ersetzt sie, wenn die Prüfung sie zulässt. */
function setzeInnenwand(konfig, index, wand) {
  const liste = innenwaendeListe(konfig);
  const pruefung = pruefeInnenwand(konfig, index, wand);
  if (!pruefung.ok) return abgewiesen(konfig, pruefung.grund, pruefung.mit);
  return { ok: true, konfig: mit(konfig, { innenwaende: index === null ? [...liste, wand] : liste.map((w, i) => (i === index ? wand : w)) }) };
}

/**
 * @param {Konfiguration} konfig
 * @param {Innenwand} wand  wird normiert
 * @returns {AusbauErgebnis}
 * @throws {TypeError | RangeError} bei keinem Objekt, nicht ganzzahligen Werten, schräger Wand oder Länge 0
 */
export function fuegeInnenwandHinzu(konfig, wand) {
  const neu = normiereInnenwand(wand);
  if (innenwaendeListe(konfig).length >= innenwaendeMax) return abgewiesen(konfig, 'zu-viele');
  return setzeInnenwand(konfig, null, neu);
}

/**
 * Verschiebt eine Innenwand an den Anfang (x1, z1); Länge und Richtung bleiben, ihre Öffnungen wandern mit.
 * @returns {AusbauErgebnis}
 * @throws {RangeError} bei unbekanntem Index oder nicht ganzzahliger Lage
 */
export function verschiebeInnenwand(konfig, index, x1_dm, z1_dm) {
  const liste = innenwaendeListe(konfig);
  pruefeListenIndex(liste, index, 'Innenwand');
  const alt = liste[index];
  if (alt.x1_dm === x1_dm && alt.z1_dm === z1_dm) return { ok: true, konfig };
  return setzeInnenwand(konfig, index, normiereInnenwand({ x1_dm, z1_dm, x2_dm: x1_dm + alt.x2_dm - alt.x1_dm, z2_dm: z1_dm + alt.z2_dm - alt.z1_dm }));
}

/**
 * Ändert die Länge einer Innenwand; der Anfang (x1, z1) bleibt, sie wächst in +x bzw. +z.
 * @returns {AusbauErgebnis}
 * @throws {RangeError} bei unbekanntem Index oder wenn laenge_dm keine ganze Zahl ab 1 ist
 */
export function aendereInnenwandLaenge(konfig, index, laenge_dm) {
  const liste = innenwaendeListe(konfig);
  pruefeListenIndex(liste, index, 'Innenwand');
  if (!Number.isInteger(laenge_dm) || laenge_dm < 1) {
    throw new RangeError(`Die Länge muss eine ganze Zahl ab 1 dm sein (erhalten: ${String(laenge_dm)}).`);
  }
  const alt = liste[index];
  const inX = alt.z1_dm === alt.z2_dm;
  const neu = normiereInnenwand({ ...alt, x2_dm: inX ? alt.x1_dm + laenge_dm : alt.x2_dm, z2_dm: inX ? alt.z2_dm : alt.z1_dm + laenge_dm });
  if (neu.x2_dm === alt.x2_dm && neu.z2_dm === alt.z2_dm) return { ok: true, konfig };
  return setzeInnenwand(konfig, index, neu);
}

/** Wand bündig einpassen oder drehen (innenausbau.js); abgewiesen → unveränderte Eingabe, auch bei verschobenen Öffnungen. */
function passeInnenwandEin(konfig, index, drehen) {
  pruefeListenIndex(innenwaendeListe(konfig), index, 'Innenwand');
  const { wand, oeffnungen } = eingepassteInnenwand(konfig, index, drehen);
  if (wand === innenwaendeListe(konfig)[index]) return { ok: true, konfig };
  const ergebnis = setzeInnenwand(mit(konfig, { oeffnungen }), index, wand);
  return ergebnis.ok ? ergebnis : abgewiesen(konfig, ergebnis.grund, ergebnis.mit);
}

/** Innenwand an beiden Enden bis an die nächste Wandfläche. @returns {AusbauErgebnis} @throws {RangeError} bei unbekanntem Index */
export function wandBisWand(konfig, index) { return passeInnenwandEin(konfig, index, false); }
/** Innenwand 90° um ihre Mitte drehen, Länge bleibt. @returns {AusbauErgebnis} @throws {RangeError} bei unbekanntem Index */
export function dreheInnenwand(konfig, index) { return passeInnenwandEin(konfig, index, true); }

/**
 * Entfernt eine Innenwand; ihre Öffnungen entfallen, Öffnungen in höher nummerierten Innenwänden rücken nach.
 * @returns {Konfiguration}
 * @throws {RangeError} bei unbekanntem Index
 */
export function entferneInnenwand(konfig, index) {
  const liste = innenwaendeListe(konfig);
  pruefeListenIndex(liste, index, 'Innenwand');
  const neueNummer = new Map(liste.map((_, i) => [`innen-${i}`, `innen-${i < index ? i : i - 1}`]));
  neueNummer.delete(`innen-${index}`);
  return mit(konfig, { innenwaende: liste.filter((_, i) => i !== index), oeffnungen: oeffnungenUmnummeriert(oeffnungenListe(konfig), neueNummer) });
}

/** Setzt die Öffnung ein (index null = ans Ende) oder ersetzt sie, wenn die Prüfung sie zulässt. */
function setzeOeffnung(konfig, index, oeffnung) {
  const liste = oeffnungenListe(konfig);
  const pruefung = pruefeOeffnung(konfig, index, oeffnung);
  if (!pruefung.ok) return abgewiesen(konfig, pruefung.grund, pruefung.mit);
  return { ok: true, konfig: mit(konfig, { oeffnungen: index === null ? [...liste, oeffnung] : liste.map((o, i) => (i === index ? oeffnung : o)) }) };
}

/**
 * @param {Konfiguration} konfig
 * @param {Oeffnung} oeffnung
 * @returns {AusbauErgebnis}
 * @throws {Error} bei unbekanntem Modell; {RangeError} bei ungültigem pos_dm; {TypeError} ohne Objekt
 */
export function fuegeOeffnungHinzu(konfig, oeffnung) {
  const neu = normiereOeffnung(oeffnung);
  if (oeffnungenListe(konfig).length >= oeffnungenMax) return abgewiesen(konfig, 'zu-viele');
  return setzeOeffnung(konfig, null, neu);
}

/**
 * Verschiebt eine Öffnung entlang ihrer Wand.
 * @returns {AusbauErgebnis}
 * @throws {RangeError} bei unbekanntem Index oder ungültigem pos_dm
 */
export function verschiebeOeffnung(konfig, index, pos_dm) {
  const liste = oeffnungenListe(konfig);
  pruefeListenIndex(liste, index, 'Öffnung');
  const neu = normiereOeffnung({ ...liste[index], pos_dm });
  return neu.pos_dm === liste[index].pos_dm ? { ok: true, konfig } : setzeOeffnung(konfig, index, neu);
}

/**
 * @returns {Konfiguration}
 * @throws {RangeError} bei unbekanntem Index
 */
export function entferneOeffnung(konfig, index) {
  const liste = oeffnungenListe(konfig);
  pruefeListenIndex(liste, index, 'Öffnung');
  return mit(konfig, { oeffnungen: liste.filter((_, i) => i !== index) });
}
