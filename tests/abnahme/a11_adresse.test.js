// Verdeckte Abnahmetests (Tester) – A11 Konfiguration in der Adresszeile merken (AE-16, ARCHITEKTUR §6 adresse.js).
// Ungültige oder manipulierte Daten → Startkonfiguration statt Fehler; liesKonfiguration wirft nie.
// Zielort nach dem Aufdecken: tests/abnahme/a11_adresse.test.js
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, startKonfiguration, schalteWand, setzeAlleWaende, setzeDach,
} from '../../src/logik/konfiguration.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';

function zufall(startwert) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEITEN = ['hinten', 'rechts', 'vorne', 'links'];
function erwarteteIds(x, z) {
  const ids = [];
  for (const s of SEITEN) {
    const n = s === 'hinten' || s === 'vorne' ? x : z;
    for (let i = 0; i < n; i++) ids.push(`${s}-${i}`);
  }
  return ids;
}
function mitWaenden(x, z, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(x, z));
}
const START = { rasterX: 2, rasterZ: 1, waende: [], dach: false };

function erwarteStart(ergebnis, text) {
  expect(ergebnis.status, `Status für ${JSON.stringify(text)}`).toBe('ungueltig');
  expect(ergebnis.konfig.rasterX, String(text)).toBe(START.rasterX);
  expect(ergebnis.konfig.rasterZ, String(text)).toBe(START.rasterZ);
  expect([...ergebnis.konfig.waende], String(text)).toEqual([]);
  expect(ergebnis.konfig.dach, String(text)).toBe(false);
  expect(Object.isFrozen(ergebnis.konfig)).toBe(true);
}

describe('A11 Schreiben', () => {
  it('test_a11_schreiben_3x2_kanonische_reihenfolge_unabhaengig_von_klickfolge', () => {
    const k = mitWaenden(3, 2, ['links-1', 'rechts-0', 'hinten-2']);
    expect(schreibeKonfiguration(k)).toBe('v=1&r=3x2&w=hinten-2,rechts-0,links-1&d=0');
  });

  it('test_a11_schreiben_1x1_voll_mit_dach_und_4x1_leer', () => {
    const voll = setzeDach(setzeAlleWaende(erzeugeKonfiguration(1, 1)), true);
    expect(schreibeKonfiguration(voll)).toBe('v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=1');
    expect(schreibeKonfiguration(erzeugeKonfiguration(4, 1))).toBe('v=1&r=4x1&w=&d=0');
  });
});

describe('A11 Lesen gültiger Adressen', () => {
  it('test_a11_lesen_mit_raute_3x2', () => {
    const r = liesKonfiguration('#v=1&r=3x2&w=hinten-2,rechts-0,links-1&d=0');
    expect(r.status).toBe('ok');
    expect(r.konfig).toEqual(mitWaenden(3, 2, ['hinten-2', 'rechts-0', 'links-1']));
    expect(Object.isFrozen(r.konfig)).toBe(true);
  });

  it('test_a11_lesen_schluessel_in_beliebiger_reihenfolge_ids_werden_kanonisch', () => {
    const r = liesKonfiguration('w=links-1,hinten-2&d=0&v=1&r=3x2');
    expect(r.status).toBe('ok');
    expect(r.konfig.waende).toEqual(['hinten-2', 'links-1']);
  });

  it('test_a11_lesen_mit_dach_1x1', () => {
    const r = liesKonfiguration('#v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=1');
    expect(r.status).toBe('ok');
    expect(r.konfig.dach).toBe(true);
    expect(r.konfig.rasterX).toBe(1);
  });

  it('test_a11_leere_adresse_ist_leer_nicht_ungueltig', () => {
    for (const t of ['', '#']) {
      const r = liesKonfiguration(t);
      expect(r.status).toBe('leer');
      expect(r.konfig).toEqual(startKonfiguration());
    }
  });
});

describe('A11 manipulierte Adressen → Startkonfiguration, nie ein Fehler', () => {
  const MANIPULIERT = [
    'V=1&r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0 ',
    ' v=1&r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0#',
    '##v=1&r=2x1&w=&d=0',
    'v=1&r=2x2x1&w=&d=0',
    'v=1&r=0x1&w=&d=0',
    'v=1&r=3x0&w=&d=0',
    'v=1&r=x1&w=&d=0',
    'v=1&r=2x&w=&d=0',
    'v=1&r=&w=&d=0',
    'v=01&r=2x1&w=&d=0',
    'v=0&r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=',
    'v=1&r=2x1&w=&d=00',
    'v=1&r=2x1&w=&d=0&d=0',
    'v=1&r=2x1&w=&w=&d=0',
    '&v=1&r=2x1&w=&d=0',
    'v=1&&r=2x1&w=&d=0',
    'v=1&r=2x1&w&d=0',
    'v=1&r=2x1&w==&d=0',
    'v=1=1&r=2x1&w=&d=0',
    'v=1&r=2x1&d=0',
    'v=1&r=2x1&w=',
    'r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0&x=1',
    'v=1&r=3x2&w=links-2&d=0',
    'v=1&r=3x2&w=hinten-3&d=0',
    'v=1&r=3x2&w=hinten-00&d=0',
    'v=1&r=3x2&w=hinten--1&d=0',
    'v=1&r=3x2&w=hinten-0,,rechts-0&d=0',
    'v=1&r=3x2&w=hinten-0,&d=0',
    'v=1&r=3x2&w=,hinten-0&d=0',
    'v=1&r=3x2&w=rechts-1,hinten-0,rechts-1&d=0',
    'v=1&r=3x2&w=oben-0&d=0',
    'v=1&r=3x2&w=hinten0&d=0',
    'v=1&r=1x1&w=hinten-0,rechts-0,vorne-0&d=1',
    'v=1&r=2x1&w=&d=0&__proto__=',
    '__proto__=1&v=1&r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0&valueof=1',
    'hasownproperty=1&v=1&r=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0&prototype=x',
    'v=1&r=2x1&w=&d=0&',
    'v=1%26r=2x1&w=&d=0',
    'v=1&r=2x1&w=vorne-0&d=0\u0000',
    'v=1&r=２x1&w=&d=0',
    'v=1&r=2x1&w=vorne-٠&d=0',
    'v=1\nr=2x1&w=&d=0',
    'v=1&r=2x1&w=&d=0&p=heizhaus-nord',
    '#<img src=x onerror=alert(1)>',
    'javascript:alert(1)',
    '#' + 'v=1&r=2x1&w=&d=0' + '&'.repeat(384),
  ];

  it('test_a11_manipulierte_adresse_liefert_start_und_status_ungueltig', () => {
    for (const t of MANIPULIERT) {
      let r;
      expect(() => { r = liesKonfiguration(t); }, JSON.stringify(t)).not.toThrow();
      erwarteStart(r, t);
    }
  });

  it('test_a11_falscher_typ_liefert_start_ohne_umwandlung_in_text', () => {
    const boese = { toString() { throw new Error('darf nicht aufgerufen werden'); } };
    const faelle = [undefined, null, 0, 42, true, {}, [], ['v=1&r=2x1&w=&d=0'],
      new String('v=1&r=3x1&w=&d=0'), boese, Symbol('v=1'), () => 'v=1&r=2x1&w=&d=0'];
    for (const t of faelle) {
      let r;
      expect(() => { r = liesKonfiguration(t); }).not.toThrow();
      erwarteStart(r, typeof t);
    }
  });

  it('test_a11_ueberlange_adresse_wird_schnell_abgewiesen', () => {
    const lang1 = '#' + 'w=hinten-0,'.repeat(300000);
    const lang2 = 'a'.repeat(5_000_000);
    const t0 = performance.now();
    erwarteStart(liesKonfiguration(lang1), 'lang1');
    erwarteStart(liesKonfiguration(lang2), 'lang2');
    expect(performance.now() - t0).toBeLessThan(100);
  });
});

describe('A11 Eigenschaften', () => {
  it('test_a11_eigenschaft_rundreise_fuer_500_zufallskonfigurationen', () => {
    const rnd = zufall(42);
    const muster = /^v=1&r=[1-4]x[1-4]&w=([a-z]+-[0-3](,[a-z]+-[0-3])*)?&d=[01]$/;
    for (let n = 0; n < 500; n++) {
      const x = 1 + Math.floor(rnd() * 4);
      const z = 1 + Math.floor(rnd() * 4);
      const alle = erwarteteIds(x, z);
      const anteil = n % 5 === 0 ? 1 : n % 7 === 0 ? 0 : 0.5;
      let k = mitWaenden(x, z, alle.filter(() => rnd() < anteil));
      if (k.waende.length === alle.length && rnd() < 0.5) k = setzeDach(k, true);
      const text = schreibeKonfiguration(k);
      expect(text).toMatch(muster);
      expect(text.length).toBeLessThanOrEqual(400);
      for (const mitRaute of [text, '#' + text]) {
        const r = liesKonfiguration(mitRaute);
        expect(r.status).toBe('ok');
        expect(r.konfig).toEqual(k);
      }
    }
  });

  it('test_a11_eigenschaft_zufaellige_und_verstuemmelte_adressen_werfen_nie_3000_faelle', () => {
    const rnd = zufall(42);
    const zeichen = 'vrwdx0123456789=&,-abcdefghijklmnopqrstuvwxyz#_% ';
    const gueltig = [
      'v=1&r=3x2&w=hinten-2,rechts-0,links-1&d=0',
      'v=1&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=1',
      'v=1&r=4x4&w=&d=0',
    ];
    for (let n = 0; n < 3000; n++) {
      let t;
      if (n % 2 === 0) {
        const laenge = Math.floor(rnd() * 60);
        t = Array.from({ length: laenge }, () => zeichen[Math.floor(rnd() * zeichen.length)]).join('');
      } else {
        t = gueltig[n % 3];
        const pos = Math.floor(rnd() * t.length);
        const art = Math.floor(rnd() * 3);
        const c = zeichen[Math.floor(rnd() * zeichen.length)];
        t = art === 0 ? t.slice(0, pos) + t.slice(pos + 1)
          : art === 1 ? t.slice(0, pos) + c + t.slice(pos)
            : t.slice(0, pos) + c + t.slice(pos + 1);
      }
      let r;
      expect(() => { r = liesKonfiguration(t); }, JSON.stringify(t)).not.toThrow();
      expect(['leer', 'ok', 'ungueltig']).toContain(r.status);
      expect(Object.isFrozen(r.konfig)).toBe(true);
      if (r.status === 'ok') {
        // Ergebnis ist eine gültige Konfiguration und übersteht die Rundreise
        const k = r.konfig;
        const alle = erwarteteIds(k.rasterX, k.rasterZ);
        expect(k.waende.every((id) => alle.includes(id))).toBe(true);
        expect(new Set(k.waende).size).toBe(k.waende.length);
        if (k.dach) expect(k.waende.length).toBe(alle.length);
        expect(liesKonfiguration(schreibeKonfiguration(k)).konfig).toEqual(k);
      } else {
        expect(r.konfig).toEqual(startKonfiguration());
      }
    }
  });
});
