// Export Auftrag 3 (A29, DESIGN §22.6): Innenausbau-Zeilen aus `ausbauZeilen` als eigener Block im Schriftfeld
// (wie der Geräteblock: Kopf 32 px, je Zeile 40 px), die 7 Grundzeilen bleiben; gleiche Kessel mit „(2)“.
// Erwartete Lagen von Hand aus den Tokens: Projekt 48, Meta 32, Zeile 40, Fuß 32, Geräte-Kopf 32, Geräte-Zeile 40,
// Prüfgrenzen 44; Unterkante des Schriftfelds bei y = 1000 − 24 − 16 = 960. Damit das Schriftfeld nie über den
// Rahmen hinauswächst, ist es höchstens 1000 − 2 × (24 + 16) = 920 px hoch (oben also mindestens bei y = 40).
import { describe, it, expect, vi } from 'vitest';
import { exportLayout, inhaltAusZusatz } from '../../src/export/layout.js';
import { zeichneSchriftfeld } from '../../src/export/schriftfeld.js';
import { exportiere } from '../../src/export/export.js';
import { PNG_1X1, KOPF, ZEILEN_2X1, erzeugeFakeKontext } from './hilfsmittel.js';

const S = String.fromCharCode(0x202f);
const AUSBAU = [
  { schluessel: 'innenwaende', text: `Innenwände 4,00${S}m` },
  { schluessel: 'tore', text: 'Tore 1' },
  { schluessel: 'tueren', text: 'Türen 1' },
  { schluessel: 'lueftung', text: 'Lüftungsöffnungen 1' },
  { schluessel: 'rauchrohr-0', text: `Rauchrohr Ø 300${S}mm 3,30${S}m · 0 Bögen` },
  { schluessel: 'kamin-0', text: `Kamin Ø 300${S}mm 2,65${S}m` },
];
const zehnZeilen = () => Array.from({ length: 10 }, (_, i) => ({ schluessel: `z${i}`, text: `Zeile ${i + 1}` }));
const KESSEL = { index: 0, bezeichnung: 'Heizkessel 150 kW', kennwert: `150${S}kW`, masse: `1400${S}×${S}2180${S}×${S}1780${S}mm`, geschaetzt: false };
const geraet = (i) => ({ ...KESSEL, index: i, bezeichnung: `Gerät ${i + 1}`, kennwert: '' });
const VOLL = { wandlagen: true, pruefhinweise: true, pruefgrenzen: true };

function zeichne(zusatz) {
  const flaeche = exportLayout(inhaltAusZusatz(zusatz)).schriftfeld;
  const ctx = erzeugeFakeKontext();
  zeichneSchriftfeld(ctx, KOPF, ZEILEN_2X1, flaeche, zusatz);
  return { ctx, flaeche, texte: ctx.texte.map((t) => t.text) };
}
const text = (ctx, wert) => ctx.texte.find((t) => t.text === wert);
const draussen = (ctx, f) => ctx.texte.filter(
  (t) => t.links < f.links_px || t.rechts > f.links_px + f.breite_px || t.y < f.oben_px || t.y > f.oben_px + f.hoehe_px,
).map((t) => t.text);

describe('inhaltAusZusatz mit Innenausbau', () => {
  it('zählt die angeforderten Ausbauzeilen; ohne Zeilen 0', () => {
    expect(inhaltAusZusatz({ ausbauZeilen: AUSBAU }).ausbauAnzahl).toBe(6);
    expect(inhaltAusZusatz({ ausbauZeilen: [] }).ausbauAnzahl).toBe(0);
    expect(inhaltAusZusatz({ pruefgrenzen: 'x' }).ausbauAnzahl).toBe(0);
  });
});

describe('exportLayout mit Innenausbau-Block', () => {
  it('Block = Kopf 32 + je Zeile 40: 3 Zeilen → 392 + 32 + 120 = 544 hoch, oben bei 960 − 544 = 416', () => {
    expect(exportLayout({ ausbauAnzahl: 3 }).schriftfeld).toEqual({ links_px: 1040, oben_px: 416, breite_px: 520, hoehe_px: 544 });
  });

  it('ohne Ausbauzeilen bleibt es bei 520 × 392 an (1040, 568)', () => {
    expect(exportLayout({ ausbauAnzahl: 0 }).schriftfeld).toEqual({ links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 });
  });

  it('wächst nie über 920 px: mit Wandlagen, 3 Geräten, Prüfhinweisen, Prüfgrenzen passen genau 5 Ausbauzeilen', () => {
    // Rest: 392 + 40 + (32 + 3 × 40) + 40 + 44 = 668; frei 920 − 668 − 32 (Kopf) = 220 → 5 Zeilen à 40 (200).
    const mit = (ausbauAnzahl) => exportLayout({ ...VOLL, geraeteAnzahl: 3, ausbauAnzahl }).schriftfeld;
    expect(mit(4).hoehe_px).toBe(668 + 32 + 160);
    expect(mit(5).hoehe_px).toBe(900);
    expect(mit(6).hoehe_px).toBe(900);
    expect(mit(10)).toEqual({ links_px: 1040, oben_px: 60, breite_px: 520, hoehe_px: 900 });
  });

  it('auch beim größten Geräteblock (7 Zeilen) bleibt Platz für Kopf und eine Zeile', () => {
    // Rest: 392 + 40 + (32 + 7 × 40) + 40 + 44 = 828; frei 920 − 828 − 32 = 60 → 1 Zeile.
    expect(exportLayout({ ...VOLL, geraeteAnzahl: 20, ausbauAnzahl: 6 }).schriftfeld.hoehe_px).toBe(828 + 32 + 40);
  });

  it('ungültige Anzahl wird abgelehnt', () => {
    expect(() => exportLayout({ ausbauAnzahl: -1 })).toThrow(RangeError);
    expect(() => exportLayout({ ausbauAnzahl: 1.5 })).toThrow(RangeError);
    expect(() => exportLayout({ ausbauAnzahl: '3' })).toThrow(RangeError);
  });
});

describe('zeichneSchriftfeld mit Innenausbau-Block', () => {
  it('test_a29_export: Block „INNENAUSBAU“ mit den Zeilen aus ausbauZeilen in Reihenfolge, Grundzeilen unverändert', () => {
    const { ctx, flaeche, texte } = zeichne({ ausbauZeilen: AUSBAU });
    // 392 + 32 + 6 × 40 = 664 → oben bei 296.
    expect(flaeche.oben_px).toBe(296);
    // Grundzeilen an derselben Stelle wie immer: erste Zeile Mitte 296 + 48 + 32 + 20 = 396.
    expect(text(ctx, 'Plattenmaß').y).toBe(396);
    expect(text(ctx, 'Flachdach').y).toBe(396 + 6 * 40);
    for (const z of ZEILEN_2X1) expect(texte).toContain(z.bezeichnung);
    // Kopf nach den 7 Grundzeilen: 296 + 80 + 280 + 16 = 672; erste Ausbauzeile 296 + 80 + 280 + 32 + 20 = 708.
    expect(text(ctx, 'INNENAUSBAU').y).toBe(672);
    expect(AUSBAU.map((z) => text(ctx, z.text)?.y)).toEqual([708, 748, 788, 828, 868, 908]);
    expect(draussen(ctx, flaeche)).toEqual([]);
  });

  it('ohne Ausbauzeilen kein Block', () => {
    const { texte } = zeichne({ ausbauZeilen: [], pruefgrenzen: 'Hinweis.' });
    expect(texte).not.toContain('INNENAUSBAU');
  });

  it('Block steht nach dem Geräteblock und vor den Prüfhinweisen', () => {
    const { ctx } = zeichne({ geraeteZeilen: [geraet(0)], pruefhinweise: 1, ausbauZeilen: AUSBAU.slice(0, 1) });
    expect(text(ctx, 'HEIZTECHNIK').y).toBeLessThan(text(ctx, 'INNENAUSBAU').y);
    expect(text(ctx, 'INNENAUSBAU').y).toBeLessThan(text(ctx, AUSBAU[0].text).y);
    expect(text(ctx, AUSBAU[0].text).y).toBeLessThan(text(ctx, '1 offen').y);
  });

  it('zu viele Zeilen: so viele wie Platz haben, die letzte als „und n weitere“, nichts außerhalb', () => {
    const zusatz = {
      wandlagenZeile: { schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2', einheit: '', wert: '2' },
      geraeteZeilen: [geraet(0), geraet(1), geraet(2)],
      pruefhinweise: 1,
      pruefgrenzen: 'Hinweis.',
      ausbauZeilen: zehnZeilen(),
    };
    const { ctx, flaeche, texte } = zeichne(zusatz);
    expect(flaeche.hoehe_px).toBe(900);
    expect(texte.filter((t) => t.startsWith('Zeile '))).toEqual(['Zeile 1', 'Zeile 2', 'Zeile 3', 'Zeile 4']);
    expect(texte).toContain('und 6 weitere');
    expect(draussen(ctx, flaeche)).toEqual([]);
  });

  it('genau so viele Zeilen wie Platz haben (5): alle sichtbar, kein „und … weitere“', () => {
    const { ctx, flaeche, texte } = zeichne({
      wandlagenZeile: { schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2', einheit: '', wert: '2' },
      geraeteZeilen: [geraet(0), geraet(1), geraet(2)],
      pruefhinweise: 1,
      pruefgrenzen: 'Hinweis.',
      ausbauZeilen: zehnZeilen().slice(0, 5),
    });
    expect(flaeche.hoehe_px).toBe(900);
    expect(texte.filter((t) => t.startsWith('Zeile '))).toEqual(['Zeile 1', 'Zeile 2', 'Zeile 3', 'Zeile 4', 'Zeile 5']);
    expect(texte.some((t) => t.endsWith(' weitere'))).toBe(false);
    expect(draussen(ctx, flaeche)).toEqual([]);
  });

  it('lange Zeile wird auf die Breite gekürzt', () => {
    const lang = { schluessel: 'x', text: `Rauchrohr ${'sehr lang '.repeat(20)}` };
    const { ctx, flaeche } = zeichne({ ausbauZeilen: [lang] });
    expect(ctx.texte.some((t) => t.text.endsWith('…'))).toBe(true);
    expect(draussen(ctx, flaeche)).toEqual([]);
  });

  it('gleiche Kessel im Geräteblock mit Nummer aus geraeteNamen: „Heizkessel 150 kW (2)“', () => {
    const { texte } = zeichne({
      geraeteZeilen: [KESSEL, { ...KESSEL, index: 1 }],
      geraeteNamen: ['Heizkessel 150 kW', 'Heizkessel 150 kW (2)'],
    });
    expect(texte).toContain('Heizkessel 150 kW');
    expect(texte).toContain('Heizkessel 150 kW (2)');
  });
});

describe('exportiere mit Innenausbau', () => {
  it('das Bild trägt den Block in der Größe von exportLayout(inhaltAusZusatz)', async () => {
    // Ein nicht weißes Pixel: sonst gilt die Aufnahme als leer (export.js prüft das).
    const pixel = new Uint8ClampedArray(16).fill(255);
    pixel[0] = 10;
    const ctx = erzeugeFakeKontext({ pixel });
    const canvas = { getContext: () => ctx, toBlob: (r) => r(new Blob(['png'], { type: 'image/png' })), toDataURL: () => PNG_1X1 };
    const hilfen = { ladeBild: async () => ({}), erzeugeCanvas: () => canvas, ladePdfModul: async () => { throw new Error('nicht gebraucht'); }, herunterladen: vi.fn() };
    const zusatz = { ausbauZeilen: AUSBAU, pruefgrenzen: 'Hinweis.' };
    await exportiere('png', { dataUrl: PNG_1X1, breite_px: 1600, hoehe_px: 1000 }, KOPF, ZEILEN_2X1, 'x.png', hilfen, zusatz);
    const f = exportLayout(inhaltAusZusatz(zusatz)).schriftfeld;
    expect(f.hoehe_px).toBe(392 + 32 + 240 + 44);
    expect(ctx.rechtecke.some((r) => r.x === f.links_px && r.y === f.oben_px && r.breite === 520 && r.hoehe === f.hoehe_px)).toBe(true);
    expect(ctx.texte.map((t) => t.text)).toContain(`Kamin Ø 300${S}mm 2,65${S}m`);
  });
});
