import { describe, it, expect } from 'vitest';
import { erzeugeZufall } from './zufall.js';

describe('Zufallshilfe (tests/hilfen/zufall.js)', () => {
  it('liefert bei gleichem Startwert dieselbe Folge, immer in [0, 1)', () => {
    const a = erzeugeZufall(42);
    const b = erzeugeZufall(42);
    const folge = Array.from({ length: 1000 }, () => a());
    expect(folge).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(folge.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Set(folge).size).toBeGreaterThan(990);
    expect(erzeugeZufall(43)()).not.toBe(erzeugeZufall(42)());
  });
});
