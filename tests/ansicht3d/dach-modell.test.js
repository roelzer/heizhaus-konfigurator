// Dachaufbau in 3D (A21, F6; DESIGN.md §15). Läuft in Node ohne WebGL: geprüft werden Namen, Hüllquader
// und Eckpunkte. Erwartete Werte von Hand aus den Maßen hergeleitet (Wandlänge 6,058 m, Wanddicke 0,15 m,
// Wandhöhe 2,591 m, Dach 0,25 m, Gefälle 2 %, Kehle 1 %). Umbau 2026-12-21 „echtes Flachdach“: Gullys mit
// Rinnenkessel und Fallrohr außen, Bahnnähte, keine Planzeichen mehr. Tokens: Gullyrost 0,20 m, Rohr 0,14 × 0,10 m,
// Kessel 0,22 × 0,25 × 0,18 m, Fallrohr Ø 0,10 m, Wandabstand 0,04 m, Speier 0,15 × 0,10 m, 0,25 m Auskragung.
import { describe, it, expect } from 'vitest';
import { Box3, Mesh } from 'three';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen,
} from '../../src/logik/konfiguration.js';
import { dachAufbau, dachflaecheHoehe_m } from '../../src/logik/dach.js';
import { baueDachaufbau } from '../../src/ansicht3d/dach-modell.js';

const mitDach = (x, z, lagen = 1) => setzeDach(setzeLagen(setzeAlleWaende(erzeugeKonfiguration(x, z)), lagen), true);

function modell(x, z, lagen = 1) {
  const konfig = mitDach(x, z, lagen);
  const aufbau = dachAufbau(konfig);
  return { aufbau, gruppe: baueDachaufbau(aufbau) };
}

const kinder = (gruppe, name) => gruppe.children.filter((o) => o.name === name);
const box = (objekt) => new Box3().setFromObject(objekt, true);

function eckpunkte(mesh) {
  const p = mesh.geometry.getAttribute('position');
  const aus = [];
  for (let i = 0; i < p.count; i += 1) aus.push({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) });
  return aus;
}

const hoch = (gruppe, name) => kinder(gruppe, name).map(box);

describe('baueDachaufbau', () => {
  it('test_a21_dachaufbau: 2×1 → Attika bis 3,17, zwei Gullys mit Kessel und Fallrohr, zwei Speier, Abdeckblech je Seite', () => {
    const { gruppe } = modell(2, 1);
    const attika = new Box3();
    kinder(gruppe, 'attika').forEach((a) => attika.union(box(a)));
    // Höchster Punkt 3,01024 + 0,15 + 0,0078612 = 3,16810 → 3,17.
    expect(attika.max.y).toBeCloseTo(3.17, 6);
    expect(attika.min.y).toBeCloseTo(2.841, 6);
    expect(attika.min.x).toBeCloseTo(-6.058, 6);
    expect(attika.max.z).toBeCloseTo(3.029, 6);
    expect(kinder(gruppe, 'gully')).toHaveLength(4); // je Gully Rost und Rohr
    expect(kinder(gruppe, 'rinnenkessel')).toHaveLength(2);
    expect(kinder(gruppe, 'fallrohr')).toHaveLength(2);
    expect(kinder(gruppe, 'speier')).toHaveLength(2);
    expect(kinder(gruppe, 'abdeckblech')).toHaveLength(4);
    expect(kinder(gruppe, 'dachgefaelle')).toHaveLength(2);
    expect(kinder(gruppe, 'bahnnaht')).toHaveLength(1);
  });

  it('test_a21_dachaufbau_2_lagen: der Aufbau sitzt 2,591 m höher', () => {
    const { gruppe } = modell(2, 1, 2);
    const attika = new Box3();
    kinder(gruppe, 'attika').forEach((a) => attika.union(box(a)));
    // 5,432 + 0,05408 + 0,11516 = 5,60124; + 0,1578612 = 5,75910 → 5,76 (nicht einfach 3,17 + 2,591).
    expect(attika.max.y).toBeCloseTo(5.76, 6);
    expect(attika.min.y).toBeCloseTo(5.432, 6);
    // Fallrohr geht trotzdem bis Unterkante Bodenplatte.
    const rohr = box(kinder(gruppe, 'fallrohr')[0]);
    expect(rohr.min.y).toBeCloseTo(-0.25, 6);
  });

  it('test_a21_abdeckblech: Oberkante außen 3,17, Tropfkante 3 cm tiefer, 2 cm vor der Wand', () => {
    const { gruppe } = modell(2, 1);
    const blech = new Box3();
    kinder(gruppe, 'abdeckblech').forEach((b) => blech.union(box(b)));
    expect(blech.max.y).toBeCloseTo(3.17, 6);
    expect(blech.min.y).toBeCloseTo(3.14, 6);
    expect(blech.max.z).toBeCloseTo(3.029 + 0.02, 6);
    expect(blech.max.x).toBeCloseTo(6.058 + 0.02, 6);
  });

  it('test_a21_speier: Rechteckrohr 0,15 × 0,10 m durch die hintere Attika, 0,25 m nach außen, Unterkante 0,05 m über der Dachfläche', () => {
    const { gruppe } = modell(2, 1);
    const [links, rechts] = hoch(gruppe, 'speier');
    // Speier links: Gully x = −5,408, 0,60 m zur Zonenmitte → x = −4,808; Dachfläche an der Attika-Innenseite
    // (z = −2,879): 2,841 + 0,01 · 0,6 = 2,847; Unterkante + 0,05 = 2,897, Oberkante 2,997.
    expect(links.min.y).toBeCloseTo(2.897, 6);
    expect(links.max.y).toBeCloseTo(2.997, 6);
    expect(links.min.x).toBeCloseTo(-4.883, 6);
    expect(links.max.x).toBeCloseTo(-4.733, 6);
    // Innenseite der Attika z = −2,879 bis 0,25 m außerhalb der Außenseite: −3,029 − 0,25 = −3,279.
    expect(links.min.z).toBeCloseTo(-3.279, 6);
    expect(links.max.z).toBeCloseTo(-2.879, 6);
    expect(rechts.min.x).toBeCloseTo(4.733, 6);
    expect(rechts.max.x).toBeCloseTo(4.883, 6);
    expect(rechts.min.y).toBeCloseTo(2.897, 6);
  });

  it('test_a21_gully: Rost auf der Dachfläche vor der Attika, Rohr durch die Attika bis zum Kessel (Gully links bei x = −5,408)', () => {
    const { gruppe } = modell(2, 1);
    const alle = hoch(gruppe, 'gully').filter((b) => b.max.x < 0);
    expect(alle).toHaveLength(2);
    const rost = alle.find((b) => b.max.y - b.min.y < 0.05);
    const rohr = alle.find((b) => b.max.y - b.min.y > 0.05);
    // Rost 0,20 m: x −5,508…−5,308, z −2,879…−2,679, Höhe 2,841 + 0,001 ± 0,01.
    expect(rost.min.x).toBeCloseTo(-5.508, 6);
    expect(rost.max.x).toBeCloseTo(-5.308, 6);
    expect(rost.min.z).toBeCloseTo(-2.879, 6);
    expect(rost.max.z).toBeCloseTo(-2.679, 6);
    expect(rost.min.y).toBeCloseTo(2.832, 6);
    expect(rost.max.y).toBeCloseTo(2.852, 6);
    // Rohr 0,14 × 0,10: von der Attika-Innenseite −2,879 durch die Wand (−3,029) bis zur Kesselmitte
    // −3,029 − (0,04 + 0,09) = −3,159; Unterkante 2,841 + 0,005 = 2,846.
    expect(rohr.min.x).toBeCloseTo(-5.478, 6);
    expect(rohr.max.x).toBeCloseTo(-5.338, 6);
    expect(rohr.min.z).toBeCloseTo(-3.159, 6);
    expect(rohr.max.z).toBeCloseTo(-2.879, 6);
    expect(rohr.min.y).toBeCloseTo(2.846, 6);
    expect(rohr.max.y).toBeCloseTo(2.946, 6);
  });

  it('test_a21_rinnenkessel_fallrohr: Kessel 0,22 × 0,25 × 0,18 unter dem Rohrende, Fallrohr Ø 0,10 von dort bis Unterkante Bodenplatte', () => {
    const { gruppe } = modell(2, 1);
    const kessel = hoch(gruppe, 'rinnenkessel').find((b) => b.max.x < 0);
    // Oberkante = Rohrmitte 2,846 + 0,05 = 2,896, Höhe 0,25 → 2,646; Mitte x = −5,408, z = −3,159.
    expect(kessel.min.y).toBeCloseTo(2.646, 6);
    expect(kessel.max.y).toBeCloseTo(2.896, 6);
    expect(kessel.min.x).toBeCloseTo(-5.518, 6);
    expect(kessel.max.x).toBeCloseTo(-5.298, 6);
    expect(kessel.min.z).toBeCloseTo(-3.249, 6);
    expect(kessel.max.z).toBeCloseTo(-3.069, 6);
    const rohr = hoch(gruppe, 'fallrohr').find((b) => b.max.x < 0);
    expect(rohr.min.y).toBeCloseTo(-0.25, 6);
    expect(rohr.max.y).toBeCloseTo(2.646, 6);
    expect((rohr.min.x + rohr.max.x) / 2).toBeCloseTo(-5.408, 2);
    expect((rohr.min.z + rohr.max.z) / 2).toBeCloseTo(-3.159, 2);
    expect(rohr.max.x - rohr.min.x).toBeCloseTo(0.1, 2);
  });

  it('test_a21_gully_aussen_je_seite: 2×2 Grat → Fallrohre hinten (z −3,159 − …) und vorne außen; 1×2 → links außen', () => {
    // 2×2: Gully vorne bei z = +5,908, Außenwand 6,058, Kesselmitte 6,058 + 0,13 = 6,188; hinten −6,188.
    const grat = modell(2, 2).gruppe;
    expect(kinder(grat, 'fallrohr')).toHaveLength(4);
    expect(kinder(grat, 'speier')).toHaveLength(4);
    expect(kinder(grat, 'dachgefaelle')).toHaveLength(4);
    const zs = hoch(grat, 'fallrohr').map((b) => Number(((b.min.z + b.max.z) / 2).toFixed(2))).sort((a, b) => a - b);
    expect(zs).toEqual([-6.19, -6.19, 6.19, 6.19]);
    // 1×2: Traufe links, Gully bei x = −2,879, Kesselmitte −3,029 − 0,13 = −3,159, z = ∓5,408.
    const achseX = modell(1, 2).gruppe;
    const rohre = hoch(achseX, 'fallrohr');
    expect(rohre).toHaveLength(2);
    expect(rohre.map((b) => Number(((b.min.x + b.max.x) / 2).toFixed(2)))).toEqual([-3.16, -3.16]);
    expect(rohre.map((b) => Number(((b.min.z + b.max.z) / 2).toFixed(2))).sort((a, b) => a - b)).toEqual([-5.41, 5.41]);
  });

  it('test_a21_kehle: jeder Eckpunkt der Dachfläche liegt auf dachflaecheHoehe_m; Tiefpunkt am Gully', () => {
    const { aufbau, gruppe } = modell(2, 1);
    for (const flaeche of kinder(gruppe, 'dachgefaelle')) {
      for (const p of eckpunkte(flaeche)) {
        expect(Math.abs(p.y - dachflaecheHoehe_m(aufbau, p.x, p.z))).toBeLessThan(1e-6);
      }
    }
    const flaechen = kinder(gruppe, 'dachgefaelle');
    [-5.408, 5.408].forEach((gullyX, i) => {
      const tiefster = eckpunkte(flaechen[i]).reduce((a, b) => (b.y < a.y ? b : a));
      expect(tiefster.y).toBeCloseTo(2.841, 5);
      expect(tiefster.x).toBeCloseTo(gullyX, 5);
      expect(tiefster.z).toBeCloseTo(-2.879, 5);
    });
  });

  it('test_a21_gefaelle_ecke: Ecken der linken Fläche von Hand: hinten-links 2,841 + 0,005 = 2,846, vorne-links 2,96116, Grat 3,01024', () => {
    const { gruppe } = modell(2, 1);
    const punkte = eckpunkte(kinder(gruppe, 'dachgefaelle')[0]);
    const finde = (x, z) => punkte.find((p) => Math.abs(p.x - x) < 1e-6 && Math.abs(p.z - z) < 1e-6);
    // (−5,908; −2,879): quer 0, entlang 0,5 → 2,841 + 0,005
    expect(finde(-5.908, -2.879).y).toBeCloseTo(2.846, 5);
    // (−5,908; 2,879): quer 5,758 · 0,02 = 0,11516, entlang 0,5 · 0,01 = 0,005 → 2,96116
    expect(finde(-5.908, 2.879).y).toBeCloseTo(2.96116, 5);
    // (0; 2,879): entlang 5,408 · 0,01 = 0,05408 → 3,01024
    expect(finde(0, 2.879).y).toBeCloseTo(3.01024, 5);
  });

  it('test_a21_bahnnaht: Nähte parallel zur Traufe im Abstand 1,95 m (z = −0,929 und 1,021), knapp über der Dachfläche, am Gully geknickt', () => {
    const { gruppe } = modell(2, 1);
    const naht = kinder(gruppe, 'bahnnaht')[0];
    const punkte = eckpunkte(naht);
    // Je Teilfläche 2 Nähte × 2 Segmente × 2 Punkte = 8, zwei Teilflächen.
    expect(punkte).toHaveLength(16);
    expect(new Set(punkte.map((p) => p.z.toFixed(3)))).toEqual(new Set(['-0.929', '1.021']));
    const finde = (x, z) => punkte.find((p) => Math.abs(p.x - x) < 1e-5 && Math.abs(p.z - z) < 1e-5);
    // Naht 1 (quer 1,95 · 0,02 = 0,039): am Gully 2,841 + 0,039 + 0,001 = 2,881; Zonenrand x = 0: + 0,05408 → 2,93508;
    // Außenrand x = −5,908: + 0,005 → 2,886.
    expect(finde(-5.408, -0.929).y).toBeCloseTo(2.881, 5);
    expect(finde(0, -0.929).y).toBeCloseTo(2.93508, 5);
    expect(finde(-5.908, -0.929).y).toBeCloseTo(2.886, 5);
    // Naht 2 (quer 3,9 · 0,02 = 0,078): 2,841 + 0,078 + 0,001 = 2,920 am Gully.
    expect(finde(-5.408, 1.021).y).toBeCloseTo(2.92, 5);
  });

  it('test_a21_keine_planzeichen: keine Gefällepfeile, Kehllinien oder Gefälletexte, auch nicht mit Beschriftung', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    for (const gruppe of [baueDachaufbau(aufbau), baueDachaufbau(aufbau, { beschriftung: true })]) {
      const namen = new Set(gruppe.children.map((o) => o.name));
      expect([...namen].sort()).toEqual([
        'abdeckblech', 'attika', 'attikainnen', 'bahnnaht', 'dachgefaelle', 'fallrohr', 'gully', 'rinnenkessel', 'speier',
      ]);
    }
  });

  it('ein Dachaufbau ohne Dach (null) wird abgewiesen', () => {
    expect(() => baueDachaufbau(null)).toThrow(/Dach/);
  });

  it('alle Teile sind Körper mit Namen (keine unbenannten Meshes)', () => {
    const { gruppe } = modell(1, 1);
    for (const m of gruppe.children) {
      expect(m.name).not.toBe('');
      expect(m instanceof Mesh || m.isLineSegments || m.isGroup).toBe(true);
    }
  });
});
