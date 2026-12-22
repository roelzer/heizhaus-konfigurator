// Rauchrohr und Kamin als reine Rechnung (A26, F9–F12; docs/ARCHITEKTUR.md §6.3, AE-44).
// 3D, Grundriss und Stückliste lesen die Führung nur hier, damit die Geometrie nicht doppelt entsteht.
// Vereinfachungen laut AE-44: keine Steigung, nur 90°-Bögen, Kamin fest auf Sollhöhe (Schornsteinfeger klärt).
import {
  kaminUeberFirst_m, kaminUeberFirstGross_m, kaminGrossAb_kW, fiktiverFirstNeigung_grad,
} from '../masse.js';
import { eintrag } from '../katalog/katalog.js';
import {
  geraeteListe, geraetGrundflaeche, innenflaeche, zuordnung, lokalZuWelt, weltZuLokal, geraetMasse_mm,
} from './aufstellung.js';
import { dachAufbau } from './dach.js';
import { innenwaendeListe, innenwandRechteck, rechteckeUeberlappen } from './ausbau-daten.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./konfiguration.js').Geraet} Geraet */
/** @typedef {import('./ausbau-daten.js').Rechteck} Rechteck */
/** @typedef {{ hoehe_dm?: number, kamin?: { lx_dm: number, lz_dm: number } }} Rauchrohr */
/**
 * @typedef {Object} RauchrohrFuehrung
 * @property {number} kessel  Index des Kessels in der Geräteliste
 * @property {number} durchmesser_mm  = abgasrohr_mm
 * @property {number} achse_m  Anschlusshöhe am Kessel (F9)
 * @property {number} hoehe_m  Höhe der waagerechten Strecke (= Achse, wenn nicht angepasst)
 * @property {boolean} automatisch  keine Anpassung gesetzt
 * @property {'multizyklon' | 'kamin'} ziel
 * @property {number | null} multizyklon  Index des zugeordneten Multizyklons
 * @property {null | { punkte: ReadonlyArray<{ x_m: number, y_m: number, z_m: number }>, laenge_m: number, boegen: number }} rohr
 * @property {{ x_m: number, z_m: number, fuss_m: number, muendung_m: number, laenge_m: number }} kamin
 * @property {ReadonlyArray<{ mit: 'geraet' | 'innenwand' | 'aussenwand', index: number | null }>} stoesse
 */

/** Größte eigene Rohrhöhe in dm (6 m, über jeder Hallenhöhe des Rasters) und größter Kamin-Abstand in dm. */
const HOEHE_MAX_DM = 60;
const KAMIN_MAX_DM = 999;
const RUNDUNG_M = 1e-9;
const mm = (feld) => feld.wert / 1000;

/** Lage einer Dachfläche auf der Fallachse, Traufe und First eingeschlossen. */
function fallstrecke(t) {
  return t.achse === 'z' ? [t.minZ_m, t.maxZ_m] : [t.minX_m, t.maxX_m];
}

/**
 * Höhe des fiktiven Firsts (F12, 1. BImSchV § 19 Abs. 1 Satz 3; LAI-Auslegungsfragen Stand 13.03.2026, Fragen 30/31):
 * 20°-Dach ab der Traufe (Tropfkante des Dachs) bis senkrecht über den gebauten First. Pultdach also über die ganze
 * Dachtiefe, Satteldach über die halbe. Gilt auch ohne aufgesetztes Dach, damit der Kamin beim Aufsetzen nicht springt.
 * @param {Konfiguration} konfig
 * @returns {number}  Meter über Plattenoberkante
 */
export function firstHoehe_m(konfig) {
  const aufbau = dachAufbau({ ...konfig, dach: true });
  const [von_m, bis_m] = fallstrecke(aufbau.teilflaechen[0]);
  const neigung = Math.tan((fiktiverFirstNeigung_grad * Math.PI) / 180);
  return aufbau.rinnen[0].y_m + (bis_m - von_m) * neigung;
}

/**
 * Kamin-Mündung über Plattenoberkante: 0,40 m über dem fiktiven First (F12, 1. BImSchV § 19), bei Kesseln über 400 kW
 * Nennwärmeleistung 1,0 m (VDI 3781 Blatt 4, LAI-Auslegungsfragen Stand 13.03.2026, Frage 31).
 * @param {Konfiguration} konfig
 * @param {number} [leistung_kw]  Nennwärmeleistung des Kessels; ohne Angabe die gesetzliche Mindesthöhe
 * @returns {number}
 */
export function kaminMuendung_m(konfig, leistung_kw = 0) {
  return firstHoehe_m(konfig) + (leistung_kw > kaminGrossAb_kW ? kaminUeberFirstGross_m : kaminUeberFirst_m);
}

/**
 * Lage eines Kamins zum First (F12, 1. BImSchV § 19 Abs. 1 Satz 2). Firstnah heißt: waagerecht näher am First als an
 * der Traufe und senkrecht weiter über dem (fiktiven) First als waagerecht von ihm entfernt. Gemessen ab Kaminmitte.
 * @param {Konfiguration} konfig
 * @param {{ x_m: number, z_m: number, muendung_m: number }} kamin
 * @returns {Readonly<{ abstandFirst_m: number, firstnah: boolean, abstandUnter_m: number, muendungAb_m: number | null }>}
 *   abstandUnter_m: so nah muss der Kamin bei der gezeigten Mündung am First stehen (kleiner als dieser Wert);
 *   muendungAb_m: Höhe, über der die Mündung an dieser Stelle liegen müsste; null, wenn die Traufe näher ist
 */
export function kaminZumFirst(konfig, kamin) {
  const [t] = dachAufbau({ ...konfig, dach: true }).teilflaechen;
  const [von_m, bis_m] = fallstrecke(t);
  const abstandFirst_m = Math.abs((t.achse === 'z' ? kamin.z_m : kamin.x_m) - (t.richtung > 0 ? von_m : bis_m));
  const naeherAmFirst = abstandFirst_m < bis_m - von_m - abstandFirst_m - RUNDUNG_M;
  const first_m = firstHoehe_m(konfig);
  const abstandUnter_m = kamin.muendung_m - first_m;
  return Object.freeze({
    abstandFirst_m,
    firstnah: naeherAmFirst && abstandUnter_m > abstandFirst_m + RUNDUNG_M,
    abstandUnter_m,
    muendungAb_m: naeherAmFirst ? first_m + abstandFirst_m : null,
  });
}

/** Ausgemusterte HSK-RA (ra*, AE-41) haben keine Rauchrohr-Achse im Katalog und darum kein Rohr und keinen Kamin. */
function hatRauchrohr(e) {
  return e.rauchrohrAchse_mm !== undefined;
}

function pruefeDm(wert, name, min, max) {
  if (!Number.isInteger(wert) || wert < min || wert > max) {
    throw new RangeError(`${name} muss eine ganze Zahl von ${min} bis ${max} (Dezimeter) sein (erhalten: ${String(wert)}).`);
  }
}

/**
 * Prüft eine Rauchrohr-Anpassung aus fremder Hand (für setzeRauchrohr und normiereGeraet in konfiguration.js).
 * @param {string} modell  Modell des Geräts
 * @param {unknown} rauchrohr  Anpassung; {} heißt automatisch
 * @returns {Rauchrohr | undefined}  eingefroren, nur gesetzte Felder; undefined = automatisch
 * @throws {TypeError} wenn das Gerät kein Kessel ist oder die Anpassung kein Objekt; {RangeError} bei ungültigen Werten
 */
export function normiereRauchrohr(modell, rauchrohr) {
  const e = eintrag(modell);
  if (e.typ !== 'kessel') throw new TypeError(`Nur Kessel haben ein Rauchrohr (Modell ${modell}).`);
  if (!hatRauchrohr(e)) throw new TypeError(`Der ausgemusterte Kessel ${modell} hat kein Rauchrohr.`);
  if (rauchrohr === null || typeof rauchrohr !== 'object') throw new TypeError('Die Rauchrohr-Anpassung muss ein Objekt sein.');
  const fremd = Object.keys(rauchrohr).filter((k) => k !== 'hoehe_dm' && k !== 'kamin');
  if (fremd.length > 0) throw new RangeError(`Unbekannte Angabe am Rauchrohr: ${fremd.join(', ')}.`);
  const neu = {};
  if (rauchrohr.hoehe_dm !== undefined) {
    pruefeDm(rauchrohr.hoehe_dm, 'Die Rauchrohr-Höhe', Math.ceil(e.rauchrohrAchse_mm.wert / 100), HOEHE_MAX_DM);
    neu.hoehe_dm = rauchrohr.hoehe_dm + 0;
  }
  if (rauchrohr.kamin !== undefined) {
    const k = rauchrohr.kamin;
    if (k === null || typeof k !== 'object') throw new RangeError('Der Kamin-Ort braucht lx_dm und lz_dm.');
    pruefeDm(k.lx_dm, 'lx_dm', -KAMIN_MAX_DM, KAMIN_MAX_DM);
    pruefeDm(k.lz_dm, 'lz_dm', -KAMIN_MAX_DM, KAMIN_MAX_DM);
    neu.kamin = Object.freeze({ lx_dm: k.lx_dm + 0, lz_dm: k.lz_dm + 0 });
  }
  return Object.keys(neu).length === 0 ? undefined : Object.freeze(neu);
}

/** Welt-Rechteck im lokalen System des Kessels (Drehungen in 90°-Schritten bleiben Rechtecke). */
function lokalesZiel(kessel, welt) {
  const ecken = [
    weltZuLokal(kessel, welt.minX_m, welt.minZ_m),
    weltZuLokal(kessel, welt.maxX_m, welt.maxZ_m),
  ];
  return {
    minX_m: Math.min(ecken[0].x_m, ecken[1].x_m), maxX_m: Math.max(ecken[0].x_m, ecken[1].x_m),
    minZ_m: Math.min(ecken[0].z_m, ecken[1].z_m), maxZ_m: Math.max(ecken[0].z_m, ecken[1].z_m),
  };
}

/**
 * Lokale Eckpunkte der waagerechten Führung (AE-44): gerade bis zur nahen x-Kante, sonst längs bis zur Zielmitte
 * und quer bis zur nahen z-Kante. null, wenn das Ziel nicht hinter dem Gebläse-Ende liegt.
 */
function waagerecht(start_m, ziel) {
  if (ziel.minZ_m <= RUNDUNG_M && ziel.maxZ_m >= -RUNDUNG_M) {
    return ziel.minX_m <= start_m + RUNDUNG_M ? null : [[start_m, 0], [ziel.minX_m, 0]];
  }
  const mitteX_m = (ziel.minX_m + ziel.maxX_m) / 2;
  if (mitteX_m <= start_m + RUNDUNG_M) return null;
  const nahZ_m = ziel.minZ_m > 0 ? ziel.minZ_m : ziel.maxZ_m;
  return [[start_m, 0], [mitteX_m, 0], [mitteX_m, nahZ_m]];
}

/** Grundriss eines Rohrs mit Durchmesser d um die Strecke a–b (Welt, achsparallel). */
function streckenRechteck(a, b, d_m) {
  const quer = a.x_m === b.x_m ? { x: d_m / 2, z: 0 } : { x: 0, z: d_m / 2 };
  return {
    minX_m: Math.min(a.x_m, b.x_m) - quer.x, maxX_m: Math.max(a.x_m, b.x_m) + quer.x,
    minZ_m: Math.min(a.z_m, b.z_m) - quer.z, maxZ_m: Math.max(a.z_m, b.z_m) + quer.z,
  };
}

function liegtIn(aussen, r) {
  return r.minX_m >= aussen.minX_m - RUNDUNG_M && r.maxX_m <= aussen.maxX_m + RUNDUNG_M
    && r.minZ_m >= aussen.minZ_m - RUNDUNG_M && r.maxZ_m <= aussen.maxZ_m + RUNDUNG_M;
}

/**
 * Stöße der Rohr- und Kaminrechtecke (nur Hinweis P8). `teile` = [{ rechteck, unterkante_m }];
 * eigene Geräte (Kessel, Zyklon) zählen nie.
 */
function stoesse(konfig, teile, eigene) {
  const geraete = [];
  geraeteListe(konfig).forEach((g, i) => {
    if (eigene.includes(i)) return;
    const oben_m = geraetMasse_mm(g).hoehe_mm / 1000;
    const flaeche = geraetGrundflaeche(g);
    if (teile.some((t) => oben_m > t.unterkante_m && rechteckeUeberlappen(t.rechteck, flaeche))) geraete.push(i);
  });
  const waende = [];
  innenwaendeListe(konfig).forEach((w, i) => {
    if (teile.some((t) => rechteckeUeberlappen(t.rechteck, innenwandRechteck(w)))) waende.push(i);
  });
  const innen = innenflaeche(konfig);
  return Object.freeze([
    ...geraete.map((index) => Object.freeze({ mit: 'geraet', index })),
    ...waende.map((index) => Object.freeze({ mit: 'innenwand', index })),
    ...(teile.every((t) => liegtIn(innen, t.rechteck)) ? [] : [Object.freeze({ mit: 'aussenwand', index: null })]),
  ]);
}

function fuehrung(konfig, kesselIndex, zyklonIndex) {
  const liste = geraeteListe(konfig);
  const kessel = liste[kesselIndex];
  const e = eintrag(kessel.modell);
  const d_m = mm(e.abgasrohr_mm);
  const achse_m = mm(e.rauchrohrAchse_mm);
  const anpassung = kessel.rauchrohr;
  const hoehe_m = anpassung?.hoehe_dm === undefined ? achse_m : anpassung.hoehe_dm / 10;
  const start_m = geraetGrundflaeche({ modell: kessel.modell, x_dm: 0, z_dm: 0, drehung: 0, gespiegelt: false }).maxX_m;
  const muendung_m = kaminMuendung_m(konfig, e.leistung_kw.wert);

  let ziel;
  let kamin;
  if (zyklonIndex !== null) {
    const zyklon = liste[zyklonIndex];
    ziel = lokalesZiel(kessel, geraetGrundflaeche(zyklon));
    kamin = { x_m: zyklon.x_dm / 10, z_m: zyklon.z_dm / 10, fuss_m: mm(eintrag(zyklon.modell).hoehe_mm) };
  } else {
    const lx_m = anpassung?.kamin ? anpassung.kamin.lx_dm / 10 : start_m + mm(e.wartung.geblaese_mm) + d_m / 2;
    const lz_m = anpassung?.kamin ? anpassung.kamin.lz_dm / 10 : 0;
    ziel = { minX_m: lx_m - d_m / 2, maxX_m: lx_m + d_m / 2, minZ_m: lz_m - d_m / 2, maxZ_m: lz_m + d_m / 2 };
    kamin = { ...lokalZuWelt(kessel, lx_m, lz_m), fuss_m: 0 };
  }

  const ecken = waagerecht(start_m, ziel);
  const teile = [];
  let rohr = null;
  if (ecken !== null) {
    const welt = ecken.map(([lx, lz]) => lokalZuWelt(kessel, lx, lz));
    const steigt = hoehe_m > achse_m + RUNDUNG_M;
    const runter = steigt && zyklonIndex !== null;
    const punkte = welt.map((p) => Object.freeze({ x_m: p.x_m, y_m: hoehe_m, z_m: p.z_m }));
    if (steigt) punkte.unshift(Object.freeze({ x_m: welt[0].x_m, y_m: achse_m, z_m: welt[0].z_m }));
    if (runter) punkte.push(Object.freeze({ x_m: welt.at(-1).x_m, y_m: achse_m, z_m: welt.at(-1).z_m }));
    let waagerecht_m = 0;
    for (let i = 1; i < welt.length; i += 1) {
      waagerecht_m += Math.abs(ecken[i][0] - ecken[i - 1][0]) + Math.abs(ecken[i][1] - ecken[i - 1][1]);
      teile.push({ rechteck: streckenRechteck(welt[i - 1], welt[i], d_m), unterkante_m: hoehe_m - d_m / 2 });
    }
    const senkrecht_m = (steigt ? hoehe_m - achse_m : 0) * (runter ? 2 : 1);
    rohr = Object.freeze({
      punkte: Object.freeze(punkte),
      laenge_m: waagerecht_m + senkrecht_m,
      boegen: ecken.length - 2 + (steigt ? 2 : 0) + (runter ? 2 : 0),
    });
  }
  const kaminRechteck = {
    minX_m: kamin.x_m - d_m / 2, maxX_m: kamin.x_m + d_m / 2, minZ_m: kamin.z_m - d_m / 2, maxZ_m: kamin.z_m + d_m / 2,
  };
  teile.push({ rechteck: kaminRechteck, unterkante_m: kamin.fuss_m });
  const eigene = zyklonIndex === null ? [kesselIndex] : [kesselIndex, zyklonIndex];

  return Object.freeze({
    kessel: kesselIndex,
    durchmesser_mm: e.abgasrohr_mm.wert,
    achse_m,
    hoehe_m,
    automatisch: anpassung === undefined,
    ziel: zyklonIndex === null ? 'kamin' : 'multizyklon',
    multizyklon: zyklonIndex,
    rohr,
    kamin: Object.freeze({ ...kamin, muendung_m, laenge_m: muendung_m - kamin.fuss_m }),
    stoesse: stoesse(konfig, teile, eigene),
  });
}

/**
 * Rauchrohr und Kamin je Kessel in Geräte-Reihenfolge (AE-44). Ziel ist der zugeordnete Multizyklon (`zuordnung`),
 * sonst der Kamin hinter dem Gebläse bzw. am eigenen Ort. Kessel ohne Rauchrohr-Achse (ra*) fehlen.
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<RauchrohrFuehrung>}
 */
export function rauchrohre(konfig) {
  const liste = geraeteListe(konfig);
  return Object.freeze(zuordnung(konfig)
    .filter((z) => hatRauchrohr(eintrag(liste[z.kessel].modell)))
    .map((z) => fuehrung(konfig, z.kessel, z.multizyklon)));
}

/**
 * Lichter Abstand der Kamin-Außenkante zur Innenseite links (−x) und vorne (+z), wie abstandZumInnenrand (AE-51).
 * Ungerundet; steht der Kamin außerhalb der Innenfläche, ist der Wert negativ (keine Sperre, P8 meldet Stöße).
 * Mit Multizyklon ist es der Kamin auf dem Zyklon.
 * @param {Konfiguration} konfig
 * @param {number} kessel  Index des Kessels in der Geräteliste
 * @returns {Readonly<{ links_m: number, vorne_m: number }>}
 * @throws {RangeError} wenn das Gerät kein Rauchrohr hat oder es den Index nicht gibt
 */
export function kaminAbstand(konfig, kessel) {
  const f = rauchrohre(konfig).find((r) => r.kessel === kessel);
  if (f === undefined) throw new RangeError(`Gerät ${String(kessel)} hat kein Rauchrohr (kein Kessel mit Rauchrohr-Achse).`);
  const r_m = f.durchmesser_mm / 2000;
  const innen = innenflaeche(konfig);
  return Object.freeze({ links_m: f.kamin.x_m - r_m - innen.minX_m, vorne_m: innen.maxZ_m - (f.kamin.z_m + r_m) });
}
