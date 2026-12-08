// Kamin-Abstand zur Innenseite links (−x) und vorne (+z) als Logik-Abfrage (AE-51, Bauplan A3-R).
// Erwartete Werte von Hand: Platte 2 × 1, Innenfläche x ±5,908 m, z ±2,879 m. ak30: Abgasrohr Ø 200 mm
// (r = 0,10 m), automatischer Kamin lokal x 1,62 m → bei Kessel x −3,0 m Welt x −1,38 m, z 0.
// links = −1,38 − 0,10 + 5,908 = 4,428 m; vorne = 2,879 − 0 − 0,10 = 2,779 m.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { kaminAbstand, rauchrohre } from '../../src/logik/rauchrohr.js';

const G = (modell, x_dm, z_dm, drehung = 0, gespiegelt = false) => ({ modell, x_dm, z_dm, drehung, gespiegelt });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
const kesselAllein = () => mitGeraeten(erzeugeKonfiguration(2, 1), G('ak30', -30, 0));
const nahe = (ist, soll) => {
  expect(Object.keys(ist).sort()).toEqual(['links_m', 'vorne_m']);
  expect(ist.links_m).toBeCloseTo(soll.links_m, 9);
  expect(ist.vorne_m).toBeCloseTo(soll.vorne_m, 9);
};

describe('kaminAbstand (AE-51)', () => {
  it('test_a26r_kamin_abstand: automatischer Kamin, lichter Abstand der Außenkante zur Innenseite', () => {
    const k = kesselAllein();
    nahe(kaminAbstand(k, 0), { links_m: 4.428, vorne_m: 2.779 });
    // Dieselbe Rechnung aus der Führung (Bauplan): x − r + 5,908 bzw. 2,879 − z − r.
    const [f] = rauchrohre(k);
    nahe(kaminAbstand(k, 0), {
      links_m: f.kamin.x_m - f.durchmesser_mm / 2000 + 5.908,
      vorne_m: 2.879 - f.kamin.z_m - f.durchmesser_mm / 2000,
    });
    expect(Object.isFrozen(kaminAbstand(k, 0))).toBe(true);
  });

  it('Kamin 1 dm weiter in x → links + 0,10 m, vorne gleich; lz verschiebt nur vorne', () => {
    // lx 16 → Welt x −1,4 → links 4,408; lx 17 → 4,508. lz 10 → z 1,0 → vorne 2,879 − 1,0 − 0,1 = 1,779.
    nahe(kaminAbstand(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: 16, lz_dm: 0 } }), 0), { links_m: 4.408, vorne_m: 2.779 });
    nahe(kaminAbstand(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: 17, lz_dm: 0 } }), 0), { links_m: 4.508, vorne_m: 2.779 });
    nahe(kaminAbstand(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: 17, lz_dm: 10 } }), 0), { links_m: 4.508, vorne_m: 1.779 });
  });

  it('gespiegelter Kessel: lz zeigt nach −z, der Abstand nach vorne wächst', () => {
    // gespiegelt, lz 10 → Welt z −1,0 → vorne 2,879 + 1,0 − 0,1 = 3,779.
    const k = setzeRauchrohr(mitGeraeten(erzeugeKonfiguration(2, 1), G('ak30', -30, 0, 0, true)), 0, { kamin: { lx_dm: 17, lz_dm: 10 } });
    nahe(kaminAbstand(k, 0), { links_m: 4.508, vorne_m: 3.779 });
  });

  it('Randfall: Kamin außerhalb der Innenfläche → großer bzw. negativer Abstand, keine Sperre', () => {
    // lx 999 → x −3,0 + 99,9 = 96,9 → links 96,9 − 0,1 + 5,908 = 102,708; lx −999 → −102,9 − 0,1 + 5,908 = −97,092.
    nahe(kaminAbstand(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: 999, lz_dm: 0 } }), 0), { links_m: 102.708, vorne_m: 2.779 });
    nahe(kaminAbstand(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: -999, lz_dm: 40 } }), 0), { links_m: -97.092, vorne_m: -1.221 });
  });

  it('mit Multizyklon: Kamin auf dem Zyklon', () => {
    // ak150 Ø 300 (r 0,15), mc202 bei x 2,0: links 2,0 − 0,15 + 5,908 = 7,758; vorne 2,879 − 0,15 = 2,729.
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), G('ak150', -30, 0), G('mc202', 20, 0));
    nahe(kaminAbstand(k, 0), { links_m: 7.758, vorne_m: 2.729 });
  });

  it('Gerät ohne Rauchrohr oder unbekannte Nummer → RangeError', () => {
    const k = mitGeraeten(kesselAllein(), G('at240', -14, 0));
    expect(() => kaminAbstand(k, 1)).toThrow(RangeError);
    expect(() => kaminAbstand(k, 1)).toThrow(/Gerät 1 hat kein Rauchrohr/);
    expect(() => kaminAbstand(k, 5)).toThrow(RangeError);
    expect(() => kaminAbstand(k, -1)).toThrow(RangeError);
    expect(() => kaminAbstand(k, '0')).toThrow(RangeError);
    expect(() => kaminAbstand(k, null)).toThrow(RangeError);
    expect(() => kaminAbstand(erzeugeKonfiguration(2, 1), 0)).toThrow(RangeError);
  });
});
