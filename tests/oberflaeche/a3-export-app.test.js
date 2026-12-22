// @vitest-environment jsdom
// A3-T3 Export in der ganzen App (A29, DESIGN §22.6): Der Export bekommt die Zeilen aus `ausbauZeilen` und die
// Gerätenamen mit Nummer; am Bildschirm steht der Innenausbau als eine zusammengefasste Zeile, nur wenn vorhanden.
// Ausbau wie im Logik-Test test_a29_ausbauzeilen (2 × 1, alle Wände, Innenwand 4,0 m, rt3522, tu1021, zl3030;
// ak150 bei x −3,0 und mc202 bei x 2,0 → Rauchrohr „gerade“ 3,30 m, Kamin 3,51 m). Texte von Hand nach DESIGN.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, mitKennung, haus, starte, matchMediaAttrappe } from './a3-app-hilfe.js';
import { setzeAlleWaende, fuegeInnenwandHinzu, fuegeOeffnungHinzu } from '../../src/logik/konfiguration.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { exportiere } = await import('../../src/export/export.js');
const { exportLayout, inhaltAusZusatz } = await import('../../src/export/layout.js');
const { erzeugeSchriftfeld } = await import('../../src/oberflaeche/schriftfeld-dom.js');

const S = String.fromCharCode(0x202f);
const warte = () => new Promise((r) => { setTimeout(r, 0); });

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
  exportiere.mockClear();
});

function ok(ergebnis) {
  if (!ergebnis.ok) throw new Error(`Testaufbau: ${JSON.stringify(ergebnis.grund)}`);
  return ergebnis.konfig;
}
const INNENWAND = { x1_dm: 40, z1_dm: -20, x2_dm: 40, z2_dm: 20 };
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ausgebaut(geraete) {
  let k = setzeAlleWaende(haus(2, 1, geraete));
  k = ok(fuegeInnenwandHinzu(k, INNENWAND));
  k = ok(fuegeOeffnungHinzu(k, O('rt3522', 'vorne-0', 30)));
  k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 20)));
  return ok(fuegeOeffnungHinzu(k, O('zl3030', 'hinten-0', 30)));
}
const KESSEL_ZYKLON = [{ modell: 'ak150', x_dm: -30, z_dm: 0 }, { modell: 'mc202', x_dm: 20, z_dm: 0 }];

async function exportZusatz(konfig) {
  const { ansicht } = starte(konfig);
  await warte();
  $('pdf-knopf').click();
  await warte();
  expect(exportiere).toHaveBeenCalledTimes(1);
  return { zusatz: exportiere.mock.calls[0][6], vorgabe: ansicht.bildAufnehmen.mock.calls[0][0] };
}

describe('Export-Zusatz mit Innenausbau (A29)', () => {
  it('test_a29_export: Kessel + Zyklon + Ausbau → alle Ausbauzeilen gehen in den Export, Rechteck passt', async () => {
    const { zusatz, vorgabe } = await exportZusatz(ausgebaut(KESSEL_ZYKLON));
    expect(zusatz.ausbauZeilen.map((z) => z.text)).toEqual([
      `Innenwände 4,00${S}m`, 'Tore 1', 'Türen 1', 'Lüftungsöffnungen 1',
      `Rauchrohr Ø 300${S}mm 3,30${S}m · 0 Bögen`, `Kamin Ø 300${S}mm 3,51${S}m – Höhe prüfen`,
    ]);
    expect(zusatz.geraeteNamen[0]).toBe('Heizkessel 150 kW');
    expect(zusatz.geraeteZeilen).toHaveLength(2);
    expect(vorgabe.schriftfeld.hoehe_px).toBe(exportLayout(inhaltAusZusatz(zusatz)).schriftfeld.hoehe_px);
    expect(inhaltAusZusatz(zusatz).ausbauAnzahl).toBe(6);
  });

  it('zwei gleiche Kessel: Namen mit Nummer „(2)“ für den Geräteblock im Export', async () => {
    const k = haus(4, 2, [
      { modell: 'ak150', x_dm: -60, z_dm: 0 }, { modell: 'ak150', x_dm: 60, z_dm: 0 }, { modell: 'ak30', x_dm: 0, z_dm: 30 },
    ]);
    const { zusatz } = await exportZusatz(k);
    expect(zusatz.geraeteNamen).toEqual(['Heizkessel 150 kW', 'Heizkessel 150 kW (2)', 'Heizkessel 30 kW']);
  });

  it('einfachstes Haus (1 Lage, keine Geräte) mit nur einer Innenwand: die Zeile kommt trotzdem mit', async () => {
    const k = ok(fuegeInnenwandHinzu(setzeAlleWaende(haus(2, 1, [])), INNENWAND));
    const { zusatz, vorgabe } = await exportZusatz(k);
    expect(zusatz.ausbauZeilen).toEqual([{ schluessel: 'innenwaende', text: `Innenwände 4,00${S}m` }]);
    expect(zusatz.pruefgrenzen).toBeTruthy();
    // 392 + 32 + 40 (Block, 1 Zeile) + 44 (Prüfgrenzen) = 508.
    expect(vorgabe.schriftfeld.hoehe_px).toBe(508);
  });

  it('ohne Ausbau und ohne Geräte fordert der Zusatz keine Ausbauzeilen an', async () => {
    const { zusatz } = await exportZusatz(setzeAlleWaende(haus(2, 1, [])));
    expect(inhaltAusZusatz(zusatz).ausbauAnzahl).toBe(0);
  });
});

describe('Bildschirm-Schriftfeld: Zeile „Innenausbau“ (§22.6)', () => {
  const zeile = () => $('schriftfeld-innenausbau');

  // Eine Zelle über beide Spalten wie die Gerätezeilen: In der Wertspalte (große Schrift) passte der Text am
  // Desktop nicht in die 340 px (Sichtprüfung 2026-12-07).
  it('mit Innenwand und Öffnungen: eine Zeile „Innenausbau 1 Wand · 3 Öffnungen“, die 7 Grundzeilen bleiben', () => {
    starte(ausgebaut(KESSEL_ZYKLON));
    expect(zeile().textContent).toBe('Innenausbau 1 Wand · 3 Öffnungen');
    expect(zeile().querySelector('td').getAttribute('colspan')).toBe('2');
    expect(mitKennung('schriftfeld-innenausbau')).toHaveLength(1);
    expect([...document.querySelectorAll('[data-test^="zeile-"]')]).toHaveLength(7);
  });

  it('Mehrzahl und null: 2 Wände · 0 Öffnungen; 0 Wände · 1 Öffnung', () => {
    let k = ok(fuegeInnenwandHinzu(setzeAlleWaende(haus(2, 1, [])), INNENWAND));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: -40, z1_dm: -20, x2_dm: -40, z2_dm: 20 }));
    starte(k);
    expect(zeile().textContent).toBe('Innenausbau 2 Wände · 0 Öffnungen');
    document.body.replaceChildren();
    starte(ok(fuegeOeffnungHinzu(setzeAlleWaende(haus(2, 1, [])), O('zl3030', 'hinten-0', 30))));
    expect(zeile().textContent).toBe('Innenausbau 0 Wände · 1 Öffnung');
  });

  it('ohne Innenwände und Öffnungen keine Zeile – auch nicht mit Kessel (Rauchrohr zählt nicht)', () => {
    starte(setzeAlleWaende(haus(2, 1, KESSEL_ZYKLON)));
    expect(zeile()).toBeNull();
  });

  it('die Zeile steht im Schriftfeld direkt nach den Grundzeilen', () => {
    starte(ausgebaut(KESSEL_ZYKLON));
    const tabelle = $('schriftfeld');
    expect(tabelle.contains(zeile())).toBe(true);
    const flachdach = $('zeile-flachdach');
    // eslint-disable-next-line no-bitwise
    expect(flachdach.compareDocumentPosition(zeile()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // eslint-disable-next-line no-bitwise
    expect(zeile().compareDocumentPosition($('schriftfeld-geraete')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('erscheint und verschwindet mit dem Stand, ohne die anderen Blöcke zu verlieren', () => {
    const feld = erzeugeSchriftfeld();
    const jetzt = new Date(2026, 11, 7);
    const imFeld = (name) => [...feld.element.querySelectorAll('[data-test]')].find((el) => el.dataset.test === name) ?? null;
    const innen = () => imFeld('schriftfeld-innenausbau');
    feld.zeige(setzeAlleWaende(haus(2, 1, KESSEL_ZYKLON)), '', jetzt);
    expect(innen()).toBeNull();
    feld.zeige(ausgebaut(KESSEL_ZYKLON), '', jetzt);
    expect(innen().textContent).toBe('Innenausbau 1 Wand · 3 Öffnungen');
    expect(imFeld('schriftfeld-geraete')).not.toBeNull();
    feld.zeige(setzeAlleWaende(haus(2, 1, KESSEL_ZYKLON)), '', jetzt);
    expect(innen()).toBeNull();
    expect(imFeld('schriftfeld-geraete')).not.toBeNull();
    expect(imFeld('pruefgrenzen')).not.toBeNull();
  });
});
