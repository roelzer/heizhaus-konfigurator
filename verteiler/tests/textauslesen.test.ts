import { describe, expect, it } from 'vitest';
import { bildMasse, docxText, dxfTexte, ifcTexte, stepTexte, stepZeichen, textAusDatei, zipEintrag } from '../src/plan/textauslesen';
import { erkenneAusTexten } from '../src/kern/erkennung';

/** Baut ein minimales ZIP mit Deflate-Einträgen (wie Word es schreibt) */
async function deflateRaw(roh: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
}

async function zip(eintraege: Record<string, string>): Promise<ArrayBuffer> {
  const enc = new TextEncoder();
  const lokal: Uint8Array[] = [];
  const zentral: Uint8Array[] = [];
  let off = 0;
  for (const [name, inhalt] of Object.entries(eintraege)) {
    const n = enc.encode(name);
    const roh = enc.encode(inhalt);
    const gepackt = await deflateRaw(roh);
    const kopf = new DataView(new ArrayBuffer(30));
    kopf.setUint32(0, 0x04034b50, true); kopf.setUint16(8, 8, true);
    kopf.setUint32(18, gepackt.length, true); kopf.setUint32(22, roh.length, true); kopf.setUint16(26, n.length, true);
    const lk = new Uint8Array([...new Uint8Array(kopf.buffer), ...n, ...gepackt]);
    const z = new DataView(new ArrayBuffer(46));
    z.setUint32(0, 0x02014b50, true); z.setUint16(10, 8, true);
    z.setUint32(20, gepackt.length, true); z.setUint32(24, roh.length, true); z.setUint16(28, n.length, true); z.setUint32(42, off, true);
    zentral.push(new Uint8Array([...new Uint8Array(z.buffer), ...n]));
    lokal.push(lk); off += lk.length;
  }
  const zl = zentral.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, zentral.length, true); e.setUint16(10, zentral.length, true);
  e.setUint32(12, zl, true); e.setUint32(16, off, true);
  const alle = [...lokal, ...zentral, new Uint8Array(e.buffer)];
  const out = new Uint8Array(alle.reduce((a, b) => a + b.length, 0));
  let o = 0; for (const t of alle) { out.set(t, o); o += t.length; }
  return out.buffer;
}

describe('Text aus Unterlagen', () => {
  it('liest Word-Dokumente (DOCX) mit Absätzen und Sonderzeichen', async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>Decken Höhe: 3,50 m</w:t></w:r></w:p>'
      + '<w:p><w:r><w:t>1x Heizomat 400 kW, 1x Wärmepumpe 50 kW &amp; 1x Netzabgang</w:t></w:r></w:p></w:body></w:document>';
    const daten = await zip({ '[Content_Types].xml': '<x/>', 'word/document.xml': xml });
    const t = await docxText(daten);
    expect(t).toContain('Decken Höhe: 3,50 m\n');
    expect(t).toContain('Wärmepumpe 50 kW & 1x Netzabgang');
    const r = await textAusDatei('anfrage.docx', daten);
    expect(r.quelle?.datei).toBe('anfrage.docx');
    const e = erkenneAusTexten([r.quelle!]);
    expect(e.raumhoehe_mm).toBe(3500);
    expect(e.abgaenge.map((a) => a.typ)).toEqual(['festbrennstoff', 'waermepumpe', 'netz']);
  });

  it('meldet kaputte ZIPs und fehlende Einträge statt abzustürzen', async () => {
    expect(await zipEintrag(new ArrayBuffer(10), 'x')).toBeNull();
    expect(await zipEintrag(await zip({ 'a.txt': 'x' }), 'word/document.xml')).toBeNull();
    const r = await textAusDatei('kaputt.docx', new TextEncoder().encode('kein zip').buffer);
    expect(r.quelle).toBeNull();
    expect(r.hinweis).toMatch(/kaputt\.docx/);
  });

  it('liest TEXT und MTEXT aus DXF und entfernt Formatierungen', () => {
    const dxf = ['0', 'SECTION', '2', 'ENTITIES',
      '0', 'TEXT', '8', '0', '1', 'Kessel 250 kW',
      '0', 'MTEXT', '8', '0', '3', '{\\fArial|b0;Heizkreis Nord\\P}', '1', 'W\\U+00E4rmepumpe 80 kW',
      '0', 'LINE', '8', '0', '1', 'kein Text',
      '0', 'ENDSEC', '0', 'EOF'].join('\n');
    expect(dxfTexte(dxf)).toBe('Kessel 250 kW\nHeizkreis Nord\nWärmepumpe 80 kW');
  });

  it('liest IFC-Bauteile mit Typ-Stichwort und Leistung in kW', () => {
    const ifc = `ISO-10303-21;
DATA;
#10=IFCBOILER('2O2Fr$t4X7Zf8NOew3FLOH',$,'Heizomat RHK-AK',$,$,$,$,$,$);
#11=IFCTANK('2O2Fr$t4X7Zf8NOew3FLOI',$,'Puffer 5000 l',$,$,$,$,$,$);
#12=IFCPROPERTYSINGLEVALUE('Nennleistung',$,IFCPOWERMEASURE(400000.),$);
#13=IFCWALL('2O2Fr$t4X7Zf8NOew3FLOJ',$,'Wand',$,$,$,$,$,$);
#14=IFCSPACE('2O2Fr$t4X7Zf8NOew3FLOK',$,'Heizraum',$,$,$,$,$,$,$,$);
ENDSEC;`;
    const t = ifcTexte(ifc);
    expect(t).toContain('Kessel Heizomat RHK-AK');
    expect(t).toContain('Pufferspeicher Puffer 5000 l');
    expect(t).toContain('Nennleistung: 400 kW');
    expect(t).not.toContain('Wand');
  });

  it('wandelt STEP-Zeichen um und liest Produktnamen', () => {
    expect(stepZeichen("W\\X2\\00E4\\X0\\rmepumpe")).toBe('Wärmepumpe');
    expect(stepZeichen("Gr\\S\\|n")).toBe('Grün');
    expect(stepZeichen("It''s")).toBe("It's");
    const step = "#1=PRODUCT('P1','HEIZRAUM','',(#2));\n#3=PRODUCT('P2','Pumpe Wilo','',(#2));\n#4=PRODUCT('P3','HEIZRAUM','',(#2));";
    expect(stepTexte(step)).toBe('HEIZRAUM\nPumpe Wilo');
  });

  it('meldet Bilder und unbekannte Dateien ehrlich', async () => {
    const leer = new ArrayBuffer(4);
    expect((await textAusDatei('foto.png', leer)).hinweis).toMatch(/Bild/);
    expect((await textAusDatei('a.xyz', leer)).hinweis).toMatch(/nicht gelesen/);
    expect((await textAusDatei('leer.txt', new ArrayBuffer(0))).hinweis).toMatch(/kein lesbarer Text/);
  });

  it('Schutz vor ZIP-Bomben: zu große Einträge werden abgewiesen (Angabe und echter Datenstrom)', async () => {
    const xml = '<w:p>' + 'a'.repeat(60 * 1024 * 1024) + '</w:p>';
    const bombe = await zip({ 'word/document.xml': xml });
    await expect(zipEintrag(bombe, 'word/document.xml')).rejects.toThrow('zu groß');
    // Größenangabe im Verzeichnis gefälscht (10 Byte): der Datenstrom wird trotzdem begrenzt
    const dv = new DataView(bombe);
    for (let i = bombe.byteLength - 22; i >= 0; i--) {
      if (dv.getUint32(i, true) === 0x02014b50) { dv.setUint32(i + 24, 10, true); break; }
    }
    await expect(zipEintrag(bombe, 'word/document.xml')).rejects.toThrow('zu groß');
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
