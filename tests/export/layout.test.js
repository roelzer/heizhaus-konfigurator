import { describe, it, expect } from 'vitest';
import { exportLayout } from '../../src/export/layout.js';

describe('Export-Layout (A7)', () => {
  // Rot, wenn eine Fläche falsch aus den Tokens abgeleitet wird (z. B. Schriftfeld ohne den 16-px-Abstand).
  it('test_a7_layout: Bild, Rahmen und Schriftfeld liegen an den Stellen aus DESIGN.md §7', () => {
    expect(exportLayout()).toEqual({
      bild: { links_px: 0, oben_px: 0, breite_px: 1600, hoehe_px: 1000 },
      rahmen: { links_px: 24, oben_px: 24, breite_px: 1552, hoehe_px: 952 },
      schriftfeld: { links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 },
    });
  });
});
