import { describe, expect, it } from 'vitest';
import { erkenneAusTexten } from '../src/kern/erkennung';
import { bildMasse, textAusDatei } from '../src/plan/textauslesen';

describe('Texterkennung (Fotos, gescannte Pläne)', () => {
  it('Beiwerk aus Bildschirmfotos und Plänen wird nicht übernommen', () => {
    const text = '1x Hackgutkessel 300 kW\n2x Heizkreis Halle 60 kW\n® Heizomat 400 kW DN 80 ( heizraum.dxf © ) Bezeichnung\n'
      + 'Waermepumpe 50 kWDNS0 -Heizkreis 2 DN 40\nPufferspeicher DN 80 Seitenansicht von rechts\nNetzabgang Leistung Spreizung\nWärmepumpe 50 kW v C\n1x Netzabgang';
    const e = erkenneAusTexten([{ datei: 'foto.jpg', text, ocr: true }]);
    expect(e.abgaenge.map((a) => a.typ)).toEqual(['festbrennstoff', 'heizkreis', 'netz']);
    expect(e.unklar.map((u) => u.grund).join(' ')).toMatch(/Sonderzeichen/);
    expect(e.unklar.map((u) => u.grund).join(' ')).toMatch(/nicht zuordenbar/);
  });

  it('getippter Text: „Kessel Halle 400 kW“ bleibt ein Kessel (strenge Regel nur für Texterkennung)', () => {
    const text = 'Kessel Halle 400 kW\nHackgutkessel Werkstatt 200 kW\nWärmepumpe Büro 50 kW';
    expect(erkenneAusTexten([{ datei: 'a.txt', text }]).abgaenge.map((a) => a.typ)).toEqual(['kessel', 'festbrennstoff', 'waermepumpe']);
    expect(erkenneAusTexten([{ datei: 'f.jpg', text, ocr: true }]).abgaenge).toHaveLength(0);
  });

  it('Bilder gehen an die Texterkennung, das Ergebnis wird als „bitte prüfen“ markiert', async () => {
    const bild = new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer;
    let bekommen: unknown = null;
    const r = await textAusDatei('foto.jpg', bild, { ocr: async (b) => { bekommen = b; return '1x Kessel 200 kW\n1x Netz'; } });
    expect(bekommen).toBeInstanceOf(Blob);
    expect(r.quelle?.text).toContain('Kessel 200 kW');
    expect(r.hinweis).toMatch(/Texterkennung/);
    const leer = await textAusDatei('foto.png', bild, { ocr: async () => '   ' });
    expect(leer.quelle).toBeNull();
    const kaputt = await textAusDatei('foto.png', bild, { ocr: async () => { throw new Error('Worker fehlt'); } });
    expect(kaputt.hinweis).toMatch(/Worker fehlt/);
  });

  it('liest Bildmaße aus dem Dateikopf und weist Bildbomben ab, ohne zu entpacken', async () => {
    const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47]);
    const dv = new DataView(png.buffer); dv.setUint32(16, 30000); dv.setUint32(20, 30000);
    expect(bildMasse(png.buffer)).toEqual({ breite: 30000, hoehe: 30000 });
    let ocrAufgerufen = false;
    const r = await textAusDatei('bombe.png', png.buffer, { ocr: async () => { ocrAufgerufen = true; return ''; } });
    expect(ocrAufgerufen).toBe(false);
    expect(r.hinweis).toMatch(/zu groß/);
    // JPEG mit SOF0 nach einem APP0-Block
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x58, 0x03, 0x20, 0, 0, 0, 0]);
    expect(bildMasse(jpg.buffer)).toEqual({ breite: 800, hoehe: 600 });
    expect(bildMasse(new Uint8Array([1, 2, 3]).buffer)).toBeNull();
  });
});
