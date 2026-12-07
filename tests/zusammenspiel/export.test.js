// Zusammenspiel (Bauplan P6): Kopf und Zeilen kommen aus der echten Logik, das Schriftfeld wird mit dem
// echten zeichneSchriftfeld gezeichnet, das PDF mit dem echten jsPDF erzeugt. Nur Bildladen, Zeichenfläche
// und Download sind Attrappen (kein Browser).
import { describe, it, expect, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import { exportiere } from '../../src/export/export.js';
import { exportDateiname } from '../../src/export/download.js';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { berechneStueckliste, stuecklistenZeilen, schriftfeldKopf } from '../../src/logik/stueckliste.js';
import { PNG_1X1, erzeugeFakeKontext, leseTitel } from '../export/hilfsmittel.js';

const S = ' ';
const PROJEKT = 'Heizhaus Nahwärme Nord';
const DATUM = new Date(2026, 11, 2, 14, 30);

function voll2x1MitDach() {
  return setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
}

describe('Export mit echter Logik', () => {
  it('test_a7_export_pdf_zusammenspiel: Schriftfeld, Titel und Dateiname aus Logik und Export', async () => {
    const konfig = voll2x1MitDach();
    const kopf = schriftfeldKopf(konfig, DATUM, PROJEKT);
    const zeilen = stuecklistenZeilen(berechneStueckliste(konfig));
    const dateiname = exportDateiname('pdf', konfig.rasterX, konfig.rasterZ, DATUM);

    const pixel = new Uint8ClampedArray(16).fill(255);
    pixel[0] = 10;
    const ctx = erzeugeFakeKontext({ breiteProPixel: 0.4, pixel });
    const canvas = { getContext: () => ctx, toDataURL: () => PNG_1X1 };
    const herunterladen = vi.fn();
    const hilfen = {
      ladeBild: async () => ({}),
      erzeugeCanvas: () => canvas,
      ladePdfModul: async () => ({ jsPDF }),
      herunterladen,
    };

    await exportiere('pdf', { dataUrl: PNG_1X1, breite_px: 1600, hoehe_px: 1000 }, kopf, zeilen, dateiname, hilfen);

    const gezeichnet = ctx.texte.map((t) => t.text);
    expect(gezeichnet).toContain(PROJEKT);
    for (const bezeichnung of ['Plattenmaß', 'Wände', 'Grundfläche', 'Dachfläche', 'Umbauter Raum (brutto)', 'Innenraum (lichte Maße)', 'Flachdach']) {
      expect(gezeichnet).toContain(bezeichnung);
    }
    expect(gezeichnet).toContain('156,48');
    expect(gezeichnet).toContain(`2${S}×${S}1`);

    expect(herunterladen).toHaveBeenCalledTimes(1);
    const [blob, name] = herunterladen.mock.calls[0];
    expect(name).toBe('heizhaus_2x1_2026-12-02-1430.pdf');
    expect(blob.type).toBe('application/pdf');
    expect(leseTitel(new Uint8Array(await blob.arrayBuffer()))).toBe(`${PROJEKT} – 2${S}×${S}1`);
  });
});
