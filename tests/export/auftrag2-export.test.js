// exportiere mit Zusatz (A20, A22, Prüfgrenzen): das Schriftfeld im Bild hat die Größe, die exportLayout für
// denselben Inhalt vorgibt – so passt die Aufnahme-Vorgabe der Oberfläche zum fertigen Bild.
import { describe, it, expect, vi } from 'vitest';
import { exportiere } from '../../src/export/export.js';
import { exportLayout, inhaltAusZusatz } from '../../src/export/layout.js';
import { PNG_1X1, KOPF, ZEILEN_2X1, erzeugeFakeKontext } from './hilfsmittel.js';

const AUFNAHME = { dataUrl: PNG_1X1, breite_px: 1600, hoehe_px: 1000 };

function erzeugeHilfen() {
  const pixel = new Uint8ClampedArray(16).fill(255);
  pixel[0] = 10;
  const ctx = erzeugeFakeKontext({ pixel });
  const canvas = {
    getContext: () => ctx,
    toBlob: (rueckruf) => rueckruf(new Blob(['png'], { type: 'image/png' })),
    toDataURL: () => PNG_1X1,
  };
  const hilfen = {
    ladeBild: async () => ({}),
    erzeugeCanvas: () => canvas,
    ladePdfModul: async () => { throw new Error('PDF nicht gebraucht'); },
    herunterladen: vi.fn(),
  };
  return { hilfen, ctx };
}

const ZUSATZ = {
  wandlagenZeile: { schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2', einheit: '', wert: '2' },
  geraeteZeilen: [{ index: 0, bezeichnung: 'RHK-AK 150 P', kennwert: '150 kW', masse: '1400 × 2180 × 1780 mm', geschaetzt: false }],
  pruefhinweise: 2,
  pruefgrenzen: 'Hinweis eins. Hinweis zwei.',
};

describe('exportiere mit Zusatz', () => {
  it('test_a20_export_zusatz: Schriftfeld in der Größe von exportLayout(inhaltAusZusatz) mit Wandlagen, Gerät, Prüfhinweisen', async () => {
    const { hilfen, ctx } = erzeugeHilfen();
    await exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, 'x.png', hilfen, ZUSATZ);
    const flaeche = exportLayout(inhaltAusZusatz(ZUSATZ)).schriftfeld;
    // Der Grund des Schriftfelds ist das erste Rechteck nach dem Rahmen (4 Rahmenlinien).
    const grund = ctx.rechtecke.find((r) => r.breite === flaeche.breite_px && r.hoehe === flaeche.hoehe_px);
    expect(grund).toMatchObject({ x: flaeche.links_px, y: flaeche.oben_px });
    const texte = ctx.texte.map((t) => t.text);
    expect(texte).toContain('Wandlagen');
    expect(texte).toContain('HEIZTECHNIK');
    expect(texte).toContain('2 offen');
    expect(texte).toContain('Hinweis eins. Hinweis zwei.');
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
  });

  it('test_a7_export_ohne_zusatz: ohne Zusatz das bisherige Schriftfeld 520 × 392', async () => {
    const { hilfen, ctx } = erzeugeHilfen();
    await exportiere('png', AUFNAHME, KOPF, ZEILEN_2X1, 'x.png', hilfen);
    expect(ctx.rechtecke.some((r) => r.x === 1040 && r.y === 568 && r.breite === 520 && r.hoehe === 392)).toBe(true);
    expect(ctx.texte.some((t) => t.text === 'HEIZTECHNIK')).toBe(false);
  });
});
