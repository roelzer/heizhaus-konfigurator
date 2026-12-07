// Strichmuster und Schraffur am Boden (DESIGN.md §14). Erwartete Werte von Hand hergeleitet:
// 1 Token-Pixel Strichmuster = METER_JE_MUSTERPIXEL (0,02 m), also bedeutet das Muster [10, 10] 0,2 m Strich
// und 0,2 m Lücke.
import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
import { musterLinie, schraffur, METER_JE_MUSTERPIXEL } from '../../src/ansicht3d/linien.js';

const farbe = tokens.wartung3d.rand;

function striche(linie) {
  const p = linie.geometry.getAttribute('position');
  const aus = [];
  for (let i = 0; i < p.count; i += 2) {
    aus.push([[p.getX(i), p.getY(i), p.getZ(i)], [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]]);
  }
  return aus;
}

function naheBei(ist, soll) {
  expect(ist).toHaveLength(soll.length);
  ist.forEach((wert, i) => expect(wert).toBeCloseTo(soll[i], 5));
}

describe('musterLinie', () => {
  it('test_a18_muster_gerade: 1 m mit Muster [10, 10] → drei Striche 0–0,2, 0,4–0,6, 0,8–1,0', () => {
    expect(METER_JE_MUSTERPIXEL).toBe(0.02);
    const s = striche(musterLinie([[0, 0, 0], [1, 0, 0]], [10, 10], farbe));
    expect(s).toHaveLength(3);
    [[0, 0.2], [0.4, 0.6], [0.8, 1.0]].forEach(([von, bis], i) => {
      naheBei(s[i][0], [von, 0, 0]);
      naheBei(s[i][1], [bis, 0, 0]);
    });
  });

  it('test_a18_muster_durchgezogen: leeres Muster → ein Strich über die ganze Länge', () => {
    const s = striche(musterLinie([[0, 0, 0], [1, 0, 0]], [], farbe));
    expect(s).toHaveLength(1);
    naheBei(s[0][1], [1, 0, 0]);
  });

  it('test_a18_muster_ecke: das Muster läuft um die Ecke weiter (Lücke 0,2–0,4 endet auf dem zweiten Schenkel)', () => {
    // Weg (0,0) → (0,3) → (0,3 | 0,3): Strich 0–0,2; Lücke 0,2–0,4 (0,1 auf dem ersten, 0,1 auf dem zweiten
    // Schenkel); Strich 0,4–0,6 = z von 0,1 bis 0,3 auf dem zweiten Schenkel.
    const s = striche(musterLinie([[0, 0, 0], [0.3, 0, 0], [0.3, 0, 0.3]], [10, 10], farbe));
    expect(s).toHaveLength(2);
    naheBei(s[0][0], [0, 0, 0]);
    naheBei(s[0][1], [0.2, 0, 0]);
    naheBei(s[1][0], [0.3, 0, 0.1]);
    naheBei(s[1][1], [0.3, 0, 0.3]);
  });

  it('test_a18_muster_geschlossen: Quadrat 0,4 m, Umfang 1,6 m, Muster [10, 10] → vier Striche', () => {
    const ecken = [[0, 0, 0], [0.4, 0, 0], [0.4, 0, 0.4], [0, 0, 0.4]];
    expect(striche(musterLinie(ecken, [10, 10], farbe, { geschlossen: true }))).toHaveLength(4);
  });

  it('Strich-Punkt-Muster [10, 3, 2, 3]: 1 m → Strich 0–0,2, Punkt 0,26–0,30, Strich 0,36–0,56, Punkt 0,62–0,66, Strich 0,72–0,92, Punkt 0,98–1,0', () => {
    const s = striche(musterLinie([[0, 0, 0], [1, 0, 0]], [10, 3, 2, 3], farbe));
    const soll = [[0, 0.2], [0.26, 0.3], [0.36, 0.56], [0.62, 0.66], [0.72, 0.92], [0.98, 1.0]];
    expect(s).toHaveLength(soll.length);
    soll.forEach(([von, bis], i) => {
      expect(s[i][0][0]).toBeCloseTo(von, 5);
      expect(s[i][1][0]).toBeCloseTo(bis, 5);
    });
  });

  it('ein Muster mit Länge 0 wird abgewiesen', () => {
    expect(() => musterLinie([[0, 0, 0], [1, 0, 0]], [10, 0], farbe)).toThrow(RangeError);
  });
});

describe('schraffur', () => {
  const quadrat = { minX_m: 0, maxX_m: 1, minZ_m: 0, maxZ_m: 1 };

  it('test_a18_schraffur_45: Quadrat 1 m, Abstand 0,5 m → drei Linien bei x − z = −0,7071, 0, 0,7071, am Rand abgeschnitten', () => {
    const s = striche(schraffur(quadrat, 0.005, 0.5, [45], farbe));
    expect(s).toHaveLength(3);
    const versatz = 0.5 * Math.SQRT2;
    const erwartet = [
      [[0, 0.005, versatz], [1 - versatz, 0.005, 1]],
      [[0, 0.005, 0], [1, 0.005, 1]],
      [[versatz, 0.005, 0], [1, 0.005, 1 - versatz]],
    ];
    erwartet.forEach((linie, i) => {
      naheBei(s[i][0], linie[0]);
      naheBei(s[i][1], linie[1]);
    });
  });

  it('test_a18_schraffur_kreuz: mit 45° und −45° kommen die Linien der Gegenrichtung dazu (x + z = 0,7071 und 1,4142)', () => {
    const s = striche(schraffur(quadrat, 0, 0.5, [-45], farbe));
    expect(s).toHaveLength(2);
    for (const [von, bis] of s) {
      expect(von[0] + von[2]).toBeCloseTo(bis[0] + bis[2], 5);
    }
    const summen = s.map(([von]) => von[0] + von[2]).sort((a, b) => a - b);
    expect(summen[0]).toBeCloseTo(0.5 * Math.SQRT2, 5);
    expect(summen[1]).toBeCloseTo(Math.SQRT2, 5);
  });

  it('Abstand 0 oder ein anderer Winkel wird abgewiesen', () => {
    expect(() => schraffur(quadrat, 0, 0, [45], farbe)).toThrow(RangeError);
    expect(() => schraffur(quadrat, 0, 0.5, [30], farbe)).toThrow(RangeError);
  });
});
