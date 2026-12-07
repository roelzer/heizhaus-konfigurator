// Dachaufbau in 3D (A21, F6; DESIGN.md §15). Läuft in Node ohne WebGL: geprüft werden Namen, Hüllquader
// und Eckpunkte. Erwartete Werte von Hand aus den Maßen hergeleitet (Wandlänge 6,058 m, Wanddicke 0,15 m,
// Wandhöhe 2,591 m, Dach 0,25 m, Attika 0,50 m, Gefälle 2 %, Kehle 1 %, Ablauf Ø 0,25 m).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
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

describe('baueDachaufbau', () => {
  it('test_a21_dachaufbau: 2×1 → Attika bis 3,091, zwei Abläufe, ein Speier, Abdeckblech je Seite', () => {
    const { gruppe } = modell(2, 1);
    const attika = new Box3();
    kinder(gruppe, 'attika').forEach((a) => attika.union(box(a)));
    expect(attika.max.y).toBeCloseTo(3.091, 6);
    expect(attika.min.y).toBeCloseTo(2.841, 6);
    expect(attika.min.x).toBeCloseTo(-6.058, 6);
    expect(attika.max.z).toBeCloseTo(3.029, 6);
    expect(kinder(gruppe, 'ablauf')).toHaveLength(2);
    expect(kinder(gruppe, 'speier')).toHaveLength(1);
    expect(kinder(gruppe, 'abdeckblech')).toHaveLength(4);
    expect(kinder(gruppe, 'dachgefaelle')).toHaveLength(2);
  });

  it('test_a21_dachaufbau_2_lagen: der Aufbau sitzt 2,591 m höher', () => {
    const { gruppe } = modell(2, 1, 2);
    const attika = new Box3();
    kinder(gruppe, 'attika').forEach((a) => attika.union(box(a)));
    expect(attika.max.y).toBeCloseTo(5.682, 6);
    expect(attika.min.y).toBeCloseTo(5.432, 6);
  });

  it('test_a21_abdeckblech: Oberkante außen 3,091, Tropfkante 3 cm tiefer, 2 cm vor der Wand', () => {
    const { gruppe } = modell(2, 1);
    const blech = new Box3();
    kinder(gruppe, 'abdeckblech').forEach((b) => blech.union(box(b)));
    expect(blech.max.y).toBeCloseTo(3.091, 6);
    expect(blech.min.y).toBeCloseTo(3.061, 6);
    expect(blech.max.z).toBeCloseTo(3.029 + 0.02, 6);
    expect(blech.max.x).toBeCloseTo(6.058 + 0.02, 6);
  });

  it('test_a21_speier: Rechteckrohr 0,15 × 0,10 m durch die rechte Attika, 0,25 m nach außen, Unterkante 0,05 m über der Kehle', () => {
    const { gruppe } = modell(2, 1);
    const b = box(kinder(gruppe, 'speier')[0]);
    // Kehle an der Attika-Innenseite (x = 5,908): 2,841 + 0,01 · |5,908 − 3,029| = 2,86979; plus 0,05.
    expect(b.min.y).toBeCloseTo(2.91979, 6);
    expect(b.max.y).toBeCloseTo(3.01979, 6);
    expect(b.min.x).toBeCloseTo(5.908, 6);
    expect(b.max.x).toBeCloseTo(6.308, 6);
    expect(b.min.z).toBeCloseTo(-0.075, 6);
    expect(b.max.z).toBeCloseTo(0.075, 6);
  });

  it('test_a21_ablauf: runder Rost bei x = ±3,029, z = 0 auf der Dachfläche', () => {
    const { gruppe } = modell(2, 1);
    const mitten = kinder(gruppe, 'ablauf').map((a) => box(a).getCenter(new Vector3()));
    expect(mitten.map((m) => Number(m.x.toFixed(3))).sort((a, b) => a - b)).toEqual([-3.029, 3.029]);
    for (const m of mitten) {
      expect(m.z).toBeCloseTo(0, 6);
      expect(m.y).toBeGreaterThanOrEqual(2.841);
      expect(m.y).toBeLessThan(2.87);
    }
    const breite = box(kinder(gruppe, 'ablauf')[0]);
    expect(breite.max.x - breite.min.x).toBeCloseTo(0.25, 6);
  });

  it('test_a21_kehle: jeder Eckpunkt der Dachfläche liegt auf dachflaecheHoehe_m; Tiefpunkt am Ablauf', () => {
    const { aufbau, gruppe } = modell(2, 1);
    for (const flaeche of kinder(gruppe, 'dachgefaelle')) {
      for (const p of eckpunkte(flaeche)) {
        expect(Math.abs(p.y - dachflaecheHoehe_m(aufbau, p.x, p.z))).toBeLessThan(1e-6);
      }
    }
    kinder(gruppe, 'dachgefaelle').forEach((flaeche, i) => {
      const t = aufbau.teilflaechen[i];
      const tiefster = eckpunkte(flaeche).reduce((a, b) => (b.y < a.y ? b : a));
      expect(tiefster.y).toBeCloseTo(2.841, 6);
      expect(tiefster.x).toBeCloseTo(t.ablaufX_m, 6);
      expect(tiefster.z).toBeCloseTo(t.kehleZ_m, 6);
    });
  });

  it('test_a21_gefaelle_ecke: Ecke hinten links der Dachfläche liegt bei 2,841 + 0,01 · 2,879 + 0,02 · 2,879 = 2,92737', () => {
    const { gruppe } = modell(2, 1);
    const ecke = eckpunkte(kinder(gruppe, 'dachgefaelle')[0])
      .find((p) => Math.abs(p.x + 5.908) < 1e-6 && Math.abs(p.z + 2.879) < 1e-6);
    expect(ecke.y).toBeCloseTo(2.92737, 5);
  });

  it('test_a21_gefaellepfeile: je Feld vier Pfeile (2 × „2 %“ quer zur Kehle, 2 × „1 %“ auf der Kehle) mit den Längen aus den Tokens', () => {
    const { gruppe } = modell(2, 1);
    const pfeile = kinder(gruppe, 'gefaellepfeil');
    expect(pfeile).toHaveLength(8);
    expect(pfeile.filter((p) => p.userData.art === 'flaeche')).toHaveLength(4);
    expect(pfeile.filter((p) => p.userData.art === 'kehle')).toHaveLength(4);
    const ersteFeld = pfeile.filter((p) => p.userData.feld === 0);
    const aufKehle = ersteFeld.filter((p) => p.userData.art === 'kehle').map(box).sort((a, b) => a.min.x - b.min.x);
    // Feld 0: x von −5,908 bis 0, Ablauf bei −3,029, Ablaufradius 0,125, Abstand 0,30, Pfeil höchstens 1,5 m
    // und halb so lang wie die Strecke Feldrand → Ablaufrand.
    // Links: Strecke 5,908 − 3,154 = 2,754 → Länge 1,377, Spitze bei −3,154 − 0,30 = −3,454, Ende bei −4,831.
    expect(aufKehle[0].min.x).toBeCloseTo(-4.831, 6);
    expect(aufKehle[0].max.x).toBeCloseTo(-3.454, 6);
    // Rechts: Strecke −2,904 → 0 = 2,904 → Länge 1,452, Spitze bei −2,904 + 0,30 = −2,604, Ende bei −1,152.
    expect(aufKehle[1].min.x).toBeCloseTo(-2.604, 6);
    expect(aufKehle[1].max.x).toBeCloseTo(-1.152, 6);
    const quer = ersteFeld.filter((p) => p.userData.art === 'flaeche').map(box).sort((a, b) => a.min.z - b.min.z);
    // Reihenrand −2,879 bis Kehle 0: Länge 0,5 · 2,879 = 1,4395, Spitze bei −0,30, Ende bei −1,7395,
    // ein Achtel der Feldlänge (5,908) vom linken Rand: x = −5,908 + 0,7385 = −5,1695, Spitzenbreite 0,25.
    expect(quer[0].min.z).toBeCloseTo(-1.7395, 6);
    expect(quer[0].max.z).toBeCloseTo(-0.30, 6);
    expect((quer[0].min.x + quer[0].max.x) / 2).toBeCloseTo(-5.1695, 6);
    expect(quer[0].max.x - quer[0].min.x).toBeCloseTo(0.25, 6);
    expect(quer[1].min.z).toBeCloseTo(0.30, 6);
    expect(quer[1].max.z).toBeCloseTo(1.7395, 6);
  });

  it('test_a21_kehllinie: eine Linie je Seite des Ablaufs, am Ablauf 0,15 m Abstand zum Rand', () => {
    const { gruppe } = modell(2, 1);
    const linien = kinder(gruppe, 'kehllinie').filter((l) => l.userData.feld === 0);
    expect(linien.length).toBeGreaterThan(0);
    const b = new Box3();
    linien.forEach((l) => b.union(box(l)));
    expect(b.min.x).toBeCloseTo(-5.908, 6);
    // Das Strichmuster (0,12 m Strich, 0,08 m Lücke) endet höchstens eine Periode (0,2 m) vor dem Feldrand.
    expect(b.max.x).toBeLessThanOrEqual(1e-6);
    expect(b.max.x).toBeGreaterThan(-0.2);
    // Zwischen −3,029 − 0,125 − 0,15 = −3,304 und −2,754 liegt kein Strich.
    for (const l of linien) {
      for (const p of eckpunkte(l)) {
        expect(p.x < -3.304 + 1e-6 || p.x > -2.754 - 1e-6).toBe(true);
      }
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

describe('baueDachaufbau mit Beschriftung', () => {
  const gezeichnet = [];

  function leinwand() {
    const ctx = {
      font: '', fillStyle: '', textAlign: '', textBaseline: '',
      measureText: (text) => ({ width: text.length * 10 }),
      fillText(text) { gezeichnet.push(text); },
    };
    return { width: 300, height: 150, getContext: () => ctx };
  }

  afterEach(() => { vi.unstubAllGlobals(); gezeichnet.length = 0; });

  it('test_a21_gefaelletexte: je Feld zweimal „2 %“ und zweimal „1 %“ (schmales Leerzeichen), als Beschriftung', () => {
    vi.stubGlobal('document', { createElement: leinwand });
    const aufbau = dachAufbau(mitDach(2, 1));
    const gruppe = baueDachaufbau(aufbau, { beschriftung: true });
    const texte = gruppe.children.filter((o) => o.name === 'gefaelleText');
    expect(texte.map((t) => t.userData.beschriftung).sort()).toEqual([
      '1 %', '1 %', '1 %', '1 %', '2 %', '2 %', '2 %', '2 %',
    ]);
    expect(texte.every((t) => t.userData.text === undefined)).toBe(true);
  });

  it('ohne Beschriftung entstehen keine Texte', () => {
    const gruppe = baueDachaufbau(dachAufbau(mitDach(2, 1)));
    expect(gruppe.children.filter((o) => o.name === 'gefaelleText')).toHaveLength(0);
  });
});
