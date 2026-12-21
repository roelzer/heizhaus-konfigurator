// Stückliste, Schriftfeld-Zeilen und Schriftfeld-Kopf (docs/ARCHITEKTUR.md §6, AE-5).
// Einzige Quelle für Standardtitel und Fußzeile; Bildschirm, PNG und PDF lesen von hier.
import {
  wandLaenge_m, wandHoehe_m, wandDicke_m, plattenDicke_m, dachDicke_m, dachGefaelle, kehlGefaelle
} from '../masse.js';
import {
  anzahlWaende, kantenAbschnitte, wandLagen, geraeteListe, innenwaendeListe, oeffnungenListe,
} from './konfiguration.js';
import { eintrag, oeffnungEintrag } from '../katalog/katalog.js';
import { innenwandLaenge_m } from './ausbau-daten.js';
import { rauchrohre } from './rauchrohr.js';
import { lichteHoehe_m } from './aufstellung.js';
import { dachAufbau } from './dach.js';
import { pvBelegung } from './pv.js';
import {
  SCHMAL, formatiereZahl, formatiereMassPaarZahl, formatiereKennung, wandMassText, formatiereMassMm,
} from './format.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/**
 * @typedef {Object} Stueckliste  (eingefroren)
 * @property {number} rasterX
 * @property {number} rasterZ
 * @property {number} plattenLaenge_m
 * @property {number} plattenBreite_m
 * @property {number} plattenDicke_m
 * @property {number} anzahlWaende  gesetzte Wände (Abschnitte mit Wand)
 * @property {1 | 2} lagen
 * @property {number} anzahlWandmodule  Wände × Lagen
 * @property {number} anzahlAbschnitte
 * @property {number} grundflaeche_m2
 * @property {number | null} dachflaeche_m2  nur mit Dach
 * @property {number | null} gefaelleVolumen_m3  Volumen der Gefälleschicht, nur mit Dach
 * @property {number | null} umbauterRaum_m3  nur mit Dach, einschließlich Gefälleschicht (DIN 277, Entscheidung C2)
 * @property {number | null} innenraum_m3  nur mit Dach, mit lichter Höhe (Entscheidung B2)
 * @property {boolean} dach
 * @property {{ anzahl: number, leistung_kWp: number, art: string, neigung_grad: number } | null} pv  PV-Module, null ohne
 */
/** @typedef {{ schluessel: string, bezeichnung: string, zahl: string, einheit: string, wert: string }} Zeile */
/** @typedef {{ projekt: string, datum: string, kennung: string, fusszeile: string }} Kopf */

const STANDARDTITEL = 'Heizhaus – Konfiguration';
const STRICH = '–';
/** Puffer-Richtwert (F8). */
const LITER_JE_KW = 20;

/**
 * Volumen der Gefälleschicht über der Tragschicht (AE-33): je Teilfläche das Integral von
 * kehlGefaelle · |entlang − Gully| + dachGefaelle · |quer − Traufe| über das Rechteck.
 */
function gefaelleVolumen(aufbau) {
  let summe_m3 = 0;
  for (const t of aufbau.teilflaechen) {
    const x1 = t.ablaufX_m - t.minX_m;
    const x2 = t.maxX_m - t.ablaufX_m;
    const z1 = t.ablaufZ_m - t.minZ_m;
    const z2 = t.maxZ_m - t.ablaufZ_m;
    const [gx, gz] = t.achse === 'z' ? [kehlGefaelle, dachGefaelle] : [dachGefaelle, kehlGefaelle];
    summe_m3 += gx * ((x1 * x1 + x2 * x2) / 2) * (z1 + z2) + gz * ((z1 * z1 + z2 * z2) / 2) * (x1 + x2);
  }
  return summe_m3;
}

function pvKurz(konfig) {
  const pv = pvBelegung(konfig);
  return pv === null ? null : Object.freeze({ anzahl: pv.anzahl, leistung_kWp: pv.leistung_kWp, art: pv.art, neigung_grad: pv.neigung_grad });
}

/** „ja“, mit PV „ja + PV 7,04 kWp“ (Modulzahl steht in der PV-Auswahl, die Zeile muss ins Schriftfeld passen). */
function flachdachText(s) {
  if (!s.dach) return 'nein';
  if (s.pv === null || s.pv === undefined) return 'ja';
  return `ja + PV ${formatiereZahl(s.pv.leistung_kWp, 2)}${SCHMAL}kWp`;
}

/**
 * Mengen und Maße der Konfiguration (AE-5, AE-20). Ohne Dach sind Dachfläche, Gefälle und beide Raumwerte null,
 * weil ohne Dach kein geschlossener Raum existiert.
 * @param {Konfiguration} konfig
 * @returns {Stueckliste}
 */
export function berechneStueckliste(konfig) {
  const plattenLaenge_m = konfig.rasterX * wandLaenge_m;
  const plattenBreite_m = konfig.rasterZ * wandLaenge_m;
  const grundflaeche_m2 = plattenLaenge_m * plattenBreite_m;
  const innenLaenge_m = plattenLaenge_m - 2 * wandDicke_m;
  const innenBreite_m = plattenBreite_m - 2 * wandDicke_m;
  const lagen = wandLagen(konfig);
  const gefaelle_m3 = konfig.dach ? gefaelleVolumen(dachAufbau(konfig)) : null;
  return Object.freeze({
    rasterX: konfig.rasterX,
    rasterZ: konfig.rasterZ,
    plattenLaenge_m,
    plattenBreite_m,
    plattenDicke_m,
    anzahlWaende: anzahlWaende(konfig),
    lagen,
    anzahlWandmodule: anzahlWaende(konfig) * lagen,
    anzahlAbschnitte: kantenAbschnitte(konfig).length,
    grundflaeche_m2,
    dachflaeche_m2: konfig.dach ? grundflaeche_m2 : null,
    gefaelleVolumen_m3: gefaelle_m3,
    umbauterRaum_m3: konfig.dach ? grundflaeche_m2 * (plattenDicke_m + lagen * wandHoehe_m + dachDicke_m) + gefaelle_m3 : null,
    innenraum_m3: konfig.dach ? innenLaenge_m * innenBreite_m * lichteHoehe_m(konfig) : null,
    dach: konfig.dach,
    pv: pvKurz(konfig),
  });
}

function zeile(schluessel, bezeichnung, zahl, einheit) {
  const wert = einheit === '' ? zahl : `${zahl}${SCHMAL}${einheit}`;
  return Object.freeze({ schluessel, bezeichnung, zahl, einheit, wert });
}

/** Zeile mit Zahl und Einheit oder „–“ ohne Einheit, wenn der Wert fehlt (kein Dach). */
function zeileOderStrich(schluessel, bezeichnung, wert, einheit) {
  return wert === null
    ? zeile(schluessel, bezeichnung, STRICH, '')
    : zeile(schluessel, bezeichnung, formatiereZahl(wert, 2), einheit);
}

/** „6 / 6“, bei zwei Lagen „12 / 12 (2 Lagen)“: gezählt werden Wandmodule (Wand × Lage). */
function waendeText(s) {
  const text = `${s.anzahlWandmodule} / ${s.anzahlAbschnitte * s.lagen}`;
  return s.lagen > 1 ? `${text} (${s.lagen} Lagen)` : text;
}

/**
 * Die 7 Schriftfeld-Zeilen in fester Reihenfolge.
 * @param {Stueckliste} stueckliste
 * @returns {ReadonlyArray<Zeile>}
 */
export function stuecklistenZeilen(stueckliste) {
  const s = stueckliste;
  return Object.freeze([
    zeile('plattenmass', 'Plattenmaß', formatiereMassPaarZahl(s.plattenLaenge_m, s.plattenBreite_m), 'm'),
    zeile('waende', 'Wände', waendeText(s), ''),
    zeile('grundflaeche', 'Grundfläche', formatiereZahl(s.grundflaeche_m2, 2), 'm²'),
    zeileOderStrich('dachflaeche', 'Dachfläche', s.dachflaeche_m2, 'm²'),
    zeileOderStrich('umbauterRaum', 'Umbauter Raum (brutto)', s.umbauterRaum_m3, 'm³'),
    zeileOderStrich('innenraum', 'Innenraum (lichte Maße)', s.innenraum_m3, 'm³'),
    zeile('flachdach', 'Flachdach', flachdachText(s), ''),
  ]);
}

/**
 * Zusatzzeile „Wandlagen“ (A22); gehört bewusst nicht zu den 7 Zeilen von stuecklistenZeilen.
 * @param {Stueckliste} stueckliste
 * @returns {Zeile}
 */
export function wandlagenZeile(stueckliste) {
  return zeile('wandlagen', 'Wandlagen', String(stueckliste.lagen), '');
}

/**
 * Gerätezeilen für Stückliste, Schriftfeld und Export; Maße sind das Einbringmaß (AE-30), ohne Gewicht (AE-28).
 * @param {Konfiguration} konfig
 * @returns {Array<{ index: number, bezeichnung: string, kennwert: string, masse: string, geschaetzt: boolean }>}
 */
export function geraeteZeilen(konfig) {
  return geraeteListe(konfig).map((g, index) => {
    const e = eintrag(g.modell);
    let kennwert;
    if (e.typ === 'kessel') {
      kennwert = `${e.leistung_kw.wert}${SCHMAL}kW`;
    } else if (e.typ === 'aschebehaelter' || e.typ === 'puffer') {
      kennwert = `${e.volumen_l.wert}${SCHMAL}l`;
    } else if (e.typ === 'multizyklon') {
      const { wert: von } = e.fuerLeistungVon_kw;
      const { wert: bis } = e.fuerLeistungBis_kw;
      kennwert = von === bis ? `für ${von}${SCHMAL}kW` : `für ${von}–${bis}${SCHMAL}kW`;
    } else {
      // Verteiler, Schubboden & Co. haben keinen kennzeichnenden Wert; Bezeichnung und Maße reichen.
      kennwert = '';
    }
    return Object.freeze({
      index,
      bezeichnung: e.bezeichnung,
      kennwert,
      masse: formatiereMassMm(e.breite_mm.wert, e.laenge_mm.wert, e.hoehe_mm.wert),
      geschaetzt: [e.breite_mm, e.laenge_mm, e.hoehe_mm].some((feld) => feld.geschaetzt),
    });
  });
}

/** Länge für Ausbauzeilen: 2 Nachkommastellen (Entscheidung 2026-12-07, „4,00 m“). */
function ausbauLaenge(wert_m) {
  return `${formatiereZahl(wert_m, 2)}${SCHMAL}m`;
}

const OEFFNUNGS_GRUPPEN = [
  { schluessel: 'tore', text: 'Tore', typen: ['rolltor', 'sektionaltor'] },
  { schluessel: 'tueren', text: 'Türen', typen: ['tuer'] },
  { schluessel: 'lueftung', text: 'Lüftungsöffnungen', typen: ['zuluft', 'abluft'] },
];

/**
 * Zeilen zum Innenausbau für Schriftfeld und Export (DESIGN §22.6); Zeilen ohne Inhalt fehlen.
 * Reihenfolge: Innenwände, Tore, Türen, Lüftung, dann je Kessel Rauchrohr und Kamin.
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<{ schluessel: string, text: string }>}
 */
export function ausbauZeilen(konfig) {
  const zeilen = [];
  const waende = innenwaendeListe(konfig);
  if (waende.length > 0) {
    const summe_m = waende.reduce((summe, w) => summe + innenwandLaenge_m(w), 0);
    zeilen.push({ schluessel: 'innenwaende', text: `Innenwände ${ausbauLaenge(summe_m)}` });
  }
  const typen = oeffnungenListe(konfig).map((o) => oeffnungEintrag(o.modell).typ);
  for (const gruppe of OEFFNUNGS_GRUPPEN) {
    const anzahl = typen.filter((t) => gruppe.typen.includes(t)).length;
    if (anzahl > 0) zeilen.push({ schluessel: gruppe.schluessel, text: `${gruppe.text} ${anzahl}` });
  }
  for (const r of rauchrohre(konfig)) {
    const durchmesser = `Ø ${r.durchmesser_mm}${SCHMAL}mm`;
    if (r.rohr !== null) {
      const boegen = `${r.rohr.boegen} ${r.rohr.boegen === 1 ? 'Bogen' : 'Bögen'}`;
      zeilen.push({ schluessel: `rauchrohr-${r.kessel}`, text: `Rauchrohr ${durchmesser} ${ausbauLaenge(r.rohr.laenge_m)} · ${boegen}` });
    }
    zeilen.push({ schluessel: `kamin-${r.kessel}`, text: `Kamin ${durchmesser} ${ausbauLaenge(r.kamin.laenge_m)}` });
  }
  return Object.freeze(zeilen.map((z) => Object.freeze(z)));
}

/**
 * Puffer-Empfehlung in Litern: 20 l je kW der Kessel (F8, nur ein Hinweis).
 * @param {Konfiguration} konfig
 * @returns {number | null}  null ohne Kessel
 */
export function pufferEmpfehlung_l(konfig) {
  const kessel = geraeteListe(konfig).map((g) => eintrag(g.modell)).filter((e) => e.typ === 'kessel');
  if (kessel.length === 0) return null;
  return kessel.reduce((summe, e) => summe + e.leistung_kw.wert, 0) * LITER_JE_KW;
}

function zweistellig(zahl) {
  return String(zahl).padStart(2, '0');
}

/**
 * Kopf des Schriftfelds. Der Projektname bleibt reiner Text (Darstellung nur als Text, nie als HTML).
 * @param {Konfiguration} konfig
 * @param {Date} datum  Ortszeit
 * @param {string} [projektname='']
 * @returns {Kopf}
 * @throws {RangeError} bei ungültigem Datum
 */
export function schriftfeldKopf(konfig, datum, projektname = '') {
  if (!(datum instanceof Date) || Number.isNaN(datum.getTime())) {
    throw new RangeError('Schriftfeld braucht ein gültiges Datum.');
  }
  const projekt = projektname.trim();
  return Object.freeze({
    projekt: projekt === '' ? STANDARDTITEL : projekt,
    datum: `${zweistellig(datum.getDate())}.${zweistellig(datum.getMonth() + 1)}.${datum.getFullYear()}`,
    kennung: formatiereKennung(konfig.rasterX, konfig.rasterZ),
    fusszeile: `Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand ${wandMassText()}`,
  });
}
