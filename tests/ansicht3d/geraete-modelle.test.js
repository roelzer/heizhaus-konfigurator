// Gerätemodelle in 3D (A15, DESIGN.md §14, ARCHITEKTUR §6.2 AE-29/AE-30/AE-36). Läuft in Node ohne WebGL.
// Maße von Hand aus dem Katalog hergeleitet (ak150: Einbringmaß 1400 × 2180 × 1780 mm, Aufstellmaß
// 1562 × 2380 mm, Einschubabstand 1328 mm, Wandstreifen 400 mm, Gebläse-Achse 2405 mm, Abgasrohr Ø 300 mm).
import { describe, it, expect } from 'vitest';
import { Box3, Mesh } from 'three';
import tokens from '../../design/tokens.json';
import { modelle, eintrag } from '../../src/katalog/katalog.js';
import { erzeugeKonfiguration, fuegeGeraetEin } from '../../src/logik/konfiguration.js';
import { geraeteTeile, geraetGrundflaeche, wartungsflaechen, geraeteListe } from '../../src/logik/aufstellung.js';
import { baueGeraetModell } from '../../src/ansicht3d/geraete-modelle.js';
import { METER_JE_MUSTERPIXEL } from '../../src/ansicht3d/linien.js';

const KESSEL = modelle().filter((m) => eintrag(m).typ === 'kessel');
// Übergang Auftrag 3: neue Bauteil-Typen haben eigene Modelle (A3-T2); hier nur die drei bisherigen Typen.
const BISHERIGE = modelle().filter((m) => ['kessel', 'multizyklon', 'aschebehaelter'].includes(eintrag(m).typ));
const GROSSES_HAUS = erzeugeKonfiguration(4, 4);

/** Ein Gerät in ein 4×4-Haus setzen (Lage bei Drehung 0 und 180 gleich, die Grundfläche passt immer hinein). */
function aufstellen(modell, drehung = 0, gespiegelt = false, x_dm = 0, z_dm = 0) {
  const erg = fuegeGeraetEin(GROSSES_HAUS, { modell, x_dm, z_dm, drehung, gespiegelt }, 0);
  expect(erg.ok, `${modell} bei ${drehung}° passt ins Haus`).toBe(true);
  const [teil] = geraeteTeile(erg.konfig);
  const gruppe = baueGeraetModell(teil);
  gruppe.updateMatrixWorld(true);
  return { konfig: erg.konfig, teil, gruppe };
}

function teile(gruppe, ...namen) {
  const aus = [];
  gruppe.traverse((o) => { if (o instanceof Mesh && namen.includes(o.userData.teil)) aus.push(o); });
  return aus;
}

function huelle(objekte) {
  const b = new Box3();
  for (const o of objekte) b.union(new Box3().setFromObject(o, true));
  return b;
}

function dreiecke(gruppe) {
  let n = 0;
  gruppe.traverse((o) => {
    if (o instanceof Mesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
  });
  return n;
}

const innerhalb = (b, f, t = 1e-6) => b.min.x >= f.minX_m - t && b.max.x <= f.maxX_m + t
  && b.min.z >= f.minZ_m - t && b.max.z <= f.maxZ_m + t;

const GEPRUEFT = {
  kessel: ['sockel', 'korpus', 'geblaese', 'schaltkasten'],
  multizyklon: ['fuss', 'zylinder', 'kegel', 'aschetonne'],
  aschebehaelter: ['korpus', 'rad', 'buegel'],
};

describe('baueGeraetModell', () => {
  it('test_a15_geraet_im_grundriss: alle Kessel, Multizyklone und Aschebehälter × 4 Drehungen liegen im Grundriss in der Grundfläche, Unterkante y = 0', () => {
    expect(BISHERIGE).toHaveLength(27);
    for (const modell of BISHERIGE) {
      for (const drehung of [0, 90, 180, 270]) {
        const { konfig, teil, gruppe } = aufstellen(modell, drehung);
        const flaeche = geraetGrundflaeche(geraeteListe(konfig)[0]);
        const b = huelle(teile(gruppe, ...GEPRUEFT[teil.typ]));
        expect(innerhalb(b, flaeche), `${modell} ${drehung}°`).toBe(true);
        expect(b.min.y, `${modell} Unterkante`).toBeCloseTo(0, 6);
      }
    }
  });

  it('test_a15_geraet_im_grundriss_gespiegelt: auch gespiegelte Kessel bleiben in der Grundfläche', () => {
    for (const modell of KESSEL) {
      for (const drehung of [0, 90, 180, 270]) {
        const { konfig, teil, gruppe } = aufstellen(modell, drehung, true);
        const b = huelle(teile(gruppe, ...GEPRUEFT[teil.typ]));
        expect(innerhalb(b, geraetGrundflaeche(geraeteListe(konfig)[0])), `${modell} ${drehung}° gespiegelt`).toBe(true);
      }
    }
  });

  it('test_a15_teile_je_typ: jeder Typ trägt die vereinbarten Teilnamen in userData.teil', () => {
    const namen = (gruppe) => {
      const menge = new Set();
      gruppe.traverse((o) => { if (o.userData.teil !== undefined) menge.add(o.userData.teil); });
      return menge;
    };
    const soll = {
      ak150: ['sockel', 'korpus', 'tuer', 'schauglas', 'aschetuer', 'stoker', 'zellenradschleuse', 'geblaese', 'abgasrohr', 'schaltkasten', 'griffleiste', 'schleusenmotor', 'geblaesemotor'],
      ra30: ['sockel', 'korpus', 'tuer', 'schauglas', 'aschetuer', 'stoker', 'zellenradschleuse', 'geblaese', 'abgasrohr', 'schaltkasten'],
      mc202: ['fuss', 'zylinder', 'kegel', 'stutzen', 'aschetonne'],
      at40: ['korpus'],
      at400: ['korpus', 'rad', 'buegel'],
    };
    for (const [modell, erwartet] of Object.entries(soll)) {
      const vorhanden = namen(aufstellen(modell).gruppe);
      for (const name of erwartet) expect(vorhanden.has(name), `${modell} hat ${name}`).toBe(true);
    }
    expect(namen(aufstellen('at40').gruppe).has('rad')).toBe(false);
  });

  it('test_a15_dreiecke: kein Gerätemodell hat mehr als 2000 Dreiecke', () => {
    for (const modell of BISHERIGE) {
      expect(dreiecke(aufstellen(modell).gruppe), modell).toBeLessThanOrEqual(2000);
    }
  });

  it('test_a15_einschub_im_bereich: Stoker, Zellenradschleuse und Schleusenmotor liegen in der Einschub-Wartungsfläche (19 Kessel × 4 Drehungen)', () => {
    expect(KESSEL).toHaveLength(19);
    for (const modell of KESSEL) {
      for (const drehung of [0, 90, 180, 270]) {
        const { konfig, gruppe } = aufstellen(modell, drehung);
        const einschub = wartungsflaechen(konfig).find((f) => f.art === 'einschub');
        const b = huelle(teile(gruppe, 'stoker', 'zellenradschleuse', 'schleusenmotor'));
        expect(innerhalb(b, einschub.rechteck), `${modell} ${drehung}°`).toBe(true);
      }
    }
  });

  it('test_a15_e1_korpuslaenge: der Korpus ist so lang wie die Grundfläche (max aus Aufstell- und Einbringlänge): ak30 1,44 m, ak150 2,38 m', () => {
    const ak30 = huelle(teile(aufstellen('ak30').gruppe, 'korpus'));
    expect(ak30.max.x - ak30.min.x).toBeCloseTo(1.44, 6);
    expect(ak30.max.z - ak30.min.z).toBeCloseTo(0.68, 6);
    const ak150 = huelle(teile(aufstellen('ak150').gruppe, 'korpus'));
    expect(ak150.min.x).toBeCloseTo(-1.19, 6);
    expect(ak150.max.x).toBeCloseTo(1.19, 6);
    expect(ak150.min.z).toBeCloseTo(-0.7, 6);
    expect(ak150.max.z).toBeCloseTo(0.7, 6);
    expect(ak150.max.y).toBeCloseTo(1.78, 6);
    expect(ak150.min.y).toBeCloseTo(tokens.geraete3d.sockelHoehe_m, 6);
  });

  it('test_a15_ak150_anbauteile: Einschub-Strang, Gebläse, Abgasrohr und Schaltkasten an den Stellen aus Design §14', () => {
    const { gruppe } = aufstellen('ak150');
    // Einschub-Strang: Länge 1,328 − 0,4 = 0,928 m, endet an der Stirnseite x = −1,19, Rohr Ø 0,35 ab 0,65 m.
    const strang = huelle(teile(gruppe, 'stoker', 'zellenradschleuse'));
    expect(strang.min.x).toBeCloseTo(-1.19 - 0.928, 6);
    expect(strang.max.x).toBeCloseTo(-1.19, 6);
    const rohr = huelle(teile(gruppe, 'stoker'));
    expect(rohr.min.y).toBeCloseTo(0.65, 6);
    expect(rohr.max.y).toBeCloseTo(1.0, 6);
    // Gebläse: Ø 0,30 + 0,15 = 0,45 m, Achse 2,405 m, Länge 0,28 · 2,38 am Gebläse-Ende.
    const geblaese = huelle(teile(gruppe, 'geblaese').filter((m) => m.geometry.type === 'CylinderGeometry'));
    expect(geblaese.min.y).toBeCloseTo(2.405 - 0.225, 6);
    expect(geblaese.max.y).toBeCloseTo(2.405 + 0.225, 6);
    expect(geblaese.max.x).toBeCloseTo(1.19, 6);
    expect(geblaese.min.x).toBeCloseTo(1.19 - 0.28 * 2.38, 6);
    // Abgasrohr: Ø 0,30 waagerecht 0,6 m über das Gebläse-Ende hinaus.
    const abgas = huelle(teile(gruppe, 'abgasrohr'));
    expect(abgas.min.x).toBeCloseTo(1.19, 6);
    expect(abgas.max.x).toBeCloseTo(1.79, 6);
    expect(abgas.max.y - abgas.min.y).toBeCloseTo(0.3, 6);
    // Schaltkasten auf der Ascheseite (+z) im Rand (1,562 − 1,4) / 2 = 0,081 m, oben auf Höhe der Türoberkante:
    // 1,78 − 0,10 · (1,78 − 0,08) = 1,61 m.
    const kasten = huelle(teile(gruppe, 'schaltkasten'));
    expect(kasten.min.z).toBeCloseTo(0.7, 6);
    expect(kasten.max.z).toBeCloseTo(0.781, 6);
    expect(kasten.max.x).toBeCloseTo(1.19, 6);
    expect(kasten.min.x).toBeCloseTo(1.19 - 0.4, 6);
    expect(kasten.max.y).toBeCloseTo(1.61, 6);
    expect(kasten.min.y).toBeCloseTo(1.61 - 0.6, 6);
  });

  it('test_a15_tuer_ueber_stoker: die Feuerraumtür endet unten mindestens 5 cm über dem Stoker (alle Kessel)', () => {
    for (const modell of KESSEL) {
      const { gruppe, teil } = aufstellen(modell);
      const stoker = huelle(teile(gruppe, 'stoker'));
      const tuer = huelle(teile(gruppe, 'tuer'));
      expect(tuer.max.y - tuer.min.y, `${modell} Türhöhe`).toBeGreaterThan(0);
      expect(tuer.min.y, `${modell} Tür über Stoker`).toBeGreaterThanOrEqual(stoker.max.y + tokens.geraete3d.teile.tuerAbstandStoker_m - 1e-6);
      expect(tuer.max.y).toBeLessThan(teil.hoehe_m);
    }
  });

  it('test_a15_drehung: ak150 bei 90° liegt der Korpus längs z, die Einschubseite zeigt nach +z', () => {
    const { gruppe } = aufstellen('ak150', 90);
    const korpus = huelle(teile(gruppe, 'korpus'));
    expect(korpus.min.z).toBeCloseTo(-1.19, 6);
    expect(korpus.max.z).toBeCloseTo(1.19, 6);
    expect(korpus.max.x).toBeCloseTo(0.7, 6);
    const strang = huelle(teile(gruppe, 'stoker', 'zellenradschleuse'));
    expect(strang.max.z).toBeCloseTo(1.19 + 0.928, 6);
  });

  it('test_spiegeln: gespiegelt liegen Schaltkasten und Aschetür auf −z, Einschub und Gebläse bleiben', () => {
    const { gruppe } = aufstellen('ak150', 0, true);
    const kasten = huelle(teile(gruppe, 'schaltkasten'));
    expect(kasten.min.z).toBeCloseTo(-0.781, 6);
    expect(kasten.max.z).toBeCloseTo(-0.7, 6);
    const tuer = huelle(teile(gruppe, 'aschetuer'));
    expect(tuer.max.z).toBeLessThanOrEqual(-0.7 + 1e-6);
    expect(huelle(teile(gruppe, 'stoker')).max.x).toBeCloseTo(-1.19, 6);
    expect(huelle(teile(gruppe, 'geblaese')).max.x).toBeCloseTo(1.19, 6);
  });

  it('test_a15_geschaetzt: nur Geräte mit geschätzten Maßen haben eine gestrichelte Kontur', () => {
    const striche = (gruppe) => {
      const arten = new Set();
      gruppe.traverse((o) => { if (o.isLineSegments) arten.add(Boolean(o.material.isLineDashedMaterial)); });
      return arten;
    };
    const geschaetzt = aufstellen('at400');
    expect(geschaetzt.teil.geschaetzt).toBe(true);
    expect([...striche(geschaetzt.gruppe)]).toEqual([true]);
    const dash = [];
    geschaetzt.gruppe.traverse((o) => { if (o.isLineSegments) dash.push(o.material.dashSize); });
    expect(dash[0]).toBeCloseTo(tokens.geraete3d.geschaetztKante.strich_px * METER_JE_MUSTERPIXEL, 6);
    const gemessen = KESSEL.map((m) => aufstellen(m)).find((a) => !a.teil.geschaetzt);
    expect([...striche(gemessen.gruppe)]).toEqual([false]);
  });

  it('test_a15_gruppe: Name, Zuordnung, Lage und Drehung der Gerätegruppe', () => {
    const { gruppe } = aufstellen('ak150', 90, false, 25, -10);
    expect(gruppe.name).toBe('geraet');
    expect(gruppe.userData).toMatchObject({ geraetIndex: 0, modell: 'ak150' });
    expect(gruppe.position.x).toBeCloseTo(2.5, 9);
    expect(gruppe.position.z).toBeCloseTo(-1, 9);
    expect(gruppe.rotation.y).toBeCloseTo(Math.PI / 2, 9);
  });

  it('ein Teil mit unbekanntem Typ wird abgewiesen', () => {
    const { teil } = aufstellen('ak30');
    expect(() => baueGeraetModell({ ...teil, typ: 'ofen' })).toThrow(/ofen/);
  });
});
