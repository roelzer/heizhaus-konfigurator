// Verteiler aus der Verteiler-Planung im Heizhaus (Simon, 21.12.2026).
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, geraeteListe, fuegeGeraetHinzu, fuegeGeraetEin } from '../../src/logik/konfiguration.js';
import { liesVerteilerMasse, setzeVerteilerAusPlanung, VERTEILER_MASSE_ART } from '../../src/logik/verteiler-planung.js';
import { normiereVerteilerMasse } from '../../src/logik/geraet-pruefen.js';
import { geraetGrundflaeche, hoehenPruefung, geraeteTeile } from '../../src/logik/aufstellung.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';
import { geraeteZeilen } from '../../src/logik/stueckliste.js';
import { heizhausFuerVerteiler } from '../../src/logik/verteiler-uebergabe.js';

const MASSE = { laenge_cm: 320, breite_cm: 85, hoehe_cm: 190 };
const text = (o) => JSON.stringify({ art: VERTEILER_MASSE_ART, version: 1, name: 'Verteiler 400 kW', ...o });

describe('Maße aus dem Verteiler-Konfigurator lesen', () => {
  it('rundet Millimeter auf ganze Zentimeter auf', () => {
    expect(liesVerteilerMasse(text({ laenge_mm: 3195, tiefe_mm: 850, hoehe_mm: 1901 })))
      .toEqual({ name: 'Verteiler 400 kW', masse: { laenge_cm: 320, breite_cm: 85, hoehe_cm: 191 } });
  });
  it.each([
    ['kein JSON', '{kaputt'],
    ['falsche Art', JSON.stringify({ art: 'x', version: 1, laenge_mm: 1000, tiefe_mm: 500, hoehe_mm: 1000 })],
    ['zu lang', text({ laenge_mm: 20000, tiefe_mm: 500, hoehe_mm: 1000 })],
    ['Zahl als Text', text({ laenge_mm: '1000', tiefe_mm: 500, hoehe_mm: 1000 })],
    ['negativ', text({ laenge_mm: 1000, tiefe_mm: -5, hoehe_mm: 1000 })],
    ['kein Text', null],
  ])('lehnt ab: %s', (_, eingabe) => {
    expect(liesVerteilerMasse(eingabe)).toBeNull();
  });
  it('nur ein Verteiler darf eigene Maße haben', () => {
    expect(() => normiereVerteilerMasse('pu2000', MASSE)).toThrow(TypeError);
    expect(() => normiereVerteilerMasse('vt2000', { ...MASSE, laenge_cm: 1.5 })).toThrow(RangeError);
    expect(() => normiereVerteilerMasse('vt2000', { ...MASSE, farbe: 1 })).toThrow(RangeError);
  });
});

describe('Verteiler aus der Planung einsetzen', () => {
  it('setzt einen neuen Verteiler mit den echten Maßen an eine freie Stelle', () => {
    const r = setzeVerteilerAusPlanung(erzeugeKonfiguration(2, 1), MASSE);
    expect(r.ok).toBe(true);
    expect(r.ersetzt).toBe(false);
    const g = geraeteListe(r.konfig)[r.index];
    expect(g.masse).toEqual(MASSE);
    const f = geraetGrundflaeche(g);
    expect(Math.max(f.maxX_m - f.minX_m, f.maxZ_m - f.minZ_m)).toBeCloseTo(3.2, 9);
    expect(geraeteTeile(r.konfig)[0].hoehe_m).toBeCloseTo(1.9, 9);
    expect(hoehenPruefung(r.konfig)[0].noetig_m).toBeCloseTo(1.9, 9);
    expect(geraeteZeilen(r.konfig)[0]).toMatchObject({ bezeichnung: 'Verteiler aus der Planung', geschaetzt: false });
    expect(geraeteZeilen(r.konfig)[0].masse).toContain('850');
  });

  it('gibt einem gesetzten Platzhalter die echten Maße und lässt ihn stehen', () => {
    const vorher = fuegeGeraetEin(erzeugeKonfiguration(2, 2), { modell: 'vt2000', x_dm: 0, z_dm: 10, drehung: 90 }, 0).konfig;
    const platz = geraeteListe(vorher)[0];
    const r = setzeVerteilerAusPlanung(vorher, MASSE);
    expect(r.ok).toBe(true);
    expect(r.ersetzt).toBe(true);
    expect(geraeteListe(r.konfig)).toHaveLength(1);
    const g = geraeteListe(r.konfig)[0];
    expect(g.masse).toEqual(MASSE);
    expect([g.x_dm, g.z_dm, g.drehung]).toEqual([platz.x_dm, platz.z_dm, platz.drehung]);
    // Der Verteiler-Konfigurator bekommt die echte Länge als Platz.
    expect(heizhausFuerVerteiler(r.konfig).verteilerPlatz.laenge_mm).toBe(3200);
  });

  it('rückt einen Platzhalter in der Ecke so weit ein, dass der längere Verteiler an derselben Wand passt', () => {
    const vorher = fuegeGeraetHinzu(erzeugeKonfiguration(2, 2), 'vt2000').konfig;
    const platz = geraeteListe(vorher)[0];
    const r = setzeVerteilerAusPlanung(vorher, MASSE);
    expect(r.ok).toBe(true);
    const g = geraeteListe(r.konfig)[0];
    expect(g.drehung).toBe(platz.drehung);
    // Längs eingerückt um (3,20 − 2,00) / 2 = 0,6 m, quer um (0,85 − 0,40) / 2 ≈ 0,3 m: bleibt in seiner Ecke.
    expect(Math.abs(g.x_dm - platz.x_dm) + Math.abs(g.z_dm - platz.z_dm)).toBeLessThanOrEqual(9);
  });

  it('meldet kein-platz, wenn der Verteiler nicht ins Haus passt', () => {
    const r = setzeVerteilerAusPlanung(erzeugeKonfiguration(1, 1), { ...MASSE, laenge_cm: 1400 });
    expect(r).toMatchObject({ ok: false, grund: 'kein-platz' });
  });

  it('die Maße stehen in der Adresse und kommen unverändert zurück', () => {
    const r = setzeVerteilerAusPlanung(erzeugeKonfiguration(2, 1), MASSE);
    const adresse = schreibeKonfiguration(r.konfig);
    expect(adresse).toMatch(/^v=3&/);
    expect(adresse).toContain('.320.85.190');
    const zurueck = liesKonfiguration(adresse);
    expect(zurueck.status).toBe('ok');
    expect(geraeteListe(zurueck.konfig)).toEqual(geraeteListe(r.konfig));
  });

  it('kaputte Maße in der Adresse führen zur Startkonfiguration', () => {
    const r = setzeVerteilerAusPlanung(erzeugeKonfiguration(2, 1), MASSE);
    const kaputt = schreibeKonfiguration(r.konfig).replace('.320.85.190', '.9999.85.190');
    expect(liesKonfiguration(kaputt).status).toBe('ungueltig');
  });
});
