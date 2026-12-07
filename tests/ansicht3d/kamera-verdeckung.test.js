// freiesRechteck mit Verdeckung rechts (ARCHITEKTUR §6, W-N1): Die Breite der verdeckten Spalte kommt
// von der Oberfläche, nicht mehr aus den Tokens. Rand einpassRand_px = 32.
import { describe, it, expect } from 'vitest';
import { freiesRechteck } from '../../src/ansicht3d/kamera.js';

describe('freiesRechteck(breite_px, hoehe_px, verdecktRechts_px)', () => {
  // Rot, solange der dritte Parameter als Wahrheitswert gelesen und die Spalte aus den Tokens genommen wird.
  it('test_a5_frei_verdeckt: (1280, 800, 372) → 844 × 736 bei 32 | 32', () => {
    expect(freiesRechteck(1280, 800, 372)).toEqual({ links_px: 32, oben_px: 32, breite_px: 844, hoehe_px: 736 });
  });

  it('ohne Verdeckung: (1280, 800, 0) → Breite 1216', () => {
    expect(freiesRechteck(1280, 800, 0)).toEqual({ links_px: 32, oben_px: 32, breite_px: 1216, hoehe_px: 736 });
  });

  it('kein Platz neben der Verdeckung: (400, 800, 372) → ganze Fläche minus Rand (336)', () => {
    expect(freiesRechteck(400, 800, 372)).toEqual({ links_px: 32, oben_px: 32, breite_px: 336, hoehe_px: 736 });
  });

  it('andere Verdeckung wirkt genau um ihre Breite: (1280, 800, 100) → 1116', () => {
    expect(freiesRechteck(1280, 800, 100).breite_px).toBe(1116);
  });
});
