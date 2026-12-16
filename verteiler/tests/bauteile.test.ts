import { describe, expect, it } from 'vitest';
import { bauteileCsv, dekodiere, deutscheZahl, fehlendeBauteile, liesBauteilCsv, zuKatalog, type Bauteil } from '../src/kern/bauteile';
import { berechneStueckliste } from '../src/kern/stueckliste';
import { setzeKatalog } from '../src/kern/katalog';
import { VORLAGEN } from '../src/kern/vorlagen';

describe('deutsche Zahlen', () => {
  it('liest 1.000 als tausend und 1.250,5 richtig', () => {
    expect(deutscheZahl('1.000')).toBe(1000);
    expect(deutscheZahl('1.250,5')).toBe(1250.5);
    expect(deutscheZahl('12,5')).toBe(12.5);
    expect(deutscheZahl(' 3 € ')).toBe(3);
    expect(deutscheZahl('')).toBeNull();
  });
  it('bricht bei Unklarem ab', () => {
    expect(() => deutscheZahl('1.25')).toThrow(/eindeutige/);
    expect(() => deutscheZahl('abc')).toThrow();
  });
});

describe('CSV-Import Bauteile', () => {
  it('Excel-Datei in Windows-1252 mit Umlauten und deutschen Zahlen', () => {
    const text = 'schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur\r\nklappe|DN 80;armatur;Müller;Absperrklappe DN 80;AK-80;80;4,2;1.250,50\r\n';
    const bytes = new Uint8Array([...text].map((c) => (c === 'ü' ? 0xfc : c.charCodeAt(0))));
    const r = liesBauteilCsv(dekodiere(bytes));
    expect(r.fehler).toEqual([]);
    expect(r.zeilen[0]).toMatchObject({ schluessel: 'klappe|DN 80', hersteller: 'Müller', dn: 80, gewicht_kg: 4.2, preis_eur: 1250.5 });
  });
  it('UTF-8 mit BOM, Anführungszeichen und Semikolon im Feld', () => {
    const t = '\uFEFFschluessel;bezeichnung;preis_eur\n"x;1";"Text ""A""";1.000\n';
    const r = liesBauteilCsv(dekodiere(new TextEncoder().encode(t)));
    expect(r.zeilen[0]).toMatchObject({ schluessel: 'x;1', bezeichnung: 'Text "A"', preis_eur: 1000, kategorie: 'zubehoer' });
  });
  it('meldet Fehler je Zeile und liest den Rest', () => {
    const r = liesBauteilCsv('schluessel;kategorie;bezeichnung;preis_eur;dn\na;armatur;A;1.25;\nb;quatsch;B;;\nc;pumpe;C;-5;\nd;rohr;D;;80,5\ne;rohr;E;2;\ne;rohr;E2;3;\n;rohr;X;;\n');
    expect(r.zeilen.map((z) => z.schluessel)).toEqual(['e']);
    expect(r.fehler.map((f) => f.zeile)).toEqual([2, 3, 4, 5, 7, 8]);
  });
  it('fehlende Pflichtspalte und leere Datei', () => {
    expect(liesBauteilCsv('a;b\n1;2').fehler[0].text).toMatch(/Spalte fehlt/);
    expect(liesBauteilCsv('').fehler[0].text).toMatch(/leer/);
  });
  it('Export schützt vor Formeln und lässt sich wieder einlesen', () => {
    const b: Bauteil = { id: 1, schluessel: '=HYPERLINK("x")', kategorie: 'pumpe', hersteller: 'A;B', bezeichnung: 'P', artikelnr: '', dn: 50, masse: {}, gewicht_kg: 1.5, preis_eur: 1250.5, modell_datei: false, aktiv: true };
    const csv = bauteileCsv([b]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    const r = liesBauteilCsv(csv.replace(/^\uFEFF/, ''));
    expect(r.zeilen[0]).toMatchObject({ hersteller: 'A;B', preis_eur: 1250.5, gewicht_kg: 1.5, dn: 50 });
  });
});

describe('Bibliothek und Stückliste', () => {
  it('fehlende Positionen werden angelegt und liefern nach Preispflege Preise', () => {
    const v = VORLAGEN[0].erzeuge();
    setzeKatalog([]);
    const st = berechneStueckliste(v);
    const neu = fehlendeBauteile(st, []);
    expect(neu.length).toBeGreaterThan(5);
    expect(new Set(neu.map((n) => n.schluessel)).size).toBe(neu.length);
    const liste: Bauteil[] = neu.map((n, i) => ({ ...n, id: i, modell_datei: false, preis_eur: 10 }));
    setzeKatalog(zuKatalog(liste));
    const st2 = berechneStueckliste(v);
    expect(st2.ohnePreis).toBe(0);
    expect(fehlendeBauteile(st2, liste)).toEqual([]);
    setzeKatalog([]);
  });
});

describe('Import über vorhandene Bauteile', () => {
  it('leere oder fehlende Spalten löschen keine Preise und Hersteller', async () => {
    const { uebernimmZeile } = await import('../src/kern/bauteile');
    const alt: Bauteil = { id: 1, schluessel: 'k', kategorie: 'armatur', hersteller: 'H', bezeichnung: 'Alt', artikelnr: 'A1', dn: 80, masse: {}, gewicht_kg: 3, preis_eur: 99, modell_datei: false, aktiv: false };
    const r = liesBauteilCsv('schluessel;bezeichnung;artikelnr;preis_eur\nk;Neu;A2;\n');
    const neu = uebernimmZeile(alt, r.zeilen[0], r.gesetzt[0]);
    expect(neu).toMatchObject({ bezeichnung: 'Neu', artikelnr: 'A2', preis_eur: 99, hersteller: 'H', gewicht_kg: 3, dn: 80, aktiv: false, kategorie: 'armatur' });
  });
});
