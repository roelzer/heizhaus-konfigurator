// Block „Projektangaben“ im Export-Schriftfeld (Projektkopf, Stufe 1 Profiprogramm): wächst das Schriftfeld um
// Kopfzeile + Zeilen, steht direkt nach den Stücklistenzeilen, bleibt im Rechteck, langer Text wird gekürzt.
import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
import { exportLayout, inhaltAusZusatz } from '../../src/export/layout.js';
import { zeichneSchriftfeld } from '../../src/export/schriftfeld.js';
import { KOPF, ZEILEN_2X1, erzeugeFakeKontext } from './hilfsmittel.js';

const e = tokens.export;
const ZEILEN = ['Kunde: Nahwärme Musterdorf · Ort: Musterdorf', 'Projekt-Nr. 26-104 · Planstand B vom 21.12.2026 · Bearbeiter: SR'];

describe('Projektangaben im Schriftfeld', () => {
  it('Höhe wächst um Kopfzeile und je Zeile eine Gerätezeile', () => {
    const ohne = exportLayout({}).schriftfeld.hoehe_px;
    expect(exportLayout({ projektAnzahl: 2 }).schriftfeld.hoehe_px).toBe(ohne + e.schriftfeldGeraeteKopf_px + 2 * e.schriftfeldGeraetZeile_px);
    expect(inhaltAusZusatz({ projektZeilen: ZEILEN }).projektAnzahl).toBe(2);
    expect(inhaltAusZusatz({}).projektAnzahl).toBe(0);
    expect(() => exportLayout({ projektAnzahl: -1 })).toThrow(RangeError);
  });

  it('gezeichnet nach den Stücklistenzeilen, innerhalb des Rechtecks; zu langer Text gekürzt', () => {
    const zusatz = { projektZeilen: [ZEILEN[0], 'x'.repeat(400)] };
    const f = exportLayout(inhaltAusZusatz(zusatz)).schriftfeld;
    const ctx = erzeugeFakeKontext();
    zeichneSchriftfeld(ctx, KOPF, ZEILEN_2X1, f, zusatz);
    const kopf = ctx.texte.find((t) => t.text === 'PROJEKTANGABEN');
    const letzteStueckliste = ctx.texte.find((t) => t.text === ZEILEN_2X1.at(-1).bezeichnung);
    expect(kopf.y).toBeGreaterThan(letzteStueckliste.y);
    expect(ctx.texte.find((t) => t.text === ZEILEN[0])).toBeDefined();
    const gekuerzt = ctx.texte.find((t) => t.text.startsWith('xxx'));
    expect(gekuerzt.text.length).toBeLessThan(400);
    for (const t of ctx.texte) {
      expect(t.links).toBeGreaterThanOrEqual(f.links_px);
      expect(t.rechts).toBeLessThanOrEqual(f.links_px + f.breite_px);
      expect(t.y).toBeLessThanOrEqual(f.oben_px + f.hoehe_px);
    }
  });

  it('ohne Projektzeilen bleibt das Schriftfeld wie bisher (kein Block)', () => {
    const ctx = erzeugeFakeKontext();
    zeichneSchriftfeld(ctx, KOPF, ZEILEN_2X1, exportLayout({}).schriftfeld, { projektZeilen: [] });
    expect(ctx.texte.some((t) => t.text === 'PROJEKTANGABEN')).toBe(false);
  });
});
