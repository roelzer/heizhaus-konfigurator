// Bildaufnahme (AE-6, DESIGN.md §7): Das Modell darf im Exportbild das Schriftfeld unten rechts
// nicht schneiden. (Die Lage des Rechtecks selbst prüft tests/export/aufnahme-vorgabe.test.js.) Rechteck von Hand: x = 1600 − 24 − 16 − 520 = 1040, y = 1000 − 24 − 16 − 392 = 568.
import { describe, it, expect } from 'vitest';
import { schneidetSchriftfeld } from '../../src/ansicht3d/bildaufnahme.js';

const RECHTECK = { links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 };

describe('schneidetSchriftfeld', () => {
  it('test_a7_schriftfeld_frei: Ecken innerhalb des Rechtecks → true', () => {
    expect(schneidetSchriftfeld([
      { x: 1100, y: 600 }, { x: 1500, y: 600 }, { x: 1100, y: 900 }, { x: 1500, y: 900 },
    ], RECHTECK)).toBe(true);
  });

  it('test_a7_schriftfeld_frei: alle links von x 1040 → false', () => {
    expect(schneidetSchriftfeld([
      { x: 100, y: 100 }, { x: 1039, y: 100 }, { x: 100, y: 990 }, { x: 1039, y: 990 },
    ], RECHTECK)).toBe(false);
  });

  it('test_a7_schriftfeld_frei: alle oberhalb von y 568 → false', () => {
    expect(schneidetSchriftfeld([
      { x: 100, y: 100 }, { x: 1590, y: 100 }, { x: 100, y: 567 }, { x: 1590, y: 567 },
    ], RECHTECK)).toBe(false);
  });

  it('test_a7_schriftfeld_frei: eine Ecke bei (1100 | 600) → true', () => {
    expect(schneidetSchriftfeld([
      { x: 200, y: 200 }, { x: 900, y: 200 }, { x: 200, y: 500 }, { x: 1100, y: 600 },
    ], RECHTECK)).toBe(true);
  });

  it('Modell umschließt das Schriftfeld ganz (keine Ecke innen) → true', () => {
    expect(schneidetSchriftfeld([
      { x: 0, y: 0 }, { x: 1600, y: 0 }, { x: 0, y: 1000 }, { x: 1600, y: 1000 },
    ], RECHTECK)).toBe(true);
  });

  it('Kante des Modells läuft quer durchs Schriftfeld, alle Ecken außerhalb → true', () => {
    // Strecke (1000 | 900) – (1500 | 500): bei x = 1040 liegt sie auf y = 868, also im Feld.
    expect(schneidetSchriftfeld([{ x: 1000, y: 900 }, { x: 1500, y: 500 }], RECHTECK)).toBe(true);
  });

  it('schräge Fläche knapp oberhalb-links am Feld vorbei → false', () => {
    // Dreieck mit Hypotenuse von (1000 | 560) nach (1100 | 500): bleibt oberhalb y 568 bzw. links von 1040.
    expect(schneidetSchriftfeld([
      { x: 1000, y: 560 }, { x: 1100, y: 500 }, { x: 900, y: 400 },
    ], RECHTECK)).toBe(false);
  });

  it('Diagonale neben der Ecke vorbei (Hülle nicht achsparallel) → false', () => {
    // Strecke (1000 | 600) – (1060 | 540): bei x = 1040 liegt sie auf y = 560 < 568, läuft also links
    // oberhalb an der Ecke (1040 | 568) vorbei. Ein achsparalleler Hüllrahmen würde fälschlich schneiden.
    expect(schneidetSchriftfeld([{ x: 1000, y: 600 }, { x: 1060, y: 540 }], RECHTECK)).toBe(false);
  });
});
