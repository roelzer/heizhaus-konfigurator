// Text des Schilds am Mauszeiger (docs/DESIGN.md §8 „Schild am Mauszeiger“, ARCHITEKTUR.md §6 schildText).
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { schildText } from '../../src/oberflaeche/texte.js';

describe('schildText', () => {
  it('test_a3_schildtext: Seite und Nummer plus Aktion', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(schildText(k, 'vorne-1', 'setzen')).toBe('Vorne 2 – Wand setzen');
    expect(schildText(k, 'links-0', 'entfernen')).toBe('Links 1 – Wand entfernen');
  });

  it('test_a3_schildtext: unbekannte Art oder Kante → Fehler statt erfundenem Text', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(() => schildText(k, 'vorne-1', 'loeschen')).toThrow(RangeError);
    expect(() => schildText(k, 'vorne-7', 'setzen')).toThrow('Unbekannter Kantenabschnitt: vorne-7');
  });
});
