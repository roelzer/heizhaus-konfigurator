import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  kantenAbschnitte,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
} from '../../src/logik/konfiguration.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';

const START = { rasterX: 2, rasterZ: 1, waende: [], dach: false };

function mitWaenden(rasterX, rasterZ, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(rasterX, rasterZ));
}

function voll(rasterX, rasterZ, dach = false) {
  const k = setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ));
  return dach ? setzeDach(k, true) : k;
}

function erwarteUngueltig(text) {
  let ergebnis;
  expect(() => { ergebnis = liesKonfiguration(text); }, String(text).slice(0, 60)).not.toThrow();
  expect(ergebnis.status, String(text).slice(0, 60)).toBe('ungueltig');
  expect(ergebnis.konfig).toEqual(START);
  expect(Object.isFrozen(ergebnis.konfig)).toBe(true);
}

describe('Adresszeile (src/logik/adresse.js)', () => {
  it('test_a11_adresse_schreiben: kanonisches Format v=1&r=…&w=…&d=…', () => {
    expect(schreibeKonfiguration(mitWaenden(2, 1, ['vorne-1', 'hinten-0']))).toBe('v=1&r=2x1&w=hinten-0,vorne-1&d=0');
    expect(schreibeKonfiguration(startKonfiguration())).toBe('v=1&r=2x1&w=&d=0');
    expect(schreibeKonfiguration(voll(2, 1, true))).toBe('v=1&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=1');
  });

  it('test_a11_adresse_rundreise: alle 16 Größen leer, voll, voll mit Dach, jede zweite Wand', () => {
    let anzahl = 0;
    for (let x = 1; x <= 4; x += 1) {
      for (let z = 1; z <= 4; z += 1) {
        const jedeZweite = kantenAbschnitte(erzeugeKonfiguration(x, z))
          .filter((_, i) => i % 2 === 0)
          .map((a) => a.id);
        for (const k of [erzeugeKonfiguration(x, z), voll(x, z), voll(x, z, true), mitWaenden(x, z, jedeZweite)]) {
          const ergebnis = liesKonfiguration(schreibeKonfiguration(k));
          expect(ergebnis.status).toBe('ok');
          expect(ergebnis.konfig).toEqual(k);
          expect(Object.isFrozen(ergebnis.konfig)).toBe(true);
          expect(Object.isFrozen(ergebnis.konfig.waende)).toBe(true);
          anzahl += 1;
        }
      }
    }
    expect(anzahl).toBe(64);
  });

  it('test_a11_adresse_lesen: leer und „#“ → Status leer mit Startkonfiguration', () => {
    for (const text of ['', '#']) {
      const ergebnis = liesKonfiguration(text);
      expect(ergebnis.status).toBe('leer');
      expect(ergebnis.konfig).toEqual(START);
    }
  });

  it('test_a11_adresse_lesen: mit führendem „#“ und in beliebiger Reihenfolge', () => {
    const mitRaute = liesKonfiguration('#v=1&r=2x1&w=hinten-0,vorne-1&d=0');
    expect(mitRaute.status).toBe('ok');
    expect(mitRaute.konfig).toEqual({ rasterX: 2, rasterZ: 1, waende: ['hinten-0', 'vorne-1'], dach: false });
    const umgestellt = liesKonfiguration('d=0&w=vorne-1,hinten-0&r=2x1&v=1');
    expect(umgestellt.status).toBe('ok');
    expect(umgestellt.konfig.waende).toEqual(['hinten-0', 'vorne-1']);
    const mitDach = liesKonfiguration('#v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=1');
    expect(mitDach.status).toBe('ok');
    expect(mitDach.konfig).toEqual({ rasterX: 1, rasterZ: 1, waende: ['hinten-0', 'rechts-0', 'vorne-0', 'links-0'], dach: true });
    expect(Object.isFrozen(mitDach)).toBe(true);
  });

  it('test_a11_adresse_manipuliert: jeder Verstoß → ungueltig + Startkonfiguration, nichts wirft', () => {
    const faelle = [
      'v=2&r=2x1&w=&d=0',
      'v=1&r=5x1&w=&d=0',
      'v=1&r=1.5x1&w=&d=0',
      'v=1&r=02x1&w=&d=0',
      'v=1&r=0x1&w=&d=0',
      'v=1&r=2x1x1&w=&d=0',
      'v=1&r=&w=&d=0',
      'r=2x1&w=&d=0',
      'v=1&w=&d=0',
      'v=1&r=2x1&d=0',
      'v=1&r=2x1&w=',
      'v=1&v=1&r=2x1&w=&d=0',
      'v=1&r=2x1&w=&d=0&p=Kunde',
      'v=1&r=2x1&w=&d=0&p=kunde',
      'v=1&r=2x1&w=vorne-2&d=0',
      'v=1&r=2x1&w=vorne-0,vorne-0&d=0',
      'v=1&r=2x1&w=Vorne-0&d=0',
      'v=1&r=2x1&w=oben-0&d=0',
      'v=1&r=2x1&w=vorne-00&d=0',
      'v=1&r=2x1&w=,&d=0',
      'v=1&r=2x1&w=vorne-0,&d=0',
      'v=1&r=2x1&w=&d=0&',
      '&v=1&r=2x1&w=&d=0',
      'v=1&&r=2x1&w=&d=0',
      'v=1&r=2x1&w&d=0',
      'v=1=1&r=2x1&w=&d=0',
      'v=1&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1&d=1',
      'v=1&r=2x1&w=&d=1',
      'v=1&r=2x1&w=&d=2',
      'v=1&r=2x1&w=&d=',
      '<script>alert(1)</script>',
      '%3Cb%3E',
      'v=1&r=2x1&w=' + 'hinten-0,'.repeat(50) + '&d=0',
      'x'.repeat(10000),
      'constructor=1&v=1&r=2x1&w=&d=0',
      'v=1&r=2x1&w=&d=0&constructor=',
      'v=1&r=2x1&w=&d=0&toString=1',
      '__proto__=1&v=1&r=2x1&w=&d=0',
      'v=1&r=2x1&w=&d=0&x=1',
      'v=1 &r=2x1&w=&d=0',
      'v=1&r=2×1&w=&d=0',
      'v=1&r=2x1&w=vorne-0%2Cvorne-1&d=0',
      '##v=1&r=2x1&w=&d=0',
      'v',
      '=',
      '&',
    ];
    for (const text of faelle) erwarteUngueltig(text);
  });

  it('test_a11_adresse_robust: Nicht-Text → ungueltig, wirft nicht; riesige Eingabe schnell abgewiesen', () => {
    for (const eingabe of [undefined, null, 42, new String('v=1&r=2x1&w=&d=0'), {}, ['v=1&r=2x1&w=&d=0']]) {
      erwarteUngueltig(eingabe);
    }
    const riesig = '#' + 'v'.repeat(2_000_000);
    const beginn = performance.now();
    const ergebnis = liesKonfiguration(riesig);
    const dauer_ms = performance.now() - beginn;
    expect(ergebnis.status).toBe('ungueltig');
    expect(ergebnis.konfig).toEqual(START);
    expect(dauer_ms).toBeLessThan(50);
  });
});
