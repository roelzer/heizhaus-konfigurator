import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  kantenAbschnitte,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
  setzeLagen,
  fuegeGeraetEin,
  fuegeGeraetHinzu,
  geraeteListe,
  wandLagen,
} from '../../src/logik/konfiguration.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';
import { modelle, eintrag } from '../../src/katalog/katalog.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const START = erzeugeKonfiguration(2, 1);
const KOPF = 'v=2&r=2x1&w=&d=0&l=1&';

function erwarteUngueltig(text) {
  let ergebnis;
  expect(() => { ergebnis = liesKonfiguration(text); }, String(text).slice(0, 70)).not.toThrow();
  expect(ergebnis.status, String(text).slice(0, 70)).toBe('ungueltig');
  expect(ergebnis.konfig).toEqual(START);
}

function mitGeraeten(konfig, geraete) {
  let k = konfig;
  for (const [modell, x_dm, z_dm, drehung = 0, gespiegelt = false] of geraete) {
    const r = fuegeGeraetEin(k, { modell, x_dm, z_dm, drehung, gespiegelt }, geraeteListe(k).length);
    if (!r.ok) throw new Error(`Aufbau fehlgeschlagen: ${modell} ${r.grund}`);
    k = r.konfig;
  }
  return k;
}

describe('Adresszeile v=2 (src/logik/adresse.js)', () => {
  it('test_a11_v1_bleibt: 1 Lage ohne Geräte schreibt exakt den bisherigen v=1-Text', () => {
    const k = schalteWand(schalteWand(startKonfiguration(), 'vorne-1'), 'hinten-0');
    expect(schreibeKonfiguration(k)).toBe('v=1&r=2x1&w=hinten-0,vorne-1&d=0');
    expect(schreibeKonfiguration(setzeLagen(setzeLagen(k, 2), 1))).toBe('v=1&r=2x1&w=hinten-0,vorne-1&d=0');
  });

  it('test_a22_v2_schreiben: Lagen und Geräte, fünf Teile je Gerät (D1)', () => {
    expect(schreibeKonfiguration(setzeLagen(startKonfiguration(), 2))).toBe('v=2&r=2x1&w=&d=0&l=2&g=');
    expect(schreibeKonfiguration(mitGeraeten(startKonfiguration(), [['ak30', 0, 0]]))).toBe('v=2&r=2x1&w=&d=0&l=1&g=ak30.0.0.0.0');
    const zwei = mitGeraeten(setzeLagen(startKonfiguration(), 2), [['ak150', -25, 5, 0], ['at400', 20, -10, 90, true]]);
    expect(schreibeKonfiguration(zwei)).toBe('v=2&r=2x1&w=&d=0&l=2&g=ak150.-25.5.0.0,at400.20.-10.90.1');
  });

  it('test_a11_v2_lesen: Reihenfolge der Schlüssel egal, führendes # erlaubt, Ergebnis eingefroren', () => {
    const erwartet = mitGeraeten(setzeLagen(startKonfiguration(), 2), [['ak150', -25, 5, 0], ['at400', 20, -10, 90, true]]);
    const r = liesKonfiguration('#g=ak150.-25.5.0.0,at400.20.-10.90.1&l=2&d=0&w=&r=2x1&v=2');
    expect(r.status).toBe('ok');
    expect(r.konfig).toEqual(erwartet);
    expect(wandLagen(r.konfig)).toBe(2);
    expect(Object.isFrozen(r.konfig)).toBe(true);
  });

  // Übergang Auftrag 3: ausgemusterte Modelle (ra*, AE-41) entfallen beim Lesen und sind darum nicht dabei;
  // v=1/v=2 bleiben ≤ 400 Zeichen, eine v=3-Adresse (ab A3-T1) ≤ 2000 (AE-46).
  it('test_a11_v2_rundreise: 300 Zufallskonfigurationen, Adresse höchstens 400 Zeichen', () => {
    const zufall = erzeugeZufall(2026);
    const waehle = (n) => Math.floor(zufall() * n);
    const alle = modelle().filter((m) => !eintrag(m).ausgemustert);
    let mitGeraetenAnzahl = 0;
    for (let fall = 0; fall < 300; fall += 1) {
      let k = erzeugeKonfiguration(1 + waehle(4), 1 + waehle(4));
      const ids = kantenAbschnitte(k).map((a) => a.id);
      const alleWaende = waehle(3) === 0;
      k = alleWaende ? setzeAlleWaende(k) : ids.filter(() => zufall() < 0.5).reduce(schalteWand, k);
      if (alleWaende && waehle(2) === 0) k = setzeDach(k, true);
      k = setzeLagen(k, 1 + waehle(2));
      const wunsch = waehle(9);
      for (let i = 0; i < wunsch; i += 1) {
        const modell = alle[waehle(alle.length)];
        const r = waehle(2) === 0
          ? fuegeGeraetHinzu(k, modell)
          : fuegeGeraetEin(k, { modell, x_dm: waehle(81) - 40, z_dm: waehle(41) - 20, drehung: 90 * waehle(4), gespiegelt: waehle(2) === 1 }, geraeteListe(k).length);
        if (r.ok) k = r.konfig;
      }
      if (geraeteListe(k).length > 0) mitGeraetenAnzahl += 1;
      const text = schreibeKonfiguration(k);
      expect(text.length, text).toBeLessThanOrEqual(/^v=[12]&/.test(text) ? 400 : 2000);
      expect(liesKonfiguration(text), text).toEqual({ status: 'ok', konfig: k });
    }
    expect(mitGeraetenAnzahl).toBeGreaterThan(150);
  });

  it('test_a11_v2_manipuliert: jede Abweichung ist ungültig, nie eine Ausnahme', () => {
    const g = (teil) => `${KOPF}g=${teil}`;
    const faelle = [
      g('at40.0.0.0.0,at40.1.0.0.0'),
      g('at40.500.0.0.0'),
      g('xx.0.0.0.0'),
      g('at40.0.0.45.0'),
      g('at40.01.0.0.0'),
      g('at40.-0.0.0.0'),
      g('at40.0.-0.0.0'),
      g('at40.0.0.0.2'),
      g('ak30.0.0.0'),
      g('ak30.0.0.0.0.0'),
      g('ak30..0.0.0'),
      g('ak30.0.0.0.0,'),
      g(',ak30.0.0.0.0'),
      g('AK30.0.0.0.0'),
      g('constructor.0.0.0.0'),
      g('constructor.0.0.0.0,at40.0.0.0.0'),
      g('__proto__.0.0.0.0'),
      g('at40.10000.0.0.0'),
      g(Array.from({ length: 9 }, (_, i) => `at40.${i * 5}.0.0.0`).join(',')),
      g('a,'.repeat(8) + 'a'),
      g('at40.0.0.0.0,'.repeat(40)),
      `${KOPF}g=at40.0.0.0.0&g=at40.0.0.0.0`,
      'v=2&r=2x1&w=&d=0&l=3&g=',
      'v=2&r=2x1&w=&d=0&l=0&g=',
      'v=2&r=2x1&w=&d=0&g=',
      'v=2&r=2x1&w=&d=0&l=1',
      'v=1&r=2x1&w=&d=0&l=1&g=',
      'v=1&r=2x1&w=&d=0&g=at40.0.0.0.0',
      'v=3&r=2x1&w=&d=0&l=1&g=',
      'v=2&r=2x1&w=&d=1&l=1&g=',
      'v=2&r=2x1&w=&d=0&l=1&g=at40.0.0.0.0&x=1',
      'V=2&r=2x1&w=&d=0&l=1&g=',
    ];
    for (const text of faelle) erwarteUngueltig(text);
  });

  it('test_a11_v2_nicht_minimal: 1 Lage und keine Geräte ist gültig, geschrieben wird v=1', () => {
    const r = liesKonfiguration('v=2&r=2x1&w=&d=0&l=1&g=');
    expect(r.status).toBe('ok');
    expect(r.konfig).toEqual(erzeugeKonfiguration(2, 1));
    expect(schreibeKonfiguration(r.konfig)).toBe('v=1&r=2x1&w=&d=0');
    const mitWand = liesKonfiguration('v=2&r=1x1&w=hinten-0&d=0&l=1&g=');
    expect(mitWand.status).toBe('ok');
    expect(mitWand.konfig.waende).toEqual(['hinten-0']);
  });

  it('test_a11_v2_neun_geraete_zaehlen_vor_dem_zerlegen: genau 8 sind erlaubt', () => {
    const acht = Array.from({ length: 8 }, (_, i) => `at40.${-55 + i * 5}.0.0.0`).join(',');
    const r = liesKonfiguration(`${KOPF}g=${acht}`);
    expect(r.status).toBe('ok');
    expect(geraeteListe(r.konfig)).toHaveLength(8);
  });
});
