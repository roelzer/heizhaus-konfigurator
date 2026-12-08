// Gleich ausgerichtete Innenwände dürfen sich nicht längs überlappen (AE-51, Bauplan A3-R).
// Erwartete Werte von Hand: Platte 2 × 1 = x ±6,058 m, z ±3,029 m; Innenfläche x ±5,908 m, z ±2,879 m;
// Wanddicke 0,15 m (Innenwand ± 0,075 m quer zur Mittellinie, längs endet der Körper an der Mittellinie).
// Bündig an der Außenwand: x = −6,0 / +6,0 m (−59,08 dm abgerundet / +59,08 dm aufgerundet).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, geraeteListe, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
  verschiebeInnenwand, aendereInnenwandLaenge, wandBisWand, dreheInnenwand, innenwaendeListe, aendereRaster,
} from '../../src/logik/konfiguration.js';
import { pruefeInnenwand } from '../../src/logik/innenausbau.js';
import { liesKonfiguration } from '../../src/logik/adresse.js';

const W = (x1_dm, z1_dm, x2_dm, z2_dm) => ({ x1_dm, z1_dm, x2_dm, z2_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitWaenden(konfig, ...waende) {
  return waende.reduce((k, w) => ok(fuegeInnenwandHinzu(k, w)), konfig);
}
const haus = (...waende) => mitWaenden(erzeugeKonfiguration(2, 1), ...waende);
const UEBERLAPPT_0 = { ok: false, grund: 'innenwand', mit: 0 };

describe('AE-51: keine Längsüberlappung gleich ausgerichteter Innenwände', () => {
  it('test_a24r_laengs_ueberlappt: teilweise, deckungsgleich, 10 cm daneben → abgewiesen; 20 cm daneben → ok', () => {
    const k = haus(W(0, -20, 0, 20));
    expect(pruefeInnenwand(k, null, W(0, -10, 0, 30))).toEqual(UEBERLAPPT_0);
    expect(pruefeInnenwand(k, null, W(0, -20, 0, 20))).toEqual(UEBERLAPPT_0);
    // Körper x [−0,075; 0,075] und [0,025; 0,175] durchdringen sich um 5 cm.
    expect(pruefeInnenwand(k, null, W(1, -20, 1, 20))).toEqual(UEBERLAPPT_0);
    expect(pruefeInnenwand(k, null, W(-1, -20, -1, 20))).toEqual(UEBERLAPPT_0);
    // 20 cm Achsabstand: Körper [0,125; 0,275] berührt [−0,075; 0,075] nicht.
    expect(pruefeInnenwand(k, null, W(2, -20, 2, 20))).toEqual({ ok: true });
  });

  it('gilt genauso für Wände in x-Richtung', () => {
    const k = haus(W(-20, 0, 20, 0));
    expect(pruefeInnenwand(k, null, W(10, 0, 40, 0))).toEqual(UEBERLAPPT_0);
    expect(pruefeInnenwand(k, null, W(20, 0, 40, 0))).toEqual({ ok: true });
  });

  it('test_a24r_erlaubt: Stoß an Stoß, T-Stoß und Kreuzung bleiben erlaubt', () => {
    const k = haus(W(0, -20, 0, 20));
    // Bauplan nennt W(0, 20, 0, 40); die läge mit z bis 4,0 m außerhalb der Platte (±3,029 m), darum bis 2,8 m.
    expect(pruefeInnenwand(k, null, W(0, 20, 0, 28))).toEqual({ ok: true });
    expect(pruefeInnenwand(k, null, W(0, 0, 10, 0))).toEqual({ ok: true });
    expect(pruefeInnenwand(k, null, W(-10, 0, 10, 0))).toEqual({ ok: true });
  });

  it('1 dm längs ineinander (Stoß um 10 cm überzogen) → abgewiesen', () => {
    const k = haus(W(0, -20, 0, 20));
    expect(pruefeInnenwand(k, null, W(0, 19, 0, 28))).toEqual(UEBERLAPPT_0);
  });

  it('test_a24r_eigene_nummer: die eigene Wand zählt nicht; Mutatoren melden den Grund mit kleinster Nummer', () => {
    const k = haus(W(0, -20, 0, 20));
    expect(pruefeInnenwand(k, 0, W(0, -20, 0, 25))).toEqual({ ok: true });
    // Bauplan rechnet in z (W(0, 30, 0, 40)); dort läge die Wand außerhalb der Platte (z ±3,029 m) und 'aussen'
    // käme zuerst. Dieselbe Rechnung darum in x: Wand 0 von x −2,0 aus, Wand 1 bei x 3,0 … 4,0.
    const k2 = haus(W(-20, 0, 20, 0), W(30, 0, 40, 0));
    expect(aendereInnenwandLaenge(k2, 0, 55)).toEqual({ ok: false, grund: 'innenwand', mit: 1, konfig: k2 });
    expect(innenwaendeListe(ok(aendereInnenwandLaenge(k2, 0, 50)))[0]).toEqual(W(-20, 0, 30, 0));
  });

  it('kleinste Nummer, wenn die Wand zwei Wände überlappt', () => {
    const k = haus(W(0, 0, 0, 20), W(0, -20, 0, -10));
    expect(pruefeInnenwand(k, null, W(0, -25, 0, 25))).toEqual(UEBERLAPPT_0);
  });

  it('index null prüft gegen alle Wände, auch gegen Wand 0', () => {
    const k = haus(W(0, -20, 0, 20), W(30, -20, 30, 20));
    expect(pruefeInnenwand(k, null, W(30, 0, 30, 10))).toEqual({ ok: false, grund: 'innenwand', mit: 1 });
    expect(pruefeInnenwand(k, 1, W(30, 0, 30, 10))).toEqual({ ok: true });
  });

  it('verschieben, hinzufügen, drehen und Bis zur Wand melden den Grund (laufen über setzeInnenwand)', () => {
    const k = haus(W(0, -20, 0, 20), W(30, -10, 30, 10));
    expect(verschiebeInnenwand(k, 1, 0, 0)).toEqual({ ok: false, grund: 'innenwand', mit: 0, konfig: k });
    expect(fuegeInnenwandHinzu(k, W(0, 10, 0, 0))).toEqual({ ok: false, grund: 'innenwand', mit: 0, konfig: k });
    // Wand 2 in x-Richtung bei z = 0, x 10…30 (Mitte x 2,0): gedreht wird sie quer bei x = 2,0, z −1,0…1,0.
    const k3 = mitWaenden(haus(W(20, -5, 20, 25)), W(10, 0, 30, 0));
    expect(dreheInnenwand(k3, 1)).toEqual({ ok: false, grund: 'innenwand', mit: 0, konfig: k3 });
  });

  it('test_a24r_reihenfolge: aussen vor geraet vor innenwand vor oeffnung', () => {
    // ak150 bei (0, 0): Grundfläche x −1,19 … 1,19 m (wie bei x −3,0: −4,19 … −1,81).
    const e = fuegeGeraetEin(erzeugeKonfiguration(2, 1), { modell: 'ak150', x_dm: 0, z_dm: 0, drehung: 0 }, 0);
    const mitKessel = mitWaenden(ok(e), W(-50, 0, -20, 0));
    expect(geraeteListe(mitKessel)).toHaveLength(1);
    expect(pruefeInnenwand(mitKessel, null, W(-40, 0, 0, 0))).toEqual({ ok: false, grund: 'geraet', mit: 0 });
    expect(pruefeInnenwand(mitKessel, null, W(-70, 0, -30, 0))).toEqual({ ok: false, grund: 'aussen', mit: null });
    // Wand 0 trägt eine Tür (Mitte 3,0 m, halb 0,5 m → braucht 3,5 m). Ersatz 0,2 m lang über Wand 1:
    // die Tür passte nicht mehr ('oeffnung'), die Überlappung wird zuerst gemeldet.
    const mitTuer = ok(fuegeOeffnungHinzu(haus(W(0, -20, 0, 20), W(0, 25, 0, 28)), { modell: 'tu1021', wand: 'innen-0', pos_dm: 30 }));
    expect(pruefeInnenwand(mitTuer, 0, W(0, 24, 0, 26))).toEqual({ ok: false, grund: 'innenwand', mit: 1 });
    expect(pruefeInnenwand(mitTuer, 0, W(0, -20, 0, 0))).toEqual({ ok: false, grund: 'oeffnung', mit: 0 });
  });

  it('test_a24r_adresse_doppelwand: alter Link mit zwei deckungsgleichen Wänden ist ungültig', () => {
    expect(liesKonfiguration('v=3&r=2x1&w=&d=0&l=1&g=&i=0.-20.0.20,0.-20.0.20&o=').status).toBe('ungueltig');
    expect(liesKonfiguration('v=3&r=2x1&w=&d=0&l=1&g=&i=0.-20.0.20,0.20.0.28&o=').status).not.toBe('ungueltig');
  });

  it('Randfall aendereRaster: nicht überlappende Wände bleiben beim Vergrößern erhalten', () => {
    const k = haus(W(0, -20, 0, 20), W(0, 20, 0, 28), W(-20, 0, 20, 0));
    expect(innenwaendeListe(aendereRaster(k, 3, 1))).toEqual([W(0, -20, 0, 20), W(0, 20, 0, 28), W(-20, 0, 20, 0)]);
  });
});

describe('„Bis zur Wand“ stoppt an einer gleichlaufenden Wand auf derselben Linie', () => {
  it('test_a24r_bis_zur_wand_gleichlaufend: Stoß an Stoß am Ende bzw. Anfang der anderen Wand', () => {
    const k = haus(W(-40, 0, -20, 0), W(0, 0, 20, 0));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))).toEqual([W(-60, 0, 0, 0), W(0, 0, 20, 0)]);
    expect(innenwaendeListe(ok(wandBisWand(k, 1)))).toEqual([W(-40, 0, -20, 0), W(-20, 0, 60, 0)]);
  });

  it('10 cm daneben begrenzt ebenfalls, 20 cm daneben nicht (Grenze Achsabstand < Wanddicke)', () => {
    const daneben = haus(W(-40, 1, -20, 1), W(0, 0, 20, 0));
    expect(innenwaendeListe(ok(wandBisWand(daneben, 1)))[1]).toEqual(W(-20, 0, 60, 0));
    const frei = haus(W(-40, 2, -20, 2), W(0, 0, 20, 0));
    expect(innenwaendeListe(ok(wandBisWand(frei, 1)))[1]).toEqual(W(-60, 0, 60, 0));
  });

  it('quer laufende Wand: nächste gleichlaufende gewinnt, weitere hinten zählt nicht', () => {
    // Wand 2 bei x = 1,0 von z −0,5 … 0,5; hinten (−z) endet Wand 1 bei −1,0, Wand 0 weiter weg bei −1,5;
    // vorne beginnt Wand 3 bei 1,5.
    const k = haus(W(10, -20, 10, -15), W(10, -14, 10, -10), W(10, -5, 10, 5), W(10, 15, 10, 20));
    expect(innenwaendeListe(ok(wandBisWand(k, 2)))[2]).toEqual(W(10, -10, 10, 15));
  });
});
