import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, fuegeGeraetEin, geraeteListe } from '../../src/logik/konfiguration.js';
import { geraeteZeilen, pufferEmpfehlung_l } from '../../src/logik/stueckliste.js';
import { formatiereMassMm, SCHMAL } from '../../src/logik/format.js';
import { eintrag } from '../../src/katalog/katalog.js';

function mitGeraeten(geraete) {
  let k = erzeugeKonfiguration(4, 4);
  for (const [modell, x_dm, z_dm] of geraete) {
    const r = fuegeGeraetEin(k, { modell, x_dm, z_dm, drehung: 0 }, geraeteListe(k).length);
    if (!r.ok) throw new Error(`Aufbau fehlgeschlagen: ${modell} ${r.grund}`);
    k = r.konfig;
  }
  return k;
}

describe('Stückliste Geräte und Puffer (stueckliste.js, format.js)', () => {
  it('test_a20_formatiere_mass_mm: ganze Millimeter ohne Tausenderpunkt, schmale Leerzeichen', () => {
    expect(formatiereMassMm(1400, 2180, 1780)).toBe(`1400${SCHMAL}×${SCHMAL}2180${SCHMAL}×${SCHMAL}1780${SCHMAL}mm`);
    expect(formatiereMassMm(910, 1023, 1940)).toBe(`910${SCHMAL}×${SCHMAL}1023${SCHMAL}×${SCHMAL}1940${SCHMAL}mm`);
  });

  it('test_a20_geraetezeilen: Bezeichnung, Kennwert, Maße, geschätzt', () => {
    const z = geraeteZeilen(mitGeraeten([['ak150', 0, 0], ['at400', 6, 12], ['mc202', 26, 0], ['ak1000', 0, -80]]));
    expect(z[0]).toEqual({
      index: 0,
      bezeichnung: eintrag('ak150').bezeichnung, // Übergang Auftrag 3 (AE-42): Name kommt aus dem Katalog
      kennwert: `150${SCHMAL}kW`,
      masse: `1400${SCHMAL}×${SCHMAL}2180${SCHMAL}×${SCHMAL}1780${SCHMAL}mm`,
      geschaetzt: false,
    });
    expect(z[1]).toEqual({
      index: 1,
      bezeichnung: 'Aschebehälter 400 l',
      kennwert: `400${SCHMAL}l`,
      masse: `800${SCHMAL}×${SCHMAL}1000${SCHMAL}×${SCHMAL}900${SCHMAL}mm`,
      geschaetzt: true,
    });
    expect(z[2].kennwert).toBe(`für 150–200${SCHMAL}kW`);
    expect(z[2].geschaetzt).toBe(false);
    expect(z[3].kennwert).toBe(`910${SCHMAL}kW`);
    for (const zeile of z) expect(Object.keys(zeile).sort()).toEqual(['bezeichnung', 'geschaetzt', 'index', 'kennwert', 'masse']);
    expect(geraeteZeilen(erzeugeKonfiguration(2, 1))).toEqual([]);
  });

  it('test_a20_geraetezeilen: Multizyklon mit gleicher Unter- und Obergrenze', () => {
    const k = mitGeraeten([['mc304', 0, 0]]);
    expect(geraeteZeilen(k)[0].kennwert).toBe(`für 1000${SCHMAL}kW`);
  });

  it('test_f8_puffer: 20 l je kW der Kessel', () => {
    expect(pufferEmpfehlung_l(mitGeraeten([['ak150', 0, -30], ['ak30', 0, 30]]))).toBe(3600);
    expect(pufferEmpfehlung_l(mitGeraeten([['ak1000', 0, 0]]))).toBe(18200);
    expect(pufferEmpfehlung_l(mitGeraeten([['at40', 0, 0]]))).toBeNull();
    expect(pufferEmpfehlung_l(erzeugeKonfiguration(2, 1))).toBeNull();
    expect(pufferEmpfehlung_l(mitGeraeten([['ak150', 0, -30], ['mc202', 40, -30], ['at400', 0, 30]]))).toBe(3000);
  });
});
