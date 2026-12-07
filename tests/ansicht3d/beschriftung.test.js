// Lage der Maßketten und Seitenbuchstaben (DESIGN.md §6.1). Platte 2 × 1: 12,116 × 6,058 m,
// Mitte im Ursprung → x von −6,058 bis 6,058, z von −3,029 bis 3,029.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { masskettenLage, seitenLabelLage } from '../../src/ansicht3d/beschriftung.js';

describe('masskettenLage', () => {
  it('test_a5_masskette: 2×1 → vorne 12,116 m bei z = 3,029 + 1,0; links 6,058 m bei x = −6,058 − 1,0', () => {
    const ketten = masskettenLage(erzeugeKonfiguration(2, 1), 1.0);
    expect(ketten).toHaveLength(2);
    const [vorne, links] = ketten;

    expect(vorne.text).toBe('12,116\u202Fm');
    expect(vorne.start.x_m).toBeCloseTo(-6.058, 9);
    expect(vorne.ende.x_m).toBeCloseTo(6.058, 9);
    expect(vorne.start.z_m).toBeCloseTo(4.029, 9);
    expect(vorne.ende.z_m).toBeCloseTo(4.029, 9);
    expect(vorne.ende.x_m - vorne.start.x_m).toBeCloseTo(12.116, 9);

    expect(links.text).toBe('6,058\u202Fm');
    expect(links.start.x_m).toBeCloseTo(-7.058, 9);
    expect(links.ende.x_m).toBeCloseTo(-7.058, 9);
    expect(links.start.z_m).toBeCloseTo(-3.029, 9);
    expect(links.ende.z_m).toBeCloseTo(3.029, 9);
  });

  it('3×2 mit 0,5 m Abstand: Längen 18,174 und 12,116 m', () => {
    const [vorne, links] = masskettenLage(erzeugeKonfiguration(3, 2), 0.5);
    expect(vorne.text).toBe('18,174\u202Fm');
    expect(vorne.start.z_m).toBeCloseTo(6.558, 9);
    expect(links.text).toBe('12,116\u202Fm');
    expect(links.start.x_m).toBeCloseTo(-9.587, 9);
  });
});

describe('seitenLabelLage', () => {
  it('test_a13_seitenbuchstaben: 2×1 → V/R/H/L je außerhalb der Platte vor der Seitenmitte', () => {
    const labels = seitenLabelLage(erzeugeKonfiguration(2, 1), 2.0);
    expect(labels.map((l) => [l.seite, l.buchstabe])).toEqual([
      ['vorne', 'V'], ['rechts', 'R'], ['hinten', 'H'], ['links', 'L'],
    ]);
    const lage = Object.fromEntries(labels.map((l) => [l.buchstabe, l.punkt]));
    expect(lage.V.x_m).toBeCloseTo(0, 9);
    expect(lage.V.z_m).toBeCloseTo(5.029, 9);
    expect(lage.R.x_m).toBeCloseTo(8.058, 9);
    expect(lage.R.z_m).toBeCloseTo(0, 9);
    expect(lage.H.x_m).toBeCloseTo(0, 9);
    expect(lage.H.z_m).toBeCloseTo(-5.029, 9);
    expect(lage.L.x_m).toBeCloseTo(-8.058, 9);
    expect(lage.L.z_m).toBeCloseTo(0, 9);
  });
});
