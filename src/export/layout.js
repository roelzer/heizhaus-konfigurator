import tokens from '../../design/tokens.json';

/**
 * @typedef {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} Flaeche
 */

/**
 * Zusätzlicher Inhalt des Schriftfelds (Auftrag 2); ohne Angabe bleibt es bei den 7 Grundzeilen.
 * Die Feldnamen vermeiden bewusst `geraete` und `lagen` (ARCHITEKTUR.md AE-27, R9).
 * @typedef {Object} ExportInhalt
 * @property {boolean} [wandlagen]  Zeile „Wandlagen“ (8. Grundzeile)
 * @property {number} [geraeteAnzahl]  Geräteblock mit dieser Anzahl Geräte
 * @property {boolean} [pruefhinweise]  Zeile „Prüfhinweise · n offen“
 * @property {boolean} [pruefgrenzen]  fester Hinweis zu Prüfgrenzen über der Fußzeile
 */

/** Zeilen des Geräteblocks: bis zur Höchstzahl je Gerät eine, darüber eine Zeile „und n weitere“. */
function geraeteBlockZeilen(anzahl) {
  const max = tokens.export.schriftfeldGeraeteMax;
  return anzahl > max ? max + 1 : anzahl;
}

function schriftfeldHoehe(inhalt) {
  const e = tokens.export;
  const { wandlagen = false, geraeteAnzahl = 0, pruefhinweise = false, pruefgrenzen = false } = inhalt;
  if (!Number.isInteger(geraeteAnzahl) || geraeteAnzahl < 0) {
    throw new RangeError(`Die Geräteanzahl muss eine ganze Zahl ab 0 sein (erhalten: ${String(geraeteAnzahl)}).`);
  }
  let hoehe_px =
    e.schriftfeldProjekt_px + e.schriftfeldMeta_px + e.schriftfeldZeilenAnzahl * e.schriftfeldZeile_px + e.schriftfeldFuss_px;
  if (wandlagen) hoehe_px += e.schriftfeldZeile_px;
  if (geraeteAnzahl > 0) hoehe_px += e.schriftfeldGeraeteKopf_px + geraeteBlockZeilen(geraeteAnzahl) * e.schriftfeldGeraetZeile_px;
  if (pruefhinweise) hoehe_px += e.schriftfeldZeile_px;
  if (pruefgrenzen) hoehe_px += e.schriftfeldPruefgrenzen_px;
  return hoehe_px;
}

/**
 * Lage der drei Flächen des Exportbilds (DESIGN.md §7), alles aus `tokens.export` abgeleitet.
 * Der Rahmen ist das Bild abzüglich Rand; das Schriftfeld sitzt unten rechts innerhalb des Rahmens und
 * wächst mit angefordertem Zusatz nach oben (DESIGN.md §16.5, §20.6); ohne Zusatz bleibt es 520 × 392 px.
 * @param {ExportInhalt} [inhalt]
 * @returns {{ bild: Flaeche, rahmen: Flaeche, schriftfeld: Flaeche }}
 * @throws {RangeError} bei ungültiger Geräteanzahl
 */
export function exportLayout(inhalt = {}) {
  const e = tokens.export;
  const schriftfeldHoehe_px = schriftfeldHoehe(inhalt);
  return {
    bild: { links_px: 0, oben_px: 0, breite_px: e.bildBreite_px, hoehe_px: e.bildHoehe_px },
    rahmen: {
      links_px: e.rand_px,
      oben_px: e.rand_px,
      breite_px: e.bildBreite_px - 2 * e.rand_px,
      hoehe_px: e.bildHoehe_px - 2 * e.rand_px,
    },
    schriftfeld: {
      links_px: e.bildBreite_px - e.rand_px - e.schriftfeldAbstand_px - e.schriftfeldBreite_px,
      oben_px: e.bildHoehe_px - e.rand_px - e.schriftfeldAbstand_px - schriftfeldHoehe_px,
      breite_px: e.schriftfeldBreite_px,
      hoehe_px: schriftfeldHoehe_px,
    },
  };
}

/**
 * Vorgabe für `ansicht.bildAufnehmen(vorgabe)` (ARCHITEKTUR §3 R10, §6): Die 3D-Ansicht liest keine
 * Export-Tokens; sie bekommt Größe, Hintergrund, Rand und Schriftfeld von hier über die Oberfläche.
 * So gibt es genau eine Formel für das Schriftfeld-Rechteck (exportLayout).
 * @param {ExportInhalt} [inhalt]  derselbe Inhalt wie beim Export, damit das Rechteck stimmt
 * @returns {{ breite_px: number, hoehe_px: number, hintergrund: string, rand_px: number, schriftfeld: Flaeche }}
 */
export function exportAufnahmeVorgabe(inhalt = {}) {
  const { bild, schriftfeld } = exportLayout(inhalt);
  return {
    breite_px: bild.breite_px,
    hoehe_px: bild.hoehe_px,
    hintergrund: tokens.export.hintergrund,
    rand_px: tokens.export.rand_px,
    schriftfeld,
  };
}

/**
 * Zusatz fürs Schriftfeld, wie ihn `exportiere` und `zeichneSchriftfeld` bekommen.
 * @typedef {Object} ExportZusatz
 * @property {object} [wandlagenZeile]  Zeile „Wandlagen“ aus der Stückliste
 * @property {Array<object>} [geraeteZeilen]  Gerätezeilen aus der Stückliste
 * @property {number} [pruefhinweise]  Anzahl offener Prüfhinweise
 * @property {string} [pruefgrenzen]  fester Hinweistext zu den Prüfgrenzen
 */

/**
 * Welchen Inhalt der Zusatz anfordert: Aus demselben Wert bilden Oberfläche (Aufnahme-Vorgabe) und
 * Export (Zeichnen) das Schriftfeld-Rechteck, damit beide nie auseinanderlaufen.
 * @param {ExportZusatz | null} zusatz
 * @returns {ExportInhalt}
 */
export function inhaltAusZusatz(zusatz) {
  if (zusatz === null) return {};
  return {
    wandlagen: zusatz.wandlagenZeile !== undefined,
    geraeteAnzahl: zusatz.geraeteZeilen?.length ?? 0,
    pruefhinweise: (zusatz.pruefhinweise ?? 0) > 0,
    pruefgrenzen: typeof zusatz.pruefgrenzen === 'string' && zusatz.pruefgrenzen !== '',
  };
}
