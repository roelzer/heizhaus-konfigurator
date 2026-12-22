// @vitest-environment jsdom
// A7: Hinweisseiten im PDF. Ohne Hinweise eine Seite; mit Hinweisen folgen A4-quer-Seiten, nichts unter dem
// Rand, nichts fehlt, U+202F wird zu U+00A0. Das PNG bekommt keine Hinweise.
// Rand der Hinweisseite: 20 mm (doppelter PDF-Rand) → nutzbar bis y = 190 mm und x = 277 mm.
import { describe, it, expect, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import { erzeugePdf } from '../../src/export/pdf.js';
import { exportiere } from '../../src/export/export.js';
import { PNG_1X1, KOPF, ZEILEN_2X1, erzeugeFakeKontext } from './hilfsmittel.js';

const TITEL = 'Hinweise zum Kamin';

/** Echtes jsPDF; jeder Textaufruf wird mit Seite, Lage und Breite mitgeschrieben. */
function mitschrift() {
  const texte = [];
  const lader = vi.fn(async () => ({
    jsPDF: function Mitschreiber(optionen) {
      const dokument = new jsPDF(optionen);
      const schreibe = dokument.text.bind(dokument);
      dokument.text = (text, x, y) => {
        texte.push({
          text, x, y, seite: dokument.getCurrentPageInfo().pageNumber,
          rechts: x + dokument.getTextWidth(text), groesse: dokument.getFontSize(),
        });
        return schreibe(text, x, y);
      };
      return dokument;
    },
  }));
  return { texte, lader };
}

async function seiten(blob) {
  const roh = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  const masse = [...roh.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Math.round(+m[1]), Math.round(+m[2])]);
  return { anzahl: roh.match(/\/Type \/Page(?![s\w])/g).length, masse, roh };
}

async function erzeuge(texte) {
  const m = mitschrift();
  const blob = await erzeugePdf(PNG_1X1, 1600, 1000, 'T', m.lader, { titel: TITEL, texte });
  return { ...(await seiten(blob)), geschrieben: m.texte };
}

/** Alles, was für jedes Hinweis-PDF gilt. */
function pruefe(pdf, hinweise) {
  expect(pdf.anzahl).toBeGreaterThanOrEqual(2);
  // Je Seite eine /MediaBox, A4 quer = 842 × 595 pt.
  expect(pdf.masse).toHaveLength(pdf.anzahl);
  for (const mass of pdf.masse) expect(mass).toEqual([842, 595]);
  for (const t of pdf.geschrieben) {
    expect(t.seite).toBeGreaterThanOrEqual(2);
    expect(t.y).toBeLessThanOrEqual(190);
    expect(t.y).toBeGreaterThanOrEqual(20);
    expect(t.rechts).toBeLessThanOrEqual(277);
    expect(t.text).not.toContain('\u202f');
  }
  // Jede Folgeseite beginnt mit dem Titel und hat mindestens eine Textzeile.
  for (let s = 2; s <= pdf.anzahl; s += 1) {
    const aufSeite = pdf.geschrieben.filter((t) => t.seite === s);
    expect(aufSeite[0].text).toBe(TITEL);
    expect(aufSeite.length).toBeGreaterThanOrEqual(2);
  }
  const fliess = pdf.geschrieben.filter((t) => t.text !== TITEL).map((t) => t.text).join(' ');
  expect(fliess).toBe(hinweise.map((h) => h.replaceAll('\u202f', '\u00a0')).join(' '));
}

const lang = (i) => `Hinweis ${i}: 1,00\u202fm vom First entfernt, nicht firstnah. ${'Vom Schornsteinfeger prüfen lassen. '.repeat(8)}Ende ${i}.`;

describe('PDF-Hinweisseiten (A7)', () => {
  it('test_a7_hinweise_ohne: null → genau eine Seite, kein Text', async () => {
    const m = mitschrift();
    const blob = await erzeugePdf(PNG_1X1, 1600, 1000, 'T', m.lader, null);
    expect((await seiten(blob)).anzahl).toBe(1);
    expect(m.texte).toEqual([]);
  });

  it('test_a7_hinweise_eine_seite: ein Hinweis → Plan + eine A4-quer-Seite, U+202F als U+00A0 im PDF', async () => {
    const hinweis = 'Kamin: 1,00\u202fm vom First entfernt.';
    const pdf = await erzeuge([hinweis]);
    expect(pdf.anzahl).toBe(2);
    pruefe(pdf, [hinweis]);
    expect(pdf.roh).toContain('(Kamin: 1,00\u00a0m vom First entfernt.) Tj');
  });

  it('test_a7_hinweise_umbruch: 1 bis 40 mehrzeilige Hinweise – nie unter dem Rand, keiner fehlt', async () => {
    for (let n = 1; n <= 40; n += 1) {
      const hinweise = Array.from({ length: n }, (_, i) => lang(i));
      pruefe(await erzeuge(hinweise), hinweise);
    }
  });

  // Der lange Hinweis hat rund zehn Zeilen: Wird nur seine erste Zeile eingerechnet, läuft er unten aus der Seite.
  it('test_a7_hinweise_gemischt: 0 bis 30 kurze, dann ein langer Hinweis – Umbruch rechnet dessen Zeilenzahl ein', async () => {
    const sehrLang = `Langer Hinweis. ${'Vom Schornsteinfeger prüfen lassen. '.repeat(30)}Ende.`;
    for (let n = 0; n <= 30; n += 1) {
      const hinweise = [...Array.from({ length: n }, (_, i) => `Hinweis ${i}.`), sehrLang];
      const pdf = await erzeuge(hinweise);
      pruefe(pdf, hinweise);
      // Ein Hinweis wird nicht über zwei Seiten zerrissen.
      const anfang = pdf.geschrieben.findIndex((t) => t.text.startsWith('Langer Hinweis.'));
      expect(new Set(pdf.geschrieben.slice(anfang).map((t) => t.seite)).size).toBe(1);
      expect(pdf.geschrieben.length - anfang).toBeGreaterThanOrEqual(8);
    }
  });

  it('test_a7_hinweise_viele: 100 kurze Hinweise → mehrere Hinweisseiten', async () => {
    const hinweise = Array.from({ length: 100 }, (_, i) => `Hinweis ${i}.`);
    const pdf = await erzeuge(hinweise);
    expect(pdf.anzahl).toBeGreaterThanOrEqual(3);
    pruefe(pdf, hinweise);
  });
});

describe('exportiere mit Hinweisen (A7)', () => {
  const zusatz = { pruefgrenzen: 'Grenzen', hinweise: { titel: TITEL, texte: ['Voller Warntext.'] } };

  async function lauf(art, wert) {
    const pixel = new Uint8ClampedArray(16).fill(255);
    pixel[0] = 10;
    const ctx = erzeugeFakeKontext({ pixel });
    const m = mitschrift();
    const hilfen = {
      ladeBild: async () => ({}),
      erzeugeCanvas: () => ({
        getContext: () => ctx,
        toBlob: (fertig) => fertig(new Blob(['png'], { type: 'image/png' })),
        toDataURL: () => PNG_1X1,
      }),
      ladePdfModul: m.lader,
      herunterladen: vi.fn(),
    };
    await exportiere(art, { dataUrl: PNG_1X1, breite_px: 1600, hoehe_px: 1000 }, KOPF, ZEILEN_2X1, `x.${art}`, hilfen, wert);
    return { ctx, m, blob: hilfen.herunterladen.mock.calls[0][0] };
  }

  it('test_a7_hinweise_export_pdf: die Hinweise aus dem Zusatz landen auf Seite 2', async () => {
    const { m, blob } = await lauf('pdf', zusatz);
    expect((await seiten(blob)).anzahl).toBe(2);
    expect(m.texte.map((t) => [t.seite, t.text])).toEqual([[2, TITEL], [2, 'Voller Warntext.']]);
  });

  it('test_a7_hinweise_export_ohne: Zusatz ohne Hinweise → eine Seite', async () => {
    const { blob } = await lauf('pdf', { pruefgrenzen: 'Grenzen' });
    expect((await seiten(blob)).anzahl).toBe(1);
  });

  it('test_a7_hinweise_png: PNG ohne Hinweisseite – kein PDF, Hinweistext nicht im Bild', async () => {
    const { ctx, m, blob } = await lauf('png', zusatz);
    expect(blob.type).toBe('image/png');
    expect(m.lader).not.toHaveBeenCalled();
    const imBild = ctx.texte.map((t) => t.text).join(' ');
    expect(imBild).not.toContain('Voller Warntext');
    expect(imBild).not.toContain(TITEL);
  });
});
