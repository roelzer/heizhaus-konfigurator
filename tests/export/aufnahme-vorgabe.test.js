// Aufnahme-Vorgabe für die 3D-Ansicht (ARCHITEKTUR §3 R10, §6, Befund W2): Die Ansicht liest keine
// Export-Tokens; Größe, Hintergrund, Rand und Schriftfeld kommen aus export/layout.js.
import { describe, it, expect } from 'vitest';
import tokens from '../../design/tokens.json';
import { exportAufnahmeVorgabe, exportLayout } from '../../src/export/layout.js';

describe('exportAufnahmeVorgabe (R10, W2)', () => {
  // Rot, wenn die Funktion fehlt, das Schriftfeld anders rechnet als exportLayout() oder ein Feld fehlt bzw. zu viel ist.
  it('test_a7_aufnahme_vorgabe: Größe, Hintergrund, Rand und Schriftfeld für bildAufnehmen(vorgabe)', () => {
    expect(exportAufnahmeVorgabe()).toEqual({
      breite_px: 1600,
      hoehe_px: 1000,
      hintergrund: tokens.export.hintergrund,
      rand_px: 24,
      schriftfeld: { links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 },
    });
  });

  it('eine Formel: das Schriftfeld der Vorgabe ist das aus exportLayout()', () => {
    expect(exportAufnahmeVorgabe().schriftfeld).toEqual(exportLayout().schriftfeld);
  });

  it('jeder Aufruf liefert ein eigenes Objekt (die Ansicht kann es nicht für andere verändern)', () => {
    const a = exportAufnahmeVorgabe();
    a.schriftfeld.links_px = 0;
    expect(exportAufnahmeVorgabe().schriftfeld.links_px).toBe(1040);
  });
});
