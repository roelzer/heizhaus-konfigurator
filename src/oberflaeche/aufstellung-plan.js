// Geräte im Grundriss-Schema als reine Rechnung (A17, A18; docs/ARCHITEKTUR.md §6.2): Umrechnung der
// Welt-Rechtecke aus der Logik in Pixel des Schemas und die Schrittweite der Pfeiltasten.
// Draufsicht wie `schemaGeometrie`: hinten oben (−z), vorne unten (+z), links (−x) links; die Platte
// beginnt nach der Segmentdicke, die Wände liegen als Knöpfe außen herum.
import { innenflaeche, geraetGrundflaeche, wartungsflaechen, geraeteListe } from '../logik/aufstellung.js';
import { rasterAbstand_m } from '../logik/geometrie.js';
import { schemaMindestBreite_px } from './schema.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} Flaeche */

const { schemaSegmentDicke_px } = tokens.masse;
const DM_JE_SCHRITT = 1;
const DM_JE_GROSSEM_SCHRITT = 10;

/**
 * Lage der Geräte und ihrer Wartungsflächen im Grundriss-Schema.
 * @param {Konfiguration} konfig
 * @param {number} breite_px  Gesamtbreite des Schemas (wie bei `schemaGeometrie`)
 * @returns {{
 *   massstab_px_je_m: number,
 *   innen: Flaeche,
 *   geraete: Array<{ index: number, flaeche: Flaeche }>,
 *   wartung: Array<{ index: number, art: string, flaeche: Flaeche, verstellt: Array<{ flaeche: Flaeche, durch: 'wand' | number }>, wandstreifen?: Flaeche }>
 * }}
 * @throws {RangeError} wenn die Breite für die Abschnitte des Schemas nicht reicht
 */
export function planGeometrie(konfig, breite_px) {
  // Negierte Bedingung, damit auch NaN abgelehnt wird.
  if (!(breite_px >= schemaMindestBreite_px(konfig))) {
    throw new RangeError(`Der Grundriss braucht bei ${konfig.rasterX} Abschnitten mindestens ${schemaMindestBreite_px(konfig)} px Breite (erhalten: ${String(breite_px)}).`);
  }
  const massstab = (breite_px - 2 * schemaSegmentDicke_px) / (konfig.rasterX * rasterAbstand_m());
  const mitteX_px = schemaSegmentDicke_px + (konfig.rasterX * rasterAbstand_m() * massstab) / 2;
  const mitteZ_px = schemaSegmentDicke_px + (konfig.rasterZ * rasterAbstand_m() * massstab) / 2;
  const alsFlaeche = (r) => ({
    links_px: mitteX_px + r.minX_m * massstab,
    oben_px: mitteZ_px + r.minZ_m * massstab,
    breite_px: (r.maxX_m - r.minX_m) * massstab,
    hoehe_px: (r.maxZ_m - r.minZ_m) * massstab,
  });

  return {
    massstab_px_je_m: massstab,
    innen: alsFlaeche(innenflaeche(konfig)),
    geraete: geraeteListe(konfig).map((g, index) => ({ index, flaeche: alsFlaeche(geraetGrundflaeche(g)) })),
    wartung: wartungsflaechen(konfig).map((w) => {
      const eintrag = {
        index: w.index,
        art: w.art,
        flaeche: alsFlaeche(w.rechteck),
        verstellt: w.verstellt.map((v) => ({ flaeche: alsFlaeche(v.rechteck), durch: v.durch })),
      };
      if (w.wandstreifen !== undefined) eintrag.wandstreifen = alsFlaeche(w.wandstreifen);
      return eintrag;
    }),
  };
}

/** Knöpfe der Steuerkreuze in dieser Reihenfolge, mit ihren Pfeilen (Draufsicht, ↑ = hinten). */
export const RICHTUNGEN = Object.freeze(['links', 'hinten', 'rechts', 'vorne']);
export const PFEIL_SYMBOL = Object.freeze({
  links: '←', hinten: '↑', rechts: '→', vorne: '↓',
});

/**
 * Verschiebung eines Pfeiltastendrucks in ganzen Dezimetern (↑ = hinten = −z).
 * @param {'links' | 'hinten' | 'rechts' | 'vorne'} richtung
 * @param {boolean} gross  Umschalt gedrückt: 10 dm statt 1 dm
 * @returns {{ dx_dm: number, dz_dm: number }}
 * @throws {RangeError} bei unbekannter Richtung
 */
export function pfeilVerschiebung(richtung, gross) {
  const schritt = gross ? DM_JE_GROSSEM_SCHRITT : DM_JE_SCHRITT;
  switch (richtung) {
    case 'links': return { dx_dm: -schritt, dz_dm: 0 };
    case 'rechts': return { dx_dm: schritt, dz_dm: 0 };
    case 'hinten': return { dx_dm: 0, dz_dm: -schritt };
    case 'vorne': return { dx_dm: 0, dz_dm: schritt };
    default: throw new RangeError(`Unbekannte Richtung: ${String(richtung)}`);
  }
}
