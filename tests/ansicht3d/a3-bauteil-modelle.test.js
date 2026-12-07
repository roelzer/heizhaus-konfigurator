// Neue Bauteile in 3D (A28, DESIGN.md §22.5, Bauplan A3-T2). Läuft in Node ohne WebGL.
// Maße von Hand aus dem Bauplan A3-T1 (B × L × H in mm), z. B. pu5000 1600 × 1600 × 2800, sb4060 4000 × 6000 × 300.
import { describe, it, expect } from 'vitest';
import { Box3, LineDashedMaterial, LineSegments, Mesh } from 'three';
import tokens from '../../design/tokens.json';
import { erzeugeKonfiguration, fuegeGeraetEin } from '../../src/logik/konfiguration.js';
import { geraeteTeile, geraetGrundflaeche, geraeteListe } from '../../src/logik/aufstellung.js';
import { baueBauteilModell } from '../../src/ansicht3d/bauteil-modelle.js';
import { baueGeraetModell } from '../../src/ansicht3d/geraete-modelle.js';

const NEUE = {
  pu2000: { typ: 'puffer', hoehe: 2.49 },
  pu5000: { typ: 'puffer', hoehe: 2.8 },
  pu10000: { typ: 'puffer', hoehe: 5.3 },
  vt2000: { typ: 'verteiler', hoehe: 0.8 },
  dh400: { typ: 'druckhaltung', hoehe: 1.65 },
  sb2660: { typ: 'schubboden', hoehe: 0.3 },
  sb4060: { typ: 'schubboden', hoehe: 0.3 },
  sn200: { typ: 'schnecke', hoehe: 0.4 },
  sn250: { typ: 'schnecke', hoehe: 0.45 },
  zr200: { typ: 'zellenradschleuse', hoehe: 0.7 },
  zr250: { typ: 'zellenradschleuse', hoehe: 0.8 },
  bt3000: { typ: 'befuelltrog', hoehe: 0.8 },
  ha3: { typ: 'hydraulikaggregat', hoehe: 0.9 },
};
const GROSSES_HAUS = erzeugeKonfiguration(4, 4);

function aufstellen(modell, drehung = 0, gespiegelt = false) {
  const erg = fuegeGeraetEin(GROSSES_HAUS, { modell, x_dm: 0, z_dm: 0, drehung, gespiegelt }, 0);
  expect(erg.ok, `${modell} bei ${drehung}° passt ins Haus`).toBe(true);
  const [teil] = geraeteTeile(erg.konfig);
  return { konfig: erg.konfig, teil };
}

function huelle(gruppe) {
  gruppe.updateMatrixWorld(true);
  const b = new Box3();
  gruppe.traverse((o) => { if (o instanceof Mesh) b.union(new Box3().setFromObject(o, true)); });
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

describe('baueBauteilModell (A28)', () => {
  it('test_a28_bauteile_3d: alle neuen Typen × 4 Drehungen (auch gespiegelt) liegen in der Grundfläche, Unterkante 0, Oberkante = Höhe, ≤ 2000 Dreiecke', () => {
    expect(new Set(Object.values(NEUE).map((n) => n.typ)).size).toBe(8);
    for (const [modell, soll] of Object.entries(NEUE)) {
      for (const gespiegelt of [false, true]) {
        for (const drehung of [0, 90, 180, 270]) {
          const { konfig, teil } = aufstellen(modell, drehung, gespiegelt);
          expect(teil.typ).toBe(soll.typ);
          const gruppe = baueBauteilModell(teil);
          const b = huelle(gruppe);
          const name = `${modell} ${drehung}°${gespiegelt ? ' gespiegelt' : ''}`;
          expect(innerhalb(b, geraetGrundflaeche(geraeteListe(konfig)[0])), name).toBe(true);
          expect(b.min.y, `${name} Unterkante`).toBeCloseTo(0, 6);
          expect(b.max.y, `${name} Oberkante`).toBeCloseTo(soll.hoehe, 6);
          expect(dreiecke(gruppe), name).toBeLessThanOrEqual(2000);
        }
      }
    }
  });

  it('test_a28_weiche: baueGeraetModell zeichnet die neuen Typen über bauteil-modelle (Gruppe „geraet“ mit Index, Modell, Typ)', () => {
    const { teil } = aufstellen('pu5000', 90);
    const gruppe = baueGeraetModell(teil);
    expect(gruppe.name).toBe('geraet');
    expect(gruppe.userData).toEqual({ geraetIndex: 0, modell: 'pu5000', typ: 'puffer' });
    const b = huelle(gruppe);
    // pu5000: 1,6 × 1,6 m um die Mitte (0; 0), 2,8 m hoch.
    expect(b.max.y).toBeCloseTo(2.8, 6);
    expect(b.min.x).toBeGreaterThanOrEqual(-0.8 - 1e-6);
    expect(b.max.x).toBeLessThanOrEqual(0.8 + 1e-6);
  });

  it('test_a28_geschaetzt_gestrichelt: geschätzte Maße → jede Kontur der neuen Bauteile gestrichelt', () => {
    for (const modell of Object.keys(NEUE)) {
      const { teil } = aufstellen(modell);
      expect(teil.geschaetzt, modell).toBe(true);
      const linien = [];
      baueBauteilModell(teil).traverse((o) => { if (o instanceof LineSegments && o.name === 'kontur') linien.push(o); });
      expect(linien.length, modell).toBeGreaterThan(0);
      for (const l of linien) expect(l.material, modell).toBeInstanceOf(LineDashedMaterial);
    }
  });

  it('test_a28_farben: Puffer, Verteiler und Druckhaltung in hydraulik, Schubboden-Oberseite in hackgut (DESIGN §22.5)', () => {
    const farbenVon = (modell) => {
      const farben = new Set();
      baueBauteilModell(aufstellen(modell).teil).traverse((o) => {
        if (o instanceof Mesh) farben.add(`#${o.material.color.getHexString()}`.toUpperCase());
      });
      return farben;
    };
    for (const modell of ['pu5000', 'vt2000', 'dh400']) {
      expect(farbenVon(modell).has(tokens.geraete3d.hydraulik.wert), modell).toBe(true);
    }
    expect(farbenVon('sb4060').has(tokens.geraete3d.hackgut.wert)).toBe(true);
    expect(farbenVon('pu5000').has(tokens.geraete3d.hackgut.wert)).toBe(false);
  });

  it('test_a28_schubstangen: der Schubboden hat Längslinien (Schubstangen) auf der Oberseite entlang der Länge', () => {
    const { teil } = aufstellen('sb4060');
    const stangen = [];
    const gruppe = baueBauteilModell(teil);
    gruppe.updateMatrixWorld(true);
    gruppe.traverse((o) => { if (o.name === 'schubstangen') stangen.push(o); });
    expect(stangen).toHaveLength(1);
    const b = new Box3().setFromObject(stangen[0], true);
    // Länge 6 m entlang lokal x (Drehung 0 = Welt x), alle Linien auf der Oberseite 0,3 m.
    expect(b.max.x - b.min.x).toBeCloseTo(6, 6);
    expect(b.min.y).toBeCloseTo(0.3, 6);
    expect(b.max.y).toBeCloseTo(0.3, 6);
  });

  it('test_a28_unbekannter_typ: ein Kessel-Teil an baueBauteilModell → sichtbarer Fehler', () => {
    const erg = fuegeGeraetEin(GROSSES_HAUS, { modell: 'ak150', x_dm: 0, z_dm: 0, drehung: 0, gespiegelt: false }, 0);
    const [teil] = geraeteTeile(erg.konfig);
    expect(() => baueBauteilModell(teil)).toThrow(/Bauteil.*„kessel“/);
  });
});
