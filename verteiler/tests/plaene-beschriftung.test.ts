import { describe, expect, it } from 'vitest';
import { erkenneAusTexten, verteilerAusErkennung } from '../src/kern/erkennung';
import { pdfZeilen, type PdfStueck } from '../src/plan/textauslesen';

/** Textstück mit Breite; gedreht = Plan um 90° gedreht (Schreibrichtung nach oben) */
const st = (str: string, x: number, y: number, w: number, hasEOL = true, gedreht = false): PdfStueck =>
  ({ str, hasEOL, x, y, h: 15, w, dx: gedreht ? 0 : 15, dy: gedreht ? 15 : 0 });

// Nachgebaut nach fünf echten Verteiler-Zeichnungen (neutrale Namen, Lage der Beschriftungen wie im Original)
describe('Beschriftungen aus Verteiler-Zeichnungen', () => {
  it('zwei Beschriftungen nebeneinander bleiben getrennt, jede bekommt ihre DN darunter', () => {
    const z = pdfZeilen([
      st('Heizmobil', 348, 595, 55, false), st('WP', 418, 595, 18),
      st('DN100', 348, 580, 33, false), st('DN100', 417, 580, 33),
      st('KFE-Hahn', 304, 471, 52, false), st('Druckhaltung', 519, 470, 75),
    ]);
    expect(z).toEqual(['Heizmobil DN100', 'WP DN100', 'KFE-Hahn', 'Druckhaltung']);
  });

  it('dreizeilige Beschriftung und Leistung oben mit DN darunter', () => {
    expect(pdfZeilen([st('Kessel', 239, 794, 36), st('500kW', 239, 779, 34), st('DN80', 239, 764, 28)])).toEqual(['Kessel 500kW DN80']);
    expect(pdfZeilen([st('2x Kessel 400kW', 468, 712, 90), st('DN100', 468, 697, 33)])).toEqual(['2x Kessel 400kW DN100']);
  });

  it('gedrehter Plan (Text senkrecht): Beschriftung und DN werden trotzdem verbunden', () => {
    const z = pdfZeilen([
      st('Kessel 500kW', 60, 434, 74, true, true), st('DN80', 75, 434, 30, true, true),
      st('Notweiche (normal zu)', 505, 467, 118, false, true), st('Entgasung', 503, 196, 59, false, true),
    ]);
    expect(z).toEqual(['Kessel 500kW DN80', 'Notweiche (normal zu)', 'Entgasung']);
  });

  it('Kurzformen und weitere Erzeuger: Res., Gas, Heizmobil, WNZ', () => {
    const e = erkenneAusTexten([{ datei: 'p.pdf', text: 'Res. Kes. DN80\nRes. Netz DN80\nGas 115kW DN40\nBiomasse 400kW DN80\nPuffer DN80\nWNZ DN65\nHeizmobil DN100\nRes. DN65' }]);
    expect(e.abgaenge.map((a) => [a.typ, a.leistung_kW, a.dn])).toEqual([
      ['reserve', null, 80], ['reserve', null, 80], ['kessel', 115, 40], ['festbrennstoff', 400, 80], ['puffer', null, 80],
      ['netz', null, 65], ['kessel', null, 100], ['reserve', null, 65],
    ]);
    expect(e.unklar).toEqual([]);
  });

  it('zwei Beschriftungen derselben Druckhaltung ergeben einen Hinweis; Temperatur auch ohne „C“ hinter °', () => {
    const e = erkenneAusTexten([{ datei: 'p.pdf', text: '1x Kessel 400 kW\nWärmenetz DN80\nDruckhaltung DN32/25\nDruckhaltung\nMax. zul. Betriebstemperatur: 95 °' }]);
    expect(e.maxTemperatur_C).toBe(95);
    const { annahmen } = verteilerAusErkennung(e);
    expect(annahmen.filter((a) => a.startsWith('Druckhaltung'))).toHaveLength(1);
  });
});

describe('Befunde aus der Prüfung (PR 10)', () => {
  it('zwei Einträge mit eigener Bezeichnung untereinander werden nicht verbunden', () => {
    expect(pdfZeilen([st('Kessel DN80', 100, 500, 60), st('Puffer DN100', 100, 485, 70)])).toEqual(['Kessel DN80', 'Puffer DN100']);
    expect(pdfZeilen([st('Kessel DN80', 100, 500, 60), st('Netz DN80', 100, 485, 50), st('Puffer DN100', 100, 470, 70)]))
      .toEqual(['Kessel DN80', 'Netz DN80', 'Puffer DN100']);
    // fehlende Leistung darunter wird dagegen angehängt
    expect(pdfZeilen([st('2x Kessel DN80', 505, 793, 80), st('HDG 400kW', 505, 778, 60)])).toEqual(['2x Kessel DN80 HDG 400kW']);
  });

  it('Öl mit Umlaut wird erkannt, Gasleitung und Gasanschluss nicht', () => {
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Öl 200 kW' }]).abgaenge[0]?.typ).toBe('kessel');
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Gasanschluss DN25\nGasleitung DN32' }]).abgaenge).toEqual([]);
    expect(erkenneAusTexten([{ datei: 'a.txt', text: 'Wärmenetz Gas DN25' }]).abgaenge[0]?.typ).toBe('netz');
  });

  it('viele Textstücke: Beschriftungen werden trotzdem verbunden', () => {
    const viele: PdfStueck[] = Array.from({ length: 6000 }, (_, i) => st(String(i), (i % 100) * 40, 2000 + Math.floor(i / 100) * 40, 20));
    const z = pdfZeilen([...viele, st('Puffer', 5000, 300, 36), st('DN100', 5000, 285, 33)]);
    expect(z).toContain('Puffer DN100');
  });
});
