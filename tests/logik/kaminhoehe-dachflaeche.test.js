// Kaminhöhe (F12 mit Dach nach F6) und Dachfläche der Stückliste über alle Raster 1–4 × 1–4 und beide Wandlagen.
// Handformeln, unabhängig von src/:
// - Mündung = (Lagen · 2,591 − 0,30 · tan 5° + 0,12 / cos 5°) + Strecke Tropfkante → gebauter First · tan 20° + 0,40.
//   Strecke: Pult (kürzere Seite 1 Modul) Tiefe + 0,30 + 0,15; Satteldach halbe Tiefe + 0,30.
// - Dachfläche = (längere Seite + 2 · 0,15) · (kürzere Seite + 0,45 bzw. 0,60) / cos 5°.
// Von Hand gerechnet: tan 5° = 0,0874886635; 0,12 / cos 5° = 0,1204583790; tan 20° = 0,3639702343.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen } from '../../src/logik/konfiguration.js';
import { kaminMuendung_m } from '../../src/logik/rauchrohr.js';
import { berechneStueckliste } from '../../src/logik/stueckliste.js';

const grad = (g) => (g * Math.PI) / 180;
const RASTER = [1, 2, 3, 4].flatMap((x) => [1, 2, 3, 4].map((z) => [x, z]));
const FAELLE = RASTER.flatMap(([x, z]) => [1, 2].map((lagen) => [x, z, lagen]));

const haus = (x, z, lagen) => setzeLagen(erzeugeKonfiguration(x, z), lagen);
const mitDach = (k) => setzeDach(setzeAlleWaende(k), true);

function sollMuendung(x, z, lagen) {
  const module = Math.min(x, z);
  const tiefe = module * 6.058;
  const tropfkante = lagen * 2.591 - 0.3 * Math.tan(grad(5)) + 0.12 / Math.cos(grad(5));
  const strecke = module === 1 ? tiefe + 0.3 + 0.15 : tiefe / 2 + 0.3;
  return tropfkante + strecke * Math.tan(grad(20)) + 0.4;
}

/** Höchster Punkt der Dachoberseite: Pult am hohen Überstand (0,15 über die Wand hinaus), Satteldach am First. */
function hoechsterDachpunkt(x, z, lagen) {
  const module = Math.min(x, z);
  const tiefe = module * 6.058;
  const anstieg = module === 1 ? tiefe + 0.15 : tiefe / 2;
  return lagen * 2.591 + anstieg * Math.tan(grad(5)) + 0.12 / Math.cos(grad(5));
}

function sollDachflaeche(x, z) {
  const laengs = Math.max(x, z) * 6.058 + 0.3;
  const quer = Math.min(x, z) * 6.058 + (Math.min(x, z) === 1 ? 0.45 : 0.6);
  return (laengs * quer) / Math.cos(grad(5));
}

describe('Kamin-Mündung über alle Raster und Lagen (F12)', () => {
  it('test_f12_handwerte: Pult 2 × 1 und Sattel 4 × 4', () => {
    expect(kaminMuendung_m(haus(2, 1, 1))).toBeCloseTo(5.453930, 6);
    expect(kaminMuendung_m(haus(2, 1, 2))).toBeCloseTo(8.044930, 6);
    expect(kaminMuendung_m(haus(4, 4, 1))).toBeCloseTo(7.604266, 6);
  });

  it.each(FAELLE)('test_f12_muendung_%i_x_%i_lagen_%i: Handformel, mit und ohne Dach, Raster vertauscht', (x, z, lagen) => {
    const soll = sollMuendung(x, z, lagen);
    expect(kaminMuendung_m(haus(x, z, lagen))).toBeCloseTo(soll, 9);
    expect(kaminMuendung_m(mitDach(haus(x, z, lagen)))).toBeCloseTo(soll, 9);
    expect(kaminMuendung_m(haus(z, x, lagen))).toBeCloseTo(soll, 9);
  });

  it.each(FAELLE)('test_f12_ueber_dach_%i_x_%i_lagen_%i: mindestens 0,40 m über dem höchsten Dachpunkt', (x, z, lagen) => {
    expect(kaminMuendung_m(haus(x, z, lagen)) - hoechsterDachpunkt(x, z, lagen)).toBeGreaterThanOrEqual(0.4);
  });
});

describe('Dachfläche der Stückliste über alle Raster und Lagen (F6)', () => {
  it.each(FAELLE)('test_f6_dachflaeche_%i_x_%i_lagen_%i: Handformel, größer als Grundfläche, Raster vertauscht', (x, z, lagen) => {
    const s = berechneStueckliste(mitDach(haus(x, z, lagen)));
    expect(s.dachflaeche_m2).toBeCloseTo(sollDachflaeche(x, z), 9);
    expect(s.dachflaeche_m2).toBeGreaterThan(x * 6.058 * z * 6.058);
    expect(berechneStueckliste(mitDach(haus(z, x, lagen))).dachflaeche_m2).toBeCloseTo(s.dachflaeche_m2, 9);
  });
});
