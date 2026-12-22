// Geneigtes Dach in 3D (A21, F6; Umbau 2026-12-21: Pult-/Satteldach 5° aus Sandwich-Trapezblech statt Attika-Flachdach).
// Läuft in Node ohne WebGL: geprüft werden Namen, Hüllquader und Eckpunkte. Erwartete Werte von Hand hergeleitet:
// Wandlänge 6,058 (halbe 3,029), Wanddicke 0,15, Wandhöhe 2,591, Platte 0,25, tan 5° = 0,0874887, Paneel senkrecht
// 0,12 / cos 5° = 0,1204584, Überstand 0,30 Traufe / 0,15 Ortgang. Oberseite = Wandoberkante + tan 5° · Abstand von der
// Traufwand-Außenseite + 0,1204584; Unterseite = Oberseite − 0,1204584. Darstellungsmaße aus design/tokens.json
// (Rippe 0,04 breit / 0,035 hoch, Rinne Ø 0,15, Fallrohr Ø 0,10, Wandabstand 0,04, Ortgangblech 0,03).
import { describe, it, expect } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen,
} from '../../src/logik/konfiguration.js';
import { dachAufbau } from '../../src/logik/dach.js';
import { baueDachaufbau } from '../../src/ansicht3d/dach-modell.js';

const TAN5 = Math.tan((5 * Math.PI) / 180);
const PANEEL = 0.12 / Math.cos((5 * Math.PI) / 180);
const WAND = 2.591;

const mitDach = (x, z, lagen = 1) => setzeDach(setzeLagen(setzeAlleWaende(erzeugeKonfiguration(x, z)), lagen), true);

function modell(x, z, lagen = 1) {
  const konfig = mitDach(x, z, lagen);
  const aufbau = dachAufbau(konfig);
  return { aufbau, gruppe: baueDachaufbau(aufbau) };
}

const kinder = (gruppe, name) => gruppe.children.filter((o) => o.name === name);
const box = (objekt) => new Box3().setFromObject(objekt, true);
const vereint = (liste) => liste.map(box).reduce((a, b) => a.union(b), new Box3());
const mitte = (b) => b.getCenter(new Vector3());

function eckpunkte(mesh) {
  const p = mesh.geometry.getAttribute('position');
  const aus = [];
  for (let i = 0; i < p.count; i += 1) aus.push({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) });
  return aus;
}

const GENAU = 4; // Float32 in den Eckpunkten: vier Nachkommastellen genügen

describe('baueDachaufbau', () => {
  it('test_a21_namen: genau die Teile dach, trapezrippe, ortgang, giebel, rinne, fallrohr – keine Planzeichen, kein Attika', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    for (const gruppe of [baueDachaufbau(aufbau), baueDachaufbau(aufbau, { beschriftung: true })]) {
      const namen = new Set(gruppe.children.map((o) => o.name));
      expect([...namen].sort()).toEqual(['dach', 'fallrohr', 'giebel', 'ortgang', 'rinne', 'trapezrippe']);
    }
  });

  it('test_a21_dach_pult_2x1: ein Paneel, anklickbar als „dach“, Hülle von Hand (Überstände, Höhen)', () => {
    const { gruppe } = modell(2, 1);
    const dach = kinder(gruppe, 'dach');
    expect(dach).toHaveLength(1);
    expect(dach[0].userData.trefferArt).toBe('dach');
    const b = box(dach[0]);
    // Grundriss: x ± 6,208 (6,058 + 0,15 Ortgang); z von −3,179 (Pultfirst + 0,15) bis 3,329 (Traufe + 0,30).
    expect(b.min.x).toBeCloseTo(-6.208, GENAU);
    expect(b.max.x).toBeCloseTo(6.208, GENAU);
    expect(b.min.z).toBeCloseTo(-3.179, GENAU);
    expect(b.max.z).toBeCloseTo(3.329, GENAU);
    // Höchste Oberseite am Pultfirst-Rand: 2,591 + 6,208 · 0,0874887 + 0,1204584 = 3,254588.
    expect(b.max.y).toBeCloseTo(3.254588, GENAU);
    // Tiefste Unterseite an der Traufkante: 2,591 − 0,30 · 0,0874887 = 2,5647534.
    expect(b.min.y).toBeCloseTo(2.5647534, GENAU);
  });

  it('test_a21_dach_sattel_2x2: zwei Paneele, First in der Mitte (z = 0) auf 3,2414647, Traufen auf 2,6852118', () => {
    const { gruppe } = modell(2, 2);
    const dach = kinder(gruppe, 'dach');
    expect(dach).toHaveLength(2);
    expect(dach.every((d) => d.userData.trefferArt === 'dach')).toBe(true);
    const boxen = dach.map(box).sort((a, c) => a.min.z - c.min.z);
    // hinten: z −6,358 … 0; vorne: 0 … 6,358; beide steigen zur Mitte auf 2,591 + 6,058 · 0,0874887 + 0,1204584.
    expect(boxen[0].min.z).toBeCloseTo(-6.358, GENAU);
    expect(boxen[0].max.z).toBeCloseTo(0, GENAU);
    expect(boxen[1].min.z).toBeCloseTo(0, GENAU);
    expect(boxen[1].max.z).toBeCloseTo(6.358, GENAU);
    for (const b of boxen) {
      expect(b.max.y).toBeCloseTo(3.2414647, GENAU);
      expect(b.min.y).toBeCloseTo(2.5647534, GENAU);
      expect(b.min.x).toBeCloseTo(-6.208, GENAU);
      expect(b.max.x).toBeCloseTo(6.208, GENAU);
    }
  });

  it('test_a21_dach_achse_x: 1×2 fällt nach +x, Pultfirst links', () => {
    const { gruppe } = modell(1, 2);
    const b = box(kinder(gruppe, 'dach')[0]);
    expect(b.min.x).toBeCloseTo(-3.179, GENAU);
    expect(b.max.x).toBeCloseTo(3.329, GENAU);
    expect(b.min.z).toBeCloseTo(-6.208, GENAU);
    expect(b.max.z).toBeCloseTo(6.208, GENAU);
    expect(b.max.y).toBeCloseTo(3.254588, GENAU);
  });

  it('test_a21_dach_eckpunkte_auf_der_formel: jeder Eckpunkt der Paneele liegt auf Ober- oder Unterseite nach der Formel (Pult, Sattel, beide Achsen)', () => {
    for (const [x, z] of [[2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [1, 1]]) {
      const { gruppe } = modell(x, z);
      const achseZ = z <= x;
      const quer = achseZ ? z : x;
      const halbQuer = (quer * 6.058) / 2;
      for (const paneel of kinder(gruppe, 'dach')) {
        for (const p of eckpunkte(paneel)) {
          const q = achseZ ? p.z : p.x;
          const abstand = quer === 1 ? halbQuer - q : halbQuer - Math.abs(q);
          const oben = WAND + TAN5 * abstand + PANEEL;
          const dicke = oben - p.y;
          expect(Math.min(Math.abs(dicke), Math.abs(dicke - PANEEL)), `${x}×${z} (${p.x}; ${p.z}) y ${p.y}`).toBeLessThan(1e-4);
        }
      }
    }
  });

  it('test_a21_dachaufbau_2_lagen: das ganze Dach sitzt 2,591 m höher', () => {
    const { gruppe } = modell(2, 1, 2);
    const b = box(kinder(gruppe, 'dach')[0]);
    // 2 · 2,591 + 6,208 · 0,0874887 + 0,1204584 = 5,845588; tiefste Unterseite 5,182 − 0,0262466 = 5,1557534.
    expect(b.max.y).toBeCloseTo(5.845588, GENAU);
    expect(b.min.y).toBeCloseTo(5.1557534, GENAU);
    // Fallrohr geht trotzdem bis Unterkante Bodenplatte.
    const rohre = vereint(kinder(gruppe, 'fallrohr'));
    expect(rohre.min.y).toBeCloseTo(-0.25, GENAU);
  });

  it('test_a21_trapezrippe: Hochsicken im Rippenabstand 0,333 über die ganze Länge, 0,035 über der Dachfläche', () => {
    const { gruppe } = modell(2, 1);
    const rippen = kinder(gruppe, 'trapezrippe');
    expect(rippen).toHaveLength(1);
    const b = box(rippen[0]);
    // Länge entlang 12,416: 37 Rippen im Abstand 0,333 (37,28), mittig → Spanne 36 · 0,333 + 0,04 = 12,028 → ± 6,014.
    expect(b.min.x).toBeCloseTo(-6.014, GENAU);
    expect(b.max.x).toBeCloseTo(6.014, GENAU);
    // Rippen reichen in Fallrichtung über das ganze Paneel; höchster Punkt 3,254588 + 0,035.
    expect(b.min.z).toBeCloseTo(-3.179, GENAU);
    expect(b.max.z).toBeCloseTo(3.329, GENAU);
    expect(b.max.y).toBeCloseTo(3.289588, GENAU);
    // Anzahl Rippen: verschiedene x-Mitten der Eckpunkte, Abstand je 0,333.
    const xs = [...new Set(eckpunkte(rippen[0]).map((p) => Math.round(p.x * 1000)))].sort((a, c) => a - c);
    const mitten = xs.filter((_, i) => i % 2 === 0).map((v, i) => v + (xs[2 * i + 1] - v) / 2);
    expect(mitten).toHaveLength(37);
    for (let i = 1; i < mitten.length; i += 1) expect(mitten[i] - mitten[i - 1]).toBeCloseTo(333, 0);
  });

  it('test_a21_trapezrippe_anzahl_rundet_ab: 4×1 → Länge 24,532 / 0,333 = 73,67 → 73 Rippen (nicht 74), Spanne 72 · 0,333 + 0,04', () => {
    const b = box(kinder(modell(4, 1).gruppe, 'trapezrippe')[0]);
    expect(b.min.x).toBeCloseTo(-12.008, GENAU);
    expect(b.max.x).toBeCloseTo(12.008, GENAU);
  });

  it('test_a21_ortgang: Ortgangbleche an beiden Giebelseiten, stehen 0,03 m über die Fläche hinaus', () => {
    const { gruppe } = modell(2, 1);
    const orte = kinder(gruppe, 'ortgang');
    expect(orte).toHaveLength(2);
    const b = vereint(orte);
    expect(b.min.x).toBeCloseTo(-6.208 - 0.03, GENAU);
    expect(b.max.x).toBeCloseTo(6.208 + 0.03, GENAU);
    // Oberkante: höchste Oberseite + 0,03 Überstand.
    expect(b.max.y).toBeCloseTo(3.254588 + 0.03, GENAU);
    // Ortgang folgt dem Dach über die ganze Tiefe.
    expect(b.min.z).toBeCloseTo(-3.179, GENAU);
    expect(b.max.z).toBeCloseTo(3.329, GENAU);
    // Sattel: vier Ortgangbleche (zwei je Dachfläche).
    expect(kinder(modell(2, 2).gruppe, 'ortgang')).toHaveLength(4);
  });

  it('test_a21_giebel_pult: zwei Dreiecke an den Ortgängen und die höhere Stirnwand hinten, Wanddicke 0,15', () => {
    const { gruppe } = modell(2, 1);
    const giebel = kinder(gruppe, 'giebel');
    expect(giebel).toHaveLength(3);
    const nach = (seite) => box(giebel.find((g) => g.userData.seite === seite));
    // Ortgänge: außen bei x = ±6,058, 0,15 dick, z ± 3,029, von der Wandoberkante bis 3,1210063 (Unterseite am Pultfirst).
    const rechts = nach('rechts');
    expect(rechts.min.x).toBeCloseTo(5.908, GENAU);
    expect(rechts.max.x).toBeCloseTo(6.058, GENAU);
    expect(rechts.min.z).toBeCloseTo(-3.029, GENAU);
    expect(rechts.max.z).toBeCloseTo(3.029, GENAU);
    expect(rechts.min.y).toBeCloseTo(2.591, GENAU);
    expect(rechts.max.y).toBeCloseTo(3.1210063, GENAU);
    const links = nach('links');
    expect(links.min.x).toBeCloseTo(-6.058, GENAU);
    expect(links.max.x).toBeCloseTo(-5.908, GENAU);
    // Stirnwand unter dem Pultfirst: hinten bei z = −3,029 … −2,879, x ± 6,058, ebenfalls bis 3,1210063.
    const hinten = nach('hinten');
    expect(hinten.min.z).toBeCloseTo(-3.029, GENAU);
    expect(hinten.max.z).toBeCloseTo(-2.879, GENAU);
    expect(hinten.min.x).toBeCloseTo(-6.058, GENAU);
    expect(hinten.max.x).toBeCloseTo(6.058, GENAU);
    expect(hinten.max.y).toBeCloseTo(3.1210063, GENAU);
  });

  it('test_a21_giebel_sattel: nur zwei Giebeldreiecke an den Ortgängen, Spitze in der Mitte', () => {
    const { gruppe } = modell(2, 2);
    const giebel = kinder(gruppe, 'giebel');
    expect(giebel.map((g) => g.userData.seite).sort()).toEqual(['links', 'rechts']);
    for (const g of giebel) {
      const b = box(g);
      expect(b.min.z).toBeCloseTo(-6.058, GENAU);
      expect(b.max.z).toBeCloseTo(6.058, GENAU);
      expect(b.max.y).toBeCloseTo(3.1210063, GENAU);
      expect(b.min.y).toBeCloseTo(2.591, GENAU);
      // Spitze bei z = 0: an der Spitze reicht ein Eckpunkt bis 3,1210063.
      const spitze = eckpunkte(g).filter((p) => Math.abs(p.y - 3.1210063) < 1e-4);
      expect(spitze.length).toBeGreaterThan(0);
      for (const p of spitze) expect(p.z).toBeCloseTo(0, GENAU);
    }
  });

  it('test_a21_giebel_achse_x: 1×2 → Ortgänge hinten und vorne, Stirnwand links', () => {
    const { gruppe } = modell(1, 2);
    const seiten = kinder(gruppe, 'giebel').map((g) => g.userData.seite).sort();
    expect(seiten).toEqual(['hinten', 'links', 'vorne']);
    const links = box(kinder(gruppe, 'giebel').find((g) => g.userData.seite === 'links'));
    expect(links.min.x).toBeCloseTo(-3.029, GENAU);
    expect(links.max.x).toBeCloseTo(-2.879, GENAU);
    expect(links.max.y).toBeCloseTo(3.1210063, GENAU);
  });

  it('test_a21_rinne: Hängerinne Ø 0,15 an der Traufkante, über die ganze Länge, unter der Dachoberseite', () => {
    const { gruppe } = modell(2, 1);
    const rinnen = kinder(gruppe, 'rinne');
    expect(rinnen).toHaveLength(1);
    const b = box(rinnen[0]);
    expect(b.min.x).toBeCloseTo(-6.208, GENAU);
    expect(b.max.x).toBeCloseTo(6.208, GENAU);
    expect(b.max.y - b.min.y).toBeCloseTo(0.15, 3);
    expect(b.max.z - b.min.z).toBeCloseTo(0.15, 3);
    // Mitte vor der Traufkante (z = 3,329), nicht weiter als ihr Durchmesser davon entfernt.
    expect(Math.abs(mitte(b).z - 3.329)).toBeLessThan(0.15);
    // Hängt unter der Dachkante (Oberseite dort 2,6852118) und höher als die Mitte der Wand.
    expect(b.max.y).toBeLessThan(2.6852118);
    expect(b.min.y).toBeGreaterThan(2.3);
    // Sattel: eine Rinne an jeder Traufe.
    expect(kinder(modell(2, 2).gruppe, 'rinne')).toHaveLength(2);
  });

  it('test_a21_fallrohre: senkrechte Rohre Ø 0,10 außen an der Traufwand bis Unterkante Bodenplatte, an den Enden und jedem zweiten Stoß', () => {
    // senkrecht = Teile mit mehr als 2 m Höhe.
    const senkrechte = (gruppe) => kinder(gruppe, 'fallrohr').map(box).filter((b) => b.max.y - b.min.y > 2);
    const lagen = { 1: [-2.729, 2.729], 2: [-5.758, 5.758], 4: [-11.816, 0, 11.816] };
    for (const [n, erwartet] of Object.entries(lagen)) {
      const rohre = senkrechte(modell(Number(n), 1).gruppe).sort((a, c) => mitte(a).x - mitte(c).x);
      expect(rohre, `${n}×1`).toHaveLength(erwartet.length);
      rohre.forEach((b, i) => {
        expect(mitte(b).x, `${n}×1 Rohr ${i}`).toBeCloseTo(erwartet[i], GENAU);
        expect(b.min.y).toBeCloseTo(-0.25, GENAU);
        expect(b.max.x - b.min.x).toBeCloseTo(0.1, 3);
        // außen an der vorderen Wand: nicht in der Wand (z > 3,029), höchstens 0,2 m davor
        expect(b.min.z).toBeGreaterThan(3.029 - 1e-6);
        expect(b.max.z).toBeLessThan(3.029 + 0.2);
        // oben endet es unter der Rinne
        expect(b.max.y).toBeLessThan(2.6852118);
        expect(b.max.y).toBeGreaterThan(2.3);
      });
    }
  });

  it('test_a21_fallrohre_sattel_und_achse_x: Sattel 2×2 vier Rohre (je Traufe zwei); 1×2 Rohre rechts außen', () => {
    const senkrechte = (gruppe) => kinder(gruppe, 'fallrohr').map(box).filter((b) => b.max.y - b.min.y > 2);
    const sattel = senkrechte(modell(2, 2).gruppe);
    expect(sattel).toHaveLength(4);
    expect(sattel.filter((b) => mitte(b).z > 6.058)).toHaveLength(2);
    expect(sattel.filter((b) => mitte(b).z < -6.058)).toHaveLength(2);
    const rechts = senkrechte(modell(1, 2).gruppe);
    expect(rechts).toHaveLength(2);
    for (const b of rechts) {
      expect(mitte(b).x).toBeGreaterThan(3.029);
      expect(mitte(b).x).toBeLessThan(3.029 + 0.2);
      expect(Math.abs(mitte(b).z)).toBeCloseTo(5.758, GENAU);
    }
  });

  it('ein Dachaufbau ohne Dach (null) wird abgewiesen', () => {
    expect(() => baueDachaufbau(null)).toThrow(/Dach/);
  });

  it('alle Teile sind Körper mit Namen (keine unbenannten Meshes)', () => {
    for (const [x, z] of [[1, 1], [2, 2]]) {
      const { gruppe } = modell(x, z);
      for (const m of gruppe.children) {
        expect(m.name).not.toBe('');
        expect(m instanceof Mesh || m.isLineSegments || m.isGroup).toBe(true);
      }
    }
  });
});
