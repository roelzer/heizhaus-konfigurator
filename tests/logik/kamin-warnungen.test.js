// Bauhinweise P17 (Kessel über 400 kW) und P18 (Kamin nicht firstnah, 1. BImSchV § 19).
// Regel P18: firstnah nur, wenn der Kamin waagerecht näher am First als an der Traufe steht UND die Mündung senkrecht
// weiter über dem fiktiven First liegt als der Kamin waagerecht von ihm entfernt ist. Genau gleich gilt nicht.
// Von Hand: tan 20° = 0,3639702343; Oberkante an der Tropfkante 2,685212 m (1 Lage).
// - Pultdach (1 Modul quer): First = hohe Dachkante bei −3,029 − 0,15 = −3,179; Strecke 6,508 → First 5,053930 m.
// - Satteldach (2 Module quer): First in der Mitte (0); Strecke 6,058 + 0,3 = 6,358 → First 4,999335 m.
// Der Kamin mündet 0,40 m über dem fiktiven First (5,453930 bzw. 5,399335 m).
// Wortlaute nach Vorgabe des Auftrags; nötige Höhe auf Zentimeter aufgerundet.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeLagen, fuegeGeraetEin, fuegeGeraetHinzu, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { kaminZumFirst, rauchrohre } from '../../src/logik/rauchrohr.js';
import { bauhinweise } from '../../src/logik/bauhinweise.js';
import { bauhinweisTexte } from '../../src/oberflaeche/ausbau-texte.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const S = '\u202f';
const TAN20 = Math.tan((20 * Math.PI) / 180);
const TRAUFE_M = 2.591 - 0.3 * Math.tan((5 * Math.PI) / 180) + 0.12 / Math.cos((5 * Math.PI) / 180);
// Ungerundet aus den Handformeln, sonst entschiede die 7. Nachkommastelle den Grenzfall 0,40 m.
const dach = (strecke_m) => ({ first_m: TRAUFE_M + strecke_m * TAN20, mund_m: TRAUFE_M + strecke_m * TAN20 + 0.4 });
const PULT = dach(6.508); // 5,053930 m
const SATTEL = dach(6.358); // 4,999335 m

const G = (modell, x_dm, z_dm) => ({ modell, x_dm, z_dm, drehung: 0, gespiegelt: false });
function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
const haus = (x, z) => setzeAlleWaende(erzeugeKonfiguration(x, z));
const mitGeraeten = (konfig, ...g) => g.reduce((k, x) => ok(fuegeGeraetEin(k, x, geraeteListe(k).length)), konfig);
const nur = (konfig, nr) => bauhinweise(konfig).filter((h) => h.nr === nr);
const texte = (konfig, nr) => bauhinweisTexte(konfig).filter((h) => h.nr === nr);
/** Kessel ak150 bei (−3,0 | 0), Kamin auf dem Multizyklon bei x 2,0 und z_dm. */
const mitZyklon = (x, z, z_dm) => mitGeraeten(haus(x, z), G('ak150', -30, 0), G('mc202', 20, z_dm));

describe('Kesselleistung: P9 bis 400 kW, darüber P17', () => {
  const faelle = [
    ['ak200', []], ['ak300', ['P9']], ['ak400', ['P9']], ['ak500', ['P17']], ['ak600', ['P17']], ['ak1000', ['P19']],
  ];
  it.each(faelle)('test_f12_leistung: %s', (modell, soll) => {
    const k = ok(fuegeGeraetHinzu(haus(4, 2), modell));
    const ist = bauhinweise(k).filter((h) => h.nr === 'P9' || h.nr === 'P17' || h.nr === 'P19');
    expect(ist).toEqual(soll.map((nr) => ({ nr, kessel: 0 })));
  });

  it('Text P17: Hinweis mit Kesselname', () => {
    expect(texte(ok(fuegeGeraetHinzu(haus(4, 2), 'ak500')), 'P17')).toEqual([{
      nr: 'P17',
      art: 'hinweis',
      text: 'Kamin Heizkessel 500 kW: Über 400 kW mit 1,0 m statt 0,4 m über dem fiktiven First gerechnet (VDI 3781 Blatt 4). Nachbargebäude, Hang oder Fenster können mehr verlangen, vom Schornsteinfeger prüfen lassen.',
    }]);
  });

  it('zwei Kessel: je Kessel erst P9 bzw. P17, dann der eigene P18', () => {
    let k = ok(fuegeGeraetHinzu(haus(4, 2), 'ak400'));
    k = ok(fuegeGeraetHinzu(k, 'ak500'));
    const ist = bauhinweise(k).filter((h) => ['P9', 'P17', 'P18'].includes(h.nr)).map((h) => [h.kessel, h.nr]);
    expect(ist).toEqual([[0, 'P9'], [0, 'P18'], [1, 'P17'], [1, 'P18']]);
  });
});

// Kamin-Orte direkt an die Regel: q = Lage auf der Fallachse, die andere Koordinate ist beliebig.
const DACH = [
  { name: 'Pult, Gefälle nach vorne (2 × 1)', raster: [2, 1], achse: 'z', firstLage: -3.179, ...PULT },
  { name: 'Pult, Gefälle nach rechts (1 × 2)', raster: [1, 2], achse: 'x', firstLage: -3.179, ...PULT },
  { name: 'Sattel, Gefälle vorne/hinten (2 × 2)', raster: [2, 2], achse: 'z', firstLage: 0, ...SATTEL },
  { name: 'Sattel, Gefälle links/rechts (2 × 3)', raster: [2, 3], achse: 'x', firstLage: 0, ...SATTEL },
];
const ort = (d, q, muendung_m = d.mund_m) => (d.achse === 'z' ? { x_m: 1.7, z_m: q, muendung_m } : { x_m: q, z_m: 1.7, muendung_m });

describe.each(DACH)('Firstnähe: $name', (d) => {
  const [rx, rz] = d.raster;
  const bei = (q, muendung_m) => kaminZumFirst(haus(rx, rz), ort(d, q, muendung_m));

  it.each([[0.3, true], [0.4, false], [0.5, false]])('test_f12_neben_dem_first: %s m → firstnah %s', (a, firstnah) => {
    const ist = bei(d.firstLage + a);
    expect(ist.abstandFirst_m).toBeCloseTo(a, 9);
    expect(ist.abstandUnter_m).toBeCloseTo(0.4, 5);
    expect(ist.firstnah).toBe(firstnah);
    expect(ist.muendungAb_m).toBeCloseTo(d.first_m + a, 5);
  });

  it('die Mündung entscheidet: 1 m neben dem First reicht erst mehr als 1 m darüber', () => {
    const first_m = bei(d.firstLage).muendungAb_m;
    expect(first_m).toBeCloseTo(d.first_m, 5);
    expect(bei(d.firstLage + 1, first_m + 0.99).firstnah).toBe(false);
    expect(bei(d.firstLage + 1, first_m + 1).firstnah).toBe(false);
    expect(bei(d.firstLage + 1, first_m + 1.01).firstnah).toBe(true);
    expect(bei(d.firstLage + 1, first_m + 1.01).abstandUnter_m).toBeCloseTo(1.01, 9);
  });
});

describe('Traufe näher oder gleich weit: nie firstnah, keine Höhe', () => {
  // Pult: Traufe (Tropfkante) bei 3,329, Mitte zwischen First und Traufe bei 0,075.
  // Sattel: Tropfkanten bei ±6,358, Mitte bei ±3,179.
  const faelle = [
    [DACH[0], 0.075, 3.254], [DACH[0], 2.0, 5.179], [DACH[1], 2.0, 5.179],
    [DACH[2], 3.179, 3.179], [DACH[2], -3.179, 3.179], [DACH[2], 5.0, 5.0], [DACH[3], -5.0, 5.0],
  ];
  it.each(faelle)('test_f12_traufe: $name, Lage %s', (d, q, abstand) => {
    const ist = kaminZumFirst(haus(...d.raster), ort(d, q, 100));
    expect(ist.abstandFirst_m).toBeCloseTo(abstand, 9);
    expect(ist.firstnah).toBe(false);
    expect(ist.muendungAb_m).toBeNull();
  });

  it('knapp auf der First-Seite der Mitte bleibt die Höhe angegeben', () => {
    expect(kaminZumFirst(haus(2, 2), ort(DACH[2], 3.17, 100)).muendungAb_m).toBeCloseTo(SATTEL.first_m + 3.17, 5);
    expect(kaminZumFirst(haus(2, 1), ort(DACH[0], 0.07, 100)).muendungAb_m).toBeCloseTo(PULT.first_m + 3.249, 5);
  });
});

describe('Regel über alle Raster, Lagen und Kamin-Orte (einfaches Modell)', () => {
  it('test_f12_eigenschaft: 2000 erzeugte Fälle', () => {
    const rnd = erzeugeZufall(42);
    for (let i = 0; i < 2000; i += 1) {
      const rx = 1 + Math.floor(rnd() * 4);
      const rz = 1 + Math.floor(rnd() * 4);
      const lagen = 1 + Math.floor(rnd() * 2);
      const quer = Math.min(rx, rz) * 6.058;
      const pult = Math.min(rx, rz) === 1;
      const strecke = pult ? quer + 0.45 : quer / 2 + 0.3;
      const first_m = TRAUFE_M + (lagen - 1) * 2.591 + strecke * TAN20;
      const achse = rz <= rx ? 'z' : 'x';
      const firstLage = pult ? -quer / 2 - 0.15 : 0;
      const x_m = (rnd() - 0.5) * (rx * 6.058 + 1);
      const z_m = (rnd() - 0.5) * (rz * 6.058 + 1);
      const muendung_m = first_m + rnd() * 8;
      const a = Math.abs((achse === 'z' ? z_m : x_m) - firstLage);
      const naeher = a < strecke - a;
      const ist = kaminZumFirst(setzeLagen(haus(rx, rz), lagen), { x_m, z_m, muendung_m });
      const fall = `${rx}×${rz}/${lagen} Lagen, x ${x_m}, z ${z_m}, Mündung ${muendung_m}`;
      expect(ist.abstandFirst_m, fall).toBeCloseTo(a, 9);
      expect(ist.abstandUnter_m, fall).toBeCloseTo(muendung_m - first_m, 8);
      expect(ist.firstnah, fall).toBe(naeher && muendung_m - first_m > a);
      if (naeher) expect(ist.muendungAb_m, fall).toBeCloseTo(first_m + a, 8);
      else expect(ist.muendungAb_m, fall).toBeNull();
    }
  });
});

describe('P18 im Haus (gemessen ab Kaminmitte)', () => {
  it.each([[3, null], [-3, null], [4, 0.4], [5, 0.5], [-5, 0.5]])(
    'test_f12_multizyklon: Kamin auf dem Zyklon, z = %s dm im Satteldach', (z_dm, abstand) => {
      const k = mitZyklon(2, 2, z_dm);
      expect(rauchrohre(k)[0].kamin.z_m).toBeCloseTo(z_dm / 10, 9);
      expect(nur(k, 'P18')).toEqual(abstand === null ? [] : [{
        nr: 'P18',
        kessel: 0,
        abstandFirst_m: expect.closeTo(abstand, 9),
        abstandUnter_m: expect.closeTo(0.4, 9),
        muendungAb_m: expect.closeTo(SATTEL.first_m + abstand, 5),
      }]);
    },
  );

  it('Pultdach: der Zyklon-Kamin zählt, nicht der Kessel', () => {
    expect(nur(mitZyklon(2, 1, -20), 'P18')).toEqual([{
      nr: 'P18', kessel: 0, abstandFirst_m: expect.closeTo(1.179, 9), abstandUnter_m: expect.closeTo(0.4, 9),
      muendungAb_m: expect.closeTo(6.232930, 5),
    }]);
  });

  it('eigener Kamin ohne Zyklon: nah am First verschwindet P18', () => {
    // ak30 am Ort (−3,0 | 0), Kamin lokal (0 | ±0,3) im Satteldach.
    const k = mitGeraeten(haus(2, 2), G('ak30', -30, 0));
    expect(nur(setzeRauchrohr(k, 0, { kamin: { lx_dm: 0, lz_dm: 3 } }), 'P18')).toEqual([]);
    expect(nur(setzeRauchrohr(k, 0, { kamin: { lx_dm: 0, lz_dm: -3 } }), 'P18')).toEqual([]);
    expect(nur(setzeRauchrohr(k, 0, { kamin: { lx_dm: 0, lz_dm: 10 } }), 'P18')).toHaveLength(1);
  });

  it('Text P18 auf der First-Seite: Abstand und nötige Mündungshöhe, aufgerundet', () => {
    // 4,999335 + 1,0 = 5,999335 → 6,00; 4,999335 + 0,5 = 5,499335 → 5,50.
    expect(texte(mitZyklon(2, 2, 10), 'P18')).toEqual([{
      nr: 'P18',
      art: 'warnung',
      text: `Kamin Heizkessel 150 kW: 1,00${S}m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als 0,40${S}m an den First rücken, die Mündung höher als 6,00${S}m über der Bodenplatte planen oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.`,
    }]);
    expect(texte(mitZyklon(2, 2, 5), 'P18')[0].text).toContain(`höher als 5,50${S}m über der Bodenplatte`);
    // Pultdach: 5,053930 + 1,179 = 6,232930 → 6,24, nicht kaufmännisch 6,23.
    expect(texte(mitZyklon(2, 1, -20), 'P18')[0].text).toContain(`höher als 6,24${S}m über der Bodenplatte`);
  });

  it('Text P18 bei näherer Traufe: ohne Höhenangabe', () => {
    expect(texte(mitZyklon(2, 2, 40), 'P18')).toEqual([{
      nr: 'P18',
      art: 'warnung',
      text: `Kamin Heizkessel 150 kW: 4,00${S}m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als 0,40${S}m an den First rücken oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.`,
    }]);
  });
});
