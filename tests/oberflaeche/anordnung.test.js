// Bildschirm-Anordnung (ARCHITEKTUR §6 anordnung.js, W-N1): einzige Entscheidung Desktop/Handy/niedrig
// und die Verdeckung der 3D-Fläche durch das schwebende Schriftfeld.
import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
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
  it('test_a8_verdeckung: Desktop = Schriftfeldbreite + 2 · abstand.m (372), sonst 0, eingefroren', () => {
    const desktop = verdeckungFuer('desktop');
    expect(desktop).toEqual({ rechts_px: tokens.masse.schriftfeldBildschirmBreite_px + 2 * tokens.abstand.m });
    expect(desktop.rechts_px).toBe(372);
    expect(verdeckungFuer('handy')).toEqual({ rechts_px: 0 });
    expect(verdeckungFuer('niedrig')).toEqual({ rechts_px: 0 });
    expect(Object.isFrozen(desktop)).toBe(true);
    expect(Object.isFrozen(verdeckungFuer('handy'))).toBe(true);
  });
});
