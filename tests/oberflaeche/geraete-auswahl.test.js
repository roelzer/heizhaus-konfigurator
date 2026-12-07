// Auswahlliste der Geräte (A14): Die Oberfläche darf den Katalog nicht lesen (ARCHITEKTUR.md R1, AE-17),
// bekommt die Angaben je Modell deshalb über die Logik-Funktionen an einem Probe-Haus. Dieser Test
// hält die feste Modellliste der Oberfläche und den Katalog zusammen und prüft die abgeleiteten Angaben
// gegen Hand-Werte aus bauplaene-auftrag2.md (P7, P9, DESIGN.md §12.2).
import { describe, it, expect } from 'vitest';
import { modelle } from '../../src/katalog/katalog.js';
import { GRUPPEN, modellInfos, modellInfo, typName } from '../../src/oberflaeche/geraete-auswahl.js';

const S = ' ';
const MAL = `${S}×${S}`;

describe('Modellliste (A14)', () => {
  it('test_a14_modellliste_wie_katalog: dieselben 27 Schlüssel in derselben Reihenfolge wie der Katalog, in vier Gruppen', () => {
    const inGruppen = GRUPPEN.flatMap((g) => g.modelle);
    expect(inGruppen).toEqual(modelle());
    expect(inGruppen).toHaveLength(27);
    expect(GRUPPEN.map((g) => [g.titel, g.modelle.length])).toEqual([
      ['Kessel RHK-AK', 13], ['Kessel HSK-RA', 6], ['Multizyklon', 4], ['Aschebehälter', 4],
    ]);
    expect(modellInfos().map((i) => i.modell)).toEqual(inGruppen);
  });
});

describe('Angaben je Modell (§12.2, §16.1)', () => {
  it('test_a14_info_kessel: ak150 – Titel, Maße, Raumhöhe, Aufstellmaß, Zubehör', () => {
    const i = modellInfo('ak150');
    expect(i.titel).toBe(`RHK-AK 150 P · 150${S}kW`);
    expect(i.zeile.masse).toBe(`1400${MAL}2180${MAL}1780${S}mm`);
    expect(i.geschaetzt).toBe(false);
    expect(i.raumhoehe_mm).toBe(2550);
    // Aufstellbreite 1562, Länge 2380; Länge mit Einschub und Gebläse: 1328 + 2380 + 800 = 4508 (DESIGN.md §12.2).
    expect(i.aufstellmass).toEqual({ breite_mm: 1562, laenge_mm: 2380, gesamtLaenge_mm: 4508 });
    expect(i.multizyklon).toBe('mc202');
    expect(i.aschebehaelter).toBe('at400');
  });

  it('test_a14_info_kessel_grundflaeche_e1: ak30 rechnet mit der Grundflächen-Länge 1440 (E1), ra30 mit 1300', () => {
    expect(modellInfo('ak30').aufstellmass).toEqual({ breite_mm: 850, laenge_mm: 1440, gesamtLaenge_mm: 1150 + 1440 + 800 });
    expect(modellInfo('ra30').aufstellmass).toEqual({ breite_mm: 775, laenge_mm: 1300, gesamtLaenge_mm: 1000 + 1300 + 800 });
    expect(modellInfo('ak30').multizyklon).toBeNull();
    expect(modellInfo('ak30').aschebehaelter).toBe('at40');
  });

  it('test_a14_info_multizyklon_und_behaelter: kein Aufstellmaß, Raumhöhe nur bei Zyklon; at400 geschätzt', () => {
    const mc = modellInfo('mc202');
    expect(mc.titel).toBe(`MC202 · für 150–200${S}kW`);
    expect(mc.raumhoehe_mm).toBe(2800);
    expect(mc.aufstellmass).toBeNull();
    expect(mc.multizyklon).toBeNull();
    const at = modellInfo('at400');
    expect(at.titel).toBe('Aschebehälter 400 l');
    expect(at.raumhoehe_mm).toBeNull();
    expect(at.geschaetzt).toBe(true);
    expect(modellInfo('at40').zeile.masse).toBe(`400${MAL}400${MAL}500${S}mm`);
  });

  it('test_a14_typ_name: Multizyklon ohne Vorsatz, sonst die Bezeichnung', () => {
    expect(typName(modellInfo('mc304').zeile)).toBe('MC304');
    expect(typName(modellInfo('ak1000').zeile)).toBe('RHK-AK 1000 P');
    expect(typName(modellInfo('at900').zeile)).toBe('Aschebehälter 900 l');
  });

  it('test_a14_info_unbekannt: ein unbekanntes Modell wirft', () => {
    expect(() => modellInfo('constructor')).toThrow(/Unbekanntes Gerät/);
    expect(() => modellInfo('xx')).toThrow(/Unbekanntes Gerät/);
  });
});
