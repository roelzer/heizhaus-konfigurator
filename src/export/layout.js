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
 * @property {number} [ausbauAnzahl]  Innenausbau-Block mit so vielen Zeilen aus `ausbauZeilen` (A29)
 * @property {number} [projektAnzahl]  Block „Projektangaben“ mit so vielen Zeilen (0–2, Projektkopf)
 */

/** Zeilen des Geräteblocks: bis zur Höchstzahl je Gerät eine, darüber eine Zeile „und n weitere“. */
function geraeteBlockZeilen(anzahl) {
  const max = tokens.export.schriftfeldGeraeteMax;
  return anzahl > max ? max + 1 : anzahl;
}

function pruefeAnzahl(wert, was) {
  if (!Number.isInteger(wert) || wert < 0) {
    throw new RangeError(`Die ${was} muss eine ganze Zahl ab 0 sein (erhalten: ${String(wert)}).`);
  }
}

/** Höhe ohne Innenausbau-Block: Grundzeilen, Wandlagen, Geräteblock, Prüfhinweise, Prüfgrenzen. */
function hoeheOhneAusbau(inhalt) {
  const e = tokens.export;
  const { wandlagen = false, geraeteAnzahl = 0, pruefhinweise = false, pruefgrenzen = false, projektAnzahl = 0 } = inhalt;
  pruefeAnzahl(geraeteAnzahl, 'Geräteanzahl');
  pruefeAnzahl(projektAnzahl, 'Anzahl der Projektzeilen');
  let hoehe_px =
    e.schriftfeldProjekt_px + e.schriftfeldMeta_px + e.schriftfeldZeilenAnzahl * e.schriftfeldZeile_px + e.schriftfeldFuss_px;
  if (wandlagen) hoehe_px += e.schriftfeldZeile_px;
  if (projektAnzahl > 0) hoehe_px += e.schriftfeldGeraeteKopf_px + projektAnzahl * e.schriftfeldGeraetZeile_px;
  if (geraeteAnzahl > 0) hoehe_px += e.schriftfeldGeraeteKopf_px + geraeteBlockZeilen(geraeteAnzahl) * e.schriftfeldGeraetZeile_px;
  if (pruefhinweise) hoehe_px += e.schriftfeldZeile_px;
  if (pruefgrenzen) hoehe_px += e.schriftfeldPruefgrenzen_px;
  return hoehe_px;
}

/**
 * Höchste Schriftfeldhöhe: oben derselbe Abstand zum Rahmen wie unten, sonst ragte es über das Bild.
 * Bei 1000 px Bildhöhe: 1000 − 2 × (24 + 16) = 920 px.
 */
function hoeheMax_px() {
  const e = tokens.export;
  return e.bildHoehe_px - 2 * (e.rand_px + e.schriftfeldAbstand_px);
}

/**
 * Zeilen des Innenausbau-Blocks (A29): je Ausbauzeile eine, aber nur so viele, wie unter der Höchsthöhe
 * Platz haben; reicht der Platz nicht, wird die letzte sichtbare Zeile zu „und n weitere“ (wie beim Geräteblock).
 * Oberfläche (Aufnahme-Vorgabe) und Zeichnen rechnen beide hiermit, damit das Rechteck übereinstimmt.
 * @param {ExportInhalt} inhalt
 * @returns {{ zeilen: number, sichtbar: number }}  `zeilen` inkl. „und n weitere“, `sichtbar` = gezeigte Ausbauzeilen
 * @throws {RangeError} bei ungültiger Anzahl oder wenn nicht einmal eine Zeile passt
 */
export function ausbauBlock(inhalt) {
  const e = tokens.export;
  const { ausbauAnzahl = 0 } = inhalt;
  pruefeAnzahl(ausbauAnzahl, 'Anzahl der Ausbauzeilen');
  if (ausbauAnzahl === 0) return { zeilen: 0, sichtbar: 0 };
  const frei_px = hoeheMax_px() - hoeheOhneAusbau(inhalt) - e.schriftfeldGeraeteKopf_px;
  const platz = Math.floor(frei_px / e.schriftfeldGeraetZeile_px);
  if (platz < 1) throw new RangeError('Im Schriftfeld ist kein Platz für den Innenausbau-Block.');
  if (ausbauAnzahl <= platz) return { zeilen: ausbauAnzahl, sichtbar: ausbauAnzahl };
  return { zeilen: platz, sichtbar: platz - 1 };
}

function schriftfeldHoehe(inhalt) {
  const e = tokens.export;
  const { zeilen } = ausbauBlock(inhalt);
  const ausbau_px = zeilen > 0 ? e.schriftfeldGeraeteKopf_px + zeilen * e.schriftfeldGeraetZeile_px : 0;
  return hoeheOhneAusbau(inhalt) + ausbau_px;
}

/**
 * Lage der drei Flächen des Exportbilds (DESIGN.md §7), alles aus `tokens.export` abgeleitet.
 * Der Rahmen ist das Bild abzüglich Rand; das Schriftfeld sitzt unten rechts innerhalb des Rahmens und
 * wächst mit angefordertem Zusatz nach oben (DESIGN.md §16.5, §20.6); ohne Zusatz bleibt es 520 × 392 px.
 * @param {ExportInhalt} [inhalt]
 * @returns {{ bild: Flaeche, rahmen: Flaeche, schriftfeld: Flaeche }}
 * @throws {RangeError} bei ungültiger Geräte- oder Ausbauzeilen-Anzahl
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
 * @property {ReadonlyArray<{ schluessel: string, text: string, hoehePruefen?: boolean }>} [ausbauZeilen]  Zeilen aus `ausbauZeilen` (A29)
 * @property {ReadonlyArray<string>} [geraeteNamen]  Namen je Gerätezeile mit Nummer gleicher Kessel („… (2)“)
 * @property {{ titel: string, texte: ReadonlyArray<string> }} [hinweise]  Volltext auf einer eigenen PDF-Seite (nicht im PNG)
 * @property {ReadonlyArray<string>} [projektZeilen]  Projektangaben aus dem Projektkopf (höchstens 2 Zeilen)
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
    ausbauAnzahl: zusatz.ausbauZeilen?.length ?? 0,
    projektAnzahl: zusatz.projektZeilen?.length ?? 0,
  };
}
