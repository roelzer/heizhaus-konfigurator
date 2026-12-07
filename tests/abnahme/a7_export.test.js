// Verdeckte Abnahmetests (Tester) – A7 Bild/PDF speichern: Dateiname, Layout, Leerbild, Ablauf von exportiere,
// Fehlercodes, Schriftfeld im Bild, PDF-Erzeugung. Canvas und jsPDF sind Attrappen (in Node gibt es kein Canvas);
// geprüft werden Argumente und Anzahl der Aufrufe.
// Zielort nach dem Aufdecken: tests/abnahme/a7_export.test.js
import { describe, it, expect, vi, afterEach } from 'vitest';
import { exportiere, pdfTitel } from '../../src/export/export.js';
import { exportLayout } from '../../src/export/layout.js';
import { zeichneSchriftfeld } from '../../src/export/schriftfeld.js';
import { erzeugePdf } from '../../src/export/pdf.js';
import { exportDateiname } from '../../src/export/download.js';
import { istBildLeer } from '../../src/export/leer.js';

const S = ' ';
const MAL = `${S}×${S}`;
const PUNKTE = '…';

// ---- feste Beispieldaten (von Hand, 3 × 2 voll mit Dach) ----
const KOPF = {
  projekt: 'Ölkessel <Nord> & Süd',
  datum: '09.03.2027',
  kennung: `3${MAL}2`,
  fusszeile: `Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058${MAL}2,591${S}m`,
};
const ZEILEN = [
  ['plattenmass', 'Plattenmaß', `18,174${MAL}12,116`, 'm'],
  ['waende', 'Wände', '10 / 10', ''],
  ['grundflaeche', 'Grundfläche', '220,20', 'm²'],
  ['dachflaeche', 'Dachfläche', '220,20', 'm²'],
  ['umbauterRaum', 'Umbauter Raum (brutto)', '690,02', 'm³'],
  ['innenraum', 'Innenraum (lichte Maße)', '485,76', 'm³'],
  ['flachdach', 'Flachdach', 'ja', ''],
].map(([schluessel, bezeichnung, zahl, einheit]) => ({
  schluessel, bezeichnung, zahl, einheit, wert: einheit ? `${zahl}${S}${einheit}` : zahl,
}));
const AUFNAHME = { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==', breite_px: 1600, hoehe_px: 1000 };

// ---- Attrappen ----
function neuesProtokoll() {
  return { texte: [], aufrufe: [], bildGeladen: [], canvasGroessen: [], downloads: [], blobArten: [] };
}
function fakeCtx(p, { leer }) {
  const ziel = {
    fillStyle: '', strokeStyle: '', font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
    lineWidth: 1, globalAlpha: 1, direction: 'inherit',
    measureText: (t) => ({ width: [...String(t)].length * 9 }),
    fillText: (t, x, y) => { p.texte.push({ t: String(t), x, y, font: ziel.font }); },
    getImageData: (x, y, w, h) => {
      const n = Math.max(1, Math.floor(w) * Math.floor(h));
      const data = new Uint8ClampedArray(n * 4).fill(200);
      if (!leer) { data[0] = 10; data[1] = 20; data[2] = 30; }
      return { data, width: w, height: h };
    },
  };
  return new Proxy(ziel, {
    get(t, name) {
      if (name in t) return t[name];
      if (typeof name === 'symbol' || name === 'then') return undefined;
      return (...args) => { p.aufrufe.push({ name, args }); };
    },
    set(t, name, wert) { t[name] = wert; return true; },
  });
}
function fakeHilfen(p, { leer = false, blobNull = false, ladeFehler = false, pdfLadeFehler = false } = {}) {
  const jsPdfProt = { konstruktor: [], addImage: [], props: [], output: [], fremd: [] };
  class FakeJsPDF {
    constructor(...args) {
      jsPdfProt.konstruktor.push(args);
      return new Proxy(this, {
        get(t, name) {
          if (name in t || typeof name === 'symbol' || name === 'then') return t[name];
          return (...a) => { jsPdfProt.fremd.push(name); return undefined; };
        },
      });
    }
    addImage(...args) { jsPdfProt.addImage.push(args); return this; }
    setProperties(props) { jsPdfProt.props.push(props); return this; }
    output(art) { jsPdfProt.output.push(art); return new Blob(['%PDF-1.3 attrappe'], { type: 'application/pdf' }); }
  }
  const hilfen = {
    ladeBild: vi.fn(async (url) => {
      p.bildGeladen.push(url);
      if (ladeFehler) throw new Error('Bild kaputt');
      return { width: 1600, height: 1000 };
    }),
    erzeugeCanvas: vi.fn((b, h) => {
      p.canvasGroessen.push([b, h]);
      const ctx = fakeCtx(p, { leer });
      return {
        width: b, height: h,
        getContext: () => ctx,
        toBlob: (cb, art) => { p.blobArten.push(art); setTimeout(() => cb(blobNull ? null : new Blob(['png'], { type: art || 'image/png' })), 0); },
        toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
      };
    }),
    ladePdfModul: vi.fn(async () => {
      if (pdfLadeFehler) throw new Error('offline');
      return { jsPDF: FakeJsPDF };
    }),
    herunterladen: vi.fn((blob, name) => { p.downloads.push({ blob, name }); }),
  };
  return { hilfen, jsPdfProt };
}

async function fehlerVon(versprechen) {
  try {
    await versprechen;
  } catch (e) {
    return e;
  }
  return null;
}

describe('A7 Dateiname', () => {
  const altTz = process.env.TZ;
  afterEach(() => { process.env.TZ = altTz; });

  it('test_a7_dateiname_png_und_pdf_mit_raster_datum_uhrzeit', () => {
    expect(exportDateiname('png', 1, 3, new Date(2027, 2, 9, 8, 5))).toBe('heizhaus_1x3_2027-03-09-0805.png');
    expect(exportDateiname('pdf', 4, 1, new Date(2026, 11, 31, 23, 59))).toBe('heizhaus_4x1_2026-12-31-2359.pdf');
    expect(exportDateiname('png', 3, 2, new Date(2028, 1, 29, 0, 0))).toBe('heizhaus_3x2_2028-02-29-0000.png');
  });

  it('test_a7_dateiname_in_ortszeit_auch_in_anderer_zeitzone', () => {
    process.env.TZ = 'Asia/Kolkata'; // +05:30, deckt UTC-Fehler auf
    const d = new Date(2027, 6, 1, 0, 10);
    expect(exportDateiname('pdf', 2, 4, d)).toBe('heizhaus_2x4_2027-07-01-0010.pdf');
  });
});

describe('A7 Layout und Leerbild', () => {
  it('test_a7_layout_bild_rahmen_schriftfeld', () => {
    const l = exportLayout();
    expect(l.bild).toEqual({ links_px: 0, oben_px: 0, breite_px: 1600, hoehe_px: 1000 });
    expect(l.rahmen).toEqual({ links_px: 24, oben_px: 24, breite_px: 1552, hoehe_px: 952 });
    expect(l.schriftfeld).toEqual({ links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 });
  });

  it('test_a7_leerbild_erkennung_erster_und_letzter_pixel', () => {
    const gleich = new Uint8ClampedArray([5, 6, 7, 255, 5, 6, 7, 255, 5, 6, 7, 255]);
    expect(istBildLeer(gleich)).toBe(true);
    expect(istBildLeer(new Uint8ClampedArray([1, 2, 3, 4]))).toBe(true);
    const letzter = new Uint8ClampedArray([5, 6, 7, 255, 5, 6, 7, 255, 5, 6, 7, 254]);
    expect(istBildLeer(letzter)).toBe(false);
    const erster = new Uint8ClampedArray([4, 6, 7, 255, 5, 6, 7, 255, 5, 6, 7, 255]);
    expect(istBildLeer(erster)).toBe(false);
  });
});

describe('A7 exportiere – Ablauf und Fehlercodes', () => {
  it('test_a7_png_genau_ein_download_mit_dateiname_und_png_blob', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p);
    await exportiere('png', AUFNAHME, KOPF, ZEILEN, 'heizhaus_3x2_2027-03-09-0805.png', hilfen);
    expect(hilfen.ladeBild).toHaveBeenCalledTimes(1);
    expect(p.bildGeladen).toEqual([AUFNAHME.dataUrl]);
    expect(p.canvasGroessen[0]).toEqual([1600, 1000]);
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
    expect(p.downloads[0].name).toBe('heizhaus_3x2_2027-03-09-0805.png');
    expect(p.downloads[0].blob).toBeInstanceOf(Blob);
    expect(p.downloads[0].blob.type).toBe('image/png');
    expect(hilfen.ladePdfModul).not.toHaveBeenCalled();
  });

  it('test_a7_png_enthaelt_schriftfeld_mit_allen_zeilen_und_projektname_als_text', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p);
    await exportiere('png', AUFNAHME, KOPF, ZEILEN, 'x.png', hilfen);
    const texte = p.texte.map((e) => e.t);
    expect(texte).toContain('Ölkessel <Nord> & Süd');
    expect(texte).toContain('09.03.2027');
    expect(texte).toContain(`3${MAL}2`);
    expect(texte).toContain(KOPF.fusszeile);
    for (const z of ZEILEN) {
      expect(texte, z.bezeichnung).toContain(z.bezeichnung);
      expect(texte.some((t) => t.includes(z.zahl)), z.zahl).toBe(true);
    }
  });

  it('test_a7_leeres_bild_code_bild_leer_kein_download', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { leer: true });
    const e = await fehlerVon(exportiere('png', AUFNAHME, KOPF, ZEILEN, 'x.png', hilfen));
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe('BILD_LEER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_leeres_bild_auch_beim_pdf_code_bild_leer', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { leer: true });
    const e = await fehlerVon(exportiere('pdf', AUFNAHME, KOPF, ZEILEN, 'x.pdf', hilfen));
    expect(e?.code).toBe('BILD_LEER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_bild_laden_scheitert_code_bild_fehler', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { ladeFehler: true });
    const e = await fehlerVon(exportiere('png', AUFNAHME, KOPF, ZEILEN, 'x.png', hilfen));
    expect(e?.code).toBe('BILD_FEHLER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_toblob_null_code_bild_fehler', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { blobNull: true });
    const e = await fehlerVon(exportiere('png', AUFNAHME, KOPF, ZEILEN, 'x.png', hilfen));
    expect(e?.code).toBe('BILD_FEHLER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_pdf_modul_laedt_nicht_code_pdf_fehler', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { pdfLadeFehler: true });
    const e = await fehlerVon(exportiere('pdf', AUFNAHME, KOPF, ZEILEN, 'x.pdf', hilfen));
    expect(e?.code).toBe('PDF_FEHLER');
    expect(hilfen.herunterladen).not.toHaveBeenCalled();
  });

  it('test_a7_pdf_ein_download_titel_ungekuerzt_bild_a4_quer_mittig_277mm', async () => {
    const p = neuesProtokoll();
    const { hilfen, jsPdfProt } = fakeHilfen(p);
    const kopf = { ...KOPF, projekt: 'Z'.repeat(60) };
    await exportiere('pdf', AUFNAHME, kopf, ZEILEN, 'heizhaus_3x2_2027-03-09-0805.pdf', hilfen);
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
    expect(p.downloads[0].name).toBe('heizhaus_3x2_2027-03-09-0805.pdf');
    expect(p.downloads[0].blob.type).toBe('application/pdf');
    expect(jsPdfProt.props).toHaveLength(1);
    expect(jsPdfProt.props[0].title).toBe(`${'Z'.repeat(60)} – 3${MAL}2`);
    expect(jsPdfProt.props[0].title).toBe(pdfTitel(kopf));
    expect(jsPdfProt.addImage).toHaveLength(1);
    const [, , x, y, b, h] = jsPdfProt.addImage[0];
    expect(x).toBeCloseTo(10, 6);
    expect(b).toBeCloseTo(277, 6);
    expect(h).toBeCloseTo(277 * 1000 / 1600, 6); // 173,125 mm
    expect(y).toBeCloseTo((210 - 173.125) / 2, 6); // mittig
    expect(jsPdfProt.output).toEqual(['blob']);
    const k = JSON.stringify(jsPdfProt.konstruktor);
    // A4 quer in mm: entweder Format 'a4' mit Ausrichtung quer oder ausdrücklich [297, 210]
    expect(k).toMatch(/mm/);
    const a4Quer = (/a4/i.test(k) && /landscape|"l"/.test(k)) || /\[\s*297\s*,\s*210\s*\]/.test(k);
    expect(a4Quer, k).toBe(true);
    // Gekürzt wird nur im Bild, nicht im Titel; im Bild höchstens 488 px
    const projektZeile = p.texte.find((e) => e.t.startsWith('ZZZ'));
    expect(projektZeile.t.endsWith(PUNKTE)).toBe(true);
    expect([...projektZeile.t].length * 9).toBeLessThanOrEqual(488);
  });

  it('test_a7_pdf_nutzt_von_jspdf_nur_addimage_setproperties_output', async () => {
    const p = neuesProtokoll();
    const { hilfen, jsPdfProt } = fakeHilfen(p);
    await exportiere('pdf', AUFNAHME, KOPF, ZEILEN, 'x.pdf', hilfen);
    expect(jsPdfProt.fremd).toEqual([]);
  });

  it('test_a7_unfertige_konfiguration_ohne_waende_wird_exportiert', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p);
    const zeilen = ZEILEN.map((z) => (['dachflaeche', 'umbauterRaum', 'innenraum'].includes(z.schluessel)
      ? { ...z, zahl: '–', einheit: '', wert: '–' } : z));
    await exportiere('png', AUFNAHME, { ...KOPF, projekt: 'Heizhaus – Konfiguration' }, zeilen, 'y.png', hilfen);
    expect(hilfen.herunterladen).toHaveBeenCalledTimes(1);
  });
});

describe('A7/A12 Schriftfeld im Exportbild', () => {
  it('test_a7_schriftfeld_alle_texte_innerhalb_der_flaeche', () => {
    const p = neuesProtokoll();
    const ctx = fakeCtx(p, { leer: false });
    const flaeche = exportLayout().schriftfeld;
    zeichneSchriftfeld(ctx, KOPF, ZEILEN, flaeche);
    const texte = p.texte.map((e) => e.t);
    for (const muss of [KOPF.projekt, KOPF.datum, KOPF.kennung, KOPF.fusszeile, ...ZEILEN.map((z) => z.bezeichnung)]) {
      expect(texte, muss).toContain(muss);
    }
    for (const e of p.texte) {
      expect(e.x, e.t).toBeGreaterThanOrEqual(flaeche.links_px);
      expect(e.x, e.t).toBeLessThanOrEqual(flaeche.links_px + flaeche.breite_px);
      expect(e.y, e.t).toBeGreaterThanOrEqual(flaeche.oben_px);
      expect(e.y, e.t).toBeLessThanOrEqual(flaeche.oben_px + flaeche.hoehe_px);
    }
  });

  it('test_a12_schriftfeld_projektname_mit_html_wird_als_text_gezeichnet', () => {
    const p = neuesProtokoll();
    const ctx = fakeCtx(p, { leer: false });
    const name = '<img src=x onerror=alert(1)>';
    zeichneSchriftfeld(ctx, { ...KOPF, projekt: name }, ZEILEN, exportLayout().schriftfeld);
    expect(p.texte.map((e) => e.t)).toContain(name);
  });

  it('test_a12_schriftfeld_langer_name_auf_488_px_gekuerzt', () => {
    const p = neuesProtokoll();
    const ctx = fakeCtx(p, { leer: false });
    const name = 'Heizzentrale Gewerbegebiet Nordost Bauabschnitt 2 Variante B';
    zeichneSchriftfeld(ctx, { ...KOPF, projekt: name }, ZEILEN, exportLayout().schriftfeld);
    const z = p.texte.find((e) => e.t.startsWith('Heizzentrale'));
    expect(z).toBeTruthy();
    expect(z.t.endsWith(PUNKTE)).toBe(true);
    expect([...z.t].length * 9).toBeLessThanOrEqual(488);
    expect(name.startsWith(z.t.slice(0, -1))).toBe(true);
  });
});

describe('A7 erzeugePdf', () => {
  it('test_a7_erzeuge_pdf_mit_eigenem_lader_liefert_blob_und_titel', async () => {
    const p = neuesProtokoll();
    const { hilfen, jsPdfProt } = fakeHilfen(p);
    const blob = await erzeugePdf('data:image/png;base64,iVBORw0KGgo=', 1600, 1000, 'Titel – 1 × 1', hilfen.ladePdfModul);
    expect(blob).toBeInstanceOf(Blob);
    expect(jsPdfProt.props[0].title).toBe('Titel – 1 × 1');
    expect(hilfen.ladePdfModul).toHaveBeenCalledTimes(1);
  });

  it('test_a7_erzeuge_pdf_lader_scheitert_wird_abgelehnt', async () => {
    const p = neuesProtokoll();
    const { hilfen } = fakeHilfen(p, { pdfLadeFehler: true });
    const e = await fehlerVon(erzeugePdf('data:image/png;base64,iVBORw0KGgo=', 1600, 1000, 'T', hilfen.ladePdfModul));
    expect(e).toBeInstanceOf(Error);
  });
});
