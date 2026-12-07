// Prüfungen und Lage für Innenwände und Öffnungen (docs/ARCHITEKTUR.md §6.3, AE-43).
// Reine Rechnung; importiert konfiguration.js nicht (die Mutatoren dort rufen diese Prüfungen auf).
// Bewusst ungeprüft (AE-43): Innenwände untereinander, Innenwand oder Gerät vor einer Öffnung.
import { wandLaenge_m, wandDicke_m, zuluftUnterkante_m, abluftAbstandDecke_m } from '../masse.js';
import { oeffnungEintrag, oeffnungsModelle } from '../katalog/katalog.js';
import { innenflaeche, geraetGrundflaeche, geraeteListe, lichteHoehe_m } from './aufstellung.js';
import {
  innenwaendeListe, oeffnungenListe, innenwandRechteck, innenwandLaenge_m, rechteckeUeberlappen,
} from './ausbau-daten.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./ausbau-daten.js').Innenwand} Innenwand */
/** @typedef {import('./ausbau-daten.js').Oeffnung} Oeffnung */
/** @typedef {{ ok: true } | { ok: false, grund: string, mit: number | null }} Pruefung */

/** Rechenreserve für Vergleiche von Metern, die aus Dezimetern und Millimetern entstehen. */
const RUNDUNG_M = 1e-6;
const INNEN_ID = /^innen-(0|[1-9]\d*)$/;
const OK = Object.freeze({ ok: true });

function abgelehnt(grund, mit = null) {
  return Object.freeze({ ok: false, grund, mit });
}

function liegtIn(aussen, innen) {
  return innen.minX_m >= aussen.minX_m - RUNDUNG_M && innen.maxX_m <= aussen.maxX_m + RUNDUNG_M
    && innen.minZ_m >= aussen.minZ_m - RUNDUNG_M && innen.maxZ_m <= aussen.maxZ_m + RUNDUNG_M;
}

function halbePlatte(konfig) {
  return { halbX_m: (konfig.rasterX * wandLaenge_m) / 2, halbZ_m: (konfig.rasterZ * wandLaenge_m) / 2 };
}

/**
 * Darf die (normierte) Innenwand so stehen?
 * @param {Konfiguration} konfig
 * @param {number | null} index  Wand, die ersetzt wird; null = neue Wand
 * @param {Innenwand} wand
 * @returns {Pruefung}  'aussen' | 'geraet' (mit Geräte-Index) | 'oeffnung' (mit Öffnungs-Index)
 */
export function pruefeInnenwand(konfig, index, wand) {
  const { halbX_m, halbZ_m } = halbePlatte(konfig);
  const koerper = innenwandRechteck(wand);
  const mitteX_m = (wand.x1_dm + wand.x2_dm) / 20;
  const mitteZ_m = (wand.z1_dm + wand.z2_dm) / 20;
  const mitte = { minX_m: mitteX_m, maxX_m: mitteX_m, minZ_m: mitteZ_m, maxZ_m: mitteZ_m };
  const platte = { minX_m: -halbX_m, maxX_m: halbX_m, minZ_m: -halbZ_m, maxZ_m: halbZ_m };
  if (!liegtIn(platte, koerper) || !liegtIn(innenflaeche(konfig), mitte)) return abgelehnt('aussen');
  const geraete = geraeteListe(konfig);
  for (let j = 0; j < geraete.length; j += 1) {
    if (rechteckeUeberlappen(koerper, geraetGrundflaeche(geraete[j]))) return abgelehnt('geraet', j);
  }
  if (index !== null) {
    const probe = { ...konfig, innenwaende: innenwaendeListe(konfig).map((w, i) => (i === index ? wand : w)) };
    const oeffnungen = oeffnungenListe(konfig);
    for (let j = 0; j < oeffnungen.length; j += 1) {
      if (oeffnungen[j].wand === `innen-${index}` && !pruefeOeffnung(probe, j, oeffnungen[j]).ok) return abgelehnt('oeffnung', j);
    }
  }
  return OK;
}

function pruefeGanzzahl(wert, name) {
  if (!Number.isInteger(wert)) throw new RangeError(`${name} muss eine ganze Zahl (Dezimeter) sein (erhalten: ${String(wert)}).`);
}

/**
 * Prüft eine Innenwand aus fremder Hand und bringt sie in die Normform x1 ≤ x2, z1 ≤ z2.
 * @param {unknown} wand
 * @returns {Innenwand}  eingefroren
 * @throws {TypeError} ohne Objekt; {RangeError} bei nicht ganzzahligen Werten, schräger Wand oder Länge 0
 */
export function normiereInnenwand(wand) {
  if (wand === null || typeof wand !== 'object') throw new TypeError('Eine Innenwand muss ein Objekt sein.');
  for (const name of ['x1_dm', 'z1_dm', 'x2_dm', 'z2_dm']) pruefeGanzzahl(wand[name], name);
  const x1_dm = Math.min(wand.x1_dm, wand.x2_dm) + 0;
  const x2_dm = Math.max(wand.x1_dm, wand.x2_dm) + 0;
  const z1_dm = Math.min(wand.z1_dm, wand.z2_dm) + 0;
  const z2_dm = Math.max(wand.z1_dm, wand.z2_dm) + 0;
  if ((x1_dm === x2_dm) === (z1_dm === z2_dm)) {
    throw new RangeError('Eine Innenwand läuft genau in x- oder z-Richtung und ist länger als 0.');
  }
  return Object.freeze({ x1_dm, z1_dm, x2_dm, z2_dm });
}

/**
 * Prüft eine Öffnung aus fremder Hand; ob die Wand steht, prüft erst pruefeOeffnung (→ 'keine-wand').
 * @param {unknown} oeffnung
 * @returns {Oeffnung}  eingefroren
 * @throws {TypeError} ohne Objekt; {Error} bei unbekanntem Modell; {RangeError} wenn pos_dm keine ganze Zahl ab 0 ist
 */
export function normiereOeffnung(oeffnung) {
  if (oeffnung === null || typeof oeffnung !== 'object') throw new TypeError('Eine Öffnung muss ein Objekt sein.');
  oeffnungEintrag(oeffnung.modell); // wirft bei unbekanntem Modell
  if (!Number.isInteger(oeffnung.pos_dm) || oeffnung.pos_dm < 0) {
    throw new RangeError(`pos_dm muss eine ganze Zahl ab 0 (Dezimeter) sein (erhalten: ${String(oeffnung.pos_dm)}).`);
  }
  return Object.freeze({ modell: oeffnung.modell, wand: oeffnung.wand, pos_dm: oeffnung.pos_dm + 0 });
}

/** Nutzbarer Bereich der Wand für Öffnungsmitten (in Metern ab Wandanfang); null, wenn es die Wand nicht gibt. */
function wandBereich(konfig, wand) {
  if (typeof wand !== 'string') return null;
  const treffer = INNEN_ID.exec(wand);
  if (treffer !== null) {
    const innen = innenwaendeListe(konfig)[Number(treffer[1])];
    return innen === undefined ? null : { von_m: 0, bis_m: innenwandLaenge_m(innen) };
  }
  // In der Außenwand bleibt an beiden Enden die Wanddicke frei (dort steht die Eckausbildung).
  return konfig.waende.includes(wand) ? { von_m: wandDicke_m, bis_m: wandLaenge_m - wandDicke_m } : null;
}

/**
 * Darf die Öffnung so sitzen? Das Modell ist schon geprüft (oeffnungEintrag).
 * @param {Konfiguration} konfig
 * @param {number | null} index  Öffnung, die ersetzt wird; null = neue Öffnung
 * @param {Oeffnung} oeffnung
 * @returns {Pruefung}  'keine-wand' | 'aussen' | 'oeffnung' (mit Öffnungs-Index)
 */
export function pruefeOeffnung(konfig, index, oeffnung) {
  const bereich = wandBereich(konfig, oeffnung.wand);
  if (bereich === null) return abgelehnt('keine-wand');
  const halb_m = oeffnungEintrag(oeffnung.modell).breite_mm.wert / 2000;
  const mitte_m = oeffnung.pos_dm / 10;
  if (mitte_m - halb_m < bereich.von_m - RUNDUNG_M || mitte_m + halb_m > bereich.bis_m + RUNDUNG_M) return abgelehnt('aussen');
  const andere = oeffnungenListe(konfig);
  for (let j = 0; j < andere.length; j += 1) {
    if (j === index || andere[j].wand !== oeffnung.wand) continue;
    const halbAndere_m = oeffnungEintrag(andere[j].modell).breite_mm.wert / 2000;
    if (Math.abs(andere[j].pos_dm / 10 - mitte_m) < halb_m + halbAndere_m - RUNDUNG_M) return abgelehnt('oeffnung', j);
  }
  return OK;
}

/**
 * Öffnungen nach dem Umnummerieren der Innenwände: Öffnungen in Außenwänden bleiben, Öffnungen in Innenwänden
 * bekommen die neue Nummer aus `neueNummer` ('innen-<alt>' → 'innen-<neu>') und entfallen, wenn ihre Wand fehlt.
 * @param {ReadonlyArray<Oeffnung>} oeffnungen
 * @param {Map<string, string>} neueNummer
 * @returns {Oeffnung[]}
 */
export function oeffnungenUmnummeriert(oeffnungen, neueNummer) {
  const ergebnis = [];
  for (const o of oeffnungen) {
    if (!INNEN_ID.test(o.wand)) ergebnis.push(o);
    else if (neueNummer.has(o.wand)) ergebnis.push(neueNummer.get(o.wand) === o.wand ? o : Object.freeze({ ...o, wand: neueNummer.get(o.wand) }));
  }
  return ergebnis;
}

/** Wandanfang und Richtung einer Außenwand auf ihrer Mittellinie (Wandkörper liegt innen an der Plattenkante). */
function aussenwandStart(konfig, kantenId) {
  const [seite, nummer] = kantenId.split('-');
  const { halbX_m, halbZ_m } = halbePlatte(konfig);
  const versatz_m = Number(nummer) * wandLaenge_m;
  const mitteDicke_m = wandDicke_m / 2;
  if (seite === 'hinten' || seite === 'vorne') {
    const z_m = seite === 'hinten' ? -halbZ_m + mitteDicke_m : halbZ_m - mitteDicke_m;
    return { x_m: -halbX_m + versatz_m, z_m, achse: 'x' };
  }
  const x_m = seite === 'links' ? -halbX_m + mitteDicke_m : halbX_m - mitteDicke_m;
  return { x_m, z_m: -halbZ_m + versatz_m, achse: 'z' };
}

/**
 * Lage einer Öffnung für 3D, Grundriss und Hinweise.
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {{ typ: string, bezeichnung: string, x_m: number, z_m: number, achse: 'x' | 'z', breite_m: number, hoehe_m: number, unterkante_m: number, innen: boolean }}
 * @throws {RangeError} bei unbekanntem Index
 */
export function oeffnungLage(konfig, index) {
  const liste = oeffnungenListe(konfig);
  if (!Number.isInteger(index) || index < 0 || index >= liste.length) {
    throw new RangeError(`Es gibt keine Öffnung mit der Nummer ${String(index)} (vorhanden: ${liste.length}).`);
  }
  const o = liste[index];
  const e = oeffnungEintrag(o.modell);
  const treffer = INNEN_ID.exec(o.wand);
  let start;
  if (treffer !== null) {
    const w = innenwaendeListe(konfig)[Number(treffer[1])];
    start = { x_m: w.x1_dm / 10, z_m: w.z1_dm / 10, achse: w.z1_dm === w.z2_dm ? 'x' : 'z' };
  } else {
    start = aussenwandStart(konfig, o.wand);
  }
  const pos_m = o.pos_dm / 10;
  const hoehe_m = e.hoehe_mm.wert / 1000;
  let unterkante_m = 0;
  if (e.typ === 'zuluft') unterkante_m = zuluftUnterkante_m;
  if (e.typ === 'abluft') unterkante_m = lichteHoehe_m(konfig) - abluftAbstandDecke_m - hoehe_m;
  return Object.freeze({
    typ: e.typ,
    bezeichnung: e.bezeichnung,
    x_m: start.x_m + (start.achse === 'x' ? pos_m : 0),
    z_m: start.z_m + (start.achse === 'z' ? pos_m : 0),
    achse: start.achse,
    breite_m: e.breite_mm.wert / 1000,
    hoehe_m,
    unterkante_m,
    innen: treffer !== null,
  });
}

/** Einmal gebaut: Der Katalog ändert sich zur Laufzeit nicht. */
let ANGEBOT = null;

/**
 * Öffnungsmodelle für die Auswahl in der Oberfläche (AE-17: die Oberfläche liest den Katalog nur über die Logik).
 * @returns {ReadonlyArray<{ modell: string, typ: string, bezeichnung: string, breite_m: number, hoehe_m: number }>}
 *   eingefroren, in der Reihenfolge des Katalogs
 */
export function oeffnungsAngebot() {
  if (ANGEBOT === null) {
    ANGEBOT = Object.freeze(oeffnungsModelle().map((modell) => {
      const e = oeffnungEintrag(modell);
      return Object.freeze({
        modell, typ: e.typ, bezeichnung: e.bezeichnung, breite_m: e.breite_mm.wert / 1000, hoehe_m: e.hoehe_mm.wert / 1000,
      });
    }));
  }
  return ANGEBOT;
}
