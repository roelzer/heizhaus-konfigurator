import { describe, expect, it } from 'vitest';
import { erkenneAusTexten, verteilerAusErkennung } from '../src/kern/erkennung';
import { VORLAGEN } from '../src/kern/vorlagen';

const vorlage = (id: string) => VORLAGEN.find((v) => v.id === id)!.erzeuge();
import { berechneAufbau } from '../src/kern/aufbau';

// So kommt eine Anfrage typischerweise: kurzer Zettel (Word) mit Raum und Abgängen
const ZETTEL = 'Decken Höhe: 3,50  m\nBreite 3,08 m\n1x Heizomat 400 kW, 1x Wärmepumpe 50 kW, 1 x Reserve, \n1x Pufferspeicher 1x Netzabgang.\n';

describe('Erkennung aus Text', () => {
  it('liest Raumhöhe, Raumbreite und alle fünf Abgänge aus dem Anfragezettel', () => {
    const e = erkenneAusTexten([{ datei: 'anfrage.docx', text: ZETTEL }]);
    expect(e.raumhoehe_mm).toBe(3500);
    expect(e.raumbreite_mm).toBe(3080);
    expect(e.abgaenge.map((a) => [a.name, a.art, a.leistung_kW])).toEqual([
      ['Heizomat 400 kW', 'erzeuger', 400],
      ['Wärmepumpe 50 kW', 'erzeuger', 50],
      ['Reserve', 'reserve', null],
      ['Pufferspeicher', 'puffer', null],
      ['Netzabgang', 'verbraucher', null],
    ]);
  });

  it('ergibt denselben Verteiler wie die von Hand gebaute Beispielvorlage', () => {
    const { verteiler, annahmen } = verteilerAusErkennung(erkenneAusTexten([{ datei: 'anfrage.docx', text: ZETTEL }]));
    const soll = vorlage('heizhaus-400');
    const kurz = (v: typeof soll) => v.abgaenge.map((a) => ({
      art: a.art, kW: a.leistung_kW, dT: a.spreizung_K, pumpe: !!a.pumpe, doppel: a.pumpe?.doppelpumpe ?? false,
      rla: a.pumpe?.ruecklaufanhebung ?? false, wmz: a.armaturen.waermemengenzaehler,
    }));
    expect(kurz(verteiler)).toEqual(kurz(soll));
    expect(berechneAufbau(verteiler).abgaenge.map((l) => l.dn)).toEqual(berechneAufbau(soll).abgaenge.map((l) => l.dn));
    expect(verteiler.raum.hoehe_mm).toBe(3500);
    // jede Ergänzung, die nicht im Text stand, wird genannt
    expect(annahmen.some((a) => a.includes('Pufferspeicher') && a.includes('400'))).toBe(true);
    expect(annahmen.some((a) => a.includes('Netzabgang') && a.includes('450'))).toBe(true);
    expect(annahmen.some((a) => a.includes('Wandlänge'))).toBe(true);
  });

  it('nimmt aus einem Aufstellplan keine Sätze, Plankopf-Zeilen oder Bereichsangaben als Abgang', () => {
    const plan = [
      'Sicherheitseinrichtungen:', 'Alle Kesseltypen bis 100 KW', 'thermische Ablaufsicherung zur Überhitzungsvermeidung',
      'Kessel Nr.:', 'Heizomat - Fachberater.', 'Eine ausreichende Belüftung des Bunkers muss bei Verwendung von Holzpellet bauseitig gewährleistet werden!',
      'Tor für die Einbringung: 3000x3000mm', 'Kundennummer 1001234', 'Rauchrohrhöhe siehe technisches Datenblatt',
    ].join('\n');
    const e = erkenneAusTexten([{ datei: 'aufstellplan.pdf', text: plan }]);
    expect(e.abgaenge).toEqual([]);
    expect(e.unklar.map((u) => u.text)).toContain('Alle Kesseltypen bis 100 KW');
  });

  it('Stückzahl, MW, DN, Spreizung und Temperaturpaar', () => {
    const e = erkenneAusTexten([{ datei: 'schema.dxf', text: '2 x Heizkreis Halle 120 kW DN 65 ΔT 15 K\nBHKW 1,2 MW\nNetz 80/55 °C' }]);
    expect(e.abgaenge[0]).toMatchObject({ name: 'Heizkreis Halle 120 kW DN 65 ΔT 15 K', anzahl: 2, leistung_kW: 120, dn: 65, spreizung_K: 15 });
    expect(e.abgaenge[1]).toMatchObject({ art: 'erzeuger', typ: 'bhkw', leistung_kW: 1200 });
    expect(e.vorlauf_C).toBe(80);
    expect(e.ruecklauf_C).toBe(55);
    const { verteiler } = verteilerAusErkennung(e);
    expect(verteiler.abgaenge.map((a) => a.name).slice(0, 2)).toEqual(['Heizkreis Halle 120 kW DN 65 ΔT 15 K 1', 'Heizkreis Halle 120 kW DN 65 ΔT 15 K 2']);
    expect(verteiler.vorlauf_C).toBe(80);
  });

  it('gleiche Angabe aus zwei Unterlagen wird nur einmal übernommen, Leistung ohne Stichwort ist unklar', () => {
    const e = erkenneAusTexten([
      { datei: 'zettel.txt', text: 'Kessel 300 kW\nLeistung 300 kW' },
      { datei: 'schema.pdf', text: 'Kessel 300 kW' },
    ]);
    expect(e.abgaenge).toHaveLength(1);
    expect(e.unklar.map((u) => u.text)).toEqual(['Leistung 300 kW']);
  });

  it('leere Unterlagen: nichts erkannt, Hinweis statt Fantasie-Verteiler', () => {
    const e = erkenneAusTexten([{ datei: 'foto.png', text: '' }]);
    expect(e.abgaenge).toEqual([]);
    expect(e.hinweise[0]).toContain('foto.png');
    expect(verteilerAusErkennung(e).verteiler.abgaenge).toEqual([]);
  });

  it('Netz ohne Leistung bekommt den Rest: Erzeuger minus bekannte Verbraucher', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: ZETTEL + 'Heizkreis Werkstatt 30 kW\n' }]);
    const { verteiler, annahmen } = verteilerAusErkennung(e);
    expect(verteiler.abgaenge.find((a) => a.name === 'Netzabgang')?.leistung_kW).toBe(420);
    expect(annahmen.join(' ')).toContain('450 − 30 = 420 kW');
    // zwei Verbraucher ohne Leistung: keine Aufteilung raten
    const z = verteilerAusErkennung(erkenneAusTexten([{ datei: 'b.txt', text: '1x Kessel 200 kW\n1x Netz\n1x Heizkreis Halle' }]));
    expect(z.verteiler.abgaenge.filter((a) => a.art === 'verbraucher').map((a) => a.leistung_kW)).toEqual([0, 0]);
  });

  it('deutsche Zahlen werden ganz gelesen, unlesbare Leistungen landen in „unklar“', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: 'Kessel 1.000 kW\nHeizkreis Halle 1.250,5 kW\nKessel 1.5 MW\nWärmepumpe 12.5 kW\nKessel 1 400 kW\nKessel 100-150 kW\nKessel 100 – 150 kW\nKessel 100/150 kW' }]);
    expect(e.abgaenge.map((a) => a.leistung_kW)).toEqual([1000, 1250.5]);
    expect(e.unklar).toHaveLength(6);
    expect(e.unklar.filter((u) => u.grund.includes('Leistungsbereich'))).toHaveLength(3);
  });

  it('zweimal dieselbe Zeile in einer Unterlage sind zwei Abgänge', () => {
    const e = erkenneAusTexten([{ datei: 'a.txt', text: 'Heizkreis Halle 50 kW\nHeizkreis Halle 50 kW' }, { datei: 'b.txt', text: 'Heizkreis Halle 50 kW' }]);
    expect(e.abgaenge).toHaveLength(2);
  });

  it('Texterkennung (Foto, Scan): Beiwerk aus Bildschirmfotos und Plänen wird nicht übernommen', () => {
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
});
