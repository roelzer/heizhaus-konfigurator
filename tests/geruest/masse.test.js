import { describe, it, expect } from 'vitest';
import {
  wandLaenge_m,
  wandHoehe_m,
  wandDicke_m,
  plattenDicke_m,
  dachDicke_m,
  rasterMin,
  rasterMax,
  startRasterX,
  startRasterZ,
} from '../../src/masse.js';

describe('Maße (src/masse.js)', () => {
  it('test_a2_wand_hat_iso20_masse: Wand 6,058 m lang und 2,591 m hoch', () => {
    expect(wandLaenge_m).toBe(6.058);
    expect(wandHoehe_m).toBe(2.591);
  });

  it('test_a2_dicken: Wand 0,15 m, Platte 0,25 m, Dach 0,25 m', () => {
    expect(wandDicke_m).toBe(0.15);
    expect(plattenDicke_m).toBe(0.25);
    expect(dachDicke_m).toBe(0.25);
  });

  it('test_a1_rastergrenzen: 1 bis 4 Container je Richtung, Start 2 × 1', () => {
    expect(rasterMin).toBe(1);
    expect(rasterMax).toBe(4);
    expect(startRasterX).toBe(2);
    expect(startRasterZ).toBe(1);
  });
});
