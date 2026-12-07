import { describe, it, expect, vi, afterEach } from 'vitest';
import { jsPDF } from 'jspdf';
import { erzeugePdf } from '../../src/export/pdf.js';
import { PNG_1X1, leseTitel, pdfOhneTitel } from './hilfsmittel.js';

const echterLader = async () => ({ jsPDF });

async function bytesVon(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

describe('PDF erzeugen (A7)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Rot, wenn Format, Seitenzahl oder Dateiende nicht stimmen (z. B. Hochformat, zwei Seiten, abgeschnittene Ausgabe).
  it('test_a7_pdf: gültiges PDF, eine Seite A4 quer', async () => {
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, 'Titel', echterLader);
    expect(blob.type).toBe('application/pdf');
    const text = Buffer.from(await bytesVon(blob)).toString('latin1');
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text.match(/\/Type \/Page(?![s\w])/g)).toHaveLength(1);
    // jsPDF schreibt die Punktmaße mit vielen Nachkommastellen (A4 quer = 841,89 × 595,28 pt)
    const seite = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text);
    expect(seite).not.toBeNull();
    expect(Number(seite[1])).toBeCloseTo(841.89, 2);
    expect(Number(seite[2])).toBeCloseTo(595.28, 2);
  });

  // Rot, wenn Rand, Mitte oder Seitenverhältnis falsch berechnet werden.
  it('test_a7_pdf_bildlage: Bild 277 × 173,125 mm bei x 10, y 18,4375', async () => {
    // jsPDF kopiert seine Methoden beim Anlegen eines Dokuments aus `jsPDF.API` auf die Instanz;
    // auf `jsPDF.prototype` gibt es kein `addImage`.
    const spion = vi.spyOn(jsPDF.API, 'addImage');
    await erzeugePdf(PNG_1X1, 1600, 1000, 'Titel', echterLader);
    expect(spion).toHaveBeenCalledTimes(1);
    expect(spion.mock.calls[0]).toEqual([PNG_1X1, 'PNG', 10, 18.4375, 277, 173.125]);
  });

  it('test_a7_pdf_titel_zuruecklesen: Gedankenstrich und schmale Leerzeichen kommen unverändert zurück', async () => {
    const titel = 'Heizhaus – Konfiguration – 2\u202F×\u202F1';
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, titel, echterLader);
    expect(leseTitel(await bytesVon(blob))).toBe(titel);
  });

  it('test_a7_pdf_sonderzeichen: Klammern, Rückstrich, spitze Klammern, & und Umlaut ergeben ein gültiges PDF mit gleichem Titel', async () => {
    const titel = 'Projekt (A) \\ <b> & ü';
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, titel, echterLader);
    const bytes = await bytesVon(blob);
    const text = Buffer.from(bytes).toString('latin1');
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(leseTitel(bytes)).toBe(titel);
  });

  // Rot, wenn der Titel unmaskiert in die PDF-Struktur geschrieben wird (Einschleusen eines /Author-Eintrags).
  it('test_a7_pdf_maskierung: ein Titel mit „) /Author (x“ erzeugt keinen /Author-Eintrag, nur einen /Title-Eintrag', async () => {
    const titel = ') /Author (x';
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, titel, echterLader);
    const bytes = await bytesVon(blob);
    // Genau ein /Title-Eintrag (leseTitel wirft sonst); außerhalb des Titel-Strings darf /Author nirgends stehen.
    expect(leseTitel(bytes)).toBe(titel);
    expect(pdfOhneTitel(bytes)).not.toContain('/Author');
  });

  it('test_a7_pdf_maskierung_utf16: auch mit Gedankenstrich (UTF-16-Titel) bleibt die Klammer maskiert', async () => {
    const titel = '– ) /Author (x';
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, titel, echterLader);
    const bytes = await bytesVon(blob);
    expect(pdfOhneTitel(bytes)).not.toContain('/Author');
    expect(leseTitel(bytes)).toBe(titel);
  });

  it('test_a7_pdf_ladefehler: schlägt der Lader fehl, kommt der Fehler an (kein stiller Ersatz)', async () => {
    const lader = () => Promise.reject(new Error('Modul nicht ladbar'));
    await expect(erzeugePdf(PNG_1X1, 1600, 1000, 'Titel', lader)).rejects.toThrow('Modul nicht ladbar');
  });
});

describe('jsPDF vorladen (A7)', () => {
  afterEach(() => {
    vi.doUnmock('jspdf');
    vi.resetModules();
    vi.restoreAllMocks();
  });

  // Frische Kopie von pdf.js mit ersetztem jspdf-Modul, damit der Zwischenspeicher leer startet.
  async function ladeMitAttrappe(fabrik) {
    vi.resetModules();
    vi.doMock('jspdf', fabrik);
    return import('../../src/export/pdf.js');
  }

  // Rot, wenn ein Fehlschlag nach außen dringt oder nicht gemeldet wird.
  it('test_a7_vorladen_fehler: ablehnender Lader → erfüllt, genau eine Warnung', async () => {
    const warnung = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { ladePdfModulVor } = await ladeMitAttrappe(() => {
      throw new Error('offline');
    });
    await expect(ladePdfModulVor()).resolves.toBeUndefined();
    expect(warnung).toHaveBeenCalledTimes(1);
  });

  // Rot, wenn die abgelehnte Promise zwischengespeichert bleibt und jeder spätere Export sofort scheitert.
  it('test_a7_vorladen_neuer_versuch: nach Ablehnung lädt der nächste Aufruf neu und kann gelingen', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let aufrufe = 0;
    const { ladePdfModulVor, ladePdfModul } = await ladeMitAttrappe(() => {
      aufrufe += 1;
      if (aufrufe === 1) throw new Error('offline');
      return { jsPDF: class Attrappe {} };
    });
    await ladePdfModulVor();
    expect(aufrufe).toBe(1);
    const modul = await ladePdfModul();
    expect(aufrufe).toBe(2);
    expect(typeof modul.jsPDF).toBe('function');
  });

  it('test_a7_vorladen_einmal: ein erfolgreiches Laden wird nur einmal ausgeführt', async () => {
    let aufrufe = 0;
    const { ladePdfModulVor, ladePdfModul } = await ladeMitAttrappe(() => {
      aufrufe += 1;
      return { jsPDF: class Attrappe {} };
    });
    await ladePdfModulVor();
    const erstes = await ladePdfModul();
    const zweites = await ladePdfModul();
    expect(aufrufe).toBe(1);
    expect(zweites).toBe(erstes);
  });

  it('test_a7_vorladen_ladefehler_sichtbar: ladePdfModul selbst reicht den Fehler weiter', async () => {
    const { ladePdfModul } = await ladeMitAttrappe(() => {
      throw new Error('offline');
    });
    // Vitest verpackt den Fehler der Modul-Attrappe; wichtig ist, dass überhaupt abgelehnt wird.
    await expect(ladePdfModul()).rejects.toBeInstanceOf(Error);
  });
});
