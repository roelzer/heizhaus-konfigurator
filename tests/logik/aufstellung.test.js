import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  setzeLagen,
  fuegeGeraetEin,
  fuegeGeraetHinzu,
  dreheGeraet,
  spiegleGeraet,
  geraeteListe,
  geraeteMaxAnzahl,
} from '../../src/logik/konfiguration.js';
import {
  geraetGrundflaeche,
  pruefeLage,
  freieLage,
  aufRaster_dm,
  abstandZumInnenrand,
  wartungsflaechen,
  hoehenPruefung,
  lichteHoehe_m,
  zuordnung,
  pruefhinweise,
  vorschlagMultizyklon,
  vorschlagAschebehaelter,
  geraeteTeile,
  innenflaeche,
} from '../../src/logik/aufstellung.js';
import { lichteHoeheEineLage_m, geraeteMax } from '../../src/masse.js';
import { eintrag } from '../../src/katalog/katalog.js';

/** Baut ein Haus und setzt die Geräte `[modell, x_dm, z_dm, drehung]` der Reihe nach ein. */
function haus(rasterX, rasterZ, lagen = 1, geraete = []) {
  let konfig = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), lagen);
  for (const [modell, x_dm, z_dm, drehung = 0] of geraete) {
    const r = fuegeGeraetEin(konfig, { modell, x_dm, z_dm, drehung }, geraeteListe(konfig).length);
    if (!r.ok) throw new Error(`Aufbau fehlgeschlagen: ${modell} ${x_dm}/${z_dm}: ${r.grund}`);
    konfig = r.konfig;
  }
  return konfig;
}

const dm = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung, gespiegelt: false });

function erwarteRechteck(ist, soll) {
  expect(ist.minX_m).toBeCloseTo(soll[0], 6);
  expect(ist.maxX_m).toBeCloseTo(soll[1], 6);
  expect(ist.minZ_m).toBeCloseTo(soll[2], 6);
  expect(ist.maxZ_m).toBeCloseTo(soll[3], 6);
}

const hinweise = (konfig, nr) => pruefhinweise(konfig).filter((h) => h.nr === nr);

describe('Aufstellung: Grundfläche, Lage, freie Stelle (aufstellung.js)', () => {
  it('test_f1_grundflaeche: Kessel mit Aufstellmaß, E1 mit Einbringlänge als Untergrenze', () => {
    erwarteRechteck(geraetGrundflaeche(dm('ak150', 0, 0, 0)), [-1.19, 1.19, -0.781, 0.781]);
    erwarteRechteck(geraetGrundflaeche(dm('ak150', 0, 0, 90)), [-0.781, 0.781, -1.19, 1.19]);
    // E1: Aufstelllänge 1385 < Einbringlänge 1440 → 1440; ak1000: 4875 < 4950.
    erwarteRechteck(geraetGrundflaeche(dm('ak30', 0, 0)), [-0.72, 0.72, -0.425, 0.425]);
    erwarteRechteck(geraetGrundflaeche(dm('ak1000', 0, 0)), [-2.475, 2.475, -1.3055, 1.3055]);
    // Multizyklon und Aschebehälter: Einbringmaß, Breite lokal z, Länge lokal x; Mitte aus Dezimetern.
    erwarteRechteck(geraetGrundflaeche(dm('mc202', 26, -5)), [2.0885, 3.1115, -0.955, -0.045]);
  });

  it('test_a23_ueberlappung: Überlappen wird abgewiesen, Berühren ist erlaubt', () => {
    const eins = haus(2, 1, 1, [['ak30', 0, 0]]);
    const zu_nah = fuegeGeraetEin(eins, dm('ak30', 14, 0), 1);
    expect(zu_nah).toMatchObject({ ok: false, grund: 'geraet', mit: 0 });
    expect(zu_nah.konfig).toBe(eins);
    expect(fuegeGeraetEin(eins, dm('ak30', 15, 0), 1).ok).toBe(true);
    const tonne = haus(2, 1, 1, [['at40', 0, 0]]);
    expect(fuegeGeraetEin(tonne, dm('at40', 4, 0), 1).ok).toBe(true);
    expect(pruefeLage(tonne, null, dm('at40', 3, 0))).toEqual({ ok: false, grund: 'geraet', mit: 0 });
  });

  it('test_a23_wand_aussen: Innenfläche gilt auch ohne Wand', () => {
    const leer = erzeugeKonfiguration(1, 1);
    expect(pruefeLage(leer, null, dm('at40', 26, 0))).toEqual({ ok: true });
    expect(pruefeLage(leer, null, dm('at40', 27, 0))).toEqual({ ok: false, grund: 'wand', mit: null });
    expect(pruefeLage(leer, null, dm('at40', 29, 0))).toEqual({ ok: false, grund: 'aussen', mit: null });
    expect(pruefeLage(leer, null, dm('at40', -27, 0)).grund).toBe('wand');
    expect(pruefeLage(leer, null, dm('at40', 0, 29)).grund).toBe('aussen');
  });

  it('test_a23_drehen_abgewiesen: Drehen, das ein Gerät herausragen ließe, ändert nichts', () => {
    const k = haus(1, 1, 1, [['ak150', 0, 20, 0]]);
    const r = dreheGeraet(k, 0);
    expect(r).toMatchObject({ ok: false, grund: 'aussen', mit: null });
    expect(r.konfig).toBe(k);
    const frei = haus(2, 1, 1, [['ak150', 0, 0, 0]]);
    const gedreht = dreheGeraet(frei, 0);
    expect(gedreht.ok).toBe(true);
    expect(geraeteListe(gedreht.konfig)[0].drehung).toBe(270);
  });

  it('test_a17_freie_lage: erste freie Stelle im leeren 2×1 für ein kleines Gerät', () => {
    const leer = erzeugeKonfiguration(2, 1);
    expect(freieLage(leer, 'at40')).toEqual({ x_dm: -57, z_dm: 26, drehung: 0 });
    const r = fuegeGeraetHinzu(leer, 'at40');
    expect(r.ok).toBe(true);
    expect(geraeteListe(r.konfig)[0]).toEqual({ modell: 'at40', x_dm: -57, z_dm: 26, drehung: 0, gespiegelt: false });
  });

  it('test_a17_kein_platz: drittes große Gerät passt nicht in ein 1×1', () => {
    let k = erzeugeKonfiguration(1, 1);
    for (let i = 0; i < 2; i += 1) {
      const r = fuegeGeraetHinzu(k, 'ak1000');
      expect(r.ok, `Gerät ${i}`).toBe(true);
      k = r.konfig;
    }
    const dritte = fuegeGeraetHinzu(k, 'ak1000');
    expect(dritte).toMatchObject({ ok: false, grund: 'kein-platz', mit: null });
    expect(dritte.konfig).toBe(k);
  });

  // Übergang Auftrag 3: Höchstzahl 8 → 16 (masse.js geraeteMax); Erwartung aus geraeteMaxAnzahl().
  it('test_a17_zu_viele: höchstens geraeteMaxAnzahl() Geräte', () => {
    let k = erzeugeKonfiguration(4, 4);
    for (let i = 0; i < geraeteMaxAnzahl(); i += 1) {
      const r = fuegeGeraetHinzu(k, 'at40');
      expect(r.ok, `Gerät ${i}`).toBe(true);
      k = r.konfig;
    }
    const neunte = fuegeGeraetHinzu(k, 'at40');
    expect(neunte).toMatchObject({ ok: false, grund: 'zu-viele', mit: null });
    expect(neunte.konfig).toBe(k);
    expect(fuegeGeraetEin(k, dm('at40', 0, 0), 0).grund).toBe('zu-viele');
  });

  it('test_geraete_max: Höchstzahl aus den Maßen', () => {
    // Übergang Auftrag 3: heute 8, nach A3-T1 16 (ARCHITEKTUR §6.3); immer gleich der Konstante in masse.js.
    expect([8, 16]).toContain(geraeteMaxAnzahl());
    expect(geraeteMaxAnzahl()).toBe(geraeteMax);
  });

  it('test_a17_raster: Dezimeter-Raster mit ganzen Zahlen', () => {
    expect(aufRaster_dm(0.24)).toBe(2);
    expect(aufRaster_dm(-0.26)).toBe(-3);
    expect(aufRaster_dm(2.4015)).toBe(24);
    expect(Object.is(aufRaster_dm(-0.04), 0)).toBe(true);
    const k = fuegeGeraetHinzu(erzeugeKonfiguration(2, 1), 'ak60').konfig;
    for (const g of geraeteListe(k)) {
      expect(Number.isInteger(g.x_dm) && Number.isInteger(g.z_dm)).toBe(true);
    }
  });

  it('test_a17_freie_lage_wartung: Kessel steht so, dass Einschub und Mindestmaß frei sind', () => {
    const leer = erzeugeKonfiguration(2, 1);
    expect(freieLage(leer, 'ak30')).toEqual({ x_dm: -40, z_dm: 15, drehung: 0 });
    const r = fuegeGeraetHinzu(leer, 'ak30');
    expect(pruefhinweise(r.konfig).filter((h) => h.nr === 'P1' || h.nr === 'P6')).toEqual([]);
  });

  it('test_a17_freie_lage_wartung: passt keine Stelle ohne Warnung, kommt die erste kollisionsfreie', () => {
    // 1×1: Einschub (2,3 m) + ak1000 (4,95 m) sind länger als der Innenraum (5,758 m).
    const leer = erzeugeKonfiguration(1, 1);
    expect(freieLage(leer, 'ak1000')).toEqual({ x_dm: -4, z_dm: 15, drehung: 0 });
    expect(fuegeGeraetHinzu(leer, 'ak1000').ok).toBe(true);
  });

  it('abstandZumInnenrand: Abstände der Grundfläche zu den vier Innenkanten', () => {
    const k = haus(2, 1, 1, [['at40', -57, 26]]);
    const a = abstandZumInnenrand(k, 0);
    expect(a.links_m).toBeCloseTo(0.008, 6);
    expect(a.rechts_m).toBeCloseTo(11.816 - 0.4 - 0.008, 6);
    expect(a.hinten_m).toBeCloseTo(2.879 + 2.6 - 0.2, 6);
    expect(a.vorne_m).toBeCloseTo(2.879 - 2.6 - 0.2, 6);
    expect(() => abstandZumInnenrand(k, 1)).toThrow(Error);
  });

  it('innenflaeche: Platte minus Wanddicke ringsum', () => {
    erwarteRechteck(innenflaeche(erzeugeKonfiguration(2, 1)), [-5.908, 5.908, -2.879, 2.879]);
  });
});

describe('Aufstellung: Wartungsflächen (F4, AE-31)', () => {
  it('test_f4_wartungsflaechen: ak150 bei Drehung 0, alles frei', () => {
    const k = haus(2, 1, 1, [['ak150', 0, 0, 0]]);
    const f = wartungsflaechen(k);
    expect(f.map((x) => x.art)).toEqual(['einschub', 'geblaese', 'aschetuer', 'mindestmass']);
    erwarteRechteck(f[0].rechteck, [-2.518, -1.19, -0.781, 0.781]);
    erwarteRechteck(f[0].wandstreifen, [-2.518, -2.118, -0.781, 0.781]);
    erwarteRechteck(f[1].rechteck, [1.19, 1.99, -0.781, 0.781]);
    erwarteRechteck(f[2].rechteck, [-0.31, 1.19, 0.781, 2.181]);
    erwarteRechteck(f[3].rechteck, [-0.31, 1.19, 0.781, 2.181]);
    for (const x of f) {
      expect(x.index).toBe(0);
      expect(x.verstellt).toEqual([]);
    }
  });

  it('test_f4_wartungsflaechen: Drehung 90 dreht die Flächen mit', () => {
    const f = wartungsflaechen(haus(2, 1, 1, [['ak150', 0, 0, 90]]));
    erwarteRechteck(f[0].rechteck, [-0.781, 0.781, 1.19, 2.518]);
    erwarteRechteck(f[2].rechteck, [0.781, 2.181, -1.19, 0.31]);
  });

  it('test_f4_wartungsflaechen: zu nah an der Wand → verstellt durch die Wand', () => {
    const f = wartungsflaechen(haus(2, 1, 1, [['ak150', 0, 10, 0]]));
    const tuer = f.find((x) => x.art === 'aschetuer');
    const wand = tuer.verstellt.filter((v) => v.durch === 'wand');
    expect(wand).toHaveLength(1);
    expect(wand[0].rechteck.minZ_m).toBeCloseTo(2.879, 6);
    expect(wand[0].rechteck.maxZ_m).toBeCloseTo(3.181, 6);
    expect(pruefhinweise(haus(2, 1, 1, [['ak150', 0, 10, 0]])).some((h) => h.nr === 'P1' && h.art === 'aschetuer' && h.durch === 'wand')).toBe(true);
  });

  it('test_f4_wartungsflaechen: ein anderes Gerät in der Gebläsefläche verstellt sie', () => {
    const k = haus(2, 1, 1, [['ak150', 0, 0, 0], ['at40', 15, 0, 0]]);
    const geblaese = wartungsflaechen(k).find((x) => x.art === 'geblaese');
    expect(geblaese.verstellt.map((v) => v.durch)).toEqual([1]);
    expect(hinweise(k, 'P1')).toEqual([{ nr: 'P1', index: 0, art: 'geblaese', durch: 1 }]);
  });

  it('test_f4_wartungsflaechen: ra30 hat drei Flächen, ak30 vier; Aschebehälter und Multizyklon keine', () => {
    expect(wartungsflaechen(haus(2, 1, 1, [['ra30', 0, 0]])).map((x) => x.art)).toEqual(['einschub', 'geblaese', 'aschetuer']);
    expect(wartungsflaechen(haus(2, 1, 1, [['ak30', 0, 0]]))).toHaveLength(4);
    expect(wartungsflaechen(haus(2, 1, 1, [['mc202', 0, 0], ['at40', 30, 0]]))).toEqual([]);
  });

  it('test_f4_e1_multizyklon: der zugeordnete Multizyklon verstellt die Gebläsefläche nicht (AE-37)', () => {
    const in_flucht = haus(2, 1, 1, [['ak150', 0, 0, 0], ['mc202', 20, 0, 0]]);
    expect(hinweise(in_flucht, 'P1')).toEqual([]);
    expect(hinweise(in_flucht, 'P5')).toEqual([]);
    const versetzt = haus(2, 1, 1, [['ak150', 0, 0, 0], ['mc202', 20, 5, 0]]);
    expect(hinweise(versetzt, 'P1')).toEqual([]);
    expect(hinweise(versetzt, 'P5')).toHaveLength(1);
  });

  it('test_p6_mindestmass: Gang an der Ascheseite', () => {
    const wand = haus(2, 1, 1, [['ak300', 0, 0, 0]]);
    const p6 = hinweise(wand, 'P6');
    expect(p6).toHaveLength(1);
    expect(p6[0]).toMatchObject({ nr: 'P6', index: 0, durch: 'wand' });
    expect(p6[0].noetig_m).toBeCloseTo(2.0, 6);
    expect(p6[0].frei_m).toBeCloseTo(1.937, 6);
    expect(hinweise(wand, 'P1')).toEqual([]);

    expect(hinweise(haus(2, 1, 1, [['ak300', 0, -1, 0]]), 'P6')).toEqual([]);

    const tonne = haus(2, 1, 1, [['ak300', 0, 0, 0], ['at40', 10, 26, 0]]);
    const mitTonne = hinweise(tonne, 'P6');
    expect(mitTonne).toHaveLength(1);
    expect(mitTonne[0].durch).toBe(1);
    expect(mitTonne[0].frei_m).toBeCloseTo(1.458, 6);
    expect(hinweise(tonne, 'P1')).toEqual([]);
  });

  it('test_p6_mindestmass: ein zugeordneter Aschebehälter in der Fläche verstellt nicht', () => {
    const k = haus(2, 1, 1, [['ak300', 0, -10, 0], ['at400', 10, 4, 0]]);
    expect(hinweise(k, 'P6')).toEqual([]);
    expect(hinweise(k, 'P1')).toEqual([]);
    expect(zuordnung(k)[0].aschebehaelter).toBe(1);
    // Ein nicht zugeordneter kleiner Behälter am selben Platz verstellt die Aschetür-Fläche (P1, dann kein P6).
    const klein = haus(2, 1, 1, [['ak300', 0, -10, 0], ['at40', 10, 4, 0]]);
    expect(hinweise(klein, 'P1')).toHaveLength(1);
    expect(hinweise(klein, 'P6')).toEqual([]);
  });

  it('test_ae31_hinten: bei HSK-RA darf die zugeordnete Tonne in der Gebläsefläche stehen', () => {
    const k = haus(2, 1, 1, [['ra30', 0, 0, 0], ['at40', 11, 0, 0]]);
    expect(zuordnung(k)[0].aschebehaelter).toBe(1);
    expect(hinweise(k, 'P1')).toEqual([]);
  });
});

describe('Aufstellung: Höhen, Zuordnung, Prüfhinweise (F2, F3, F5, F7)', () => {
  it('test_f2_f7_hoehe: 1 Lage 2,30 m, 2 Lagen 4,60 m', () => {
    const modelle = [['ak30', 0, 0], ['ra30', 0, 30], ['ak150', 0, -30], ['mc304', 40, 0]];
    const eins = haus(4, 4, 1, modelle);
    const h = hoehenPruefung(eins);
    expect(h.map((x) => x.ok)).toEqual([true, true, false, false]);
    expect(h[2]).toMatchObject({ index: 2, ok: false, mitZweiLagenOk: true });
    expect(h[2].noetig_m).toBeCloseTo(2.55, 6);
    expect(h[2].lichteHoehe_m).toBeCloseTo(2.3, 6);
    expect(h[3].noetig_m).toBeCloseTo(4.2, 6);
    expect(h[3].mitZweiLagenOk).toBe(true);
    expect(pruefhinweise(eins).filter((p) => p.nr === 'P2').map((p) => p.index)).toEqual([2, 3]);
    const zwei = setzeLagen(eins, 2);
    expect(hoehenPruefung(zwei).every((x) => x.ok)).toBe(true);
    expect(pruefhinweise(zwei).filter((p) => p.nr === 'P2')).toEqual([]);
  });

  it('test_f7_zwei_lagen: lichte Höhe ist Lagen mal Wert aus den Maßen', () => {
    expect(lichteHoehe_m(erzeugeKonfiguration(1, 1))).toBeCloseTo(lichteHoeheEineLage_m, 9);
    expect(lichteHoehe_m(setzeLagen(erzeugeKonfiguration(1, 1), 2))).toBeCloseTo(2 * lichteHoeheEineLage_m, 9);
    expect(lichteHoehe_m(setzeLagen(erzeugeKonfiguration(1, 1), 2))).toBeCloseTo(4.6, 9);
  });

  it('test_f3_f5_zuordnung: Multizyklon und Aschebehälter je Kessel, in Listenreihenfolge', () => {
    const beide = haus(4, 4, 1, [['ak150', 0, 0], ['mc202', 26, 0], ['at400', 6, 12]]);
    expect(zuordnung(beide)).toEqual([{ kessel: 0, multizyklon: 1, aschebehaelter: 2 }]);
    expect(hinweise(beide, 'P3')).toEqual([]);
    expect(hinweise(beide, 'P4')).toEqual([]);

    const klein = haus(4, 4, 1, [['ak150', 0, 0], ['at40', 6, 12]]);
    expect(zuordnung(klein)[0]).toEqual({ kessel: 0, multizyklon: null, aschebehaelter: null });
    expect(hinweise(klein, 'P4')).toHaveLength(1);

    const allein = haus(4, 4, 1, [['ak150', 0, 0]]);
    expect(hinweise(allein, 'P3')).toEqual([{ nr: 'P3', index: 0 }]);
    expect(hinweise(allein, 'P4')).toEqual([{ nr: 'P4', index: 0 }]);

    const ak30 = haus(2, 1, 1, [['ak30', -40, 15]]);
    expect(hinweise(ak30, 'P3')).toEqual([]);
    expect(hinweise(ak30, 'P4')).toHaveLength(1);

    const zwei = haus(4, 4, 1, [['ak150', 0, -20], ['ak150', 0, 20], ['mc202', 26, -20]]);
    expect(zuordnung(zwei)).toEqual([
      { kessel: 0, multizyklon: 2, aschebehaelter: null },
      { kessel: 1, multizyklon: null, aschebehaelter: null },
    ]);
    expect(hinweise(zwei, 'P3')).toEqual([{ nr: 'P3', index: 1 }]);
  });

  it('test_f3_achse: Multizyklon in der Kesselachse hinter dem Kessel', () => {
    const gerade = haus(2, 1, 1, [['ak150', 0, 0], ['mc202', 26, 0]]);
    expect(hinweise(gerade, 'P5')).toEqual([]);
    const schief = haus(2, 1, 1, [['ak150', 0, 0], ['mc202', 26, 5]]);
    expect(hinweise(schief, 'P5')).toEqual([{ nr: 'P5', index: 0, multizyklon: 1 }]);
    const einschubseite = haus(2, 1, 1, [['ak150', 0, 0], ['mc202', -26, 0]]);
    expect(hinweise(einschubseite, 'P5')).toHaveLength(1);
    const gedreht = haus(4, 4, 1, [['ak150', 0, 0, 90], ['mc202', 0, -26, 90]]);
    expect(hinweise(gedreht, 'P5')).toEqual([]);
  });

  it('test_vorschlaege: Multizyklon und Aschebehälter in Dezimetern, vom Kessel weg gerundet', () => {
    const k = haus(4, 4, 1, [['ak150', 0, 0, 0]]);
    expect(vorschlagMultizyklon(k, 0)).toEqual(dm('mc202', 26, 0, 0));
    expect(vorschlagAschebehaelter(k, 0)).toEqual(dm('at400', 6, 12, 0));
    const gedreht = haus(4, 4, 1, [['ak150', 0, 0, 90]]);
    expect(vorschlagMultizyklon(gedreht, 0)).toEqual(dm('mc202', 0, -26, 90));
    const ra = haus(4, 4, 1, [['ra30', 0, 0, 0]]);
    expect(vorschlagAschebehaelter(ra, 0)).toEqual(dm('at40', 11, 0, 0));
    const mitTonne = fuegeGeraetEin(ra, vorschlagAschebehaelter(ra, 0), 1).konfig;
    expect(hinweise(mitTonne, 'P1')).toEqual([]);
    expect(hinweise(mitTonne, 'P4')).toEqual([]);
    // Kein Multizyklon für einen kleinen Kessel; ein Index ohne Kessel ist ein Fehler.
    expect(vorschlagMultizyklon(haus(2, 1, 1, [['ak30', -40, 15]]), 0)).toBeNull();
    expect(() => vorschlagMultizyklon(k, 3)).toThrow(Error);
    expect(() => vorschlagAschebehaelter(haus(4, 4, 1, [['at40', 0, 0]]), 0)).toThrow(Error);
  });

  it('test_vorschlaege: nicht frei → erste freie Stelle statt des Wunschplatzes', () => {
    const k = haus(2, 1, 1, [['ak150', 0, 0, 90]]);
    // Der Wunschplatz (z = −2,6 m, gedreht) ragt aus dem 2×1 heraus.
    const v = vorschlagMultizyklon(k, 0);
    expect(pruefeLage(k, null, v).ok).toBe(true);
    expect(v.modell).toBe('mc202');
  });

  it('test_ae26_vorschlag_ohne_neue_warnung: alle 19 Kessel in 4 Drehungen', () => {
    const kessel = [
      'ak30', 'ak50', 'ak60', 'ak75', 'ak100', 'ak150', 'ak200', 'ak300', 'ak400', 'ak500', 'ak600', 'ak800', 'ak1000',
      'ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100',
    ];
    for (const modell of kessel) {
      for (const drehung of [0, 90, 180, 270]) {
        const allein = fuegeGeraetEin(setzeLagen(erzeugeKonfiguration(4, 4), 2), dm(modell, 0, 0, drehung), 0);
        expect(allein.ok, `${modell} ${drehung}`).toBe(true);
        let k = allein.konfig;
        const mz = vorschlagMultizyklon(k, 0);
        if (mz !== null) {
          const r = fuegeGeraetEin(k, mz, geraeteListe(k).length);
          expect(r.ok, `${modell} ${drehung} Multizyklon`).toBe(true);
          k = r.konfig;
        }
        const ab = vorschlagAschebehaelter(k, 0);
        const rb = fuegeGeraetEin(k, ab, geraeteListe(k).length);
        expect(rb.ok, `${modell} ${drehung} Aschebehälter`).toBe(true);
        k = rb.konfig;
        const unerwuenscht = pruefhinweise(k).filter((h) => ['P1', 'P2', 'P5', 'P6'].includes(h.nr) || (h.index === 0 && ['P3', 'P4'].includes(h.nr)));
        expect(unerwuenscht, `${modell} ${drehung}`).toEqual([]);
      }
    }
  });

  it('geraeteTeile: Maße in Metern für die 3D-Ansicht', () => {
    const k = haus(4, 4, 1, [['ak150', 10, -20, 90], ['at400', 0, 30, 0]]);
    const [kessel, tonne] = geraeteTeile(k);
    expect(kessel).toMatchObject({ index: 0, modell: 'ak150', typ: 'kessel', bezeichnung: eintrag('ak150').bezeichnung, drehung: 90, geschaetzt: false });
    expect(kessel.mitte).toEqual({ x_m: 1, z_m: -2 });
    expect(kessel.breite_m).toBeCloseTo(1.562, 9);
    expect(kessel.laenge_m).toBeCloseTo(2.38, 9);
    expect(kessel.hoehe_m).toBeCloseTo(1.78, 9);
    expect(kessel.korpusBreite_m).toBeCloseTo(1.4, 9);
    expect(kessel.hoeheGeblaese_m).toBeCloseTo(2.405, 9);
    expect(kessel.abgasrohr_m).toBeCloseTo(0.3, 9);
    expect(kessel.einschubAbstand_m).toBeCloseTo(1.328, 9);
    expect(kessel.wandstreifenTiefe_m).toBeCloseTo(0.4, 9);
    expect(tonne).toMatchObject({ index: 1, typ: 'aschebehaelter', form: 'fahrbar', geschaetzt: true });
    expect(tonne.breite_m).toBeCloseTo(0.8, 9);
    expect(tonne.laenge_m).toBeCloseTo(1.0, 9);
  });
});

describe('Aufstellung: Spiegeln (D1)', () => {
  it('test_spiegeln: Aschetür-Fläche liegt gespiegelt bei lokal −z, Grundfläche bleibt', () => {
    const k = haus(4, 4, 1, [['ak150', 0, 0, 0]]);
    const r = spiegleGeraet(k, 0);
    expect(r.ok).toBe(true);
    expect(geraeteListe(r.konfig)[0].gespiegelt).toBe(true);
    const tuer = wartungsflaechen(r.konfig).find((f) => f.art === 'aschetuer');
    erwarteRechteck(tuer.rechteck, [-0.31, 1.19, -2.181, -0.781]);
    erwarteRechteck(geraetGrundflaeche(geraeteListe(r.konfig)[0]), [-1.19, 1.19, -0.781, 0.781]);
    expect(geraeteListe(spiegleGeraet(r.konfig, 0).konfig)[0].gespiegelt).toBe(false);
    expect(vorschlagAschebehaelter(r.konfig, 0)).toEqual(dm('at400', 6, -12, 0));
  });

  it('test_spiegeln: spiegeln bewegt nur das gewählte Gerät, auch bei zugeordnetem Behälter', () => {
    const k = haus(4, 4, 1, [['ak150', 0, 0, 0], ['at400', 6, 12, 0]]);
    const r = spiegleGeraet(k, 0);
    expect(geraeteListe(r.konfig)[1]).toBe(geraeteListe(k)[1]);
    // Der Behälter steht nun auf der „falschen“ Seite: Aschetür-Fläche frei, aber kein zugeordneter Behälter darin nötig.
    expect(r.ok).toBe(true);
    expect(() => spiegleGeraet(k, 5)).toThrow(Error);
  });
});
