// Befundrunde M1+M2 (W1): eine Formel für die kleinste Schema-Breite, genutzt von schemaGeometrie
// und schema-dom.js. Von Hand: 2 · 44 (Ecken) + rasterX · 44 (Abschnitte).
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { schemaMindestBreite_px, schemaGeometrie } from '../../src/oberflaeche/schema.js';

describe('schemaMindestBreite_px (W1)', () => {
  // Rot, wenn die Funktion fehlt oder die Ecken bzw. die Abschnittszahl falsch einrechnet.
  it('test_a3_schema_mindestbreite: 4×1 → 264, 1×1 → 132, 2×3 → 176', () => {
    expect(schemaMindestBreite_px(erzeugeKonfiguration(4, 1))).toBe(264);
    expect(schemaMindestBreite_px(erzeugeKonfiguration(1, 1))).toBe(132);
    // Die Breite hängt nur von der Länge (rasterX) ab.
    expect(schemaMindestBreite_px(erzeugeKonfiguration(2, 3))).toBe(176);
  });

  it('mit genau dieser Breite kein Fehler, mit 1 px weniger RangeError', () => {
    for (const [x, z] of [[4, 1], [1, 1], [3, 4]]) {
      const k = erzeugeKonfiguration(x, z);
      const breite_px = schemaMindestBreite_px(k);
      expect(() => schemaGeometrie(k, breite_px)).not.toThrow();
      expect(() => schemaGeometrie(k, breite_px - 1)).toThrow(RangeError);
    }
  });
});
