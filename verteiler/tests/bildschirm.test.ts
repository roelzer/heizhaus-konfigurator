import { describe, expect, it } from 'vitest';
import { aktiverReiter } from '../src/oberflaeche/bildschirm';

describe('Reiter auf kleinen Bildschirmen', () => {
  const handy = { schmal: true, mittel: true };
  const quer = { schmal: false, mittel: true };
  const pc = { schmal: false, mittel: false };

  it('Handy: Bauteile und Eigenschaften bleiben gewählt', () => {
    expect(aktiverReiter('bauteile', handy)).toBe('bauteile');
    expect(aktiverReiter('eigenschaften', handy)).toBe('eigenschaften');
  });
  it('nach dem Drehen: Bauteile stehen wieder links, Eigenschaften bleiben ein Reiter', () => {
    expect(aktiverReiter('bauteile', quer)).toBe('3d');
    expect(aktiverReiter('eigenschaften', quer)).toBe('eigenschaften');
  });
  it('PC: beide fallen auf 3D zurück, alle anderen Reiter bleiben', () => {
    expect(aktiverReiter('bauteile', pc)).toBe('3d');
    expect(aktiverReiter('eigenschaften', pc)).toBe('3d');
    for (const r of ['3d', '2d', 'plan', 'stueckliste', 'pruefung', null]) expect(aktiverReiter(r, pc)).toBe(r);
  });
});
