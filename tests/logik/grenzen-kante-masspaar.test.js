// Befundrunde M1+M2 (ARCHITEKTUR §6, K2, K4, P2 K3): Rastergrenzen und Kanten-Prüfung als eine
// Funktion im Kern; das Maßpaar ohne Einheit kommt aus logik/format.js.
import { describe, it, expect } from 'vitest';
import { rasterGrenzen, istKante, erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { formatiereMassPaarZahl, formatiereMassPaar } from '../../src/logik/format.js';
import { berechneStueckliste, stuecklistenZeilen } from '../../src/logik/stueckliste.js';

describe('rasterGrenzen (K2)', () => {
  // Rot, wenn die Funktion fehlt, andere Grenzen als 1…4 liefert oder veränderbar ist.
  it('test_a1_rastergrenzen_funktion: x und z je 1 bis 4, eingefroren', () => {
    const g = rasterGrenzen();
    expect(g).toEqual({ x: { min: 1, max: 4 }, z: { min: 1, max: 4 } });
    expect(Object.isFrozen(g)).toBe(true);
    expect(Object.isFrozen(g.x)).toBe(true);
    expect(Object.isFrozen(g.z)).toBe(true);
  });
});

describe('istKante (K4)', () => {
  // Rot, wenn Ids anderer Plattengrößen, fremde Seiten oder Nicht-Texte als Kante gelten.
  it('test_a3_ist_kante: 2×1 → vorne-1 ja; vorne-2, oben-0, leer, undefined nein', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(istKante(k, 'vorne-1')).toBe(true);
    expect(istKante(k, 'links-0')).toBe(true);
    expect(istKante(k, 'vorne-2')).toBe(false);
    expect(istKante(k, 'links-1')).toBe(false);
    expect(istKante(k, 'oben-0')).toBe(false);
    expect(istKante(k, '')).toBe(false);
    expect(istKante(k, undefined)).toBe(false);
  });
});

describe('formatiereMassPaarZahl (P2 K3)', () => {
  // Rot, wenn das Malzeichen ohne U+202F steht, eine Einheit angehängt wird oder die Stellen fehlen.
  it('test_a6_masspaar_zahl: 12,116 × 6,058 ohne Einheit, mit U+202F um „ד', () => {
    expect(formatiereMassPaarZahl(12.116, 6.058)).toBe('12,116\u202F\u00D7\u202F6,058');
    expect(formatiereMassPaarZahl(24.232, 24.232)).toBe('24,232\u202F\u00D7\u202F24,232');
  });

  it('formatiereMassPaar bleibt Zahlenpaar + U+202F + m', () => {
    expect(formatiereMassPaar(12.116, 6.058)).toBe('12,116\u202F\u00D7\u202F6,058\u202Fm');
  });

  it('Stückliste: Plattenmaß-Zahl = formatiereMassPaarZahl der Plattenmaße', () => {
    const zeilen = stuecklistenZeilen(berechneStueckliste(erzeugeKonfiguration(2, 1)));
    const plattenmass = zeilen.find((z) => z.schluessel === 'plattenmass');
    expect(plattenmass.zahl).toBe('12,116\u202F\u00D7\u202F6,058');
    expect(plattenmass.wert).toBe('12,116\u202F\u00D7\u202F6,058\u202Fm');
  });
});
