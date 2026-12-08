// Nachbesserung Innenwände: T-Stoß bremst „Bis zur Wand“ nicht, Drehen behält die Länge (Entscheidung 2026-12-08).
// Erwartete Werte von Hand: Platte 2 × 1 = Innenfläche x ±5,908 m, z ±2,879 m; bündig an der Außenwand heißt
// x = ∓6,0 m. An einer querenden Innenwand (Mittellinie X) endet die Wand auf X. Wanddicke 0,15 m.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeInnenwandHinzu, fuegeOeffnungHinzu, innenwaendeListe, oeffnungenListe,
  wandBisWand, dreheInnenwand, verschiebeInnenwand,
} from '../../src/logik/konfiguration.js';

const W = (x1_dm, z1_dm, x2_dm, z2_dm) => ({ x1_dm, z1_dm, x2_dm, z2_dm });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
const haus = (...waende) => waende.reduce((k, w) => ok(fuegeInnenwandHinzu(k, w)), erzeugeKonfiguration(2, 1));

describe('„Bis zur Wand“: eine Wand, die nur mit ihrem Ende innerhalb der Länge anstößt, bremst nicht', () => {
  it('durchgehende Wand mit T-Stoß bei x = 2,0 m bleibt unverändert (Stoß von vorne und von hinten)', () => {
    const vonVorne = haus(W(-60, 0, 60, 0), W(20, 0, 20, 20));
    expect(wandBisWand(vonVorne, 0).konfig).toBe(vonVorne);
    const vonHinten = haus(W(-60, 0, 60, 0), W(20, -20, 20, 0));
    expect(wandBisWand(vonHinten, 0).konfig).toBe(vonHinten);
  });

  it('kurze Wand mit T-Stoß wächst an beiden Enden bis an die Außenwand', () => {
    const k = haus(W(-40, 0, 40, 0), W(20, 0, 20, 20));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))[0]).toEqual(W(-60, 0, 60, 0));
  });

  it('… oder bis zur nächsten querenden Wand außerhalb ihrer Länge (x = 5,0 m)', () => {
    const k = haus(W(-40, 0, 40, 0), W(20, 0, 20, 20), W(50, -20, 50, 20));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))[0]).toEqual(W(-60, 0, 50, 0));
  });

  it('Grenze: Stoß genau am Wandende hält dieses Ende (Ecke), das andere Ende wächst', () => {
    const k = haus(W(-40, 0, 20, 0), W(20, 0, 20, 20));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))[0]).toEqual(W(-60, 0, 20, 0));
  });
});

describe('„90° drehen“ behält die Länge und dreht um die Mitte (auf das Raster abgerundet)', () => {
  it('4,0 m längs → 4,0 m quer durch die Mitte', () => {
    const k = haus(W(-20, 0, 20, 0));
    expect(innenwaendeListe(ok(dreheInnenwand(k, 0)))).toEqual([W(0, -20, 0, 20)]);
  });

  it('ungerade Länge 3,5 m mit Tür: Mitte x = −0,75 → −0,8 m; zweimal drehen = Ausgangslage, Tür dreht mit', () => {
    // Wand x −2,5…1,0 bei z = 1,0; gedreht x = −0,8, z von 1,0 − 1,7 = −0,7 bis 2,8. Tür bleibt 1,2 m ab Wandanfang.
    const k = ok(fuegeOeffnungHinzu(haus(W(-25, 10, 10, 10)), O('tu1021', 'innen-0', 12)));
    const einmal = ok(dreheInnenwand(k, 0));
    expect(innenwaendeListe(einmal)).toEqual([W(-8, -7, -8, 28)]);
    expect(oeffnungenListe(einmal)).toEqual([O('tu1021', 'innen-0', 12)]);
    const zweimal = ok(dreheInnenwand(einmal, 0));
    expect(innenwaendeListe(zweimal)).toEqual([W(-25, 10, 10, 10)]);
    expect(oeffnungenListe(zweimal)).toEqual([O('tu1021', 'innen-0', 12)]);
  });

  it('ungerade Länge, positive Mitte x = 0,25 m → 0,2 m; zweimal drehen = Ausgangslage', () => {
    const k = haus(W(-5, 10, 10, 10));
    const einmal = ok(dreheInnenwand(k, 0));
    expect(innenwaendeListe(einmal)).toEqual([W(2, 3, 2, 18)]);
    expect(innenwaendeListe(ok(dreheInnenwand(einmal, 0)))).toEqual([W(-5, 10, 10, 10)]);
  });

  it('zu lang für die Breite (8,0 m) → abgewiesen „aussen“, Wand bleibt', () => {
    const k = haus(W(-40, 0, 40, 0));
    expect(dreheInnenwand(k, 0)).toEqual({ ok: false, grund: 'aussen', mit: null, konfig: k });
  });
});
