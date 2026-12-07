import { describe, it, expect } from 'vitest';
import { oeffnungDaten } from '../../src/oberflaeche/ausbau-dom.js';

describe('oeffnungDaten: Öffnungsmodell nachschlagen (nur über die Logik-Abfrage)', () => {
  it('Tür tu1021: Maße in Metern aus dem Katalog (1000 × 2100 mm)', () => {
    const t = oeffnungDaten('tu1021');
    expect([t.typ, t.breite_m, t.hoehe_m]).toEqual(['tuer', 1, 2.1]);
  });
  it('unbekanntes Modell wird laut abgelehnt, nicht still übergangen', () => {
    expect(() => oeffnungDaten('gibt-es-nicht')).toThrow('Unbekannte Öffnung: gibt-es-nicht');
    expect(() => oeffnungDaten(undefined)).toThrow('Unbekannte Öffnung');
  });
});
