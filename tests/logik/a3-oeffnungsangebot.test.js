import { describe, it, expect } from 'vitest';
import { oeffnungsAngebot } from '../../src/logik/innenausbau.js';

// Erwartete Werte von Hand aus src/katalog/geraete.json, Abschnitt „oeffnungen“ (rt3522: 3500 × 2200 mm).
describe('oeffnungsAngebot: Öffnungsmodelle für die Oberfläche', () => {
  it('liefert je Modell typ, bezeichnung und Maße in Metern', () => {
    const rt3522 = oeffnungsAngebot().find((o) => o.modell === 'rt3522');
    expect(rt3522).toEqual({
      modell: 'rt3522', typ: 'rolltor', bezeichnung: 'Rolltor 3,50 × 2,20 m', breite_m: 3.5, hoehe_m: 2.2,
    });
  });

  it('enthält jedes Modell genau einmal, in der Reihenfolge des Katalogs (erstes: rt3022)', () => {
    const modelle = oeffnungsAngebot().map((o) => o.modell);
    expect(modelle[0]).toBe('rt3022');
    expect(new Set(modelle).size).toBe(modelle.length);
    expect(modelle.length).toBeGreaterThan(3);
  });

  it('Einträge sind eingefroren (die Oberfläche kann den Katalog nicht verändern)', () => {
    const angebot = oeffnungsAngebot();
    expect(Object.isFrozen(angebot)).toBe(true);
    expect(Object.isFrozen(angebot[0])).toBe(true);
  });
});
