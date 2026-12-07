// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { jsPDF } from 'jspdf';
import { exportiere, pdfTitel, browserHilfen } from '../../src/export/export.js';
import { ladePdfModul } from '../../src/export/pdf.js';
import { istBildLeer } from '../../src/export/leer.js';
import { PNG_1X1, KOPF, KOPF_STANDARD, ZEILEN_2X1, erzeugeFakeKontext, leseTitel } from './hilfsmittel.js';

// Echte Funktion, aber beobachtbar: so sieht der Test, dass exportiere die Leer-Prüfung wirklich ausführt.
vi.mock('../../src/export/leer.js', { spy: true });

const AUFNAHME = { dataUrl: PNG_1X1, breite_px: 1600, hoehe_px: 1000 };
const DATEINAME = 'heizhaus_2x1_2026-12-02-1430';

function uneinheitlichePixel() {
  const pixel = new Uint8ClampedArray(4 * 4).fill(255);
  pixel[0] = 10;
  return pixel;
}

/** Hilfen mit Zeichenflächen-Ersatz; `optionen` überschreibt einzelne Teile. */
function erzeugeHilfen({ pixel = uneinheitlichePixel(), toBlobErgebnis = 'blob', dataUrl = PNG_1X1, ...ueberschreibe } = {}) {
  const ctx = erzeugeFakeKontext({ pixel });
  const blob = new Blob(['png'], { type: 'image/png' });
  const canvas = {
    getContext: vi.fn(() => ctx),
    toBlob: vi.fn((rueckruf) => rueckruf(toBlobErgebnis === 'blob' ? blob : null)),
    toDataURL: vi.fn(() => dataUrl),
  };
  const bild = { name: 'geladenes-bild' };
  const hilfen = {
    ladeBild: vi.fn(async () => bild),
    erzeugeCanvas: vi.fn((breite_px, hoehe_px) => {
      canvas.width = breite_px;
      canvas.height = hoehe_px;
      return canvas;
    }),
    ladePdfModul: vi.fn(async () => ({ jsPDF })),
    herunterladen: vi.fn(),
    ...ueberschreibe,
  };
  return { hilfen, ctx, canvas, bild, blob };
}

async function codeVon(versprechen) {
  try {
    await versprechen;
  } catch (fehler) {
    return fehler;
  }
  throw new Error('erwartet: abgelehnt, war aber erfüllt');
}

beforeEach(() => {
  vi.mocked(istBildLeer).mockClear();
});

describe('pdfTitel (A12)', () => {
  // Rot, wenn Kennung oder Gedankenstrich fehlen oder der Name gekürzt wird.
  it('test_a12_pdf_titel: „{Projekt} – {Kennung}“, ungekürzt', () => {
    expect(pdfTitel({ ...KOPF, projekt: 'Heizhaus Nahwärme Nord', kennung: '2\u202F×\u202F1' })).toBe(
      'Heizhaus Nahwärme Nord – 2\u202F×\u202F1',
    );
    expect(pdfTitel(KOPF_STANDARD)).toBe('Heizhaus – Konfiguration – 2\u202F×\u202F1');
    const lang = 'L'.repeat(60);
    expect(pdfTitel({ ...KOPF, projekt: lang })).toBe(`${lang} – 2\u202F×\u202F1`);
  });
});

describe('exportiere (A7)', () => {
  // Rot, wenn das Bild nicht bildfüllend gezeichnet wird oder Rahmen/Schriftfeld fehlen oder nichts heruntergeladen wird.
  it('test_a7_exportiere_ok: PNG – Aufnahme bildfüllend, Rahmen und Schriftfeld darüber, ein Download mit Blob und Dateiname', async () => {
    const { hilfen, ctx, canvas, bild, blob } = erzeugeHilfen();
    await exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.png`, hilfen);

    expect(hilfen.ladeBild).toHaveBeenCalledExactlyOnceWith(PNG_1X1);
    expect(hilfen.erzeugeCanvas).toHaveBeenCalledExactlyOnceWith(1600, 1000);
    expect(canvas.getContext).toHaveBeenCalledWith('2d');
    expect(ctx.bilder).toEqual([[bild, 0, 0, 1600, 1000]]);
    expect(ctx.abgefragt).toEqual({ x: 0, y: 0, breite: 1600, hoehe: 1000 });
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png');

    // Schriftfeld ist gezeichnet (Projektzeile) und der Rahmen: oberer Rand 24/24, 1552 breit, 2 hoch.
    expect(ctx.texte.map((t) => t.text)).toContain('Heizhaus Nahwärme Nord');
    expect(ctx.rechtecke).toContainEqual(expect.objectContaining({ x: 24, y: 24, breite: 1552, hoehe: 2 }));
    expect(ctx.rechtecke).toContainEqual(expect.objectContaining({ x: 24, y: 974, breite: 1552, hoehe: 2 }));
    expect(ctx.rechtecke).toContainEqual(expect.objectContaining({ x: 24, y: 24, breite: 2, hoehe: 952 }));
    expect(ctx.rechtecke).toContainEqual(expect.objectContaining({ x: 1574, y: 24, breite: 2, hoehe: 952 }));

    expect(hilfen.herunterladen).toHaveBeenCalledExactlyOnceWith(blob, `${DATEINAME}.png`);
  });

  // Rot, wenn die Leer-Prüfung erst nach dem Zeichnen von Rahmen und Schriftfeld läuft
  // (dann wäre jedes Bild „nicht leer“) oder wenn trotz leerem Bild heruntergeladen wird.
  it('test_a7_exportiere_leer: gleichförmige Pixel → BILD_LEER, Prüfung vor Rahmen und Schriftfeld, kein Download', async () => {
    const pixel = new Uint8ClampedArray(16).fill(255);
    const { hilfen, ctx } = erzeugeHilfen({ pixel });
    const fehler = await codeVon(exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.png`, hilfen));

    expect(fehler).toBeInstanceOf(Error);
    expect(fehler.code).toBe('BILD_LEER');
    expect(istBildLeer).toHaveBeenCalledTimes(1);
    expect(istBildLeer).toHaveBeenCalledWith(pixel);
    expect(ctx.texte).toEqual([]);
    expect(ctx.rechtecke).toEqual([]);
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_exportiere_bild_laden: Fehler beim Laden der Aufnahme → BILD_FEHLER, Ursache bleibt erhalten', async () => {
    const ursache = new Error('kaputt');
    const { hilfen } = erzeugeHilfen({ ladeBild: vi.fn(async () => Promise.reject(ursache)) });
    const fehler = await codeVon(exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.png`, hilfen));
    expect(fehler.code).toBe('BILD_FEHLER');
    expect(fehler.cause).toBe(ursache);
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_exportiere_toblob_fehler: toBlob liefert null → BILD_FEHLER, kein Download', async () => {
    const { hilfen } = erzeugeHilfen({ toBlobErgebnis: null });
    const fehler = await codeVon(exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.png`, hilfen));
    expect(fehler.code).toBe('BILD_FEHLER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_exportiere_zeichnen_fehler: scheitert das Zeichnen des Schriftfelds → BILD_FEHLER (nicht ein Fehler ohne Kennung)', async () => {
    const { hilfen } = erzeugeHilfen();
    const fehler = await codeVon(exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1.slice(0, 3), `${DATEINAME}.png`, hilfen));
    expect(fehler.code).toBe('BILD_FEHLER');
    expect(fehler.cause).toBeInstanceOf(RangeError);
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_exportiere_pdf_ladefehler: ladePdfModul lehnt ab → PDF_FEHLER, kein Download', async () => {
    const ursache = new Error('offline');
    const { hilfen } = erzeugeHilfen({ ladePdfModul: vi.fn(() => Promise.reject(ursache)) });
    const fehler = await codeVon(exportiere('pdf', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.pdf`, hilfen));
    expect(fehler.code).toBe('PDF_FEHLER');
    expect(fehler.cause).toBe(ursache);
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  // Rot, wenn das PDF ein anderes Bild, einen anderen Titel oder eine falsche Größe bekommt.
  it('test_a7_exportiere_pdf_ok: PDF – Canvas als PNG, 277 × 173,125 mm, Titel „{Projekt} – {Kennung}“, ein Download', async () => {
    const spion = vi.spyOn(jsPDF.API, 'addImage');
    const { hilfen, canvas } = erzeugeHilfen();
    await exportiere('pdf', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.pdf`, hilfen);

    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
    expect(spion.mock.calls[0]).toEqual([PNG_1X1, 'PNG', 10, 18.4375, 277, 173.125]);
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
    const [blob, name] = hilfen.herunterladen.mock.calls[0];
    expect(name).toBe(`${DATEINAME}.pdf`);
    expect(blob.type).toBe('application/pdf');
    expect(leseTitel(new Uint8Array(await blob.arrayBuffer()))).toBe('Heizhaus Nahwärme Nord – 2\u202F×\u202F1');
    spion.mockRestore();
  });

  it('test_a7_exportiere_download_fehler: scheitert der Download → Fehler mit der Kennung der Art', async () => {
    const ursache = new Error('Download gesperrt');
    const png = erzeugeHilfen({ herunterladen: vi.fn(() => { throw ursache; }) });
    const fehlerPng = await codeVon(exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.png`, png.hilfen));
    expect(fehlerPng.code).toBe('BILD_FEHLER');
    expect(fehlerPng.cause).toBe(ursache);

    const pdf = erzeugeHilfen({ herunterladen: vi.fn(() => { throw ursache; }) });
    const fehlerPdf = await codeVon(exportiere('pdf', AUFNAHME, KOPF, ZEILEN_2X1, `${DATEINAME}.pdf`, pdf.hilfen));
    expect(fehlerPdf.code).toBe('PDF_FEHLER');
  });

  it('test_a7_exportiere_art: eine unbekannte Art wird abgelehnt, bevor irgendetwas geladen wird', async () => {
    const { hilfen } = erzeugeHilfen();
    await expect(exportiere('gif', AUFNAHME, KOPF, ZEILEN_2X1, 'x.gif', hilfen)).rejects.toThrow(RangeError);
    expect(hilfen.ladeBild).not.toHaveBeenCalled();
  });

  it('test_a7_exportiere_ohne_waende: ein Export ohne Wände und Dach ist erlaubt (Zeilen mit „–“ und „nein“)', async () => {
    const leereZeilen = ZEILEN_2X1.map((z) => (['dachflaeche', 'umbauterRaum', 'innenraum'].includes(z.schluessel)
      ? { ...z, zahl: '–', einheit: '', wert: '–' }
      : z.schluessel === 'flachdach' ? { ...z, zahl: 'nein', wert: 'nein' } : z));
    const { hilfen, ctx } = erzeugeHilfen();
    await exportiere('png', AUFNAHME, KOPF, leereZeilen, `${DATEINAME}.png`, hilfen);
    expect(ctx.texte.map((t) => t.text)).toContain('nein');
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
  });
});

describe('browserHilfen (A7)', () => {
  it('test_a7_browserhilfen_pdfmodul: nutzt das zwischengespeicherte Laden aus pdf.js', () => {
    expect(browserHilfen.ladePdfModul).toBe(ladePdfModul);
  });

  it('test_a7_browserhilfen_canvas: erzeugeCanvas liefert eine Zeichenfläche in der verlangten Größe', () => {
    const canvas = browserHilfen.erzeugeCanvas(1600, 1000);
    expect(canvas.tagName).toBe('CANVAS');
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1000);
  });

  it('test_a7_browserhilfen_ladebild: ladeBild liefert das fertig geladene Bild, bei Ladefehler wird abgelehnt', async () => {
    const adressen = [];
    class BildAttrappe {
      set src(wert) {
        adressen.push(wert);
        queueMicrotask(() => (wert.startsWith('data:image/png') ? this.onload() : this.onerror(new Event('error'))));
      }
    }
    vi.stubGlobal('Image', BildAttrappe);
    try {
      const bild = await browserHilfen.ladeBild(PNG_1X1);
      expect(bild).toBeInstanceOf(BildAttrappe);
      await expect(browserHilfen.ladeBild('data:text/plain,kaputt')).rejects.toThrow();
      expect(adressen).toEqual([PNG_1X1, 'data:text/plain,kaputt']);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
