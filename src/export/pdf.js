import tokens from '../../design/tokens.json';
import { SCHMAL } from '../logik/format.js';

// DIN A4 quer in Millimetern (ISO 216); `tokens.export.pdfFormat` nennt das Format nur als Text.
const SEITE_BREITE_mm = 297;
const SEITE_HOEHE_mm = 210;

// Hinweisseite hinter dem Plan (Millimeter, Schriftgrade in Punkt).
const HINWEIS_TITEL_pt = 16;
const HINWEIS_TEXT_pt = 11;
const HINWEIS_ZEILE_mm = 5.5;
const HINWEIS_ABSTAND_mm = 4;
const HINWEIS_START_mm = 34;

let modulVersprechen = null;

/**
 * Lädt jsPDF erst bei Bedarf (der Download der Seite bleibt klein). Das Versprechen wird
 * zwischengespeichert; bei einem Fehlschlag wird der Speicher geleert, damit der nächste Versuch neu lädt.
 * @returns {Promise<{ jsPDF: typeof import('jspdf').jsPDF }>}
 */
export function ladePdfModul() {
  if (modulVersprechen === null) {
    modulVersprechen = import('jspdf').catch((fehler) => {
      modulVersprechen = null;
      throw fehler;
    });
  }
  return modulVersprechen;
}

/**
 * Lädt jsPDF im Hintergrund vor. Wird nie abgelehnt: Scheitert das Vorladen, lädt der Export später neu
 * und meldet dort einen echten Fehler. Das ist die einzige Stelle, an der ein Fehler nur gewarnt wird.
 * @returns {Promise<void>}
 */
export async function ladePdfModulVor() {
  try {
    await ladePdfModul();
  } catch (fehler) {
    console.warn('jsPDF konnte nicht vorgeladen werden; es wird beim Export erneut geladen.', fehler);
  }
}

/**
 * Hinweise im Volltext auf eigenen Seiten hinter dem Plan; bei vielen Hinweisen folgen weitere Seiten.
 * Die Standardschrift des PDFs kennt kein schmales Leerzeichen, darum steht dort ein geschütztes.
 */
function schreibeHinweise(dokument, titel, hinweise) {
  const rand_mm = 2 * tokens.export.pdfRand_mm;
  let y_mm = Infinity;
  dokument.setFont('helvetica', 'normal');
  for (const hinweis of hinweise) {
    dokument.setFontSize(HINWEIS_TEXT_pt);
    const zeilen = dokument.splitTextToSize(hinweis.replaceAll(SCHMAL, '\u00A0'), SEITE_BREITE_mm - 2 * rand_mm);
    if (y_mm + zeilen.length * HINWEIS_ZEILE_mm > SEITE_HOEHE_mm - rand_mm) {
      dokument.addPage('a4', 'landscape');
      dokument.setFontSize(HINWEIS_TITEL_pt);
      dokument.text(titel, rand_mm, rand_mm + HINWEIS_ABSTAND_mm);
      dokument.setFontSize(HINWEIS_TEXT_pt);
      y_mm = HINWEIS_START_mm;
    }
    for (const zeile of zeilen) {
      dokument.text(zeile, rand_mm, y_mm);
      y_mm += HINWEIS_ZEILE_mm;
    }
    y_mm += HINWEIS_ABSTAND_mm;
  }
}

/**
 * Setzt das Exportbild mittig auf eine A4-Seite quer (Rand links/rechts aus den Tokens, Höhe proportional).
 * Fremder Text (Titel) geht nur über `setProperties`, das ihn maskiert.
 * @param {string} pngDataUrl
 * @param {number} breite_px Breite des Bildes (für das Seitenverhältnis)
 * @param {number} hoehe_px Höhe des Bildes
 * @param {string} titel Dokumenttitel
 * @param {() => Promise<{ jsPDF: Function }>} [lader]
 * @param {{ titel: string, texte: ReadonlyArray<string> } | null} [hinweise]  eigene Seite hinter dem Plan; null = nur der Plan
 * @returns {Promise<Blob>}
 */
export async function erzeugePdf(pngDataUrl, breite_px, hoehe_px, titel, lader = ladePdfModul, hinweise = null) {
  const { jsPDF } = await lader();
  const bildBreite_mm = SEITE_BREITE_mm - 2 * tokens.export.pdfRand_mm;
  const bildHoehe_mm = bildBreite_mm * (hoehe_px / breite_px);
  const dokument = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  dokument.addImage(
    pngDataUrl,
    'PNG',
    (SEITE_BREITE_mm - bildBreite_mm) / 2,
    (SEITE_HOEHE_mm - bildHoehe_mm) / 2,
    bildBreite_mm,
    bildHoehe_mm,
  );
  if (hinweise !== null) schreibeHinweise(dokument, hinweise.titel, hinweise.texte);
  dokument.setProperties({ title: titel });
  return dokument.output('blob');
}
