// Stückliste Auftrag 3: Gerätezeilen für neue Bauteile, Ausbauzeilen (A29; DESIGN §22.6, ARCHITEKTUR §6.3).
// Gerätemaße ohne Tausenderpunkt (formatiereMassMm). Zahlen: Längen mit 2 Nachkommastellen und schmalem Leerzeichen zur Einheit (Entscheidung 2026-12-07).
// Rauchrohr „gerade“ (ak150 bei x −3,0, mc202 bei x 2,0): 3,2985 m → „3,30 m“; Kamin 5,453930 − 1,94 = 3,513930 → „3,51 m“ (Herleitung der Mündung in a3-rauchrohr).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, geraeteListe, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
  setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { geraeteZeilen, ausbauZeilen } from '../../src/logik/stueckliste.js';

const S = String.fromCharCode(0x202f);
const G = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung, gespiegelt: false });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
const haus = () => setzeAlleWaende(erzeugeKonfiguration(2, 1));

describe('geraeteZeilen für neue Bauteile', () => {
  it('Puffer mit Volumen, übrige neue Bauteile ohne Kennwert; Maße aus dem Katalog, geschätzt', () => {
    const k = mitGeraeten(haus(), G('pu5000', -40, 0), G('vt2000', 0, 0), G('dh400', 30, 0));
    expect(geraeteZeilen(k)).toEqual([
      { index: 0, bezeichnung: 'Puffer 5000 l', kennwert: `5000${S}l`, masse: `1600${S}×${S}1600${S}×${S}2800${S}mm`, geschaetzt: true },
      { index: 1, bezeichnung: 'Verteiler 2,0 m', kennwert: '', masse: `400${S}×${S}2000${S}×${S}800${S}mm`, geschaetzt: true },
      { index: 2, bezeichnung: 'Druckhaltung 400 l', kennwert: '', masse: `800${S}×${S}1200${S}×${S}1650${S}mm`, geschaetzt: true },
    ]);
  });

  it('jedes angebotene Modell ergibt eine Zeile ohne Ausnahme', async () => {
    const { angeboteneModelle } = await import('../../src/katalog/katalog.js');
    const gross = erzeugeKonfiguration(4, 4);
    for (const modell of angeboteneModelle()) {
      const k = ok(fuegeGeraetEin(gross, G(modell, 0, 0), 0));
      const [zeile] = geraeteZeilen(k);
      expect(typeof zeile.kennwert, modell).toBe('string');
      expect(zeile.masse, modell).toMatch(/mm$/);
    }
  });

  it('bestehende Typen unverändert: Kessel kW, Multizyklon „für … kW“', () => {
    const k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0));
    expect(geraeteZeilen(k).map((z) => z.kennwert)).toEqual([`150${S}kW`, `für 150–200${S}kW`]);
  });
});

describe('ausbauZeilen (A29)', () => {
  it('test_a29_ausbauzeilen: Reihenfolge und Texte, Zeilen ohne Inhalt fehlen', () => {
    let k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 40, z1_dm: -20, x2_dm: 40, z2_dm: 20 }));
    k = ok(fuegeOeffnungHinzu(k, O('rt3522', 'vorne-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('tu1021', 'innen-0', 20)));
    k = ok(fuegeOeffnungHinzu(k, O('zl3030', 'hinten-0', 30)));
    expect(ausbauZeilen(k)).toEqual([
      { schluessel: 'innenwaende', text: `Innenwände 4,00${S}m` },
      { schluessel: 'tore', text: 'Tore 1' },
      { schluessel: 'tueren', text: 'Türen 1' },
      { schluessel: 'lueftung', text: 'Lüftungsöffnungen 1' },
      { schluessel: 'rauchrohr-0', text: `Rauchrohr Ø 300${S}mm 3,30${S}m · 0 Bögen` },
      { schluessel: 'kamin-0', text: `Kamin Ø 300${S}mm 3,51${S}m` },
    ]);
  });

  it('leeres Haus ohne Ausbau → keine Zeilen; nur Öffnungen → nur deren Zeilen', () => {
    expect(ausbauZeilen(haus())).toEqual([]);
    let k = ok(fuegeOeffnungHinzu(haus(), O('st3022', 'vorne-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('rt3022', 'vorne-1', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('al3030', 'hinten-0', 30)));
    k = ok(fuegeOeffnungHinzu(k, O('zl5050', 'hinten-1', 30)));
    expect(ausbauZeilen(k)).toEqual([
      { schluessel: 'tore', text: 'Tore 2' },
      { schluessel: 'lueftung', text: 'Lüftungsöffnungen 2' },
    ]);
  });

  it('Innenwände werden summiert; Bögen: 1 Bogen, sonst Bögen; mehrere Kessel je Rohr und Kamin', () => {
    let k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0), G('ak30', 30, -15));
    k = setzeRauchrohr(k, 2, { kamin: { lx_dm: 15, lz_dm: 10 } });
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 50, z1_dm: 0, x2_dm: 50, z2_dm: 25 }));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: -55, z1_dm: 20, x2_dm: -50, z2_dm: 20 }));
    // Kessel 0: gerade 3,2985 m; Kamin auf dem Zyklon 3,513930 m.
    // Kessel 2 (ak30 bei x 3,0, Kamin lokal 1,5/1,0): längs 1,5 − 0,72 = 0,78, quer 1,0 − 0,1 = 0,9 → 1,68 m, 1 Bogen.
    expect(ausbauZeilen(k)).toEqual([
      { schluessel: 'innenwaende', text: `Innenwände 3,00${S}m` },
      { schluessel: 'rauchrohr-0', text: `Rauchrohr Ø 300${S}mm 3,30${S}m · 0 Bögen` },
      { schluessel: 'kamin-0', text: `Kamin Ø 300${S}mm 3,51${S}m` },
      { schluessel: 'rauchrohr-2', text: `Rauchrohr Ø 200${S}mm 1,68${S}m · 1 Bogen` },
      { schluessel: 'kamin-2', text: `Kamin Ø 200${S}mm 5,45${S}m` },
    ]);
    // Eigene Höhe 2,5 m: 3,2985 + 2 · 0,4 = 4,0985 m, hoch und wieder hinunter = 4 Bögen.
    const hoch = setzeRauchrohr(k, 0, { hoehe_dm: 25 });
    expect(ausbauZeilen(hoch).find((z) => z.schluessel === 'rauchrohr-0').text).toBe(`Rauchrohr Ø 300${S}mm 4,10${S}m · 4 Bögen`);
  });

  it('ohne Rohr (Kamin nicht hinter dem Gebläse) bleibt nur die Kamin-Zeile', () => {
    const k = setzeRauchrohr(mitGeraeten(haus(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 0, lz_dm: 20 } });
    expect(ausbauZeilen(k)).toEqual([{ schluessel: 'kamin-0', text: `Kamin Ø 200${S}mm 5,45${S}m` }]);
  });
});
