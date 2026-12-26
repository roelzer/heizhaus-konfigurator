import { describe, expect, it } from 'vitest';
import { zahlAusEingabe } from '../src/oberflaeche/felder';

describe('Zahleneingabe beim Tippen', () => {
  it('unfertige Eingabe mit Komma bleibt eine Zahl und wird nicht geleert', () => {
    expect(zahlAusEingabe('12.')).toBe(12);
    expect(zahlAusEingabe('0.')).toBe(0);
    expect(zahlAusEingabe('0.0')).toBe(0);
    expect(zahlAusEingabe(1250.5)).toBe(1250.5);
  });
  it('leer und einzelne Zeichen sind keine Zahl, nicht 0', () => {
    for (const x of ['', '-', '.', NaN]) expect(zahlAusEingabe(x)).toBeNull();
  });
});
