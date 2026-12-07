import { describe, it, expect } from 'vitest';
import { istBildLeer } from '../../src/export/leer.js';

describe('Leeres Bild erkennen (A7)', () => {
  // Rot, wenn nur ein Teil der Pixel oder nur ein Kanal verglichen wird.
  it('test_a7_leerbild: alle Pixel gleich → leer, ein einziges anderes Pixel → nicht leer', () => {
    const weiss = new Uint8ClampedArray(4 * 6).fill(255);
    expect(istBildLeer(weiss)).toBe(true);

    const letztesPixelAnders = weiss.slice();
    letztesPixelAnders[4 * 5] = 254;
    expect(istBildLeer(letztesPixelAnders)).toBe(false);

    const nurAlphaAnders = weiss.slice();
    nurAlphaAnders[3] = 0;
    expect(istBildLeer(nurAlphaAnders)).toBe(false);
  });

  it('test_a7_leerbild_transparent: ein vollständig durchsichtiges Bild (verlorener Zeichenpuffer) ist leer', () => {
    expect(istBildLeer(new Uint8ClampedArray(4 * 10))).toBe(true);
  });

  it('test_a7_leerbild_ohne_pixel: ohne Pixel gibt es nichts zu zeigen → leer', () => {
    expect(istBildLeer(new Uint8ClampedArray(0))).toBe(true);
  });
});
