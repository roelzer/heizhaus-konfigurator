// Innenwände bündig an Wände ziehen, 90° drehen, Fangpunkt beim Zeichnen (Simons Wunsch 2026-12-07).
// Erwartete Werte von Hand: Platte 2 × 1 = x ±6,058 m, z ±3,029 m; Innenfläche x ±5,908 m, z ±2,879 m.
// Bündig an der Außenwand heißt: Ende auf das 10-cm-Raster hinter der Innenseite, also z = −2,9 / +2,9 m
// (−28,79 dm abgerundet / +28,79 dm aufgerundet) und x = −6,0 / +6,0 m – das Ende steckt 2,1 cm bzw. 9,2 cm in der
// Außenwand. An einer querenden Innenwand (Mittellinie X, Flächen X ± 0,075 m) liegt das Ende auf deren Mittellinie.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, geraeteListe, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
  innenwaendeListe, oeffnungenListe, wandBisWand, dreheInnenwand,
} from '../../src/logik/konfiguration.js';
import { fangeWandpunkt } from '../../src/logik/innenausbau.js';

const W = (x1_dm, z1_dm, x2_dm, z2_dm) => ({ x1_dm, z1_dm, x2_dm, z2_dm });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitWaenden(konfig, ...waende) {
  return waende.reduce((k, w) => ok(fuegeInnenwandHinzu(k, w)), konfig);
}
const haus = (...waende) => mitWaenden(erzeugeKonfiguration(2, 1), ...waende);

describe('wandBisWand: Innenwand bündig an die nächsten Wandflächen', () => {
  it('quer laufende Wand reicht danach von der Innenseite hinten bis vorne', () => {
    const k = haus(W(0, -10, 0, 10));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))).toEqual([W(0, -29, 0, 29)]);
  });

  it('längs laufende Wand reicht von links bis rechts', () => {
    const k = haus(W(-20, 0, 20, 0));
    expect(innenwaendeListe(ok(wandBisWand(k, 0)))).toEqual([W(-60, 0, 60, 0)]);
  });

  it('endet an der nächsten querenden Innenwand (Mittellinie), nicht an einer weiter entfernten', () => {
    // Index 0: Wand bei x = −3,0; Index 1: Wand bei x = 0; Index 2 läuft bei z = 0,5 von x = 1,0 bis 3,0.
    const k = haus(W(-30, -29, -30, 29), W(0, -29, 0, 29), W(10, 5, 30, 5));
    expect(innenwaendeListe(ok(wandBisWand(k, 2)))[2]).toEqual(W(0, 5, 60, 5));
  });

  it('kürzt eine Wand, die über eine querende Innenwand hinausragt (Mitte bei x = 1,5 m)', () => {
    const k = haus(W(0, -29, 0, 29), W(-10, 5, 40, 5));
    expect(innenwaendeListe(ok(wandBisWand(k, 1)))[1]).toEqual(W(0, 5, 60, 5));
  });

  it('querende Wand zählt nur, wenn sie die Linie wirklich kreuzt (Grenze: Ende genau auf der Linie zählt)', () => {
    const vorbei = haus(W(0, -29, 0, 9), W(10, 10, 30, 10));
    expect(innenwaendeListe(ok(wandBisWand(vorbei, 1)))[1]).toEqual(W(-60, 10, 60, 10));
    const genau = haus(W(0, -29, 0, 10), W(10, 10, 30, 10));
    expect(innenwaendeListe(ok(wandBisWand(genau, 1)))[1]).toEqual(W(0, 10, 60, 10));
  });

  it('schon bündig → dasselbe Objekt', () => {
    const k = haus(W(0, -29, 0, 29));
    const e = wandBisWand(k, 0);
    expect(e.ok).toBe(true);
    expect(e.konfig).toBe(k);
  });

  it('Gerät im Weg → abgewiesen mit Grund und Gerät, Konfiguration unverändert', () => {
    // sn250 in der Mitte (450 mm breit: z ±0,225 m); die Wand bei x = 0 von z = 1,0 bis 2,0 berührt es nicht.
    const mitGeraet = ok(fuegeGeraetEin(erzeugeKonfiguration(2, 1), { modell: 'sn250', x_dm: 0, z_dm: 0, drehung: 0 }, 0));
    const k = mitWaenden(mitGeraet, W(0, 10, 0, 20));
    expect(wandBisWand(k, 0)).toEqual({ ok: false, grund: 'geraet', mit: 0, konfig: k });
    expect(wandBisWand(k, 0).konfig).toBe(k);
  });

  it('Öffnungen in der Wand behalten ihre Lage im Raum', () => {
    // Tür (1,0 m breit) 1,5 m ab Wandanfang z = −1,0 → Mitte bei z = 0,5; neuer Anfang z = −2,9 → 3,4 m.
    const k = ok(fuegeOeffnungHinzu(haus(W(0, -10, 0, 20)), O('tu1021', 'innen-0', 15)));
    const neu = ok(wandBisWand(k, 0));
    expect(oeffnungenListe(neu)).toEqual([O('tu1021', 'innen-0', 34)]);
  });

  it('unbekannte Wand → RangeError', () => {
    expect(() => wandBisWand(haus(W(0, -10, 0, 10)), 1)).toThrow(RangeError);
    expect(() => wandBisWand(haus(W(0, -10, 0, 10)), -1)).toThrow(RangeError);
    expect(() => wandBisWand(haus(W(0, -10, 0, 10)), '0')).toThrow(RangeError);
  });
});

describe('dreheInnenwand: 90° um die Mitte, Länge bleibt (Entscheidung 2026-12-08)', () => {
  it('längs laufende Wand wird zur quer laufenden durch ihre Mitte, gleich lang', () => {
    const k = haus(W(-20, 0, 20, 0));
    expect(innenwaendeListe(ok(dreheInnenwand(k, 0)))).toEqual([W(0, -20, 0, 20)]);
  });

  it('quer laufende Wand wird zur längs laufenden durch ihre Mitte', () => {
    const k = haus(W(15, -29, 15, 9)); // Mitte z = −1,0; Länge 3,8 m → x 1,5 − 1,9 = −0,4 bis 3,4
    expect(innenwaendeListe(ok(dreheInnenwand(k, 0)))).toEqual([W(-4, -10, 34, -10)]);
  });

  it('Mitte zwischen zwei Rasterpunkten (x = 0,25 m) → auf das Raster abgerundet (x = 0,2 m)', () => {
    const k = haus(W(-5, 10, 10, 10));
    expect(innenwaendeListe(ok(dreheInnenwand(k, 0)))).toEqual([W(2, 3, 2, 18)]);
  });

  it('Öffnung dreht mit: Abstand vom Wandanfang bleibt', () => {
    // Tür 1,0 m ab x = −2,0; gedreht beginnt die Wand bei z = −2,0, die Tür bleibt 1,0 m dahinter.
    const k = ok(fuegeOeffnungHinzu(haus(W(-20, 0, 20, 0)), O('tu1021', 'innen-0', 10)));
    expect(oeffnungenListe(ok(dreheInnenwand(k, 0)))).toEqual([O('tu1021', 'innen-0', 10)]);
  });

  it('Gerät im Weg → abgewiesen mit Grund, Wand bleibt', () => {
    // sn250 in der Mitte: x ±3,0 m, z ±0,225 m; gedreht steht die Wand bei x = 0 von z = −2,5 bis 1,5.
    const mitGeraet = ok(fuegeGeraetEin(erzeugeKonfiguration(2, 1), { modell: 'sn250', x_dm: 0, z_dm: 0, drehung: 0 }, 0));
    const k = mitWaenden(mitGeraet, W(-20, -5, 20, -5));
    expect(dreheInnenwand(k, 0)).toEqual({ ok: false, grund: 'geraet', mit: 0, konfig: k });
  });

  it('zweimal drehen ergibt wieder die Ausgangslage', () => {
    const k = haus(W(-20, 0, 20, 0));
    expect(innenwaendeListe(ok(dreheInnenwand(ok(dreheInnenwand(k, 0)), 0)))).toEqual([W(-20, 0, 20, 0)]);
  });

  it('unbekannte Wand → RangeError', () => {
    expect(() => dreheInnenwand(erzeugeKonfiguration(2, 1), 0)).toThrow(RangeError);
  });
});

describe('fangeWandpunkt: Einrasten beim Zeichnen', () => {
  const leer = erzeugeKonfiguration(2, 1);

  it('ohne Wand in der Nähe: nächster Rasterpunkt', () => {
    expect(fangeWandpunkt(leer, 1.04, -0.66)).toEqual({ x_dm: 10, z_dm: -7 });
  });

  it('bis 15 cm vor der Außenwand-Innenseite: bündig dahinter; 16 cm davor nicht', () => {
    expect(fangeWandpunkt(leer, 0, -2.75)).toEqual({ x_dm: 0, z_dm: -29 });
    expect(fangeWandpunkt(leer, 0, -2.729)).toEqual({ x_dm: 0, z_dm: -29 }); // genau 15 cm
    expect(fangeWandpunkt(leer, 0, -2.72)).toEqual({ x_dm: 0, z_dm: -27 }); // 15,9 cm
    expect(fangeWandpunkt(leer, 0, 2.8)).toEqual({ x_dm: 0, z_dm: 29 });
    expect(fangeWandpunkt(leer, 5.8, 0)).toEqual({ x_dm: 60, z_dm: 0 });
    expect(fangeWandpunkt(leer, -5.8, -2.8)).toEqual({ x_dm: -60, z_dm: -29 });
  });

  it('nahe einer Innenwand (bis 15 cm vor ihrer Fläche): auf deren Mittellinie, nur in ihrem Bereich', () => {
    const k = haus(W(0, -10, 0, 10));
    expect(fangeWandpunkt(k, 0.2, 0.5)).toEqual({ x_dm: 0, z_dm: 5 });
    expect(fangeWandpunkt(k, -0.22, 0.5)).toEqual({ x_dm: 0, z_dm: 5 });
    expect(fangeWandpunkt(k, 0.24, 0.5)).toEqual({ x_dm: 2, z_dm: 5 });
    expect(fangeWandpunkt(k, 0.2, 1.5)).toEqual({ x_dm: 2, z_dm: 15 });
  });

  it('mehrere Innenwände in Reichweite: die nächste gewinnt', () => {
    const k = haus(W(0, -10, 0, 10), W(3, -10, 3, 10));
    expect(fangeWandpunkt(k, 0.22, 0)).toEqual({ x_dm: 3, z_dm: 0 });
    expect(fangeWandpunkt(k, 0.08, 0)).toEqual({ x_dm: 0, z_dm: 0 });
  });

  it('ungültige Zahlen → RangeError', () => {
    expect(() => fangeWandpunkt(leer, Number.NaN, 0)).toThrow(RangeError);
    expect(() => fangeWandpunkt(leer, 0, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => fangeWandpunkt(leer, '1', 0)).toThrow(RangeError);
  });
});
