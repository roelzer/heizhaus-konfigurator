// A29: Kamin-Bauhinweise (P9, P17, P18) im Export-Zusatz. Die Kamin-Zeile bekommt „ – Höhe prüfen“, der volle
// Warntext steht unter `hinweise`. Alle Texte von Hand; Kaminlängen werden nicht geprüft, nur das Zeilenende.
// Lage der Kessel im Satteldach (2 Module quer, First bei z = 0), Kamin lokal (0 | lz_dm):
// lz 0 bzw. 3 dm → firstnah (kein P18); lz 10 dm → 1,00 m vom First, P18.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { ausbauZeilen } from '../../src/logik/stueckliste.js';
import { bauhinweise } from '../../src/logik/bauhinweise.js';
import { exportZusatz } from '../../src/oberflaeche/export-zusatz.js';
import { exportLayout, inhaltAusZusatz } from '../../src/export/layout.js';
import { zeichneSchriftfeld } from '../../src/export/schriftfeld.js';
import { KOPF, ZEILEN_2X1, erzeugeFakeKontext } from '../export/hilfsmittel.js';

const S = '\u202f';
const ENDE = ' – Höhe prüfen';

function ok(ergebnis) {
  if (!ergebnis.ok) throw new Error(`Testaufbau: ${JSON.stringify(ergebnis.grund)}`);
  return ergebnis.konfig;
}
/** Haus 4 × 2 mit Kesseln [modell, x_dm, Kamin lz_dm]. */
function haus(...kessel) {
  return kessel.reduce((k, [modell, x_dm, lz_dm], i) => {
    const mit = ok(fuegeGeraetEin(k, { modell, x_dm, z_dm: 0, drehung: 0, gespiegelt: false }, geraeteListe(k).length));
    return setzeRauchrohr(mit, i, { kamin: { lx_dm: 0, lz_dm } });
  }, setzeAlleWaende(erzeugeKonfiguration(4, 2)));
}
const nummern = (k) => bauhinweise(k).filter((h) => h.kessel !== undefined && h.nr !== 'P8' && h.nr !== 'P16')
  .map((h) => `${h.kessel}:${h.nr}`);
const zusatz = (k) => exportZusatz(k, 'Prüfgrenzen-Text');

const P9 = (name) => `Kamin ${name}: Über 200 kW gilt VDI 3781 Blatt 4 – Mündungshöhe vom Schornsteinfeger prüfen lassen.`;
const P17 = (name) => `Kamin ${name}: Über 400 kW mit 1,0 m statt 0,4 m über dem fiktiven First gerechnet (VDI 3781 Blatt 4). Nachbargebäude, Hang oder Fenster können mehr verlangen, vom Schornsteinfeger prüfen lassen.`;

/** Kamin-Zeilen der betroffenen Kessel enden mit dem Zusatz, alles andere ist wortgleich zur Stückliste. */
function pruefeZeilen(k, betroffen) {
  const ohne = ausbauZeilen(k);
  const mit = zusatz(k).ausbauZeilen;
  const soll = ohne.map((z) => (betroffen.map((i) => `kamin-${i}`).includes(z.schluessel)
    ? { schluessel: z.schluessel, text: `${z.text}${ENDE}`, hoehePruefen: true }
    : { schluessel: z.schluessel, text: z.text }));
  expect(mit).toEqual(soll);
  expect(mit.filter((z) => z.text.endsWith(ENDE)).map((z) => z.schluessel)).toEqual(betroffen.map((i) => `kamin-${i}`));
}

describe('Kamin-Hinweise im Export-Zusatz (A29)', () => {
  it('test_a29_hinweis_p9: 300 kW firstnah → Zeile markiert, genau der P9-Text', () => {
    const k = haus(['ak300', 0, 0]);
    expect(nummern(k)).toEqual(['0:P9']);
    pruefeZeilen(k, [0]);
    expect(zusatz(k).hinweise).toEqual({ titel: 'Hinweise zum Kamin', texte: [P9('Heizkessel 300 kW')] });
  });

  it('test_a29_hinweis_p17: 500 kW firstnah → Zeile markiert, genau der P17-Text', () => {
    const k = haus(['ak500', 0, 0]);
    expect(nummern(k)).toEqual(['0:P17']);
    pruefeZeilen(k, [0]);
    expect(zusatz(k).hinweise).toEqual({ titel: 'Hinweise zum Kamin', texte: [P17('Heizkessel 500 kW')] });
  });

  it('test_a29_hinweis_p18: 150 kW nicht firstnah → Zeile markiert, Volltext mit Abstand und Höhe', () => {
    const k = haus(['ak150', 0, 10]);
    expect(nummern(k)).toEqual(['0:P18']);
    pruefeZeilen(k, [0]);
    const { titel, texte } = zusatz(k).hinweise;
    expect(titel).toBe('Hinweise zum Kamin');
    expect(texte).toHaveLength(1);
    expect(texte[0].startsWith(`Kamin Heizkessel 150 kW: 1,00${S}m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als 0,40${S}m an den First rücken, die Mündung höher als `)).toBe(true);
    expect(texte[0].endsWith(' über der Bodenplatte planen oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.')).toBe(true);
  });

  it('test_a29_hinweis_keiner: firstnaher 150-kW-Kessel → Zeilen unverändert, Feld fehlt trotz P10', () => {
    const k = haus(['ak150', 0, 0]);
    expect(bauhinweise(k).map((h) => h.nr)).toContain('P10');
    expect(nummern(k)).toEqual([]);
    pruefeZeilen(k, []);
    expect(zusatz(k)).not.toHaveProperty('hinweise');
  });

  it('test_a29_hinweis_gemischt: nur der Kamin mit Hinweis wird markiert, auch bei mehreren Kesseln', () => {
    const k = haus(['ak150', -60, 0], ['ak500', 60, 0]);
    expect(nummern(k)).toEqual(['1:P17']);
    pruefeZeilen(k, [1]);
    expect(zusatz(k).hinweise.texte).toEqual([P17('Heizkessel 500 kW')]);
  });

  it('test_a29_hinweis_doppelt: zwei Hinweise an einem Kamin → ein Zusatz an der Zeile, zwei Texte', () => {
    const k = haus(['ak300', 0, 10]);
    expect(nummern(k)).toEqual(['0:P9', '0:P18']);
    pruefeZeilen(k, [0]);
    const { texte } = zusatz(k).hinweise;
    expect(texte).toHaveLength(2);
    expect(texte[0]).toBe(P9('Heizkessel 300 kW'));
    expect(texte[1]).toContain('nicht firstnah (1. BImSchV § 19)');
    expect(zusatz(k).ausbauZeilen.find((z) => z.schluessel === 'kamin-0').text.split(ENDE)).toHaveLength(2);
  });
});

// Voller Block: Wandlagen, 3 Geräte, 1 Prüfhinweis, Prüfgrenzen → Platz für 5 Zeilen. Bei 10 Ausbauzeilen sind
// also 4 sichtbar (Index 0–3) und 6 in der Sammelzeile (Index 4–9).
describe('Kamin-Warnung in der Sammelzeile des Schriftfelds (A29)', () => {
  const PLAIN = 'und 6 weitere';
  const WARNUNG = 'und 6 weitere – Kaminhöhe prüfen';
  const geraet = (i) => ({ index: i, bezeichnung: `Gerät ${i + 1}`, kennwert: '', masse: '1 × 1 × 1 mm', geschaetzt: false });

  function zeichne(zusatz) {
    const flaeche = exportLayout(inhaltAusZusatz(zusatz)).schriftfeld;
    const ctx = erzeugeFakeKontext();
    zeichneSchriftfeld(ctx, KOPF, ZEILEN_2X1, flaeche, zusatz);
    return { ctx, flaeche, sammel: ctx.texte.filter((t) => t.text.startsWith('und ')) };
  }
  const mitMarken = (...marken) => zeichne({
    wandlagenZeile: { schluessel: 'wandlagen', bezeichnung: 'Wandlagen', zahl: '2', einheit: '', wert: '2' },
    geraeteZeilen: [geraet(0), geraet(1), geraet(2)],
    pruefhinweise: 1,
    pruefgrenzen: 'Hinweis.',
    ausbauZeilen: Array.from({ length: 10 }, (_, i) => ({
      schluessel: `z${i}`, text: `Zeile ${i + 1}`, ...(marken.includes(i) ? { hoehePruefen: true } : {}),
    })),
  });

  it.each([
    ['keine Warnung', [], PLAIN],
    ['nur in sichtbaren Zeilen (erste und letzte)', [0, 3], PLAIN],
    ['in der ersten nicht gezeigten Zeile', [4], WARNUNG],
    ['in der letzten Zeile', [9], WARNUNG],
    ['sichtbar und nicht gezeigt', [0, 7], WARNUNG],
    ['mehrfach nicht gezeigt → ein Zusatz', [5, 8], WARNUNG],
  ])('test_a29_sammelzeile: %s', (_, marken, soll) => {
    expect(mitMarken(...marken).sammel.map((t) => t.text)).toEqual([soll]);
  });

  it('test_a29_sammelzeile_breite: der Zusatz steht ungekürzt innerhalb des Schriftfelds', () => {
    const { flaeche, sammel: [zeile] } = mitMarken(9);
    expect(zeile.text).toBe(WARNUNG);
    expect(zeile.links).toBeGreaterThanOrEqual(flaeche.links_px + 16);
    expect(zeile.rechts).toBeLessThanOrEqual(flaeche.links_px + flaeche.breite_px - 16);
  });

  // Ganzer Weg: Konfiguration → Export-Zusatz → Bild. 5 Kessel, nur der genannte hat 500 kW (P17). Je Kessel eine
  // Kamin-Zeile; bei 5 Geräten, Wandlagen und Prüfhinweisen passen 3 Blockzeilen: 2 Kamine und „und 3 weitere“.
  const fuenfKessel = (gross) => haus(...[-96, -48, 0, 48, 96].map((x, i) => [i === gross ? 'ak500' : 'ak150', x, 0]));

  it.each([
    ['letzten Kessel (Zeile nicht gezeigt)', 4, 'und 3 weitere – Kaminhöhe prüfen'],
    ['ersten Kessel (Zeile sichtbar)', 0, 'und 3 weitere'],
  ])('test_a29_sammelzeile_export: Warnung am %s', (_, gross, soll) => {
    const k = fuenfKessel(gross);
    expect(nummern(k)).toEqual([`${gross}:P17`]);
    const z = zusatz(k);
    const { ctx, sammel } = zeichne(z);
    const kamin = z.ausbauZeilen.find((a) => a.schluessel === `kamin-${gross}`).text;
    expect(ctx.texte.some((t) => t.text === kamin)).toBe(gross === 0);
    expect(sammel.filter((t) => t.text.includes(' weitere')).map((t) => t.text)).toEqual([soll]);
  });
});
