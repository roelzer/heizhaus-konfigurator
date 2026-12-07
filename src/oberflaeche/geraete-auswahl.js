// Angaben zur Geräteauswahl (A14, DESIGN.md §12.2, §16.1). Die Oberfläche darf den Katalog nicht lesen
// (ARCHITEKTUR.md R1, AE-17); Maße, Raumhöhe und Zubehör je Modell kommen darum über die Funktionen der
// Logik an einem Probe-Haus: Das Gerät wird allein auf eine große Platte gesetzt und aus den Antworten von
// `geraeteZeilen`, `geraeteTeile`, `hoehenPruefung`, `wartungsflaechen` und den Vorschlägen abgelesen.
// Die Schlüssel stehen hier fest (AE-39: Katalog-Schlüssel sind dauerhaft); ein Test hält sie mit
// `modelle()` des Katalogs zusammen.
import { erzeugeKonfiguration, setzeLagen, fuegeGeraetEin } from '../logik/konfiguration.js';
import {
  geraeteTeile, hoehenPruefung, wartungsflaechen, vorschlagMultizyklon, vorschlagAschebehaelter,
} from '../logik/aufstellung.js';
import { geraeteZeilen } from '../logik/stueckliste.js';
import { geraeteTitel, typName } from '../export/schriftfeld.js';

export { typName };

/** @typedef {import('../katalog/katalog.js').Modell} Modell */

/**
 * Gruppen des Auswahlfelds (DESIGN §22.5), je Gruppe in der Reihenfolge des Katalogs. Nur angebotene Modelle:
 * die ausgemusterten HSK-RA-Kessel fehlen (AE-41); ein Test hält die Liste mit `angeboteneModelle()` zusammen.
 */
export const GRUPPEN = Object.freeze([
  { titel: 'Heizkessel', modelle: ['ak30', 'ak50', 'ak60', 'ak75', 'ak100', 'ak150', 'ak200', 'ak300', 'ak400', 'ak500', 'ak600', 'ak800', 'ak1000'] },
  { titel: 'Multizyklon', modelle: ['mc202', 'mc203', 'mc204', 'mc304'] },
  { titel: 'Aschebehälter', modelle: ['at40', 'at240', 'at400', 'at900'] },
  { titel: 'Austragung', modelle: ['sb2660', 'sb4060', 'sn200', 'sn250', 'zr200', 'zr250', 'bt3000', 'ha3'] },
  { titel: 'Hydraulik', modelle: ['pu2000', 'pu5000', 'pu10000', 'vt2000', 'dh400'] },
].map((gruppe) => Object.freeze({ ...gruppe, modelle: Object.freeze(gruppe.modelle) })));

const MM_JE_M = 1000;
const mm = (wert_m) => Math.round(wert_m * MM_JE_M);

/**
 * @typedef {Object} ModellInfo
 * @property {Modell} modell
 * @property {string} titel  Eintrag im Auswahlfeld, z. B. „Heizkessel 150 kW“, „Puffer 5000 l“
 * @property {{ bezeichnung: string, kennwert: string, masse: string, geschaetzt: boolean }} zeile
 * @property {boolean} geschaetzt  Einbringmaße vom Hersteller nicht veröffentlicht
 * @property {number | null} raumhoehe_mm  nur Kessel und Multizyklon
 * @property {{ breite_mm: number, laenge_mm: number, gesamtLaenge_mm: number } | null} aufstellmass  nur Kessel;
 *   Gesamtlänge = Einschubabstand + Grundflächen-Länge + Gebläse-Freifläche
 * @property {boolean} einschubGeschaetzt  Einschubabstand vom Hersteller nicht veröffentlicht (nur Kessel, sonst false)
 * @property {Modell | null} multizyklon  vorgesehener Multizyklon (nur Kessel ab 150 kW)
 * @property {Modell | null} aschebehaelter  vorgesehener Aschebehälter (nur Kessel)
 */

/** Haus, das jedes Gerät sicher aufnimmt: größte Platte, zwei Lagen. */
function probeHaus() {
  return setzeLagen(erzeugeKonfiguration(4, 4), 2);
}

/** @param {Modell} modell @returns {ModellInfo} */
function baueInfo(modell) {
  const ergebnis = fuegeGeraetEin(probeHaus(), { modell, x_dm: 0, z_dm: 0, drehung: 0 }, 0);
  if (!ergebnis.ok) {
    throw new Error(`Das Probe-Haus nimmt ${modell} nicht auf (${ergebnis.grund}); die Auswahl kann es nicht beschreiben.`);
  }
  const haus = ergebnis.konfig;
  const zeile = geraeteZeilen(haus)[0];
  const teil = geraeteTeile(haus)[0];
  const istKessel = teil.typ === 'kessel';
  let aufstellmass = null;
  if (istKessel) {
    const geblaese = wartungsflaechen(haus).find((f) => f.art === 'geblaese').rechteck;
    aufstellmass = {
      breite_mm: mm(teil.breite_m),
      laenge_mm: mm(teil.laenge_m),
      gesamtLaenge_mm: mm(teil.einschubAbstand_m + teil.laenge_m + (geblaese.maxX_m - geblaese.minX_m)),
    };
  }
  return Object.freeze({
    modell,
    titel: geraeteTitel(zeile),
    zeile,
    geschaetzt: zeile.geschaetzt,
    raumhoehe_mm: teil.typ === 'aschebehaelter' ? null : mm(hoehenPruefung(haus)[0].noetig_m),
    aufstellmass: aufstellmass === null ? null : Object.freeze(aufstellmass),
    einschubGeschaetzt: istKessel && teil.einschubGeschaetzt,
    multizyklon: istKessel ? (vorschlagMultizyklon(haus, 0)?.modell ?? null) : null,
    aschebehaelter: istKessel ? (vorschlagAschebehaelter(haus, 0)?.modell ?? null) : null,
  });
}

/** @type {Map<Modell, ModellInfo>} */
const ZWISCHENSPEICHER = new Map();

/**
 * Angaben zu einem Modell.
 * @param {Modell} modell
 * @returns {ModellInfo}
 * @throws {Error} bei unbekanntem Modell
 */
export function modellInfo(modell) {
  const bekannt = GRUPPEN.some((g) => g.modelle.includes(modell));
  if (!bekannt) throw new Error(`Unbekanntes Gerät: ${String(modell)}`);
  if (!ZWISCHENSPEICHER.has(modell)) ZWISCHENSPEICHER.set(modell, baueInfo(modell));
  return ZWISCHENSPEICHER.get(modell);
}

/** @returns {ModellInfo[]} alle Modelle in der Reihenfolge der Gruppen */
export function modellInfos() {
  return GRUPPEN.flatMap((g) => g.modelle.map(modellInfo));
}
