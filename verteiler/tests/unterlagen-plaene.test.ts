import { describe, expect, it } from 'vitest';
import { erkenneAusTexten, verteilerAusErkennung } from '../src/kern/erkennung';
import { pdfZeilen, type PdfStueck } from '../src/plan/textauslesen';

/** Textstück wie pdf.js es liefert: jede Zeile einer Plan-Beschriftung ein eigenes Stück */
const st = (str: string, x: number, y: number, h = 15, hasEOL = true): PdfStueck => ({ str, hasEOL, x, y, h });

// Nachgebaut nach einer echten Verteiler-Zeichnung (Werte neutral, keine Kundendaten): zweizeilige Beschriftungen,
// Maße, Hinweistext und Plankopf.
const ZEICHNUNG: PdfStueck[] = [
  st('2335', 221, 467, 15, false), st('2920', 469, 467),
  st('Der Verteiler wird so gefertigt, dass alle relevanten', 92, 214, 26),
  st('Teile mit 50% nach GEG isoliert werden', 92, 189, 26),
  st('können (jedoch maximal 100mm).', 92, 163, 26),
  st('Betriebsparameter:', 92, 112, 26), st('Druckstufe: PN6', 92, 87, 26),
  st('Max. zul. Betriebstemperatur: 95', 92, 61, 26, false), st('°', 394, 61, 26, false), st('C', 404, 61, 26),
  st('Wärmenetz Musterdorf', 172, 698), st('DN80', 172, 683),
  st('Puffer', 417, 657), st('DN100', 417, 642),
  st('Reserve', 455, 613), st('DN80', 455, 598),
  st('2x Kessel DN80', 505, 793), st('HDG 400kW', 505, 778),
  st('Reserve', 592, 612), st('DN80', 592, 597),
  st('KEF-Hahn', 380, 479), st('Entgasung', 137, 575), st('Druckhaltung', 486, 480),
  st('Lufttopf', 329, 713), st('2x IG 1/2"', 329, 698),
  st('Gesamt', 809, 70, 11), st('Verteiler Musterdorf', 809, 44, 11),
  st('Notweiche (normal zu)', 476, 424, 15, false),
];

describe('Verteiler-Zeichnung (PDF) – zweizeilige Beschriftungen', () => {
  const text = pdfZeilen(ZEICHNUNG).join('\n');

  it('fasst untereinanderstehende kurze Beschriftungen zusammen, Fließtext und Plankopf nicht', () => {
    const z = pdfZeilen(ZEICHNUNG);
    expect(z).toContain('Puffer DN100');
    expect(z).toContain('2x Kessel DN80 HDG 400kW');
    expect(z).toContain('Lufttopf 2x IG 1/2"');
    expect(z).toContain('Der Verteiler wird so gefertigt, dass alle relevanten');
    expect(z).toContain('Gesamt');
    expect(z).toContain('Verteiler Musterdorf');
  });

  it('erkennt alle Abgänge mit Nennweite, Kessel mit Hersteller und Leistung, keine Reste als unklar', () => {
    const e = erkenneAusTexten([{ datei: 'verteiler.pdf', text }]);
    expect(e.abgaenge.map((a) => [a.typ, a.anzahl, a.leistung_kW, a.dn])).toEqual([
      ['netz', 1, null, 80], ['puffer', 1, null, 100], ['reserve', 1, null, 80], ['festbrennstoff', 2, 400, 80], ['reserve', 1, null, 80],
    ]);
    expect(e.unklar).toEqual([]);
    expect(e.ausstattung.map((a) => a.wirkung).sort()).toEqual(['entleerung', 'entluefter', 'entluefter', 'hydraulischeWeiche', 'keine']);
    expect(e.druckstufe_PN).toBe(6);
    expect(e.maxTemperatur_C).toBe(95);
    expect(e.daemmung).toEqual({ prozentGeg: 50, max_mm: 100 });
  });

  it('leitet Netz- und Pufferleistung aus den Kesseln ab und übernimmt Weiche und Dämmung', () => {
    const { verteiler: v, annahmen } = verteilerAusErkennung(erkenneAusTexten([{ datei: 'verteiler.pdf', text }]));
    const kW = Object.fromEntries(v.abgaenge.map((a) => [a.name, a.leistung_kW]));
    expect(kW['Kessel DN80 HDG 400kW 1']).toBe(400);
    expect(kW['Kessel DN80 HDG 400kW 2']).toBe(400);
    expect(kW['Wärmenetz Musterdorf DN80']).toBe(800);
    expect(kW['Puffer DN100']).toBe(400);
    expect(v.abgaenge.filter((a) => a.art === 'reserve').map((a) => a.dn)).toEqual([80, 80]);
    expect(v.zubehoer.hydraulischeWeiche).toBe(true);
    // GEG: Dämmdicke = Innendurchmesser (DN 100 → 100 mm), davon 50 %
    expect(v.daemmung).toEqual({ aktiv: true, dicke_mm: 50 });
    expect(annahmen.join(' ')).not.toMatch(/nicht ableitbar/);
    expect(annahmen.join(' ')).toMatch(/Druckhaltung.*nicht abgebildet/);
    expect(annahmen.join(' ')).toMatch(/PN 6, max\. 95 °C/);
  });
});

describe('Herstellerplan der Kesselanlage (Aufstellplan)', () => {
  // Auszüge wie pdf.js sie aus einem Kessel-Aufstellplan liest, mit zerrissenen Wörtern
  const PLAN = 'As che qu e r Zyklon\nSteigsc hn ec ke\nSchalts ch rank 8 00 H/ 80 0B/200T\nFräser-40 00\nRHK-AK 500 P AK-03-500-00001\n'
    + 'Alle Kesseltypen HSK-RA bis 100 KW\nBitte Rücksprache mit Schornsteinfegermeister!\nHEIZOMAT Gerätebau-\nEnergiesysteme GmbH\nHeizomat - Fachberater';

  it('macht aus Firmenkopf und Heizhaus-Teilen keine Abgänge, nennt die Teile aber', () => {
    const e = erkenneAusTexten([{ datei: 'aufstellplan.pdf', text: PLAN }]);
    expect(e.abgaenge).toEqual([]);
    const teile = e.ausstattung.map((a) => a.text);
    expect(teile).toEqual(expect.arrayContaining(['As che qu e r Zyklon', 'Steigsc hn ec ke', 'Fräser-40 00', 'RHK-AK 500 P AK-03-500-00001']));
    expect(e.ausstattung.every((a) => a.wirkung === 'heizhaus')).toBe(true);
    expect(teile.join(' ')).not.toMatch(/Rücksprache/);
  });

  it('Heizhaus-Teile verändern den Verteiler nicht und erscheinen nicht als Annahme', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: '1x Hackgutkessel 300 kW\n1x Netz' }, { datei: 'aufstellplan.pdf', text: PLAN }]);
    const { annahmen } = verteilerAusErkennung(e);
    expect(annahmen.join(' ')).not.toMatch(/Zyklon|Fräser|RHK/);
  });
});

describe('Texterkennung von Bildschirmfotos', () => {
  it('Aufzählung in Klammern und Bruchstücke aus Sätzen werden keine Abgänge oder Ausstattung', () => {
    const text = 'Verteiler.pdf: „HDG 400kW“ — kein bekanntes Stichwort (Kessel, Wärmepumpe, Puffer, Netz,\nHeizkreis ...)\n'
      + 'Netzabgang mit Doppelpumpe, Wärmemengenzähler, Manometer und Schmutzfänger\npi 4 NZ A ) 3 [| 5 A Rauchrohrlän';
    const e = erkenneAusTexten([{ datei: 'foto.png', text, ocr: true }]);
    expect(e.abgaenge.filter((a) => a.typ === 'waermepumpe' || a.typ === 'puffer')).toEqual([]);
    expect(e.ausstattung).toEqual([]);
  });

  it('getippte Ausstattung in einer Aufzählung wird übernommen', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: '1x Kessel 200 kW, 1x Netz, Notweiche, Entgasung' }]);
    expect(e.ausstattung.map((a) => a.wirkung)).toEqual(['hydraulischeWeiche', 'entluefter']);
  });
});

describe('Befunde aus der Prüfung', () => {
  it('pdfZeilen: ein Stapel aus mehreren bündigen Zeilen (Legende) bleibt getrennt', () => {
    const z = pdfZeilen([st('Kessel 400 kW', 100, 500), st('Puffer 1000 l', 100, 485), st('Netz DN80', 100, 470)]);
    expect(z).toEqual(['Kessel 400 kW', 'Puffer 1000 l', 'Netz DN80']);
    const e = erkenneAusTexten([{ datei: 'p.pdf', text: z.join('\n') }]);
    // „Puffer 1000 l“ hat weder Leistung noch DN – bleibt wie bisher außen vor, wird aber nicht mehr dem Kessel zugeschlagen
    expect(e.abgaenge.map((a) => [a.typ, a.leistung_kW])).toEqual([['kessel', 400], ['netz', null]]);
    expect(pdfZeilen([st('Puffer 2000 l', 100, 500), st('Kessel 400 kW', 100, 485)])).toEqual(['Puffer 2000 l', 'Kessel 400 kW']);
  });

  it('„Weiche“ in einem Satz schaltet keine hydraulische Weiche', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: 'Weiche Dichtung verwenden\n1x Kessel 100 kW' }]);
    expect(e.ausstattung.filter((a) => a.wirkung === 'hydraulischeWeiche')).toEqual([]);
  });

  it('„Eta“ (Wirkungsgrad) ist kein Kesselhersteller', () => {
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Eta 50 kW Pumpe' }]).abgaenge).toEqual([]);
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'ETA 200 kW' }]).abgaenge[0]?.typ).toBe('festbrennstoff');
  });

  it('Dämmvorgabe nur aus dem Dämm-Hinweis, nicht aus fremden Sätzen', () => {
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Isolierung beachten\n\n\nAbstand max. 20 mm\n30 % GEG Förderung' }]).daemmung).toBeNull();
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Teile mit 50% nach GEG isoliert\nkönnen (jedoch maximal 100mm)' }]).daemmung).toEqual({ prozentGeg: 50, max_mm: 100 });
  });

  it('Wäsche und Kaminkehrer sind keine Heizhaus-Teile', () => {
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Wäsche\nKaminkehrer' }]).ausstattung).toEqual([]);
  });
});
