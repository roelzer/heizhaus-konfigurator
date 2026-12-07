// Geräte-Treffer der 3D-Ansicht (ARCHITEKTUR §6.2): welches Gerät meint der Strahl?
import { describe, it, expect } from 'vitest';
import { waehleGeraetTreffer } from '../../src/ansicht3d/treffer.js';

describe('waehleGeraetTreffer', () => {
  it('test_a17_geraet_treffer: nächster Treffer ist ein Gerät → dessen Index', () => {
    const treffer = [
      { art: 'geraet', geraetIndex: 2, abstand_m: 3 },
      { art: 'wand', kantenId: 'vorne-0', abstand_m: 5 },
    ];
    expect(waehleGeraetTreffer(treffer)).toBe(2);
  });

  it('eine Wand davor verdeckt das Gerät → null', () => {
    const treffer = [
      { art: 'wand', kantenId: 'vorne-0', abstand_m: 2 },
      { art: 'geraet', geraetIndex: 1, abstand_m: 4 },
    ];
    expect(waehleGeraetTreffer(treffer)).toBeNull();
  });

  it('keine Treffer → null', () => {
    expect(waehleGeraetTreffer([])).toBeNull();
  });

  it('unsichtbare Trefferflächen (Band, Geist) vor dem Gerät verdecken es nicht, das Dach schon', () => {
    const frei = [
      { art: 'band', kantenId: 'vorne-0', abstand_m: 1 },
      { art: 'geist', kantenId: 'vorne-0', abstand_m: 2 },
      { art: 'geraet', geraetIndex: 0, abstand_m: 3 },
    ];
    expect(waehleGeraetTreffer(frei)).toBe(0);
    const mitDach = [{ art: 'dach', abstand_m: 1 }, { art: 'geraet', geraetIndex: 0, abstand_m: 3 }];
    expect(waehleGeraetTreffer(mitDach)).toBeNull();
  });

  it('ordnet nach Abstand, nicht nach Reihenfolge der Liste', () => {
    const treffer = [
      { art: 'geraet', geraetIndex: 1, abstand_m: 6 },
      { art: 'geraet', geraetIndex: 3, abstand_m: 2.5 },
    ];
    expect(waehleGeraetTreffer(treffer)).toBe(3);
  });
});
