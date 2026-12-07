// Einpassen mit Beschriftung (Befund 23): Maßzahlen und Seitenbuchstaben haben eine feste Größe in
// Bildpunkten, egal wie weit die Kamera weg ist. ausschnitt() bekommt sie als „Marken“ (Punkt plus
// Überstand in px nach links/rechts/oben/unten) und hält auch diese Kästen im freien Rechteck.
// Erwartete Abstände von Hand: Sichtfeld 40° senkrecht, Fläche 400 × 300 px (Seitenverhältnis 4/3),
// tan(20°) = 0,363970; waagerecht tan = 0,363970 · 4/3 = 0,485294.
import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { ausschnitt } from '../../src/ansicht3d/kamera.js';

const GANZ = { links_px: 0, oben_px: 0, breite_px: 400, hoehe_px: 300 };

function eingabe(punkte, marken) {
  return {
    punkte,
    marken,
    ziel: new Vector3(0, 0, 0),
    richtung: new Vector3(0, 0, 1),
    sichtfeld_grad: 40,
    breite_px: 400,
    hoehe_px: 300,
    frei: GANZ,
    zentrieren: 'ziel',
  };
}

describe('ausschnitt mit Marken (Befund 23)', () => {
  const ZWEI = [new Vector3(-5, 0, 0), new Vector3(5, 0, 0)];

  it('ohne Marken: ±5 m füllen die Breite genau bei 5 / 0,485294 = 10,3029 m', () => {
    expect(ausschnitt(eingabe(ZWEI, [])).abstand_m).toBeCloseTo(10.3029, 3);
  });

  // Rot, solange ausschnitt() die Marken nicht kennt: dann bleibt es bei 10,3029 m und der Text ragt
  // 100 px über den rechten Rand.
  it('test_a5_marke_rechts: 100 px Text rechts vom Punkt → Punkt höchstens bei 300 px → doppelter Abstand 20,6058 m', () => {
    const marke = { punkt: new Vector3(5, 0, 0), links_px: 0, rechts_px: 100, oben_px: 0, unten_px: 0 };
    expect(ausschnitt(eingabe(ZWEI, [marke])).abstand_m).toBeCloseTo(20.6058, 3);
  });

  // Punkt 3 m unter dem Ziel mit 50 px Text darunter: Er darf höchstens bei 250 px liegen, also
  // 100 px unter der Mitte (150 px) → NDC 100/150 = 2/3 → 3 / (d · 0,363970) = 2/3 → d = 12,3636 m.
  it('test_a5_marke_unten: 50 px Text unter dem Punkt → Abstand 12,3636 m', () => {
    const marke = { punkt: new Vector3(0, -3, 0), links_px: 0, rechts_px: 0, oben_px: 0, unten_px: 50 };
    expect(ausschnitt(eingabe([new Vector3(0, -3, 0)], [marke])).abstand_m).toBeCloseTo(12.3636, 3);
  });

  it('Marke links und oben wirken spiegelbildlich', () => {
    const links = { punkt: new Vector3(-5, 0, 0), links_px: 100, rechts_px: 0, oben_px: 0, unten_px: 0 };
    expect(ausschnitt(eingabe(ZWEI, [links])).abstand_m).toBeCloseTo(20.6058, 3);
    const oben = { punkt: new Vector3(0, 3, 0), links_px: 0, rechts_px: 0, oben_px: 50, unten_px: 0 };
    expect(ausschnitt(eingabe([new Vector3(0, 3, 0)], [oben])).abstand_m).toBeCloseTo(12.3636, 3);
  });

  it('eine Marke, die allein breiter ist als das freie Rechteck → RangeError statt Endlosschleife', () => {
    const riesig = { punkt: new Vector3(0, 0, 0), links_px: 300, rechts_px: 300, oben_px: 0, unten_px: 0 };
    expect(() => ausschnitt(eingabe(ZWEI, [riesig]))).toThrow(RangeError);
  });
});
