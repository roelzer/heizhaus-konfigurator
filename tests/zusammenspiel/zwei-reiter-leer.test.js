// Ein leeres Heizhaus (noch keine Wände) überschreibt den alten Stand, damit der Verteiler kein veraltetes Haus holt.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende } from '../../src/logik/konfiguration.js';
import { merkeHeizhaus } from '../../src/oberflaeche/reiter.js';
import { heizhausReiterAdresse, liesAktuellesHeizhaus } from '../../verteiler/src/kern/kopplung.ts';

describe('Zwei Reiter: leeres Heizhaus', () => {
  it('ersetzt ein früher abgelegtes Heizhaus', () => {
    const m = new Map();
    const s = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    merkeHeizhaus(setzeAlleWaende(erzeugeKonfiguration(2, 1)), s);
    expect(liesAktuellesHeizhaus(s)).not.toBeNull();
    merkeHeizhaus(erzeugeKonfiguration(1, 1), s);
    expect(liesAktuellesHeizhaus(s)).toBeNull();
    expect(heizhausReiterAdresse(s, '/verteiler/')).toBe('../');
  });
});
