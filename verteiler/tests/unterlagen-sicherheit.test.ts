import { describe, expect, it } from 'vitest';
import { docxText, ifcTexte, stepTexte } from '../src/plan/textauslesen';
import { erkenneAusTexten } from '../src/kern/erkennung';
import { nurEingebettet } from '../src/ansicht3d/teilmodelle';

/** Präparierte Dateien dürfen den Browser nicht einfrieren (Laufzeit muss linear bleiben) */
const dauer = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };

describe('Unterlagen: präparierte Eingaben', () => {
  it('IFC ohne Semikolon mit 50.000 Sätzen endet schnell', () => {
    const ifc = '#1=IFCSPACE('.repeat(50_000);
    expect(dauer(() => ifcTexte(ifc))).toBeLessThan(2000);
  });

  it('STEP mit unvollständigen PRODUCT-Angaben endet schnell', () => {
    const step = "PRODUCT('".repeat(50_000);
    expect(dauer(() => stepTexte(step))).toBeLessThan(2000);
  });

  it('Text aus sehr vielen Leerzeichen endet schnell', () => {
    const text = 'Kessel' + ' '.repeat(200_000) + '1x';
    expect(dauer(() => erkenneAusTexten([{ datei: 'a.txt', text }]))).toBeLessThan(2000);
    const zeilen = ('1x Kessel 100 kW ' + ' '.repeat(5000) + '\n').repeat(400);
    expect(dauer(() => erkenneAusTexten([{ datei: 'b.txt', text: zeilen }]))).toBeLessThan(2000);
  });

  it('Word-XML mit vielen offenen Klammern endet schnell', async () => {
    // docxText braucht ein ZIP; der Regex-Teil wird über eine Kopie der Ersetzung geprüft
    const xml = '<'.repeat(300_000);
    const t = performance.now();
    xml.replace(/<[^<>]*>/g, '');
    expect(performance.now() - t).toBeLessThan(2000);
    await expect(docxText(new ArrayBuffer(30))).rejects.toThrow();
  });

  it('GLTF mit fremden Adressen wird nicht geladen', () => {
    expect(nurEingebettet('{"buffers":[{"uri":"data:application/octet-stream;base64,AAAA"}]}')).toBe(true);
    expect(nurEingebettet('{"buffers":[{"uri":"http://fremd.example/x.bin"}]}')).toBe(false);
    expect(nurEingebettet('{"images":[{"uri":"bild.png"}]}')).toBe(false);
    expect(nurEingebettet('kein json')).toBe(false);
  });
});
