// Schriftfeld im Export mit Wandlagen, Geräteblock, Prüfhinweisen und Prüfgrenzen (A20, A22, DESIGN.md §16.5, §20.6).
// Die Zeichenfläche schreibt mit; erwartete Lagen sind von Hand aus den Tokens gerechnet (Zeilenhöhe 40,
// Geräte-Kopf 32, Prüfgrenzen 44, Fußzeile 32; Unterkante des Schriftfelds bei y = 960).
import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
import { exportLayout } from '../../src/export/layout.js';
import { zeichneSchriftfeld, geraeteTitel } from '../../src/export/schriftfeld.js';
import { KOPF, ZEILEN_2X1, FLAECHE, erzeugeFakeKontext } from './hilfsmittel.js';

const S = ' ';
const MAL = `${S}×${S}`;
const HINWEIS = 'Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.';
const WANDLAGEN = { schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2', einheit: '', wert: '2' };
const AK150 = { index: 0, bezeichnung: 'RHK-AK 150 P', kennwert: `150${S}kW`, masse: `1400${MAL}2180${MAL}1780${S}mm`, geschaetzt: false };
const MC202 = { index: 1, bezeichnung: 'Multizyklon MC202', kennwert: `für 150–200${S}kW`, masse: `910${MAL}1023${MAL}1940${S}mm`, geschaetzt: false };
const AT400 = { index: 2, bezeichnung: 'Aschebehälter 400 l', kennwert: `400${S}l`, masse: `800${MAL}1000${MAL}900${S}mm`, geschaetzt: true };
// Übergang A3-T3: lauter verschiedene Namen, damit eine Nummerierung gleicher Kessel („… (2)“, DESIGN §22.6) die
// Zählung der sichtbaren Zeilen nicht berührt. Kennwert leer → Titel = Name (geraeteTitel kürzt dann nichts an).
const fuellGeraet = (i) => ({ ...AK150, index: i, bezeichnung: `Gerät ${i + 1}`, kennwert: '' });
const fuellTitel = (n) => Array.from({ length: n }, (_, i) => `Gerät ${i + 1}`);

function zeichne(zusatz, inhalt) {
  const flaeche = exportLayout(inhalt).schriftfeld;
  const ctx = erzeugeFakeKontext();
  zeichneSchriftfeld(ctx, KOPF, ZEILEN_2X1, flaeche, zusatz);
  return { ctx, flaeche };
}
const text = (ctx, wert) => ctx.texte.find((t) => t.text === wert);
const liegtDraussen = (ctx, f) => ctx.texte.filter(
  (t) => t.links < f.links_px || t.rechts > f.links_px + f.breite_px || t.y < f.oben_px || t.y > f.oben_px + f.hoehe_px,
);

describe('Gerätetitel (links in der Geräte-Zeile)', () => {
  it('test_a20_geraetetitel: Kessel „Typ · kW“, Zyklon ohne Vorsatz, Aschebehälter ohne doppelte Literzahl', () => {
    expect(geraeteTitel(AK150)).toBe(`RHK-AK 150 P · 150${S}kW`);
    expect(geraeteTitel(MC202)).toBe(`MC202 · für 150–200${S}kW`);
    expect(geraeteTitel(AT400)).toBe('Aschebehälter 400 l');
  });
});

describe('Ohne Zusatz bleibt alles wie bisher (A7)', () => {
  it('test_a7_ohne_zusatz_unveraendert: zusatz = null zeichnet dasselbe wie der Aufruf ohne Zusatz', () => {
    const ohne = erzeugeFakeKontext();
    zeichneSchriftfeld(ohne, KOPF, ZEILEN_2X1, FLAECHE);
    const mitNull = erzeugeFakeKontext();
    zeichneSchriftfeld(mitNull, KOPF, ZEILEN_2X1, FLAECHE, null);
    expect(mitNull.texte).toEqual(ohne.texte);
    expect(mitNull.rechtecke).toEqual(ohne.rechtecke);
    expect(ohne.texte).toHaveLength(4 + 7 + 7 + 5);
  });
});

describe('Wandlagen-Zeile (A22)', () => {
  it('test_a22_wandlagen_zeile_gezeichnet: 8. Zeile direkt unter „Plattenmaß“, Fußzeile bleibt unten', () => {
    const { ctx, flaeche } = zeichne({ wandlagenZeile: WANDLAGEN }, { wandlagen: true });
    // Fläche 528 … 960; Zeilen beginnen bei 528 + 80 = 608; Plattenmaß-Mitte 628, Wandlagen-Mitte 668.
    expect(text(ctx, 'Plattenmaß').y).toBe(628);
    expect(text(ctx, 'Wandlagen').y).toBe(668);
    expect(text(ctx, 'Wandlagen').links).toBe(flaeche.links_px + tokens.export.schriftfeldInnen_px);
    expect(ctx.texte.find((t) => t.text === '2' && t.y === 668)).toBeDefined();
    expect(text(ctx, 'Wände').y).toBe(708);
    expect(text(ctx, KOPF.fusszeile).y).toBe(944);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });
});

describe('Geräteblock (A20)', () => {
  it('test_a20_geraeteblock: Kopf „HEIZTECHNIK“, je Gerät eine Zeile mit Titel links und Maßen rechts, alles innerhalb', () => {
    const geraete = [AK150, MC202, AT400];
    const { ctx, flaeche } = zeichne({ geraeteZeilen: geraete }, { geraeteAnzahl: 3 });
    // Höhe 392 + 32 + 3 · 40 = 544, oben 416; Zeilen ab 496, 7 Zeilen bis 776; Kopf 776 … 808 (Mitte 792);
    // Geräte-Zeilen mit Mitte 828, 868, 908; Fußzeile 944.
    expect(flaeche.oben_px).toBe(416);
    expect(text(ctx, 'HEIZTECHNIK').y).toBe(792);
    expect(text(ctx, geraeteTitel(AK150)).y).toBe(828);
    expect(text(ctx, AK150.masse).y).toBe(828);
    expect(text(ctx, AK150.masse).ausrichtung).toBe('right');
    expect(text(ctx, geraeteTitel(MC202)).y).toBe(868);
    expect(text(ctx, geraeteTitel(AT400)).y).toBe(908);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });

  it('test_a20_geraeteblock_geschaetzt: „≈“ vor den Maßen und Fußnote in der Kopfzeile – nur bei geschätzten Geräten', () => {
    const mit = zeichne({ geraeteZeilen: [AK150, AT400] }, { geraeteAnzahl: 2 }).ctx;
    expect(text(mit, `≈ ${AT400.masse}`)).toBeDefined();
    expect(text(mit, AT400.masse)).toBeUndefined();
    expect(text(mit, AK150.masse)).toBeDefined();
    const fussnote = text(mit, '≈ Maße geschätzt (vom Hersteller nicht veröffentlicht)');
    expect(fussnote.y).toBe(text(mit, 'HEIZTECHNIK').y);
    expect(fussnote.ausrichtung).toBe('right');
    const ohne = zeichne({ geraeteZeilen: [AK150] }, { geraeteAnzahl: 1 }).ctx;
    expect(ohne.texte.some((t) => t.text.includes('≈'))).toBe(false);
  });

  it('test_a20_geraeteblock_weitere: 8 Geräte → 6 Zeilen + „und 2 weitere“; 6 Geräte → keine „weitere“-Zeile', () => {
    const acht = zeichne({ geraeteZeilen: Array.from({ length: 8 }, (_, i) => fuellGeraet(i)) }, { geraeteAnzahl: 8 });
    expect(acht.ctx.texte.filter((t) => /^Gerät \d$/.test(t.text)).map((t) => t.text)).toEqual(fuellTitel(6));
    expect(text(acht.ctx, 'und 2 weitere')).toBeDefined();
    expect(liegtDraussen(acht.ctx, acht.flaeche)).toEqual([]);
    const sechs = zeichne({ geraeteZeilen: Array.from({ length: 6 }, (_, i) => fuellGeraet(i)) }, { geraeteAnzahl: 6 });
    expect(sechs.ctx.texte.filter((t) => /^Gerät \d$/.test(t.text)).map((t) => t.text)).toEqual(fuellTitel(6));
    expect(sechs.ctx.texte.some((t) => t.text.includes('weitere'))).toBe(false);
  });

  it('test_a20_geraeteblock_lange_titel: ein zu langer Titel wird gekürzt statt in die Maße zu laufen', () => {
    const lang = { ...AK150, bezeichnung: 'X'.repeat(80) };
    const { ctx, flaeche } = zeichne({ geraeteZeilen: [lang] }, { geraeteAnzahl: 1 });
    const titel = ctx.texte.find((t) => t.text.startsWith('XXX'));
    const masse = text(ctx, lang.masse);
    expect(titel.text.endsWith('…')).toBe(true);
    expect(titel.rechts).toBeLessThan(masse.links);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });
});

describe('Prüfhinweise und Prüfgrenzen', () => {
  it('test_a20_pruefhinweiszeile: „Prüfhinweise“ links, „{n} offen“ rechts in der Warnfarbe', () => {
    const { ctx, flaeche } = zeichne({ pruefhinweise: 3 }, { pruefhinweise: true });
    // Fläche 528 … 960; Grundzeilen enden bei 608 + 280 = 888; Prüfhinweis-Zeile 888 … 928 (Mitte 908).
    expect(text(ctx, 'Prüfhinweise').y).toBe(908);
    const offen = text(ctx, '3 offen');
    expect(offen.y).toBe(908);
    expect(offen.ausrichtung).toBe('right');
    expect(offen.farbe).toBe(tokens.farbe.warnung.wert);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });

  it('test_a20_pruefgrenzen: fester Hinweis zweizeilig über der Fußzeile, gekürzt wird nichts', () => {
    const { ctx, flaeche } = zeichne({ pruefgrenzen: HINWEIS }, { pruefgrenzen: true });
    // Fläche 524 … 960; Prüfgrenzen-Block 884 … 928, zwei Zeilen zu je 22 (Mitten 895 und 917); Fußzeile 944.
    const zeilen = ctx.texte.filter((t) => t.y === 895 || t.y === 917);
    expect(zeilen.map((t) => t.y)).toEqual([895, 917]);
    expect(zeilen.map((t) => t.text).join(' ')).toBe(HINWEIS);
    expect(zeilen[0].text).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft.');
    expect(zeilen[0].farbe).toBe(tokens.farbe.textLeise.wert);
    expect(text(ctx, KOPF.fusszeile).y).toBe(944);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });

  it('test_a20_alles_zusammen: Reihenfolge von oben nach unten und kein Text außerhalb', () => {
    const inhalt = { wandlagen: true, geraeteAnzahl: 2, pruefhinweise: true, pruefgrenzen: true };
    const zusatz = { wandlagenZeile: WANDLAGEN, geraeteZeilen: [AK150, AT400], pruefhinweise: 1, pruefgrenzen: HINWEIS };
    const { ctx, flaeche } = zeichne(zusatz, inhalt);
    expect(flaeche.oben_px).toBe(960 - (392 + 40 + 32 + 80 + 40 + 44));
    const ys = [text(ctx, 'Wandlagen').y, text(ctx, 'HEIZTECHNIK').y, text(ctx, 'Prüfhinweise').y, text(ctx, 'Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft.').y, text(ctx, KOPF.fusszeile).y];
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    expect(liegtDraussen(ctx, flaeche)).toEqual([]);
  });
});
