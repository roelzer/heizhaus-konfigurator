import tokens from '../../design/tokens.json';
import { exportLayout, inhaltAusZusatz } from './layout.js';
import { zeichneSchriftfeld } from './schriftfeld.js';
import { istBildLeer } from './leer.js';
import { ladePdfModul, erzeugePdf } from './pdf.js';
import { dateiHerunterladen } from './download.js';

/**
 * @typedef {{ dataUrl: string, breite_px: number, hoehe_px: number }} Aufnahme
 * @typedef {{ projekt: string, datum: string, kennung: string, fusszeile: string }} Kopf
 * @typedef {{ schluessel: string, bezeichnung: string, zahl: string, einheit: string, wert: string }} Zeile
 * @typedef {{
 *   ladeBild: (dataUrl: string) => Promise<CanvasImageSource>,
 *   erzeugeCanvas: (breite_px: number, hoehe_px: number) => HTMLCanvasElement,
 *   ladePdfModul: () => Promise<{ jsPDF: Function }>,
 *   herunterladen: (blob: Blob, dateiname: string) => void,
 * }} Hilfen
 */

/** Die echten Browser-Bausteine; Tests übergeben stattdessen Attrappen. */
export const browserHilfen = {
  ladeBild(dataUrl) {
    return new Promise((erfuellt, abgelehnt) => {
      const bild = new Image();
      bild.onload = () => erfuellt(bild);
      bild.onerror = () => abgelehnt(new Error('Das Bild konnte nicht geladen werden.'));
      bild.src = dataUrl;
    });
  },
  erzeugeCanvas(breite_px, hoehe_px) {
    const canvas = document.createElement('canvas');
    canvas.width = breite_px;
    canvas.height = hoehe_px;
    return canvas;
  },
  ladePdfModul,
  herunterladen: dateiHerunterladen,
};

/**
 * Titel des PDF-Dokuments: Projektzeile und Kennung, ungekürzt.
 * @param {Kopf} kopf
 * @returns {string}
 */
export function pdfTitel(kopf) {
  return `${kopf.projekt} – ${kopf.kennung}`;
}

function exportFehler(code, text, ursache) {
  const fehler = new Error(text, { cause: ursache });
  fehler.code = code;
  return fehler;
}

/** Führt einen Schritt aus; jeder Fehler daraus kommt mit Kennung und ursprünglicher Ursache heraus. */
async function mitKennung(code, text, schritt) {
  try {
    return await schritt();
  } catch (ursache) {
    throw exportFehler(code, text, ursache);
  }
}

function zeichneRahmen(ctx, rahmen) {
  const linie = tokens.export.rahmen_px;
  ctx.fillStyle = tokens.export.rahmenFarbe;
  ctx.fillRect(rahmen.links_px, rahmen.oben_px, rahmen.breite_px, linie);
  ctx.fillRect(rahmen.links_px, rahmen.oben_px + rahmen.hoehe_px - linie, rahmen.breite_px, linie);
  ctx.fillRect(rahmen.links_px, rahmen.oben_px, linie, rahmen.hoehe_px);
  ctx.fillRect(rahmen.links_px + rahmen.breite_px - linie, rahmen.oben_px, linie, rahmen.hoehe_px);
}

function canvasAlsPng(canvas) {
  return new Promise((erfuellt, abgelehnt) => {
    canvas.toBlob((blob) => {
      if (blob === null) abgelehnt(new Error('Der Browser lieferte kein PNG-Bild.'));
      else erfuellt(blob);
    }, 'image/png');
  });
}

/**
 * Baut das Exportbild (Aufnahme, Rahmen, Schriftfeld) und speichert es als PNG oder PDF.
 * Jeder Fehler hat eine Kennung `code`: `BILD_LEER` (Aufnahme ohne Inhalt), `BILD_FEHLER`, `PDF_FEHLER`.
 * @param {'png'|'pdf'} art
 * @param {Aufnahme} aufnahme
 * @param {Kopf} kopf
 * @param {Zeile[]} zeilen
 * @param {string} dateiname
 * @param {Hilfen} [hilfen]
 * @param {import('./layout.js').ExportZusatz | null} [zusatz]  Wandlagen, Geräteblock, Prüfhinweise, Prüfgrenzen; ohne bleibt das Schriftfeld wie bisher
 * @returns {Promise<void>}
 */
export async function exportiere(art, aufnahme, kopf, zeilen, dateiname, hilfen = browserHilfen, zusatz = null) {
  if (art !== 'png' && art !== 'pdf') throw new RangeError(`Unbekannte Exportart: ${String(art)}`);
  const layout = exportLayout(inhaltAusZusatz(zusatz));
  const bildFehler = 'Die Aufnahme konnte nicht zum Exportbild verarbeitet werden.';

  const bild = await mitKennung('BILD_FEHLER', 'Die Aufnahme konnte nicht geladen werden.', () => hilfen.ladeBild(aufnahme.dataUrl));

  const { canvas, ctx, pixel } = await mitKennung('BILD_FEHLER', bildFehler, async () => {
    const leinwand = hilfen.erzeugeCanvas(layout.bild.breite_px, layout.bild.hoehe_px);
    const kontext = leinwand.getContext('2d');
    if (kontext === null) throw new Error('Keine 2D-Zeichenfläche verfügbar.');
    kontext.drawImage(bild, layout.bild.links_px, layout.bild.oben_px, layout.bild.breite_px, layout.bild.hoehe_px);
    const daten = kontext.getImageData(layout.bild.links_px, layout.bild.oben_px, layout.bild.breite_px, layout.bild.hoehe_px);
    return { canvas: leinwand, ctx: kontext, pixel: daten.data };
  });

  // Vor Rahmen und Schriftfeld prüfen: Danach wäre jedes Bild „nicht leer“.
  if (istBildLeer(pixel)) {
    throw exportFehler('BILD_LEER', 'Die Aufnahme enthält kein Bild.');
  }

  await mitKennung('BILD_FEHLER', bildFehler, () => {
    zeichneRahmen(ctx, layout.rahmen);
    zeichneSchriftfeld(ctx, kopf, zeilen, layout.schriftfeld, zusatz);
  });

  let blob;
  if (art === 'png') {
    blob = await mitKennung('BILD_FEHLER', 'Das PNG-Bild konnte nicht erzeugt werden.', () => canvasAlsPng(canvas));
  } else {
    blob = await mitKennung('PDF_FEHLER', 'Das PDF konnte nicht erzeugt werden.', () =>
      erzeugePdf(canvas.toDataURL('image/png'), layout.bild.breite_px, layout.bild.hoehe_px, pdfTitel(kopf), hilfen.ladePdfModul, zusatz?.hinweise ?? null),
    );
  }

  await mitKennung(art === 'png' ? 'BILD_FEHLER' : 'PDF_FEHLER', 'Die Datei konnte nicht gespeichert werden.', () =>
    hilfen.herunterladen(blob, dateiname),
  );
}
