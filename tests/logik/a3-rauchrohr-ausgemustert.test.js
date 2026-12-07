// Ausgemusterte HSK-RA-Kessel (ra*, AE-41) haben im Katalog keine Rauchrohr-Achse: kein Rohr, kein Kamin, kein
// Rauchrohr-Hinweis. Für Zu- und Abluft (F13) zählt ihre Leistung weiter mit, weil sie im Katalog steht.
// Erwartete Werte von Hand:
// - ra30 30 kW, ra40 40 kW, ak150 150 kW. Luftquerschnitt = max(150, 150 + 2 · (kW − 50)) cm².
//   30 kW → 150; 30 + 40 = 70 kW → 190; 30 + 150 = 180 kW → 410.
// - Fall „gerade“ (ak150 bei x −3,0, mc202 bei x 2,0) wie in a3-rauchrohr/a3-stueckliste: Rohr 3,2985 m
//   („3,30 m“, 0 Bögen), Kamin auf dem Zyklon 4,593466 − 1,94 = 2,653466 m („2,65 m“).
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, geraeteListe, setzeRauchrohr,
} from '../../src/logik/konfiguration.js';
import { rauchrohre } from '../../src/logik/rauchrohr.js';
import { bauhinweise } from '../../src/logik/bauhinweise.js';
import { ausbauZeilen } from '../../src/logik/stueckliste.js';

const S = String.fromCharCode(0x202f);
const G = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung, gespiegelt: false });

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
const haus = () => setzeAlleWaende(erzeugeKonfiguration(2, 1));
/** ra30 steht vorn in der Liste, damit sich die Indizes der übrigen Kessel verschieben. */
const raMitGerade = () => mitGeraeten(haus(), G('ra30', 45, -15), G('ak150', -30, 0), G('mc202', 20, 0));

describe('rauchrohre mit ausgemusterten Kesseln', () => {
  it('nur ra30 bzw. ra30 + ra40 → keine Führung', () => {
    expect(rauchrohre(mitGeraeten(haus(), G('ra30', 0, 0)))).toEqual([]);
    expect(rauchrohre(mitGeraeten(haus(), G('ra30', -30, 0), G('ra40', 30, 0)))).toEqual([]);
  });

  it('ra30 vor ak150 + mc202 → nur die Führung des ak150 mit seinem Listenindex', () => {
    const fuehrungen = rauchrohre(raMitGerade());
    expect(fuehrungen).toHaveLength(1);
    expect(fuehrungen[0].kessel).toBe(1);
    expect(fuehrungen[0].multizyklon).toBe(2);
    expect(fuehrungen[0].rohr.laenge_m).toBeCloseTo(3.2985, 6);
    expect(fuehrungen[0].kamin.laenge_m).toBeCloseTo(2.653466, 6);
  });
});

describe('bauhinweise mit ausgemusterten Kesseln', () => {
  it('nur ra30 → kein P8/P9/P16, aber P10 mit 30 kW', () => {
    expect(bauhinweise(mitGeraeten(haus(), G('ra30', 0, 0)))).toEqual([
      { nr: 'P10', art: 'beide', noetig_cm2: 150, leistung_kw: 30 },
    ]);
  });

  it('ra30 + ra40 → Leistung 70 kW zählt für die Luft', () => {
    expect(bauhinweise(mitGeraeten(haus(), G('ra30', -30, 0), G('ra40', 30, 0)))).toEqual([
      { nr: 'P10', art: 'beide', noetig_cm2: 190, leistung_kw: 70 },
    ]);
  });

  it('ra30 + ak150 → Rauchrohr-Hinweise nur für Kessel 1, Luft mit 180 kW', () => {
    const hinweise = bauhinweise(raMitGerade());
    expect(hinweise.filter((h) => 'kessel' in h && h.kessel === 0)).toEqual([]);
    expect(hinweise.filter((h) => h.nr === 'P10')).toEqual([
      { nr: 'P10', art: 'beide', noetig_cm2: 410, leistung_kw: 180 },
    ]);
  });
});

describe('ausbauZeilen mit ausgemusterten Kesseln', () => {
  it('nur ra30 → keine Zeilen; ra30 + ak150 → nur Rohr und Kamin des ak150', () => {
    expect(ausbauZeilen(mitGeraeten(haus(), G('ra30', 0, 0)))).toEqual([]);
    expect(ausbauZeilen(raMitGerade())).toEqual([
      { schluessel: 'rauchrohr-1', text: `Rauchrohr Ø 300${S}mm 3,30${S}m · 0 Bögen` },
      { schluessel: 'kamin-1', text: `Kamin Ø 300${S}mm 2,65${S}m` },
    ]);
  });
});

describe('setzeRauchrohr an ausgemusterten Kesseln', () => {
  it('Höhe, Kamin-Ort oder automatisch → verständlicher TypeError statt Absturz', () => {
    const k = mitGeraeten(haus(), G('ra30', 0, 0));
    for (const anpassung of [{ hoehe_dm: 25 }, { kamin: { lx_dm: 10, lz_dm: 0 } }, null]) {
      expect(() => setzeRauchrohr(k, 0, anpassung), JSON.stringify(anpassung)).toThrow(TypeError);
      expect(() => setzeRauchrohr(k, 0, anpassung), JSON.stringify(anpassung)).toThrow(/ra30 hat kein Rauchrohr/);
    }
  });
});
