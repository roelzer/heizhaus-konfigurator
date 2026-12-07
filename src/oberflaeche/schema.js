// Grundriss-Schema als reine Funktionen: Reihenfolge der Abschnitte (Pfeiltasten) und Lage der
// Abschnitts-Knöpfe in Pixeln (docs/DESIGN.md §4 „A3“, ARCHITEKTUR.md AE-12).
// Draufsicht: hinten oben, vorne unten, links links, rechts rechts.
import { kantenAbschnitte } from '../logik/konfiguration.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

const { schemaSegmentDicke_px, schemaSegmentLaengeMin_px } = tokens.masse;

/** Ids einer Seite mit aufsteigendem Index. */
function idsDerSeite(konfig, seite) {
  return kantenAbschnitte(konfig).filter((a) => a.seite === seite).map((a) => a.id);
}

/**
 * Pfeiltasten-Reihenfolge: im Uhrzeigersinn auf dem Bildschirm, beginnend bei „Vorne 1“
 * (links unten). Links läuft rückwärts, weil dort der größte Index vorne unten liegt.
 * @param {Konfiguration} konfig
 * @returns {KantenId[]}
 */
export function schemaReihenfolge(konfig) {
  const vorne = idsDerSeite(konfig, 'vorne');
  return [
    vorne[0],
    ...idsDerSeite(konfig, 'links').reverse(),
    ...idsDerSeite(konfig, 'hinten'),
    ...idsDerSeite(konfig, 'rechts'),
    ...vorne.slice(1).reverse(),
  ];
}

/**
 * Nächster Abschnitt in der Pfeiltasten-Reihenfolge; am Ende geht es von vorne los.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @param {1 | -1} richtung  1 vorwärts, -1 rückwärts
 * @returns {KantenId}
 * @throws {Error} bei unbekannter Kante
 * @throws {RangeError} bei einer anderen Richtung als 1 oder -1
 */
export function naechsteKante(konfig, kantenId, richtung) {
  if (richtung !== 1 && richtung !== -1) {
    throw new RangeError(`Die Richtung muss 1 oder -1 sein (erhalten: ${String(richtung)}).`);
  }
  const reihenfolge = schemaReihenfolge(konfig);
  const position = reihenfolge.indexOf(kantenId);
  if (position === -1) {
    throw new Error(`Unbekannter Kantenabschnitt: ${String(kantenId)}`);
  }
  return reihenfolge[(position + richtung + reihenfolge.length) % reihenfolge.length];
}

/**
 * Kleinste Schema-Breite, bei der jeder Abschnitt mindestens `schemaSegmentLaengeMin_px` lang ist (W1).
 * @param {Konfiguration} konfig
 * @returns {number}
 */
export function schemaMindestBreite_px(konfig) {
  return 2 * schemaSegmentDicke_px + konfig.rasterX * schemaSegmentLaengeMin_px;
}

/**
 * Lage aller Abschnitts-Knöpfe. Jeder Abschnitt ist `schemaSegmentDicke_px` dick; die Länge
 * ist für alle Seiten gleich (die Platte bleibt maßstäblich), mindestens `schemaSegmentLaengeMin_px`.
 * Die Ecken bleiben frei, die Innenfläche liegt zwischen den vier Seiten.
 * @param {Konfiguration} konfig
 * @param {number} breite_px  Gesamtbreite des Schemas
 * @returns {{ hoehe_px: number, abschnitte: Array<{ kantenId: KantenId, links_px: number, oben_px: number, breite_px: number, hoehe_px: number }> }}
 * @throws {RangeError} wenn die Breite für die Mindestlänge der Abschnitte nicht reicht
 */
export function schemaGeometrie(konfig, breite_px) {
  const dicke_px = schemaSegmentDicke_px;
  const mindest_px = schemaMindestBreite_px(konfig);
  // Negierte Bedingung, damit auch NaN abgelehnt wird.
  if (!(breite_px >= mindest_px)) {
    throw new RangeError(`Das Schema braucht bei ${konfig.rasterX} Abschnitten mindestens ${mindest_px} px Breite (erhalten: ${String(breite_px)}).`);
  }
  const laenge_px = (breite_px - 2 * dicke_px) / konfig.rasterX;
  const hoehe_px = 2 * dicke_px + konfig.rasterZ * laenge_px;
  const abschnitte = new Map(kantenAbschnitte(konfig).map((a) => [a.id, a]));

  return {
    hoehe_px,
    abschnitte: schemaReihenfolge(konfig).map((kantenId) => {
      const { seite, index } = abschnitte.get(kantenId);
      const waagrecht = seite === 'vorne' || seite === 'hinten';
      if (waagrecht) {
        return {
          kantenId,
          links_px: dicke_px + index * laenge_px,
          oben_px: seite === 'hinten' ? 0 : hoehe_px - dicke_px,
          breite_px: laenge_px,
          hoehe_px: dicke_px,
        };
      }
      return {
        kantenId,
        links_px: seite === 'links' ? 0 : breite_px - dicke_px,
        oben_px: dicke_px + index * laenge_px,
        breite_px: dicke_px,
        hoehe_px: laenge_px,
      };
    }),
  };
}
