// Treffer-Entscheidung (AE-11, DESIGN.md §6.2). Grenzen kommen aus design/tokens.json:
// Tipp ≤ 8 px / 450 ms, Toleranz 28 px Finger, 8 px Maus/Stift, mehrdeutig bei ≤ 6 px Unterschied.
import { describe, it, expect } from 'vitest';
import { istTipp, waehleStrahlTreffer, entscheideTreffer } from '../../src/ansicht3d/treffer.js';

describe('istTipp', () => {
  it('test_a3_tipp: nur kurze, ruhige Berührung mit einem Finger zählt als Tipp', () => {
    expect(istTipp({ bewegung_px: 8, dauer_ms: 450, fingerAnzahl: 1 })).toBe(true);
    expect(istTipp({ bewegung_px: 9, dauer_ms: 100, fingerAnzahl: 1 })).toBe(false);
    expect(istTipp({ bewegung_px: 0, dauer_ms: 451, fingerAnzahl: 1 })).toBe(false);
    expect(istTipp({ bewegung_px: 0, dauer_ms: 100, fingerAnzahl: 2 })).toBe(false);
  });
});

describe('waehleStrahlTreffer', () => {
  it('test_a3_strahl_alle_treffer: wählt nach AE-11 aus unsortierten Treffern', () => {
    expect(waehleStrahlTreffer([
      { art: 'platte', abstand_m: 9.1 },
      { art: 'band', kantenId: 'hinten-1', abstand_m: 9 },
      { art: 'geist', kantenId: 'rechts-0', abstand_m: 5 },
    ])).toBe('hinten-1');
    expect(waehleStrahlTreffer([
      { art: 'band', kantenId: 'vorne-0', abstand_m: 5 },
      { art: 'dach', abstand_m: 3 },
    ])).toBe('blockiert');
    expect(waehleStrahlTreffer([
      { art: 'band', kantenId: 'vorne-0', abstand_m: 7 },
      { art: 'wand', kantenId: 'hinten-0', abstand_m: 4 },
    ])).toBe('hinten-0');
    expect(waehleStrahlTreffer([
      { art: 'wand', kantenId: 'hinten-0', abstand_m: 8 },
      { art: 'band', kantenId: 'vorne-0', abstand_m: 6 },
    ])).toBe('vorne-0');
    expect(waehleStrahlTreffer([
      { art: 'wand', kantenId: 'hinten-0', abstand_m: 8 },
      { art: 'geist', kantenId: 'vorne-0', abstand_m: 4 },
    ])).toBe('vorne-0');
    expect(waehleStrahlTreffer([{ art: 'platte', abstand_m: 10 }])).toBe('blockiert');
    expect(waehleStrahlTreffer([])).toBe(null);
  });

  it('nimmt das nächste Band, wenn mehrere vor dem Körper liegen', () => {
    expect(waehleStrahlTreffer([
      { art: 'band', kantenId: 'vorne-1', abstand_m: 6 },
      { art: 'platte', abstand_m: 7 },
      { art: 'band', kantenId: 'vorne-0', abstand_m: 4 },
    ])).toBe('vorne-0');
  });

  it('ohne Körper zählen alle Treffer (Band hinter Geist ohne Platte)', () => {
    expect(waehleStrahlTreffer([
      { art: 'geist', kantenId: 'links-0', abstand_m: 2 },
      { art: 'band', kantenId: 'hinten-0', abstand_m: 12 },
    ])).toBe('hinten-0');
  });

  it('übergebene Liste bleibt unverändert', () => {
    const treffer = [
      { art: 'platte', abstand_m: 9.1 },
      { art: 'band', kantenId: 'hinten-1', abstand_m: 9 },
    ];
    waehleStrahlTreffer(treffer);
    expect(treffer.map((t) => t.art)).toEqual(['platte', 'band']);
  });
});

describe('entscheideTreffer', () => {
  it('test_a3_treffer_direkt: direkter Strahltreffer gewinnt, „blockiert“ setzt nichts', () => {
    const abstaende = [{ kantenId: 'hinten-0', abstand_px: 1 }];
    expect(entscheideTreffer({ direkt: 'vorne-0', abstaende, zeiger: 'touch' }))
      .toEqual({ art: 'kante', kantenId: 'vorne-0' });
    expect(entscheideTreffer({ direkt: 'blockiert', abstaende, zeiger: 'mouse' }))
      .toEqual({ art: 'nichts' });
  });

  it('test_a3_treffer_toleranz: Bildschirm-Toleranz je Zeigerart, Mehrdeutigkeit', () => {
    const fall = (zeiger, liste) => entscheideTreffer({
      direkt: null,
      abstaende: liste.map(([kantenId, abstand_px]) => ({ kantenId, abstand_px })),
      zeiger,
    });
    expect(fall('touch', [['a', 20], ['b', 40]])).toEqual({ art: 'kante', kantenId: 'a' });
    expect(fall('touch', [['a', 20], ['b', 25]])).toEqual({ art: 'mehrdeutig' });
    expect(fall('touch', [['a', 30]])).toEqual({ art: 'nichts' });
    expect(fall('mouse', [['a', 7]])).toEqual({ art: 'kante', kantenId: 'a' });
    expect(fall('mouse', [['a', 9]])).toEqual({ art: 'nichts' });
    expect(fall('mouse', [['a', 3], ['b', 8]])).toEqual({ art: 'mehrdeutig' });
    expect(fall('pen', [['a', 9]])).toEqual({ art: 'nichts' });
  });

  it('Grenzen: genau 28 px Finger zählt, unsortierte Abstände, Unterschied 7 px ist eindeutig', () => {
    const fall = (zeiger, liste) => entscheideTreffer({
      direkt: null,
      abstaende: liste.map(([kantenId, abstand_px]) => ({ kantenId, abstand_px })),
      zeiger,
    });
    expect(fall('touch', [['a', 28]])).toEqual({ art: 'kante', kantenId: 'a' });
    expect(fall('touch', [['b', 27], ['a', 20]])).toEqual({ art: 'kante', kantenId: 'a' });
    expect(fall('touch', [['b', 26], ['a', 20]])).toEqual({ art: 'mehrdeutig' });
    expect(fall('touch', [])).toEqual({ art: 'nichts' });
  });

  it('unbekannte Zeigerart ist ein Programmierfehler', () => {
    expect(() => entscheideTreffer({ direkt: null, abstaende: [], zeiger: 'stift' })).toThrow(Error);
  });
});
