// @vitest-environment jsdom
// Bauhinweise P8–P16 in der Oberfläche (DESIGN §22.6, Bauplan A3-T3 „Abweichungen“: P15/P16 neu, P9 „Über 200 kW“,
// ARCHITEKTUR AE-45: eigene Kennung `bauhinweiszeile`, getrennt von den Prüfhinweisen). Texte von Hand.
// Luftquerschnitt von Hand: ak150 → 150 + 2 · (150 − 50) = 350 cm²; zwei ak1000 → 3690 cm² (F13).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, fuegeGeraetHinzu, geraeteListe,
  fuegeInnenwandHinzu, fuegeOeffnungHinzu, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { bauhinweisTexte, bauhinweisText } from '../../src/oberflaeche/ausbau-texte.js';
import {
  $, mitKennung, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = ' ';
const G = (modell, x_dm, z_dm) => ({ modell, x_dm, z_dm, drehung: 0, gespiegelt: false });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
const mitGeraeten = (k, ...g) => g.reduce((a, x) => ok(fuegeGeraetEin(a, x, geraeteListe(a).length)), k);
const mitOeffnungen = (k, ...o) => o.reduce((a, x) => ok(fuegeOeffnungHinzu(a, x)), k);
const haus = () => setzeAlleWaende(erzeugeKonfiguration(2, 1));
const kessel150 = () => mitGeraeten(haus(), G('ak150', -30, 0));
// Haus 2 × 2 (Satteldach, First in der Mitte), Kamin auf dem Multizyklon bei z = 0: firstnah, kein P18.
const firstnah150 = () => mitGeraeten(setzeAlleWaende(erzeugeKonfiguration(2, 2)), G('ak150', -30, 0), G('mc202', 20, 0));
// Haus 2 × 1, Kamin bei z = 0: 3,179 m vom First, Mündung müsste über 5,053930 + 3,179 = 8,232930 m liegen (→ 8,24).
const P18_150 = {
  nr: 'P18',
  art: 'warnung',
  text: `Kamin Heizkessel 150 kW: 3,18${S}m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als 0,40${S}m an den First rücken, die Mündung höher als 8,24${S}m über der Bodenplatte planen oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.`,
};

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

describe('Texte der Bauhinweise (§22.6)', () => {
  it('P10 beide, nur Abluft, nur Zuluft', () => {
    expect(bauhinweisTexte(kessel150())).toEqual([P18_150, {
      nr: 'P10',
      art: 'warnung',
      text: `Zuluft fehlt: Der Heizraum braucht eine Öffnung ins Freie unten und eine oben (je mind. 350${S}cm² bei 150${S}kW).`,
    }]);
    expect(bauhinweisTexte(mitOeffnungen(kessel150(), O('zl3030', 'vorne-0', 30)))[1].text)
      .toBe(`Abluft oben fehlt: Der Heizraum braucht eine Öffnung ins Freie oben (mind. 350${S}cm² bei 150${S}kW).`);
    expect(bauhinweisTexte(mitOeffnungen(kessel150(), O('al3030', 'vorne-0', 30)))[1].text)
      .toBe(`Zuluft unten fehlt: Der Heizraum braucht eine Öffnung ins Freie unten (mind. 350${S}cm² bei 150${S}kW).`);
  });

  it('P11 Zuluft und Abluft zu klein, Tausenderpunkt', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(4, 2));
    k = ok(fuegeGeraetHinzu(k, 'ak1000'));
    k = ok(fuegeGeraetHinzu(k, 'ak1000'));
    k = mitOeffnungen(k, O('zl5050', 'vorne-0', 30), O('al5050', 'vorne-1', 30));
    expect(bauhinweisTexte(k).filter((h) => h.nr === 'P11')).toEqual([
      { nr: 'P11', art: 'warnung', text: `Zuluft zu klein: 2.500${S}cm², nötig sind mind. 3.690${S}cm² bei 1.820${S}kW.` },
      { nr: 'P11', art: 'warnung', text: `Abluft zu klein: 2.500${S}cm², nötig sind mind. 3.690${S}cm² bei 1.820${S}kW.` },
    ]);
  });

  it('P8 mit Gerät, P14 und P15 mit Öffnung, in der Reihenfolge der Logik', () => {
    let k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0), G('pu5000', 0, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 40, z1_dm: -20, x2_dm: 40, z2_dm: 20 }));
    k = mitOeffnungen(k, O('tu1021', 'innen-0', 20), O('rt3530', 'hinten-0', 30));
    expect(bauhinweisTexte(k)).toEqual([
      { nr: 'P8', art: 'warnung', text: 'Rauchrohr Heizkessel 150 kW stößt an Puffer 5000 l.' },
      P18_150,
      { nr: 'P10', art: 'warnung', text: `Zuluft fehlt: Der Heizraum braucht eine Öffnung ins Freie unten und eine oben (je mind. 350${S}cm² bei 150${S}kW).` },
      { nr: 'P14', art: 'hinweis', text: 'Öffnung zwischen Heizraum und Nebenraum: feuerhemmend und selbstschließend ausführen.' },
      { nr: 'P15', art: 'warnung', text: `Rolltor 3,50 × 3,00 m ist höher als die lichte Raumhöhe (2,30${S}m) – 2 Wandlagen wählen.` },
    ]);
  });

  it('P9 über 200 kW und P16 ohne Rohr nennen den Kessel', () => {
    let k = mitGeraeten(haus(), G('ak300', -30, 0), G('at240', -30, 22));
    k = setzeRauchrohr(k, 0, { kamin: { lx_dm: 0, lz_dm: 25 } });
    const texte = bauhinweisTexte(k);
    expect(texte.map((h) => h.nr)).toEqual(['P8', 'P9', 'P16', 'P18', 'P10']);
    expect(texte[1]).toEqual({
      nr: 'P9', art: 'hinweis', text: 'Kamin Heizkessel 300 kW: Über 200 kW gilt VDI 3781 Blatt 4 – Mündungshöhe vom Schornsteinfeger prüfen lassen.',
    });
    expect(texte[2]).toEqual({
      nr: 'P16', art: 'warnung', text: 'Rauchrohr Heizkessel 300 kW: Das Ziel liegt nicht hinter dem Gebläse – kein Rohr geführt.',
    });
    expect(texte[3]).toEqual({
      nr: 'P18', art: 'warnung', text: `Kamin Heizkessel 300 kW: 5,68${S}m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als 0,40${S}m an den First rücken oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.`,
    });
  });

  it('P8 gegen Innenwand {n} und Außenwand; unbekannte Nummer wird abgelehnt', () => {
    const k = kessel150();
    expect(bauhinweisText(k, { nr: 'P8', kessel: 0, mit: 'innenwand', index: 1 }).text)
      .toBe('Rauchrohr Heizkessel 150 kW stößt an Innenwand 2.');
    expect(bauhinweisText(k, { nr: 'P8', kessel: 0, mit: 'aussenwand', index: null }).text)
      .toBe('Rauchrohr Heizkessel 150 kW stößt an die Außenwand.');
    expect(() => bauhinweisText(k, { nr: 'P7', kessel: 0 })).toThrow('Unbekannter Bauhinweis: P7');
    expect(() => bauhinweisText(k, { nr: 'P8', kessel: 0, mit: 'decke', index: null })).toThrow('Unbekannter Stoß: decke');
  });

  it('ohne Geräte und Öffnungen keine Bauhinweise', () => {
    expect(bauhinweisTexte(haus())).toEqual([]);
  });
});

describe('Bauhinweise im Abschnitt 4 (AE-45)', () => {
  it('test_ae45_bauhinweise: P10 erscheint ohne Öffnungen, eigene Kennung, nicht unter den Prüfhinweisen', () => {
    starte(kessel150());
    const zeilen = mitKennung('bauhinweiszeile');
    expect(zeilen.map((z) => z.dataset.nr)).toEqual(['P18', 'P10']);
    expect(zeilen[0].dataset.art).toBe('warnung');
    expect(zeilen[0].textContent).toContain(P18_150.text);
    expect(zeilen[1].dataset.art).toBe('warnung');
    expect(zeilen[1].textContent).toContain('Zuluft fehlt: Der Heizraum braucht');
    expect(mitKennung('pruefhinweiszeile').some((z) => z.dataset.nr === 'P10')).toBe(false);
    expect($('bauhinweise').hidden).toBe(false);
    expect($('bauhinweise-grenze').textContent).toBe('Nur Hinweise nach Musterverordnung – Landesrecht prüfen.');
    expect($('bauhinweise-grenze').hidden).toBe(false);
    // „Prüfhinweise · n offen“ im Schriftfeld zählt nur die Prüfhinweise, nicht die Bauhinweise.
    const pruef = mitKennung('pruefhinweiszeile').length;
    expect(pruef).toBeGreaterThan(0);
    expect($('schriftfeld-pruefhinweise').textContent).toBe(`Prüfhinweise${pruef} offen`);
  });

  it('test_ae45_bauhinweise_weg: mit zl3030 und al3030 verschwindet P10 samt Liste', () => {
    starte(mitOeffnungen(firstnah150(), O('zl3030', 'vorne-0', 30), O('al3030', 'vorne-1', 30)));
    expect(mitKennung('bauhinweiszeile')).toEqual([]);
    expect($('bauhinweise').hidden).toBe(true);
    expect($('bauhinweise-grenze').hidden).toBe(true);
  });
});
