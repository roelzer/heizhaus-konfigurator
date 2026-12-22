// Bildschirm-Anordnung (ARCHITEKTUR §6 anordnung.js, W-N1): einzige Entscheidung Desktop/Handy/niedrig
// und die Verdeckung der 3D-Fläche durch das schwebende Schriftfeld.
import { describe, it, expect } from 'vitest';
import { anordnungAus, verdeckungFuer } from '../../src/oberflaeche/anordnung.js';

describe('anordnungAus', () => {
  // Rot, wenn „niedrig“ nicht Vorrang vor „breit“ hat oder die Funktion fehlt.
  it('test_a8_anordnung: vier Kombinationen, niedrig hat Vorrang', () => {
    expect(anordnungAus({ breit: true, niedrig: false })).toBe('desktop');
    expect(anordnungAus({ breit: true, niedrig: true })).toBe('niedrig');
    expect(anordnungAus({ breit: false, niedrig: true })).toBe('niedrig');
    expect(anordnungAus({ breit: false, niedrig: false })).toBe('handy');
  });
});

describe('verdeckungFuer', () => {
  // DESIGN.md §23.2.2: Das Schriftfeld ist im Panel angedockt, die 3D-Fläche ist in jeder Anordnung frei.
  it('test_a8_verdeckung: in jeder Anordnung 0 (Schriftfeld im Panel angedockt), eingefroren', () => {
    const desktop = verdeckungFuer('desktop');
    expect(desktop).toEqual({ rechts_px: 0 });
    expect(verdeckungFuer('handy')).toEqual({ rechts_px: 0 });
    expect(verdeckungFuer('niedrig')).toEqual({ rechts_px: 0 });
    expect(Object.isFrozen(desktop)).toBe(true);
    expect(Object.isFrozen(verdeckungFuer('handy'))).toBe(true);
  });
});
