// Animations-Fortschritt (DESIGN.md §4, tokens.bewegung): 0…1 mit der Kurve cubic-bezier(0.2, 0, 0, 1);
// bei reduzierter Bewegung springt alles sofort ans Ende.
import { describe, it, expect } from 'vitest';
import { fortschritt } from '../../src/ansicht3d/animation.js';

describe('fortschritt', () => {
  it('test_a13_animation: Randwerte', () => {
    expect(fortschritt(0, 0, false)).toBe(1);
    expect(fortschritt(0, 200, false)).toBe(0);
    expect(fortschritt(200, 200, false)).toBe(1);
    expect(fortschritt(300, 200, false)).toBe(1);
    expect(fortschritt(0, 200, true)).toBe(1);
  });

  it('test_a13_animation: Werte dazwischen steigen monoton und bleiben zwischen 0 und 1', () => {
    let vorher = 0;
    for (let ms = 10; ms < 200; ms += 10) {
      const wert = fortschritt(ms, 200, false);
      expect(wert).toBeGreaterThan(vorher);
      expect(wert).toBeLessThan(1);
      vorher = wert;
    }
  });

  it('test_a13_animation_kurve: Kurve aus den Tokens, nicht linear', () => {
    // Bézier mit P1 = (0,2 | 0), P2 = (0 | 1): beim Kurvenparameter t = 0,5 ist
    // x = 0,6·t·(1−t)² + t³ = 0,2 und y = 3t² − 2t³ = 0,5. Also nach 20 % der Zeit genau halb fertig.
    expect(fortschritt(40, 200, false)).toBeCloseTo(0.5, 6);
  });

  it('negative Zeit (Uhr vor dem Start) zählt als Anfang', () => {
    expect(fortschritt(-5, 200, false)).toBe(0);
  });
});
