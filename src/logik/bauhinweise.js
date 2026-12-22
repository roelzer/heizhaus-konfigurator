// Bauhinweise zum ganzen Haus und zu den Rauchrohren (A27, F12–F14; docs/ARCHITEKTUR.md §6.3, AE-45).
// Getrennt von pruefhinweise (P1–P6), damit deren Ergebnis unverändert bleibt. Alles nur Hinweise, keine Sperren.
// Heizraum = ganzes Haus; P12 kann im Container-Raster nicht eintreten, P13 entfällt (Türen schlagen nach außen auf).
import { kaminGrossAb_kW, feuerungsleistungMittelgross_kW, kesselWirkungsgrad } from '../masse.js';
import { eintrag, oeffnungEintrag } from '../katalog/katalog.js';
import { geraeteListe, lichteHoehe_m } from './aufstellung.js';
import { oeffnungenListe } from './ausbau-daten.js';
import { oeffnungLage } from './innenausbau.js';
import { rauchrohre, kaminZumFirst } from './rauchrohr.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/**
 * @typedef {{ nr: 'P8', kessel: number, mit: 'geraet' | 'innenwand' | 'aussenwand', index: number | null }
 *   | { nr: 'P9', kessel: number } | { nr: 'P16', kessel: number } | { nr: 'P17', kessel: number } | { nr: 'P19', kessel: number }
 *   | { nr: 'P18', kessel: number, abstandFirst_m: number, abstandUnter_m: number, muendungAb_m: number | null }
 *   | { nr: 'P10', art: 'beide' | 'zuluft' | 'abluft', noetig_cm2: number, leistung_kw: number }
 *   | { nr: 'P11', art: 'zuluft' | 'abluft', ist_cm2: number, noetig_cm2: number, leistung_kw: number }
 *   | { nr: 'P14', oeffnung: number } | { nr: 'P15', oeffnung: number, hoehe_m: number, lichteHoehe_m: number }} Bauhinweis
 */

/** Ab dieser Leistung (darüber) gilt die Schornsteinhöhe nach F12 nur noch als Richtwert. */
const P9_AB_KW = 200;
/** F13: Grundwert 150 cm², darüber 2 cm² je kW über 50 kW (MFeuV § 3 Abs. 3). */
const LUFT_GRUND_CM2 = 150;
const LUFT_JE_KW_CM2 = 2;
const LUFT_FREI_BIS_KW = 50;
const TORE_UND_TUEREN = ['rolltor', 'sektionaltor', 'tuer'];

/**
 * Nötiger freier Querschnitt je Zu- und Abluftöffnung (F13).
 * @param {number} leistung_kw  Summe der Kesselleistungen
 * @returns {number}  cm²
 * @throws {RangeError} wenn die Leistung keine endliche Zahl ab 0 ist
 */
export function luftQuerschnitt_cm2(leistung_kw) {
  if (typeof leistung_kw !== 'number' || !Number.isFinite(leistung_kw) || leistung_kw < 0) {
    throw new RangeError(`Die Leistung muss eine Zahl ab 0 kW sein (erhalten: ${String(leistung_kw)}).`);
  }
  return Math.max(LUFT_GRUND_CM2, LUFT_GRUND_CM2 + LUFT_JE_KW_CM2 * (leistung_kw - LUFT_FREI_BIS_KW));
}

/** P10/P11: Summe aller Kesselleistungen gegen die Öffnungen ins Freie (freier Querschnitt = Breite × Höhe). */
function luftHinweise(konfig) {
  const leistung_kw = geraeteListe(konfig)
    .map((g) => eintrag(g.modell))
    .filter((e) => e.typ === 'kessel')
    .reduce((summe, e) => summe + e.leistung_kw.wert, 0);
  if (leistung_kw === 0) return [];
  const noetig_cm2 = luftQuerschnitt_cm2(leistung_kw);
  const ist = { zuluft: 0, abluft: 0 };
  oeffnungenListe(konfig).forEach((o, i) => {
    const lage = oeffnungLage(konfig, i);
    if (lage.innen || (lage.typ !== 'zuluft' && lage.typ !== 'abluft')) return;
    const e = oeffnungEintrag(o.modell);
    ist[lage.typ] += (e.breite_mm.wert / 10) * (e.hoehe_mm.wert / 10);
  });
  if (ist.zuluft === 0 && ist.abluft === 0) return [{ nr: 'P10', art: 'beide', noetig_cm2, leistung_kw }];
  const hinweise = [];
  for (const art of ['zuluft', 'abluft']) {
    if (ist[art] === 0) hinweise.push({ nr: 'P10', art, noetig_cm2, leistung_kw });
    else if (ist[art] < noetig_cm2) hinweise.push({ nr: 'P11', art, ist_cm2: ist[art], noetig_cm2, leistung_kw });
  }
  return hinweise;
}

/**
 * Hinweis zur Leistung am Kamin: P9 über 200 kW, P17 über 400 kW (mit 1,0 m gerechnet), P19 ab geschätzt 1 MW
 * Feuerungswärmeleistung (1,0 m reicht nicht). Höchstens einer je Kessel.
 * @param {number} kw  Nennwärmeleistung
 * @returns {'P9' | 'P17' | 'P19' | null}
 */
export function leistungsHinweis(kw) {
  if (kw / kesselWirkungsgrad >= feuerungsleistungMittelgross_kW) return 'P19';
  if (kw > kaminGrossAb_kW) return 'P17';
  return kw > P9_AB_KW ? 'P9' : null;
}

/**
 * Bauhinweise in fester Reihenfolge (AE-45): je Kessel P8 (Reihenfolge der Stöße), P9 bzw. P17 bzw. P19, P16, P18; dann P10/P11
 * (Zuluft vor Abluft); dann P14 und P15 je in Öffnungs-Reihenfolge.
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<Bauhinweis>}
 */
export function bauhinweise(konfig) {
  const hinweise = [];
  const liste = geraeteListe(konfig);
  for (const r of rauchrohre(konfig)) {
    for (const s of r.stoesse) hinweise.push({ nr: 'P8', kessel: r.kessel, mit: s.mit, index: s.index });
    const nr = leistungsHinweis(eintrag(liste[r.kessel].modell).leistung_kw.wert);
    if (nr !== null) hinweise.push({ nr, kessel: r.kessel });
    if (r.rohr === null) hinweise.push({ nr: 'P16', kessel: r.kessel });
    const { firstnah, ...lage } = kaminZumFirst(konfig, r.kamin);
    if (!firstnah) hinweise.push({ nr: 'P18', kessel: r.kessel, ...lage });
  }
  hinweise.push(...luftHinweise(konfig));
  const lagen = oeffnungenListe(konfig).map((_, i) => oeffnungLage(konfig, i));
  lagen.forEach((lage, i) => {
    if (lage.innen && TORE_UND_TUEREN.includes(lage.typ)) hinweise.push({ nr: 'P14', oeffnung: i });
  });
  const lichte_m = lichteHoehe_m(konfig);
  lagen.forEach((lage, i) => {
    if (lage.hoehe_m > lichte_m) hinweise.push({ nr: 'P15', oeffnung: i, hoehe_m: lage.hoehe_m, lichteHoehe_m: lichte_m });
  });
  return Object.freeze(hinweise.map((h) => Object.freeze(h)));
}
