// A3-T3 Schritt 1 (DESIGN §22.5, AE-41): Gruppen der Geräteauswahl in der Reihenfolge §22.5, ohne HSK-RA.
// Erwartete Titel und Schlüssel von Hand aus DESIGN §22.5 und Bauplan A3-T1 (Reihenfolge in der Katalogdatei).
import { describe, it, expect } from 'vitest';
import { GRUPPEN, modellInfo, modellInfos } from '../../src/oberflaeche/geraete-auswahl.js';
import { angeboteneModelle } from '../../src/katalog/katalog.js';

describe('Gruppen der Geräteauswahl (A28, §22.5)', () => {
  it('test_a28_auswahl: Titel und Reihenfolge §22.5, kein ra*', () => {
    expect(GRUPPEN.map((g) => g.titel)).toEqual(['Heizkessel', 'Multizyklon', 'Aschebehälter', 'Austragung', 'Hydraulik']);
    expect(GRUPPEN[3].modelle).toEqual(['sb2660', 'sb4060', 'sn200', 'sn250', 'zr200', 'zr250', 'bt3000', 'ha3']);
    expect(GRUPPEN[4].modelle).toEqual(['pu2000', 'pu5000', 'pu10000', 'vt2000', 'dh400']);
    const alle = GRUPPEN.flatMap((g) => g.modelle);
    expect(alle.some((m) => m.startsWith('ra'))).toBe(false);
  });

  it('test_a28_auswahl_vollstaendig: genau die angebotenen Modelle des Katalogs, jedes einmal', () => {
    const alle = GRUPPEN.flatMap((g) => g.modelle);
    expect([...alle].sort()).toEqual([...angeboteneModelle()].sort());
  });

  it('test_a28_namen_auswahl: Einträge „{Name} {Größe}“, Heizkessel ohne doppelte kW', () => {
    expect(modellInfo('ak150').titel).toBe('Heizkessel 150 kW');
    expect(modellInfo('pu5000').titel).toBe('Puffer 5000 l');
    expect(modellInfo('sb4060').titel).toBe('Schubboden 4 × 6 m');
    expect(modellInfo('zr250').titel).toBe('Zellenradschleuse 250');
    expect(modellInfos()).toHaveLength(angeboteneModelle().length);
  });

  it('test_a28_ra_unbekannt: ausgemusterte Kessel beschreibt die Auswahl nicht mehr', () => {
    expect(() => modellInfo('ra30')).toThrow('Unbekanntes Gerät: ra30');
  });
});
