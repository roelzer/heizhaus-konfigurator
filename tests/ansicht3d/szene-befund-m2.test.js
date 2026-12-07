// Szene nach der Treue-Prüfung (DESIGN.md §10 T8, T9, T10): Seitenbuchstaben außerhalb der Maßkette,
// Fokus in 3D als blauer Streifen, größere Schrift im Exportbild. Node hat kein Canvas – die
// 2D-Zeichenfläche ist eine Attrappe.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { Box3, Sprite } from 'three';
import tokens from '../../design/tokens.json';
import { erzeugeKonfiguration, schalteWand } from '../../src/logik/konfiguration.js';
import { baueSzenenInhalt, baueFokusStreifen, skaliereBeschriftung } from '../../src/ansicht3d/szene.js';

function attrappenLeinwand() {
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '',
    measureText: (text) => ({ width: text.length * 10 }),
    fillText() {},
  };
  return { width: 300, height: 150, getContext: (art) => (art === '2d' ? ctx : null) };
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => attrappenLeinwand() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function erwarteBox(b, [minX, maxX], [minY, maxY], [minZ, maxZ]) {
  expect(b.min.x).toBeCloseTo(minX, 6);
  expect(b.max.x).toBeCloseTo(maxX, 6);
  expect(b.min.y).toBeCloseTo(minY, 6);
  expect(b.max.y).toBeCloseTo(maxY, 6);
  expect(b.min.z).toBeCloseTo(minZ, 6);
  expect(b.max.z).toBeCloseTo(maxZ, 6);
}

describe('Seitenbuchstaben (T9)', () => {
  // Rot, solange der Abstand als Faktor 2 × Maßkettenabstand (2,0 m) statt seitenLabelAbstand_m gilt.
  it('test_a13_seitenlabel_abstand: 2×1 → V bei z = 3,029 + 2,2, L bei x = −6,058 − 2,2', () => {
    const labels = baueSzenenInhalt(erzeugeKonfiguration(2, 1)).children.filter((o) => o.name === 'seitenLabel');
    const lage = Object.fromEntries(labels.map((l) => [l.userData.text, l.position]));
    expect(lage.V.z).toBeCloseTo(5.229, 6);
    expect(lage.V.x).toBeCloseTo(0, 6);
    expect(lage.R.x).toBeCloseTo(8.258, 6);
    expect(lage.H.z).toBeCloseTo(-5.229, 6);
    expect(lage.L.x).toBeCloseTo(-8.258, 6);
  });
});

describe('Fokus-Streifen in 3D (T8)', () => {
  // Rot, solange es nur die 1-px-Kontur gibt (Funktion fehlt).
  it('test_a13_fokus_streifen_frei: freie Kante → Streifen 0,30 m nach innen, unbeleuchtet in fokus3d', () => {
    const streifen = baueFokusStreifen(erzeugeKonfiguration(1, 1), 'vorne-0');
    expect(streifen.name).toBe('fokusStreifen');
    expect(streifen.material.type).toBe('MeshBasicMaterial');
    expect(`#${streifen.material.color.getHexString()}`).toBe(tokens.szene3d.fokus3d.wert.toLowerCase());
    // Länge 6,058 − 2 · 0,25 (Lücken), Breite fokus3dBreite_m = 0,30 ab der Außenkante nach innen.
    const b = new Box3().setFromObject(streifen);
    erwarteBox(b, [-2.779, 2.779], [0.02, 0.02], [2.729, 3.029]);
  });

  it('test_a13_fokus_streifen_wand: gesetzte Wand → Streifen am Wandfuß außen vor der Wand', () => {
    const k = schalteWand(erzeugeKonfiguration(1, 1), 'links-0');
    const b = new Box3().setFromObject(baueFokusStreifen(k, 'links-0'));
    erwarteBox(b, [-3.329, -3.029], [0.02, 0.02], [-2.779, 2.779]);
  });

  it('unbekannte Kante ist ein Fehler', () => {
    expect(() => baueFokusStreifen(erzeugeKonfiguration(1, 1), 'vorne-1')).toThrow(Error);
  });
});

describe('Schrift im Exportbild (T10)', () => {
  // Rot, solange skaliereBeschriftung nur die Bildschirmgröße 12 px kennt.
  it('test_a7_masszahl_export_20px: Zeilenhöhe wächst mit 20/12 (14 px → 23,33 px)', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    skaliereBeschriftung(gruppe, 1000, 40, tokens.schrift.groesse.mass3dExport.px);
    const v = [];
    gruppe.traverse((o) => { if (o instanceof Sprite && o.userData.text === 'V') v.push(o); });
    // scale.y = 2 · tan 20° · (14 · 20 / 12) / 1000 = 0,0169853
    expect(v[0].scale.y).toBeCloseTo(0.0169853, 6);
  });

  it('ohne Schriftgröße bleibt es bei der Bildschirmgröße (12 px, Zeile 14 px)', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    skaliereBeschriftung(gruppe, 1000, 40);
    const v = [];
    gruppe.traverse((o) => { if (o instanceof Sprite && o.userData.text === 'V') v.push(o); });
    expect(v[0].scale.y).toBeCloseTo(0.0101912, 6);
  });
});
