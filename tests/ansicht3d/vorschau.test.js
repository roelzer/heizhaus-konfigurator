// Mauszeiger-Schild (ARCHITEKTUR §6 beiVorschau, DESIGN.md §4 A2/A3): welche Kante und welche Aktion
// das Schild zeigt – als reine Funktionen, ohne three.js.
import { describe, it, expect } from 'vitest';
import { vorschauArt, vorschauKante } from '../../src/ansicht3d/treffer.js';

describe('Vorschau für das Mauszeiger-Schild', () => {
  it('test_a3_vorschau_rein: gesetzte Wand → entfernen, freie Kante → setzen', () => {
    expect(vorschauArt(true)).toBe('entfernen');
    expect(vorschauArt(false)).toBe('setzen');
  });

  it('test_a3_vorschau_rein: nur ein eindeutiger Kantentreffer zeigt ein Schild', () => {
    expect(vorschauKante({ art: 'kante', kantenId: 'vorne-1' })).toBe('vorne-1');
    expect(vorschauKante({ art: 'mehrdeutig' })).toBe(null);
    expect(vorschauKante({ art: 'nichts' })).toBe(null);
  });
});
