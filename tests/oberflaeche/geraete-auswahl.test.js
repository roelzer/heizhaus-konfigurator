// Auswahlliste der Geräte (A14): Die Oberfläche darf den Katalog nicht lesen (ARCHITEKTUR.md R1, AE-17),
// bekommt die Angaben je Modell deshalb über die Logik-Funktionen an einem Probe-Haus. Dieser Test
// hält die feste Modellliste der Oberfläche und den Katalog zusammen und prüft die abgeleiteten Angaben
// gegen Hand-Werte aus bauplaene-auftrag2.md (P7, P9, DESIGN.md §12.2).
import { describe, it, expect } from 'vitest';
import { modelle, eintrag } from '../../src/katalog/katalog.js';
import { GRUPPEN, modellInfos, modellInfo, typName } from '../../src/oberflaeche/geraete-auswahl.js';

const S = ' ';
const MAL = `${S}×${S}`;

// Übergang Auftrag 3: Gruppen und Länge der Auswahl ändern sich (HSK-RA fällt weg, neue Bauteile, DESIGN §22.5).
// Geprüft wird nur, was in beiden Ständen gilt.
const AK = ['ak30', 'ak50', 'ak60', 'ak75', 'ak100', 'ak150', 'ak200', 'ak300', 'ak400', 'ak500', 'ak600', 'ak800', 'ak1000'];
const MC = ['mc202', 'mc203', 'mc204', 'mc304'];
const AT = ['at40', 'at240', 'at400', 'at900'];
const gruppeMit = (modell) => GRUPPEN.find((g) => g.modelle.includes(modell));

describe('Modellliste (A14)', () => {
  it('test_a14_modellliste_wie_katalog: jede Gruppe enthält Katalogmodelle in Katalogreihenfolge, kein Modell doppelt', () => {
    const inGruppen = GRUPPEN.flatMap((g) => g.modelle);
    expect(new Set(inGruppen).size).toBe(inGruppen.length);
    for (const g of GRUPPEN) {
      expect(g.modelle.length, g.titel).toBeGreaterThan(0);
      expect(g.modelle, g.titel).toEqual(modelle().filter((m) => g.modelle.includes(m)));
    }
    expect(gruppeMit('ak30').modelle).toEqual(AK);
    expect(gruppeMit('mc202')).toMatchObject({ titel: 'Multizyklon', modelle: MC });
    expect(gruppeMit('at40')).toMatchObject({ titel: 'Aschebehälter', modelle: AT });
    expect(modellInfos().map((i) => i.modell)).toEqual(inGruppen);
  });
});

describe('Angaben je Modell (§12.2, §16.1)', () => {
  it('test_a14_info_kessel: ak150 – Titel, Maße, Raumhöhe, Aufstellmaß, Zubehör', () => {
    const i = modellInfo('ak150');
    // Übergang (DESIGN §22.6): alter Name „RHK-AK 150 P · 150 kW“, neuer Name „Heizkessel 150 kW“ steht allein.
    const name = eintrag('ak150').bezeichnung;
    expect(i.titel).toBe(name.startsWith('Heizkessel ') ? name : `${name} · 150${S}kW`);
    expect(i.zeile.masse).toBe(`1400${MAL}2180${MAL}1780${S}mm`);
    expect(i.geschaetzt).toBe(false);
    expect(i.raumhoehe_mm).toBe(2550);
    // Aufstellbreite 1562, Länge 2380; Länge mit Einschub und Gebläse: 1328 + 2380 + 800 = 4508 (DESIGN.md §12.2).
    expect(i.aufstellmass).toEqual({ breite_mm: 1562, laenge_mm: 2380, gesamtLaenge_mm: 4508 });
    expect(i.multizyklon).toBe('mc202');
    expect(i.aschebehaelter).toBe('at400');
  });

  // Übergang A3-T3: ra30 ist ausgemustert und verschwindet aus der Auswahl (AE-41); zweiter E1-Fall ist ak1000.
  // Von Hand aus dem Katalog: ak1000 A 4875, Einbringlänge 4950 → Grundflächen-Länge 4950 (AE-36), Breite 2611,
  // Einschub 2300, Gebläse 1500 → 2300 + 4950 + 1500 = 8750.
  it('test_a14_info_kessel_grundflaeche_e1: ak30 rechnet mit der Grundflächen-Länge 1440 (E1), ak1000 mit 4950', () => {
    expect(modellInfo('ak30').aufstellmass).toEqual({ breite_mm: 850, laenge_mm: 1440, gesamtLaenge_mm: 1150 + 1440 + 800 });
    expect(modellInfo('ak1000').aufstellmass).toEqual({ breite_mm: 2611, laenge_mm: 4950, gesamtLaenge_mm: 2300 + 4950 + 1500 });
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
    expect(typName(modellInfo('ak1000').zeile)).toBe(eintrag('ak1000').bezeichnung);
    expect(typName(modellInfo('at900').zeile)).toBe('Aschebehälter 900 l');
  });

  it('test_a14_info_unbekannt: ein unbekanntes Modell wirft', () => {
    expect(() => modellInfo('constructor')).toThrow(/Unbekanntes Gerät/);
    expect(() => modellInfo('xx')).toThrow(/Unbekanntes Gerät/);
  });
});
