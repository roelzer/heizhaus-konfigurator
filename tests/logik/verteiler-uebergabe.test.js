// Übergabe des Heizhauses an den Verteiler-Konfigurator (verteiler/src/kern/heizhaus.ts).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, fuegeOeffnungHinzu, fuegeInnenwandHinzu,
} from '../../src/logik/konfiguration.js';
import { liesKonfiguration } from '../../src/logik/adresse.js';
import { heizhausFuerVerteiler, uebergabeDateiname, UEBERGABE_ART } from '../../src/logik/verteiler-uebergabe.js';
import { wandLaenge_m, wandDicke_m } from '../../src/masse.js';
import { lichteHoehe_m } from '../../src/logik/aufstellung.js';

const G = (modell, x_dm, z_dm, drehung = 0, gespiegelt = false) => ({ modell, x_dm, z_dm, drehung, gespiegelt });
function ok(e) {
  expect(e.ok, JSON.stringify(e.grund)).toBe(true);
  return e.konfig;
}
const geschlossen = (x = 2, z = 1) => setzeAlleWaende(erzeugeKonfiguration(x, z));

describe('Heizhaus für den Verteiler-Konfigurator', () => {
  it('2 × 1 geschlossen: 6 Wände auf der Mittellinie, ein Raum mit den Innenmaßen, Raumhöhe aus dem Haus', () => {
    const k = geschlossen();
    const u = heizhausFuerVerteiler(k);
    expect(u.art).toBe(UEBERGABE_ART);
    expect(u.version).toBe(1);
    const h = u.heizhaus;
    expect(h.version).toBe(1);
    expect(h.waende).toHaveLength(6);
    for (const w of h.waende) expect(w.dicke_mm).toBe(Math.round(wandDicke_m * 1000));
    const halbX = Math.round((wandLaenge_m * 1000)) ; // 2 Wände lang → halbe Plattenlänge = 1 Wandlänge
    const innenX = Math.round((2 * wandLaenge_m - 2 * wandDicke_m) * 1000);
    const innenZ = Math.round((wandLaenge_m - 2 * wandDicke_m) * 1000);
    expect(h.raeume).toHaveLength(1);
    const r = h.raeume[0];
    expect(r.max[0] - r.min[0]).toBe(innenX);
    expect(r.max[1] - r.min[1]).toBe(innenZ);
    expect(r.min[0]).toBe(-halbX + Math.round(wandDicke_m * 1000));
    expect(h.verteilerRaum).toBe(0);
    expect(h.hoehe_mm).toBe(Math.round(lichteHoehe_m(k) * 1000));
    // Mittellinie der hinteren Wand (z = −halbe Breite + halbe Dicke) liegt im Grundriss bei y = +…
    const ys = h.waende.map((w) => w.a[1]);
    expect(Math.max(...ys)).toBe(Math.round((wandLaenge_m / 2 - wandDicke_m / 2) * 1000));
  });

  it('nur gesetzte Wände kommen mit; ohne Verteiler gibt es keinen festen Platz und einen Hinweis', () => {
    const u = heizhausFuerVerteiler(erzeugeKonfiguration(1, 1));
    expect(u.heizhaus.waende).toEqual([]);
    expect(u.verteilerPlatz).toBeNull();
    expect(u.heizhaus.hinweise.join(' ')).toMatch(/kein Verteiler gesetzt/);
  });

  it('Kessel und Puffer werden Einbauten mit Grundfläche und Höhe, der Verteiler gibt den Platz vor', () => {
    let k = geschlossen();
    k = ok(fuegeGeraetEin(k, G('ak150', -30, 0), 0));
    k = ok(fuegeGeraetEin(k, G('pu2000', 30, 0), 1));
    // Verteiler 2,0 × 0,4 m längs an der hinteren Wand (z = −2,88 m Innenkante), Mitte 0,25 m davor
    k = ok(fuegeGeraetEin(k, G('vt2000', 20, -26), 2));
    const u = heizhausFuerVerteiler(k);
    const arten = u.heizhaus.objekte.map((o) => o.art);
    expect(arten).toEqual(['kessel', 'puffer']);
    const puffer = u.heizhaus.objekte[1];
    expect(puffer.durchmesser_mm).toBeGreaterThan(0);
    expect(puffer.mitte).toEqual([3000, 0]);
    expect(u.heizhaus.objekte[0].breite_mm).toBeGreaterThan(0);
    expect(u.verteilerPlatz).not.toBeNull();
    expect(u.verteilerPlatz.mitte_mm).toEqual([2000, 2600]);
    // Wandseite des Verteilers (+z lokal) zeigt zur hinteren Wand (−z im 3D): Drehung 180°
    expect(Math.abs(u.verteilerPlatz.drehung_grad)).toBe(180);
    expect(u.verteilerPlatz.laenge_mm).toBe(2000);
  });

  it('Verteiler an der vorderen Wand: Drehung 0°; quer an der rechten Wand: 90°', () => {
    let k = ok(fuegeGeraetEin(geschlossen(), G('vt2000', 0, 26), 0));
    expect(heizhausFuerVerteiler(k).verteilerPlatz.drehung_grad).toBe(0);
    k = ok(fuegeGeraetEin(geschlossen(), G('vt2000', 55, 0, 90), 0));
    const p = heizhausFuerVerteiler(k).verteilerPlatz;
    expect(p.drehung_grad).toBe(90);
    expect(p.mitte_mm).toEqual([5500, 0]);
  });

  it('Tore und Türen werden Öffnungen am Boden; Abluft unter der Decke entfällt; Innenwände kommen mit', () => {
    let k = geschlossen();
    k = ok(fuegeOeffnungHinzu(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }));
    k = ok(fuegeOeffnungHinzu(k, { modell: 'tu1021', wand: 'links-0', pos_dm: 30 }));
    k = ok(fuegeOeffnungHinzu(k, { modell: 'al3030', wand: 'hinten-1', pos_dm: 30 }));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: -29, x2_dm: 0, z2_dm: 0 }));
    const h = heizhausFuerVerteiler(k).heizhaus;
    expect(h.oeffnungen.map((o) => o.art)).toEqual(['tor', 'tuer']);
    const tor = h.oeffnungen[0];
    expect(tor.breite_mm).toBe(3500);
    expect(tor.richtung).toEqual([1, 0]);
    expect(h.oeffnungen[1].richtung).toEqual([0, 1]);
    expect(h.waende).toHaveLength(7);
    expect(h.waende[6]).toEqual({ a: [0, 2900], b: [0, 0], dicke_mm: 150 });
  });

  it('die Adresse führt zurück zum selben Heizhaus; der Dateiname nennt das Raster', () => {
    const k = ok(fuegeGeraetEin(geschlossen(3, 2), G('ak150', 0, 0), 0));
    const u = heizhausFuerVerteiler(k);
    const zurueck = liesKonfiguration(u.adresse);
    expect(zurueck.status).not.toBe('ungueltig');
    expect(zurueck.konfig).toEqual(k);
    expect(u.name).toBe('Heizhaus 3 × 2');
    expect(uebergabeDateiname(k)).toBe('heizhaus-3x2.heizhaus.json');
  });

  it('ergibt reines JSON (ohne eingefrorene Sonderwerte, ohne −0)', () => {
    const u = heizhausFuerVerteiler(ok(fuegeGeraetEin(geschlossen(), G('vt2000', 0, 26), 0)));
    const text = JSON.stringify(u);
    expect(JSON.parse(text)).toEqual(u);
    expect(Object.is(u.heizhaus.raeume[0].min[1], -0)).toBe(false);
  });
});
