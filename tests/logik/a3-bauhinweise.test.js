// Bauhinweise P8–P16 (A27, F12–F14; docs/ARCHITEKTUR.md §6.3, AE-45).
// Erwartete Werte von Hand: Luftquerschnitt = max(150, 150 + 2 · (kW − 50)) cm² (F13, MFeuV § 3 Abs. 3).
// Freier Querschnitt einer Öffnung = Breite × Höhe: 30 × 30 cm = 900 cm², 50 × 50 cm = 2500 cm².
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeLagen, fuegeGeraetEin, fuegeGeraetHinzu, geraeteListe,
  fuegeInnenwandHinzu, fuegeOeffnungHinzu, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { luftQuerschnitt_cm2, bauhinweise } from '../../src/logik/bauhinweise.js';
import { pruefhinweise } from '../../src/logik/aufstellung.js';

const G = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung, gespiegelt: false });
const O = (modell, wand, pos_dm) => ({ modell, wand, pos_dm });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
function mitOeffnungen(konfig, ...oeffnungen) {
  return oeffnungen.reduce((k, o) => ok(fuegeOeffnungHinzu(k, o)), konfig);
}
const haus = () => setzeAlleWaende(erzeugeKonfiguration(2, 1));
const nur = (liste, nr) => liste.filter((h) => h.nr === nr);
// P18 im Haus 2 × 1 (Pultdach, First = hintere Dachkante bei z = −3,029 − 0,15 = −3,179), Kamin bei z = 0:
// Traufe 3,329 m entfernt, also näher am First; Mündung nur 0,40 m darüber. Ab 5,053930 + 3,179 = 8,232930 m.
const P18_MITTE = {
  nr: 'P18', kessel: 0, abstandFirst_m: expect.closeTo(3.179, 9), abstandUnter_m: expect.closeTo(0.4, 9),
  muendungAb_m: expect.closeTo(8.232930, 6),
};

describe('Luftquerschnitt (F13)', () => {
  it('test_f13_luft: Formel mit Untergrenze 150 cm²', () => {
    expect(luftQuerschnitt_cm2(30)).toBe(150);
    expect(luftQuerschnitt_cm2(50)).toBe(150);
    expect(luftQuerschnitt_cm2(60)).toBe(170);
    expect(luftQuerschnitt_cm2(150)).toBe(350);
    expect(luftQuerschnitt_cm2(200)).toBe(450);
    expect(luftQuerschnitt_cm2(910)).toBe(1870);
    expect(luftQuerschnitt_cm2(1820)).toBe(3690);
  });

  it('ungültige Leistung wird abgelehnt', () => {
    for (const falsch of [NaN, Infinity, -1, '150', null, undefined]) {
      expect(() => luftQuerschnitt_cm2(falsch), String(falsch)).toThrow(RangeError);
    }
  });
});

describe('Zu- und Abluft (P10, P11)', () => {
  it('ohne Kessel keine Luft-Hinweise, ohne alles keine Hinweise', () => {
    expect(bauhinweise(haus())).toEqual([]);
    expect(bauhinweise(mitGeraeten(haus(), G('at240', 0, 0)))).toEqual([]);
  });

  it('ak150 ohne Öffnung → P10 beide; mit Zuluft → P10 abluft; mit Zu- und Abluft → keine Luft-Hinweise', () => {
    const k = mitGeraeten(haus(), G('ak150', -30, 0));
    expect(bauhinweise(k)).toEqual([P18_MITTE, { nr: 'P10', art: 'beide', noetig_cm2: 350, leistung_kw: 150 }]);
    const zu = mitOeffnungen(k, O('zl3030', 'vorne-0', 30));
    expect(bauhinweise(zu)).toEqual([P18_MITTE, { nr: 'P10', art: 'abluft', noetig_cm2: 350, leistung_kw: 150 }]);
    const ab = mitOeffnungen(k, O('al3030', 'vorne-0', 30));
    expect(bauhinweise(ab)).toEqual([P18_MITTE, { nr: 'P10', art: 'zuluft', noetig_cm2: 350, leistung_kw: 150 }]);
    expect(bauhinweise(mitOeffnungen(zu, O('al3030', 'vorne-1', 30)))).toEqual([P18_MITTE]);
  });

  it('Lüftung in einer Innenwand zählt nicht (nur Öffnungen ins Freie)', () => {
    let k = mitGeraeten(haus(), G('ak150', -30, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }));
    k = mitOeffnungen(k, O('zl3030', 'innen-0', 10), O('al3030', 'innen-0', 30));
    expect(bauhinweise(k)).toEqual([P18_MITTE, { nr: 'P10', art: 'beide', noetig_cm2: 350, leistung_kw: 150 }]);
  });

  it('zwei ak1000 (1820 kW → 3690 cm²) mit 50 × 50 cm Zu- und Abluft → P11 zuluft, dann P11 abluft', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(4, 2));
    k = ok(fuegeGeraetHinzu(k, 'ak1000'));
    k = ok(fuegeGeraetHinzu(k, 'ak1000'));
    k = mitOeffnungen(k, O('zl5050', 'vorne-0', 30), O('al5050', 'vorne-1', 30));
    expect(nur(bauhinweise(k), 'P10')).toEqual([]);
    expect(nur(bauhinweise(k), 'P11')).toEqual([
      { nr: 'P11', art: 'zuluft', ist_cm2: 2500, noetig_cm2: 3690, leistung_kw: 1820 },
      { nr: 'P11', art: 'abluft', ist_cm2: 2500, noetig_cm2: 3690, leistung_kw: 1820 },
    ]);
    // Zwei Zuluft-Öffnungen zusammen (5000 cm²) reichen.
    const zwei = mitOeffnungen(k, O('zl5050', 'vorne-2', 30));
    expect(nur(bauhinweise(zwei), 'P11')).toEqual([
      { nr: 'P11', art: 'abluft', ist_cm2: 2500, noetig_cm2: 3690, leistung_kw: 1820 },
    ]);
  });

  it('genau ausreichend ist kein Hinweis (Grenze ≥)', () => {
    // ak30 (30 kW) braucht 150 cm²; 900 cm² reichen. Grenze selbst: 900 cm² bei 425 kW wäre genau 900.
    const k = mitOeffnungen(mitGeraeten(haus(), G('ak30', -30, 0)), O('zl3030', 'vorne-0', 30), O('al3030', 'vorne-1', 30));
    expect(nur(bauhinweise(k), 'P11')).toEqual([]);
    expect(luftQuerschnitt_cm2(425)).toBe(900);
  });
});

describe('Rauchrohr-Hinweise je Kessel (P8, P9, P16)', () => {
  it('P9 bei ak300 (über 200 kW), nicht bei ak200', () => {
    const gross = mitGeraeten(setzeAlleWaende(erzeugeKonfiguration(3, 1)), G('ak300', -40, 0));
    expect(nur(bauhinweise(gross), 'P9')).toEqual([{ nr: 'P9', kessel: 0 }]);
    const grenze = mitGeraeten(setzeAlleWaende(erzeugeKonfiguration(3, 1)), G('ak200', -40, 0));
    expect(nur(bauhinweise(grenze), 'P9')).toEqual([]);
  });

  it('test_a26_kein_rohr: P16 ohne Rohr', () => {
    const k = setzeRauchrohr(mitGeraeten(haus(), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 0, lz_dm: 20 } });
    expect(nur(bauhinweise(k), 'P16')).toEqual([{ nr: 'P16', kessel: 0 }]);
  });

  it('test_a26_stoss: P8 mit dem gestoßenen Gerät', () => {
    const k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0), G('pu5000', 0, 0));
    expect(nur(bauhinweise(k), 'P8')).toEqual([{ nr: 'P8', kessel: 0, mit: 'geraet', index: 2 }]);
  });

  it('Reihenfolge je Kessel: P8, P9, P16, P18; danach Luft', () => {
    // ak300 bei x −3,0; eigener Kamin seitlich (lokal 0 / 2,5 m) → kein Rohr; Tonne unter dem Kamin → Stoß.
    let k = mitGeraeten(haus(), G('ak300', -30, 0), G('at240', -30, 22));
    k = setzeRauchrohr(k, 0, { kamin: { lx_dm: 0, lz_dm: 25 } });
    expect(bauhinweise(k)).toEqual([
      { nr: 'P8', kessel: 0, mit: 'geraet', index: 1 },
      { nr: 'P9', kessel: 0 },
      { nr: 'P16', kessel: 0 },
      // Kamin bei z = 2,5: 5,679 m vom First, die Traufe (0,829 m) ist näher.
      { nr: 'P18', kessel: 0, abstandFirst_m: expect.closeTo(5.679, 9), abstandUnter_m: expect.closeTo(0.4, 9), muendungAb_m: null },
      { nr: 'P10', art: 'beide', noetig_cm2: 650, leistung_kw: 300 },
    ]);
  });
});

describe('Öffnungs-Hinweise (P14, P15)', () => {
  it('P14 bei Tür in der Innenwand, P15 bei Tor höher als die lichte Höhe; Reihenfolge nach Öffnung', () => {
    let k = mitGeraeten(haus(), G('ak150', -30, 0), G('mc202', 20, 0), G('pu5000', 0, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 40, z1_dm: -20, x2_dm: 40, z2_dm: 20 }));
    k = mitOeffnungen(k, O('tu1021', 'innen-0', 20), O('rt3530', 'hinten-0', 30), O('rt3522', 'hinten-1', 30));
    expect(bauhinweise(k)).toEqual([
      { nr: 'P8', kessel: 0, mit: 'geraet', index: 2 },
      P18_MITTE,
      { nr: 'P10', art: 'beide', noetig_cm2: 350, leistung_kw: 150 },
      { nr: 'P14', oeffnung: 0 },
      { nr: 'P15', oeffnung: 1, hoehe_m: 3.0, lichteHoehe_m: 2.3 },
    ]);
  });

  it('P15 entfällt bei 2 Lagen; Tor in Innenwand ist P14, Lüftung in Innenwand nicht', () => {
    let k = setzeLagen(haus(), 2);
    k = mitOeffnungen(k, O('rt3530', 'hinten-0', 30));
    expect(bauhinweise(k)).toEqual([]);
    let innen = ok(fuegeInnenwandHinzu(haus(), { x1_dm: 0, z1_dm: -25, x2_dm: 0, z2_dm: 25 }));
    innen = mitOeffnungen(innen, O('zl3030', 'innen-0', 5), O('st3022', 'innen-0', 30));
    expect(bauhinweise(innen)).toEqual([{ nr: 'P14', oeffnung: 1 }]);
  });

  it('pruefhinweise bleibt bei P1–P6', () => {
    const k = mitGeraeten(haus(), G('ak150', -30, 0));
    expect(pruefhinweise(k).every((h) => ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].includes(h.nr))).toBe(true);
  });
});
