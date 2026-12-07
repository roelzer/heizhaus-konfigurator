import tokens from '../../design/tokens.json';

// DIN A4 quer in Millimetern (ISO 216); `tokens.export.pdfFormat` nennt das Format nur als Text.
const SEITE_BREITE_mm = 297;
const SEITE_HOEHE_mm = 210;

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
 * Setzt das Exportbild mittig auf eine A4-Seite quer (Rand links/rechts aus den Tokens, Höhe proportional).
 * Fremder Text (Titel) geht nur über `setProperties`, das ihn maskiert.
 * @param {string} pngDataUrl
 * @param {number} breite_px Breite des Bildes (für das Seitenverhältnis)
 * @param {number} hoehe_px Höhe des Bildes
 * @param {string} titel Dokumenttitel
 * @param {() => Promise<{ jsPDF: Function }>} [lader]
 * @returns {Promise<Blob>}
 */
export async function erzeugePdf(pngDataUrl, breite_px, hoehe_px, titel, lader = ladePdfModul) {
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
  dokument.setProperties({ title: titel });
  return dokument.output('blob');
}
