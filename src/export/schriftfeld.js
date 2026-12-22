import tokens from '../../design/tokens.json';
import { SCHMAL } from '../logik/format.js';
import { ausbauBlock, inhaltAusZusatz } from './layout.js';

const ELLIPSE = '…';
/** Fußnote im Geräteblock, wenn ein Gerät mit geschätzten Maßen dabei ist (DESIGN.md §16.5). */
const GESCHAETZT_FUSSNOTE = '≈ Maße geschätzt (vom Hersteller nicht veröffentlicht)';

const e = tokens.export;
const farbe = (name) => tokens.farbe[name].wert;
const schrift = (schnitt, groesse_px, familie) => `${schnitt} ${groesse_px}px ${familie}`;

/**
 * Kürzt `text` am Ende, bis er samt „…“ in `breite_px` passt. Gekürzt wird nach Codepunkten
 * (nie mitten in einem Zeichen außerhalb der Grundebene); Leerzeichen am Schnitt entfallen.
 * Passt selbst „…“ nicht, bleibt nur „…“ übrig.
 * @param {string} text
 * @param {number} breite_px
 * @param {(text: string) => number} misst Textbreite in Pixeln, in der Schrift, in der gezeichnet wird
 * @returns {string}
 */
export function kuerzeAufBreite(text, breite_px, misst) {
  if (misst(text) <= breite_px) return text;
  const zeichen = Array.from(text);
  while (zeichen.length > 0) {
    zeichen.pop();
    const kandidat = zeichen.join('').trimEnd() + ELLIPSE;
    if (misst(kandidat) <= breite_px) return kandidat;
  }
  return ELLIPSE;
}

/** Eine ausgefüllte Fläche; alle Linien und Rahmen werden so gezeichnet (nur `fillRect`, pixelgenau). */
function flaecheFuellen(ctx, farbWert, x, y, breite, hoehe) {
  ctx.fillStyle = farbWert;
  ctx.fillRect(x, y, breite, hoehe);
}

function schreibe(ctx, text, x, y, { font, farbWert, ausrichtung }) {
  ctx.font = font;
  ctx.fillStyle = farbWert;
  ctx.textAlign = ausrichtung;
  ctx.fillText(text, x, y);
}

/**
 * Kurzer Typname eines Geräts, wie ihn der Hersteller schreibt: „RHK-AK 150 P“, „MC202“ (ohne den Vorsatz
 * „Multizyklon“), „Aschebehälter 400 l“. Wird auch von der Oberfläche benutzt.
 * @param {{ bezeichnung: string }} zeile  Gerätezeile aus der Stückliste
 * @returns {string}
 */
export function typName(zeile) {
  return zeile.bezeichnung.replace(/^Multizyklon\s+/, '');
}

/**
 * Titel einer Geräte-Zeile: „RHK-AK 150 P · 150 kW“, „MC202 · für 150–200 kW“, Aschebehälter ohne doppelte
 * Literzahl („Aschebehälter 400 l“). Wird auch von der Oberfläche benutzt.
 * @param {{ bezeichnung: string, kennwert: string }} zeile  Gerätezeile aus der Stückliste
 * @returns {string}
 */
export function geraeteTitel(zeile) {
  const kurz = typName(zeile);
  const normal = (text) => text.replaceAll(SCHMAL, ' ');
  return normal(kurz).endsWith(normal(zeile.kennwert)) ? kurz : `${kurz} · ${zeile.kennwert}`;
}

/**
 * Hängt die Nummer aus den Gerätenamen an einen Titel an („Heizkessel 150 kW“ → „Heizkessel 150 kW (2)“).
 * Wird auch von der Oberfläche benutzt.
 * @param {string} titel  Titel aus `geraeteTitel`
 * @param {string} name   Name mit Nummer (Oberfläche: `geraeteNamen`)
 * @param {string} typ    ungezählter Typname derselben Zeile (`typName`)
 * @returns {string}
 */
export function nummerierterTitel(titel, name, typ) {
  return `${titel}${name.slice(typ.length)}`;
}

/** Bricht `text` an Wortgrenzen in höchstens `maxZeilen` Zeilen; die letzte wird bei Bedarf mit „…“ gekürzt. */
function umbrechen(text, breite_px, misst, maxZeilen) {
  const zeilen = [];
  let aktuell = '';
  for (const wort of text.split(' ')) {
    const kandidat = aktuell === '' ? wort : `${aktuell} ${wort}`;
    if (aktuell !== '' && misst(kandidat) > breite_px && zeilen.length < maxZeilen - 1) {
      zeilen.push(aktuell);
      aktuell = wort;
    } else {
      aktuell = kandidat;
    }
  }
  zeilen.push(kuerzeAufBreite(aktuell, breite_px, misst));
  return zeilen;
}

/**
 * Zeichnet das Schriftfeld (DESIGN.md §7) in die Fläche `flaeche` des Exportbilds:
 * Projektzeile, Metazeile (Datum, Kennung), die Stücklistenzeilen und die Fußzeile.
 * Mit `zusatz` kommen dazu (von oben nach unten): Zeile „Wandlagen“ nach dem Plattenmaß, der Geräteblock
 * (gleiche Kessel mit Nummer aus `geraeteNamen`), der Innenausbau-Block (A29), die Zeile „Prüfhinweise“ und der feste Prüfgrenzen-Hinweis über der Fußzeile (DESIGN.md §16.5, §20.6).
 * Die Fläche muss dafür aus `exportLayout` mit demselben Inhalt stammen (`inhaltAusZusatz`).
 * Fremder Text (Projektname) wird nur mit `fillText` gezeichnet, nie als Markup.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ projekt: string, datum: string, kennung: string, fusszeile: string }} kopf
 * @param {Array<{ bezeichnung: string, zahl: string, einheit: string }>} zeilen genau 7
 * @param {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} flaeche
 * @param {import('./layout.js').ExportZusatz | null} [zusatz]
 * @returns {void}
 * @throws {RangeError} wenn es nicht genau 7 Zeilen sind (die Höhe des Schriftfelds hängt daran)
 */
export function zeichneSchriftfeld(ctx, kopf, zeilen, flaeche, zusatz = null) {
  if (zeilen.length !== e.schriftfeldZeilenAnzahl) {
    throw new RangeError(`Das Schriftfeld braucht genau ${e.schriftfeldZeilenAnzahl} Zeilen, bekommen: ${zeilen.length}.`);
  }
  const links = flaeche.links_px;
  const oben = flaeche.oben_px;
  const breite = flaeche.breite_px;
  const unten = oben + flaeche.hoehe_px;
  const rechts = links + breite;
  const textLinks = links + e.schriftfeldInnen_px;
  const textRechts = rechts - e.schriftfeldInnen_px;
  const text = farbe('text');
  const leise = farbe('textLeise');
  const linie = farbe('linie');
  const familieText = tokens.schrift.familieText.wert;
  const familieZahl = tokens.schrift.familieZahl.wert;
  const normal = tokens.schrift.schnitt.normal;
  const kraeftig = tokens.schrift.schnitt.kraeftig;

  // Grund und Außenrahmen
  flaecheFuellen(ctx, e.hintergrund, links, oben, breite, flaeche.hoehe_px);
  const aussen = e.schriftfeldLinieAussen_px;
  flaecheFuellen(ctx, text, links, oben, breite, aussen);
  flaecheFuellen(ctx, text, links, unten - aussen, breite, aussen);
  flaecheFuellen(ctx, text, links, oben, aussen, flaeche.hoehe_px);
  flaecheFuellen(ctx, text, rechts - aussen, oben, aussen, flaeche.hoehe_px);

  ctx.textBaseline = 'middle';

  // Projektzeile: in der Projektschrift auf die Innenbreite gekürzt
  const projektFont = schrift(kraeftig, e.schriftProjekt_px, familieText);
  ctx.font = projektFont;
  const projekt = kuerzeAufBreite(kopf.projekt, breite - 2 * e.schriftfeldInnen_px, (t) => ctx.measureText(t).width);
  schreibe(ctx, projekt, textLinks, oben + e.schriftfeldProjekt_px / 2, { font: projektFont, farbWert: text, ausrichtung: 'left' });
  flaecheFuellen(ctx, linie, links, oben + e.schriftfeldProjekt_px, breite, e.schriftfeldLinieInnen_px);

  // Metazeile: Datum links, Kennung rechts
  const metaMitte = oben + e.schriftfeldProjekt_px + e.schriftfeldMeta_px / 2;
  const metaFont = schrift(normal, e.schriftMeta_px, familieZahl);
  schreibe(ctx, kopf.datum, textLinks, metaMitte, { font: metaFont, farbWert: leise, ausrichtung: 'left' });
  schreibe(ctx, kopf.kennung, textRechts, metaMitte, { font: metaFont, farbWert: text, ausrichtung: 'right' });
  const zeilenAnfang = oben + e.schriftfeldProjekt_px + e.schriftfeldMeta_px;
  flaecheFuellen(ctx, text, links, zeilenAnfang, breite, aussen);

  const bezeichnungFont = schrift(normal, e.schriftBezeichnung_px, familieText);
  const wertFont = schrift(kraeftig, e.schriftWert_px, familieText);
  const misst = (t) => ctx.measureText(t).width;
  /** Trennlinie am unteren Rand einer Zeile, die bei `zeilenOben` beginnt und `hoehe` hoch ist. */
  const trennlinie = (zeilenOben, hoehe) =>
    flaecheFuellen(ctx, linie, links, zeilenOben + hoehe - e.schriftfeldLinieInnen_px, breite, e.schriftfeldLinieInnen_px);

  // Stücklistenzeilen: Bezeichnung links; Zahl und Einheit rechtsbündig. Die Zeile „Wandlagen“ steht
  // direkt nach dem Plattenmaß (DESIGN.md §16.5).
  const grundzeilen = zusatz?.wandlagenZeile === undefined
    ? zeilen
    : [zeilen[0], zusatz.wandlagenZeile, ...zeilen.slice(1)];
  grundzeilen.forEach((zeile, index) => {
    const zeilenOben = zeilenAnfang + index * e.schriftfeldZeile_px;
    const mitte = zeilenOben + e.schriftfeldZeile_px / 2;
    schreibe(ctx, zeile.bezeichnung, textLinks, mitte, { font: bezeichnungFont, farbWert: leise, ausrichtung: 'left' });
    let zahlRechts = textRechts;
    if (zeile.einheit !== '') {
      schreibe(ctx, zeile.einheit, textRechts, mitte, { font: wertFont, farbWert: text, ausrichtung: 'right' });
      // Zwischen Zahl und Einheit steht das schmale Leerzeichen (ARCHITEKTUR.md §5).
      zahlRechts -= ctx.measureText(zeile.einheit).width + ctx.measureText(SCHMAL).width;
    }
    schreibe(ctx, zeile.zahl, zahlRechts, mitte, { font: wertFont, farbWert: text, ausrichtung: 'right' });
    trennlinie(zeilenOben, e.schriftfeldZeile_px);
  });
  let y = zeilenAnfang + grundzeilen.length * e.schriftfeldZeile_px;

  // Projektangaben (Projektkopf): Kopfzeile wie beim Geräteblock, dann höchstens zwei Zeilen fremder Text,
  // nur mit fillText gezeichnet und auf die Breite gekürzt.
  const projektZeilen = zusatz?.projektZeilen ?? [];
  if (projektZeilen.length > 0) {
    const kopfFont = schrift(kraeftig, tokens.schrift.groesse.abschnitt.px, familieText);
    schreibe(ctx, 'Projektangaben'.toLocaleUpperCase('de-DE'), textLinks, y + e.schriftfeldGeraeteKopf_px / 2, { font: kopfFont, farbWert: leise, ausrichtung: 'left' });
    trennlinie(y, e.schriftfeldGeraeteKopf_px);
    y += e.schriftfeldGeraeteKopf_px;
    const zeilenFont = schrift(normal, e.schriftMeta_px, familieText);
    ctx.font = zeilenFont;
    for (const zeile of projektZeilen) {
      schreibe(ctx, kuerzeAufBreite(zeile, breite - 2 * e.schriftfeldInnen_px, misst), textLinks, y + e.schriftfeldGeraetZeile_px / 2, { font: zeilenFont, farbWert: text, ausrichtung: 'left' });
      trennlinie(y, e.schriftfeldGeraetZeile_px);
      y += e.schriftfeldGeraetZeile_px;
    }
  }

  // Geräteblock: Kopfzeile „Heiztechnik“, je Gerät Titel links und Einbringmaße rechts, bei vielen Geräten „und n weitere“.
  const geraete = zusatz?.geraeteZeilen ?? [];
  if (geraete.length > 0) {
    const kopfMitte = y + e.schriftfeldGeraeteKopf_px / 2;
    const kopfFont = schrift(kraeftig, tokens.schrift.groesse.abschnitt.px, familieText);
    schreibe(ctx, 'Heiztechnik'.toLocaleUpperCase('de-DE'), textLinks, kopfMitte, { font: kopfFont, farbWert: leise, ausrichtung: 'left' });
    if (geraete.some((g) => g.geschaetzt)) {
      schreibe(ctx, GESCHAETZT_FUSSNOTE, textRechts, kopfMitte, {
        font: schrift(normal, e.schriftFuss_px, familieText), farbWert: leise, ausrichtung: 'right',
      });
    }
    trennlinie(y, e.schriftfeldGeraeteKopf_px);
    y += e.schriftfeldGeraeteKopf_px;

    const geraeteFont = schrift(normal, e.schriftMeta_px, familieText);
    const sichtbar = geraete.slice(0, e.schriftfeldGeraeteMax);
    const namen = zusatz?.geraeteNamen;
    for (const [index, geraet] of sichtbar.entries()) {
      const mitte = y + e.schriftfeldGeraetZeile_px / 2;
      const masse = geraet.geschaetzt ? `≈ ${geraet.masse}` : geraet.masse;
      ctx.font = geraeteFont;
      const masseBreite = misst(masse);
      const titelBreite = breite - 3 * e.schriftfeldInnen_px - masseBreite;
      const titel = namen === undefined ? geraeteTitel(geraet) : nummerierterTitel(geraeteTitel(geraet), namen[index], typName(geraet));
      schreibe(ctx, kuerzeAufBreite(titel, titelBreite, misst), textLinks, mitte, { font: geraeteFont, farbWert: text, ausrichtung: 'left' });
      schreibe(ctx, masse, textRechts, mitte, { font: geraeteFont, farbWert: leise, ausrichtung: 'right' });
      trennlinie(y, e.schriftfeldGeraetZeile_px);
      y += e.schriftfeldGeraetZeile_px;
    }
    if (geraete.length > sichtbar.length) {
      schreibe(ctx, `und ${geraete.length - sichtbar.length} weitere`, textLinks, y + e.schriftfeldGeraetZeile_px / 2, { font: geraeteFont, farbWert: leise, ausrichtung: 'left' });
      trennlinie(y, e.schriftfeldGeraetZeile_px);
      y += e.schriftfeldGeraetZeile_px;
    }
  }

  // Innenausbau-Block (A29): Kopfzeile wie beim Geräteblock, je Ausbauzeile ihr Text; was nicht unter die
  // Höchsthöhe passt, steht als „und n weitere“ (Anzahl aus derselben Rechnung wie exportLayout).
  const ausbau = zusatz?.ausbauZeilen ?? [];
  if (ausbau.length > 0) {
    const { sichtbar } = ausbauBlock(inhaltAusZusatz(zusatz));
    const kopfFont = schrift(kraeftig, tokens.schrift.groesse.abschnitt.px, familieText);
    schreibe(ctx, 'Innenausbau'.toLocaleUpperCase('de-DE'), textLinks, y + e.schriftfeldGeraeteKopf_px / 2, { font: kopfFont, farbWert: leise, ausrichtung: 'left' });
    trennlinie(y, e.schriftfeldGeraeteKopf_px);
    y += e.schriftfeldGeraeteKopf_px;
    const zeilenFont = schrift(normal, e.schriftMeta_px, familieText);
    ctx.font = zeilenFont;
    for (const zeile of ausbau.slice(0, sichtbar)) {
      schreibe(ctx, kuerzeAufBreite(zeile.text, breite - 2 * e.schriftfeldInnen_px, misst), textLinks, y + e.schriftfeldGeraetZeile_px / 2, { font: zeilenFont, farbWert: text, ausrichtung: 'left' });
      trennlinie(y, e.schriftfeldGeraetZeile_px);
      y += e.schriftfeldGeraetZeile_px;
    }
    if (ausbau.length > sichtbar) {
      // Eine Kamin-Warnung darf auch in den nicht gezeigten Zeilen nicht verloren gehen (das PNG hat keine Hinweisseite)
      const warnung = ausbau.slice(sichtbar).some((z) => z.hoehePruefen) ? ' – Kaminhöhe prüfen' : '';
      schreibe(ctx, `und ${ausbau.length - sichtbar} weitere${warnung}`, textLinks, y + e.schriftfeldGeraetZeile_px / 2, { font: zeilenFont, farbWert: leise, ausrichtung: 'left' });
      trennlinie(y, e.schriftfeldGeraetZeile_px);
      y += e.schriftfeldGeraetZeile_px;
    }
  }

  // Offene Prüfhinweise: ehrlich gegenüber dem Kunden, eine Skizze mit offenen Punkten
  const offen = zusatz?.pruefhinweise ?? 0;
  if (offen > 0) {
    const mitte = y + e.schriftfeldZeile_px / 2;
    schreibe(ctx, 'Prüfhinweise', textLinks, mitte, { font: bezeichnungFont, farbWert: leise, ausrichtung: 'left' });
    schreibe(ctx, `${offen} offen`, textRechts, mitte, { font: wertFont, farbWert: farbe('warnung'), ausrichtung: 'right' });
    trennlinie(y, e.schriftfeldZeile_px);
    y += e.schriftfeldZeile_px;
  }

  // Fester Hinweis zu den Prüfgrenzen: zwei Zeilen, nie abgeschnitten (umbrochen, nur im Notfall gekürzt)
  const hinweisText = zusatz?.pruefgrenzen;
  if (typeof hinweisText === 'string' && hinweisText !== '') {
    const hinweisFont = schrift(normal, e.schriftFuss_px, familieText);
    ctx.font = hinweisFont;
    const zeileHoehe = e.schriftfeldPruefgrenzen_px / 2;
    umbrechen(hinweisText, breite - 2 * e.schriftfeldInnen_px, misst, 2).forEach((hinweisZeile, index) => {
      schreibe(ctx, hinweisZeile, textLinks, y + (index + 0.5) * zeileHoehe, { font: hinweisFont, farbWert: leise, ausrichtung: 'left' });
    });
  }

  // Fußzeile: immer am unteren Rand, auch wenn das Schriftfeld nach oben gewachsen ist
  schreibe(ctx, kopf.fusszeile, textLinks, unten - e.schriftfeldFuss_px / 2, {
    font: schrift(normal, e.schriftFuss_px, familieText),
    farbWert: leise,
    ausrichtung: 'left',
  });
}
