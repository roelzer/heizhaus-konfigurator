import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
import { zeichneSchriftfeld, kuerzeAufBreite } from '../../src/export/schriftfeld.js';
import { KOPF, ZEILEN_2X1, ZEILEN_4X4, FLAECHE, erzeugeFakeKontext } from './hilfsmittel.js';

const zehnProZeichen = (text) => [...text].length * 10;

describe('Projektzeile kürzen (A12)', () => {
  // Rot, wenn nicht nach Codepunkten gekürzt wird, das „…“ nicht mitgezählt wird oder ein Leerzeichen vor „…“ bleibt.
  it('test_a12_kuerzen: passt → unverändert; sonst Zeichen für Zeichen kürzen, Leerzeichen am Schnitt weg, „…“ dran', () => {
    expect(kuerzeAufBreite('Kurz', 488, zehnProZeichen)).toBe('Kurz');
    expect(kuerzeAufBreite('A'.repeat(60), 488, zehnProZeichen)).toBe('A'.repeat(47) + '…');
    expect(kuerzeAufBreite('abc def', 50, zehnProZeichen)).toBe('abc…');
  });

  it('test_a12_kuerzen_grenzen: genau passend bleibt; Zeichen außerhalb der Grundebene werden nicht zerschnitten', () => {
    expect(kuerzeAufBreite('A'.repeat(48), 480, zehnProZeichen)).toBe('A'.repeat(48));
    // 5 Emojis (je 2 UTF-16-Einheiten, 1 Codepunkt) bei Platz für 3 Zeichen → 2 Emojis + „…“
    const ergebnis = kuerzeAufBreite('😀😀😀😀😀', 30, zehnProZeichen);
    expect(ergebnis).toBe('😀😀…');
  });

  it('test_a12_kuerzen_nichts_passt: selbst „…“ zu breit → nur „…“ (kein Absturz, keine Endlosschleife)', () => {
    expect(kuerzeAufBreite('Hallo', 5, zehnProZeichen)).toBe('…');
  });
});

function alleFarbwerte() {
  return new Set([
    ...Object.values(tokens.farbe).filter((f) => typeof f === 'object').map((f) => f.wert),
    ...Object.values(tokens.export).filter((w) => typeof w === 'string'),
  ]);
}

describe('Schriftfeld zeichnen (A7, A12)', () => {
  function zeichne(kopf, zeilen, optionen) {
    const ctx = erzeugeFakeKontext(optionen);
    zeichneSchriftfeld(ctx, kopf, zeilen, FLAECHE);
    return ctx;
  }

  function texteVon(ctx) {
    return ctx.texte.map((t) => t.text);
  }

  function liegtInnerhalb(ctx) {
    const f = FLAECHE;
    return ctx.texte.filter(
      (t) => t.links < f.links_px || t.rechts > f.links_px + f.breite_px || t.y < f.oben_px || t.y > f.oben_px + f.hoehe_px,
    );
  }

  // Rot, wenn irgendein Inhalt des Schriftfelds nicht gezeichnet wird.
  it('test_a7_schriftfeld_vollstaendig: Projekt, Datum, Kennung, 7 Bezeichnungen, 7 Zahlen, Fußzeile – alles innerhalb der Fläche', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const texte = texteVon(ctx);
    expect(texte).toContain('Heizhaus Nahwärme Nord');
    expect(texte).toContain('02.12.2026');
    expect(texte).toContain('2\u202F×\u202F1');
    for (const z of ZEILEN_2X1) {
      expect(texte, z.bezeichnung).toContain(z.bezeichnung);
      expect(texte, z.zahl).toContain(z.zahl);
    }
    expect(texte).toContain(KOPF.fusszeile);
    // 4 Kopf-/Fußtexte + 7 Bezeichnungen + 7 Zahlen + 5 Einheiten (Wände und Flachdach haben keine)
    expect(ctx.texte).toHaveLength(4 + 7 + 7 + 5);
    expect(liegtInnerhalb(ctx)).toEqual([]);
  });

  it('test_a7_schriftfeld_vollstaendig_4x4: auch mit den längsten Werten (4×4) liegt alles innerhalb', () => {
    const ctx = zeichne(KOPF, ZEILEN_4X4);
    const texte = texteVon(ctx);
    for (const zahl of ['24,232\u202F×\u202F24,232', '1.840,72', '1.317,30', '587,19', '16 / 16']) {
      expect(texte).toContain(zahl);
    }
    expect(liegtInnerhalb(ctx)).toEqual([]);
  });

  it('test_a7_schriftfeld_einheit: die Einheit steht rechts außen, die Zahl davor ohne Überlappung', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const zahl = ctx.texte.find((t) => t.text === '229,84');
    const einheit = ctx.texte.find((t) => t.text === 'm³');
    expect(einheit.ausrichtung).toBe('right');
    expect(einheit.x).toBe(1040 + 520 - 16);
    expect(zahl.ausrichtung).toBe('right');
    expect(zahl.rechts).toBeLessThan(einheit.links);
    expect(zahl.y).toBe(einheit.y);
  });

  // Rot, wenn die Reihenfolge oder die Zeilenhöhen von DESIGN.md §7 abweichen (48 + 32 + 7 × 40 + 32).
  it('test_a7_schriftfeld_lage: Zeilen mittig in ihren Bändern (Projekt 48, Meta 32, 7 × 40, Fuß 32)', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const finde = (text) => ctx.texte.find((t) => t.text === text);
    expect(finde('Heizhaus Nahwärme Nord')).toMatchObject({ x: 1056, y: 568 + 24, ausrichtung: 'left' });
    expect(finde('02.12.2026')).toMatchObject({ x: 1056, y: 568 + 48 + 16, ausrichtung: 'left' });
    expect(finde('2\u202F×\u202F1')).toMatchObject({ x: 1040 + 520 - 16, y: 568 + 48 + 16, ausrichtung: 'right' });
    ZEILEN_2X1.forEach((z, i) => {
      const y = 568 + 80 + 40 * i + 20;
      expect(finde(z.bezeichnung), z.bezeichnung).toMatchObject({ x: 1056, y, ausrichtung: 'left' });
      // Grund- und Dachfläche haben dieselbe Zahl, darum nach der Zeilenhöhe suchen
      const zahl = ctx.texte.find((t) => t.text === z.zahl && t.y === y);
      expect(zahl, z.zahl).toMatchObject({ ausrichtung: 'right' });
    });
    expect(finde(KOPF.fusszeile)).toMatchObject({ x: 1056, y: 568 + 360 + 16, ausrichtung: 'left' });
  });

  it('test_a7_schriftfeld_schrift: Schriftgrößen und -familien nach DESIGN.md §7, Systemschriften aus den Tokens', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const finde = (text) => ctx.texte.find((t) => t.text === text);
    const text = tokens.schrift.familieText.wert;
    const zahl = tokens.schrift.familieZahl.wert;
    expect(finde('Heizhaus Nahwärme Nord').font).toBe(`600 22px ${text}`);
    expect(finde('02.12.2026').font).toBe(`400 18px ${zahl}`);
    expect(finde('2\u202F×\u202F1').font).toBe(`400 18px ${zahl}`);
    expect(finde('Plattenmaß').font).toBe(`400 20px ${text}`);
    expect(finde('73,40').font).toBe(`600 24px ${text}`);
    expect(finde(KOPF.fusszeile).font).toBe(`400 13px ${text}`);
  });

  // Rot, wenn die Projektzeile ungekürzt oder mit anderer Schrift gemessen wird als gezeichnet.
  it('test_a12_schriftfeld_projekt_gekuerzt: 60 Zeichen werden auf höchstens 488 px gekürzt und enden auf „…“', () => {
    const lang = { ...KOPF, projekt: 'P'.repeat(60) };
    const ctx = zeichne(lang, ZEILEN_2X1);
    const projekt = ctx.texte.find((t) => t.y === 568 + 24);
    expect(projekt.text.endsWith('…')).toBe(true);
    expect(projekt.breite).toBeLessThanOrEqual(488);
    expect(projekt.text.length).toBeLessThan(60);
    // Mit 11 px je Zeichen (22 px Schrift × 0,5) passen 44 Zeichen, also 43 „P“ und „…“.
    expect(projekt.text).toBe('P'.repeat(43) + '…');
  });

  it('test_a12_schriftfeld_projekt_kurz: kurzer Name bleibt unverändert', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    expect(ctx.texte.find((t) => t.y === 568 + 24).text).toBe('Heizhaus Nahwärme Nord');
  });

  // Rot, wenn Text als Markup behandelt oder verändert wird: Canvas kennt nur fillText.
  it('test_a7_schriftfeld_fremder_text: „<script>“ wird unverändert als Text gezeichnet', () => {
    const ctx = zeichne({ ...KOPF, projekt: '<script>' }, ZEILEN_2X1);
    expect(texteVon(ctx)).toContain('<script>');
  });

  it('test_a7_schriftfeld_farben: jede Farbe stammt aus tokens.farbe oder tokens.export', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const erlaubt = alleFarbwerte();
    expect(ctx.gesetzteFarben.length).toBeGreaterThan(0);
    expect(ctx.gesetzteFarben.filter((f) => !erlaubt.has(f))).toEqual([]);
  });

  it('test_a7_schriftfeld_linien: Grund weiß, Außenrahmen 2 px, Linie unter der Metazeile 2 px, Innenlinien 1 px', () => {
    const ctx = zeichne(KOPF, ZEILEN_2X1);
    const rechteck = (r) => ctx.rechtecke.find((x) => x.x === r.x && x.y === r.y && x.breite === r.breite && x.hoehe === r.hoehe);
    expect(rechteck({ x: 1040, y: 568, breite: 520, hoehe: 392 })?.farbe).toBe(tokens.export.hintergrund);
    // oberer Außenrand und Linie unter der Metazeile (568 + 80), beide in Textfarbe
    expect(rechteck({ x: 1040, y: 568, breite: 520, hoehe: 2 })?.farbe).toBe(tokens.farbe.text.wert);
    expect(rechteck({ x: 1040, y: 648, breite: 520, hoehe: 2 })?.farbe).toBe(tokens.farbe.text.wert);
    // Linie unter der Projektzeile (568 + 48) in „linie“, 1 px
    expect(rechteck({ x: 1040, y: 616, breite: 520, hoehe: 1 })?.farbe).toBe(tokens.farbe.linie.wert);
  });

  it('test_a7_schriftfeld_zeilenzahl: weniger oder mehr als 7 Zeilen werden nicht stillschweigend gezeichnet', () => {
    expect(() => zeichne(KOPF, ZEILEN_2X1.slice(0, 6))).toThrow(RangeError);
    expect(() => zeichne(KOPF, [...ZEILEN_2X1, ZEILEN_2X1[0]])).toThrow(RangeError);
  });
});
