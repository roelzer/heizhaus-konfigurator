// Kaminhöhe nach Kesselleistung (VDI 3781 Blatt 4 HÜ, LAI-Auslegungsfragen Frage 31): Mündung = fiktiver 20°-First
// + 0,40 m bis einschließlich 400 kW Nennleistung, darüber + 1,0 m, je Kessel. P19 ab Nennleistung / 0,9 ≥ 1000 kW.
// Von Hand (1 Wandlage): Tropfkante 2,591 − 0,30 · tan 5° + 0,12 / cos 5° = 2,685212 m; tan 20° = 0,3639702343.
// - 3 × 2 (Satteldach, Strecke 6,058 + 0,30 = 6,358): First 4,999335 → Mündung 5,399335 bzw. 5,999335.
// - 4 × 4 (Satteldach, Strecke 12,116 + 0,30 = 12,416): First 7,204266 → Mündung 7,604266 bzw. 8,204266.
// - 2 × 2 (wie 3 × 2): First in der Mitte (z = 0) auf 4,999335.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { rauchrohre, firstHoehe_m, kaminMuendung_m } from '../../src/logik/rauchrohr.js';
import { bauhinweise, leistungsHinweis } from '../../src/logik/bauhinweise.js';
import { ausbauZeilen } from '../../src/logik/stueckliste.js';
import { bauhinweisTexte } from '../../src/oberflaeche/ausbau-texte.js';
import { exportZusatz } from '../../src/oberflaeche/export-zusatz.js';

const S = '\u202f';

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
/** Geräte als [modell, x_dm, z_dm] in ein geschlossenes Haus stellen. */
function haus(x, z, ...geraete) {
  return geraete.reduce((k, [modell, x_dm, z_dm = 0]) => ok(
    fuegeGeraetEin(k, { modell, x_dm, z_dm, drehung: 0, gespiegelt: false }, geraeteListe(k).length),
  ), setzeAlleWaende(erzeugeKonfiguration(x, z)));
}
const kaminZeilen = (k) => ausbauZeilen(k).filter((z) => z.schluessel.startsWith('kamin-')).map((z) => z.text);
const leistungsHinweise = (k) => bauhinweise(k).filter((h) => ['P9', 'P17', 'P19'].includes(h.nr)).map((h) => [h.kessel, h.nr]);
const p18 = (k) => bauhinweise(k).filter((h) => h.nr === 'P18');

describe('Mündungshöhe nach Kesselleistung', () => {
  it('test_f12_grenze: genau 400 kW bekommt 0,40 m, schon knapp darüber 1,0 m', () => {
    const k = haus(3, 2);
    expect(kaminMuendung_m(k, 400)).toBeCloseTo(5.399335, 6);
    expect(kaminMuendung_m(k, 400.001)).toBeCloseTo(5.999335, 6);
  });

  it.each([
    [3, 2, 'ak400', 5.399335], [3, 2, 'ak500', 5.999335], [4, 4, 'ak400', 7.604266], [4, 4, 'ak500', 8.204266],
  ])('test_f12_mass: Haus %i × %i mit %s → Mündung %f m, Kamin ab Boden gleich lang', (x, z, modell, soll_m) => {
    const [r] = rauchrohre(haus(x, z, [modell, -60]));
    expect(r.kamin.muendung_m).toBeCloseTo(soll_m, 6);
    expect(r.kamin.laenge_m).toBeCloseTo(soll_m, 6);
  });

  it.each([
    ['ak30', 0.4], ['ak200', 0.4], ['ak300', 0.4], ['ak400', 0.4], ['ak500', 1], ['ak600', 1], ['ak800', 1], ['ak1000', 1],
  ])('test_f12_alle_kessel: %s mündet %f m über dem First', (modell, ueber_m) => {
    const k = haus(4, 4, [modell, 0]);
    expect(rauchrohre(k)[0].kamin.muendung_m - firstHoehe_m(k)).toBeCloseTo(ueber_m, 9);
  });

  it.each([
    ['400 zuerst', ['ak400', 'ak500'], [5.399335, 5.999335], [`Kamin Ø 400${S}mm 5,40${S}m`, `Kamin Ø 400${S}mm 6,00${S}m`]],
    ['500 zuerst', ['ak500', 'ak400'], [5.999335, 5.399335], [`Kamin Ø 400${S}mm 6,00${S}m`, `Kamin Ø 400${S}mm 5,40${S}m`]],
  ])('test_f12_zwei_kessel: %s – jeder Kamin nach seinem Kessel, auch in der Stückliste', (_, [a, b], soll, zeilen) => {
    const k = haus(3, 2, [a, -60, -30], [b, -60, 30]);
    const ist = rauchrohre(k).map((r) => r.kamin.muendung_m);
    expect(ist[0]).toBeCloseTo(soll[0], 6);
    expect(ist[1]).toBeCloseTo(soll[1], 6);
    expect(kaminZeilen(k)).toEqual(zeilen);
  });

  it.each([['ak400', '7,60'], ['ak500', '8,20']])('test_f12_stueckliste: 4 × 4 mit %s → Kamin %s m', (modell, laenge) => {
    expect(kaminZeilen(haus(4, 4, [modell, -60]))).toEqual([`Kamin Ø 400${S}mm ${laenge}${S}m`]);
  });

  // Multizyklon mc203 ist 2,580 m hoch: 5,399335 − 2,580 = 2,819335; 5,999335 − 2,580 = 3,419335.
  it.each([['ak400', 5.399335, 2.819335, '2,82'], ['ak500', 5.999335, 3.419335, '3,42']])(
    'test_f12_multizyklon: Kamin auf dem Zyklon bei %s', (modell, muendung_m, laenge_m, text) => {
      const k = haus(3, 2, [modell, -60], ['mc203', 40]);
      const [r] = rauchrohre(k);
      expect(r.ziel).toBe('multizyklon');
      expect(r.kamin.muendung_m).toBeCloseTo(muendung_m, 6);
      expect(r.kamin.laenge_m).toBeCloseTo(laenge_m, 6);
      expect(kaminZeilen(k)).toEqual([`Kamin Ø 400${S}mm ${text}${S}m`]);
    },
  );
});

describe('P19 ab geschätzt 1 MW Feuerungswärmeleistung', () => {
  // 800 / 0,9 = 889 kW → P17; 910 / 0,9 = 1011 kW → P19 anstelle von P17.
  it.each([['ak800', 'P17'], ['ak1000', 'P19']])('test_f12_p19: %s → genau %s', (modell, nr) => {
    expect(leistungsHinweise(haus(4, 2, [modell, 0]))).toEqual([[0, nr]]);
  });

  it('test_f12_p19_export: Warnung, Kamin-Zeile markiert, gerechnet mit 1,0 m (nicht 3,0 m)', () => {
    const k = haus(3, 2, ['ak1000', 0]);
    const text = 'Kamin Heizkessel 910 kW: Feuerungswärmeleistung geschätzt um 1 MW. Ab 1 MW verlangt VDI 3781 Blatt 4 einen Zuschlag von 3,0 m, und es gilt die 44. BImSchV. Gerechnet ist mit 1,0 m, die Mündung kann zu niedrig sein, Höhe von einem Gutachter festlegen lassen.';
    expect(bauhinweisTexte(k).filter((h) => h.nr === 'P19')).toEqual([{ nr: 'P19', art: 'warnung', text }]);
    const z = exportZusatz(k, 'Prüfgrenzen');
    expect(z.hinweise.texte).toContain(text);
    expect(z.ausbauZeilen.find((a) => a.schluessel === 'kamin-0')).toEqual({
      schluessel: 'kamin-0', text: `Kamin Ø 600${S}mm 6,00${S}m – Höhe prüfen`, hoehePruefen: true,
    });
  });
});

describe('Grenzen der Leistungs-Hinweise', () => {
  // P9 über 200 kW, P17 über 400 kW, P19 ab 900 kW (900 / 0,9 = 1000 kW Feuerungswärmeleistung).
  it.each([
    [200, null], [200.001, 'P9'], [400, 'P9'], [400.001, 'P17'], [899.999, 'P17'], [900, 'P19'],
  ])('test_f12_hinweis_grenze: %s kW → %s', (kw, soll) => {
    expect(leistungsHinweis(kw)).toBe(soll);
  });
});

describe('P18: der größere Zuschlag gibt mehr Spielraum zum First', () => {
  // Kamin lokal (0 | lz) beim Kessel auf z = 0 → Abstand zum First = lz. Firstnah nur, wenn Überhöhung > Abstand.
  const mitKamin = (modell, lz_dm) => setzeRauchrohr(haus(2, 2, [modell, -30]), 0, { kamin: { lx_dm: 0, lz_dm } });
  const meldung = (abstand_m, ueber_m, muendungAb_m) => [{
    nr: 'P18',
    kessel: 0,
    abstandFirst_m: expect.closeTo(abstand_m, 9),
    abstandUnter_m: expect.closeTo(ueber_m, 9),
    muendungAb_m: expect.closeTo(muendungAb_m, 5),
  }];

  it('test_f12_p18: 0,70 m neben dem First – 400 kW meldet, 500 kW nicht', () => {
    expect(p18(mitKamin('ak400', 7))).toEqual(meldung(0.7, 0.4, 5.699335));
    expect(p18(mitKamin('ak500', 7))).toEqual([]);
  });

  it('test_f12_p18_grenze: 500 kW ist bei 0,90 m firstnah, bei genau 1,00 m nicht mehr', () => {
    expect(p18(mitKamin('ak500', 9))).toEqual([]);
    const k = mitKamin('ak500', 10);
    expect(p18(k)).toEqual(meldung(1, 1, 5.999335));
    expect(bauhinweisTexte(k).find((h) => h.nr === 'P18').text).toContain(`Auf weniger als 1,00${S}m an den First rücken`);
  });
});
