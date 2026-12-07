import { describe, it, expect } from 'vitest';
import {
  formatiereZahl,
  formatiereLaenge,
  formatiereFlaeche,
  formatiereRaum,
  formatiereMassPaar,
  formatiereKennung,
  wandMassText,
} from '../../src/logik/format.js';

describe('Format (src/logik/format.js)', () => {
  it('test_a6_format: deutsche Zahlen mit Tausenderpunkt und festen Nachkommastellen', () => {
    expect(formatiereZahl(1815.0037, 2)).toBe('1.815,00');
    expect(formatiereZahl(6.058, 3)).toBe('6,058');
    expect(formatiereZahl(0.5, 0)).toBe('1');
    expect(formatiereZahl(12345678.9, 1)).toBe('12.345.678,9');
  });

  it('test_a6_format: Einheiten mit schmalem Leerzeichen (U+202F)', () => {
    expect(formatiereLaenge(12.116)).toBe('12,116\u202Fm');
    expect(formatiereFlaeche(73.398728)).toBe('73,40\u202Fm²');
    expect(formatiereRaum(1815.003746)).toBe('1.815,00\u202Fm³');
    expect(formatiereRaum(226.875468)).toBe('226,88\u202Fm³');
  });

  it('test_a6_format: Maßpaar, Kennung und Wandmaß mit U+202F beidseits von ×', () => {
    expect(formatiereMassPaar(12.116, 6.058)).toBe('12,116\u202F×\u202F6,058\u202Fm');
    expect(formatiereKennung(2, 1)).toBe('2\u202F×\u202F1');
    expect(wandMassText()).toBe('6,058\u202F×\u202F2,591\u202Fm');
  });

  it('test_a6_format: keine Zahl → RangeError statt „NaN“ im Schriftfeld', () => {
    expect(() => formatiereZahl(NaN, 2)).toThrow(RangeError);
    expect(() => formatiereLaenge(Infinity)).toThrow(RangeError);
    expect(() => formatiereFlaeche(null)).toThrow(RangeError);
  });
});
