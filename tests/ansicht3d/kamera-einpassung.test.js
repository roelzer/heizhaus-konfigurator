// Einpassung ins freie Rechteck (DESIGN.md §10 T1/T10, tokens szene3d.kamera.$einpassen): Am Desktop
// liegt das Modell in der Startansicht links neben der Spalte des schwebenden Schriftfelds, nie
// darunter. Geprüft mit der echten three.js-Projektion für alle 16 Plattengrößen.
import { describe, it, expect } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { freiesRechteck, ausschnitt, startPosition, einpassung } from '../../src/ansicht3d/kamera.js';
import { schneidetSchriftfeld } from '../../src/ansicht3d/bildaufnahme.js';
import { Box3 } from 'three';

const HALB_M = 3.029;

/** Ecken des Hüllquaders: Platte (ab −0,25 m), Wände und Dach (bis 2,841 m). */
function modellEcken(rasterX, rasterZ) {
  const ecken = [];
  for (const x of [-rasterX * HALB_M, rasterX * HALB_M]) {
    for (const y of [-0.25, 2.841]) {
      for (const z of [-rasterZ * HALB_M, rasterZ * HALB_M]) ecken.push(new Vector3(x, y, z));
    }
  }
  return ecken;
}

function projiziere(punkte, { ziel, richtung, abstand_m, versatzX_px, versatzY_px }, breite_px, hoehe_px, sichtfeld_grad) {
  const k = new PerspectiveCamera(sichtfeld_grad, breite_px / hoehe_px);
  if (versatzX_px !== 0 || versatzY_px !== 0) k.setViewOffset(breite_px, hoehe_px, versatzX_px, versatzY_px, breite_px, hoehe_px);
  k.position.copy(ziel).addScaledVector(richtung, abstand_m);
  k.lookAt(ziel);
  k.updateMatrixWorld();
  return punkte.map((p) => {
    const v = p.clone().project(k);
    return { x: ((v.x + 1) / 2) * breite_px, y: ((1 - v.y) / 2) * hoehe_px };
  });
}

describe('freiesRechteck', () => {
  // Rot, wenn die Spalte des Schriftfelds (340 + 2 · 16) oder der Rand (32) falsch eingerechnet wird.
  it('test_a5_freies_rechteck_desktop: 912 × 748 → links 32, oben 32, 476 × 684', () => {
    expect(freiesRechteck(912, 748, 372)).toEqual({ links_px: 32, oben_px: 32, breite_px: 476, hoehe_px: 684 });
  });

  it('test_a5_freies_rechteck_handy: ganze Fläche minus 32 ringsum', () => {
    expect(freiesRechteck(390, 400, 0)).toEqual({ links_px: 32, oben_px: 32, breite_px: 326, hoehe_px: 336 });
  });

  it('zu schmal für die Spalte → ganze Fläche minus Rand (die Szene bleibt nutzbar)', () => {
    expect(freiesRechteck(420, 300, 372)).toEqual({ links_px: 32, oben_px: 32, breite_px: 356, hoehe_px: 236 });
  });
});

describe('ausschnitt – Startansicht (T1)', () => {
  const breite_px = 912;
  const hoehe_px = 748;
  // Schwebendes Schriftfeld am Bildschirm: 16 px vom Rand unten rechts, 340 px breit, Höhe bis zur Mitte.
  const schriftfeld = { links_px: breite_px - 16 - 340, oben_px: 340, breite_px: 340, hoehe_px: hoehe_px - 16 - 340 };

  // Rot, solange die Startansicht die ganze Fläche nutzt (Modell ragt unter das Schriftfeld).
  it('test_a5_start_frei_vom_schriftfeld: keine der 16 Plattengrößen schneidet das Schriftfeld', () => {
    for (let x = 1; x <= 4; x += 1) {
      for (let z = 1; z <= 4; z += 1) {
        const punkte = modellEcken(x, z);
        const e = einpassung(new Box3().setFromPoints(punkte), 40, breite_px / hoehe_px);
        const richtung = startPosition(e).sub(e.ziel).normalize();
        const frei = freiesRechteck(breite_px, hoehe_px, 372);
        const a = ausschnitt({ punkte, ziel: e.ziel, richtung, sichtfeld_grad: 40, breite_px, hoehe_px, frei, zentrieren: 'ziel' });
        const bild = projiziere(punkte, { ziel: e.ziel, richtung, ...a }, breite_px, hoehe_px, 40);
        expect(schneidetSchriftfeld(bild, schriftfeld), `${x}×${z}`).toBe(false);
        for (const p of bild) {
          expect(p.x, `${x}×${z}`).toBeGreaterThanOrEqual(frei.links_px - 1e-6);
          expect(p.x, `${x}×${z}`).toBeLessThanOrEqual(frei.links_px + frei.breite_px + 1e-6);
          expect(p.y, `${x}×${z}`).toBeGreaterThanOrEqual(frei.oben_px - 1e-6);
          expect(p.y, `${x}×${z}`).toBeLessThanOrEqual(frei.oben_px + frei.hoehe_px + 1e-6);
        }
        // Nicht bloß weit weg: Mindestens eine Ecke berührt den Rand des freien Rechtecks (±1 px).
        const amRand = bild.some((p) => Math.abs(p.x - frei.links_px) < 1 || Math.abs(p.x - frei.links_px - frei.breite_px) < 1
          || Math.abs(p.y - frei.oben_px) < 1 || Math.abs(p.y - frei.oben_px - frei.hoehe_px) < 1);
        expect(amRand, `${x}×${z}`).toBe(true);
      }
    }
  });

  it('das Ziel (Drehpunkt) liegt in der Mitte des freien Rechtecks', () => {
    const punkte = modellEcken(2, 1);
    const ziel = new Vector3(0, 1.3, 0);
    const richtung = new Vector3(1, 1, 1).normalize();
    const frei = freiesRechteck(breite_px, hoehe_px, 372);
    const a = ausschnitt({ punkte, ziel, richtung, sichtfeld_grad: 40, breite_px, hoehe_px, frei, zentrieren: 'ziel' });
    // Versatz: Bildmitte 456 | 374, Rechteckmitte 32 + 238 = 270 | 32 + 342 = 374.
    expect(a.versatzX_px).toBeCloseTo(186, 9);
    expect(a.versatzY_px).toBeCloseTo(0, 9);
    const [mitte] = projiziere([ziel], { ziel, richtung, ...a }, breite_px, hoehe_px, 40);
    expect(mitte.x).toBeCloseTo(270, 6);
    expect(mitte.y).toBeCloseTo(374, 6);
  });
});

describe('ausschnitt – Export (T10)', () => {
  // Rot, wenn die Hülle nicht mittig ins Rechteck gelegt wird oder es nicht ausfüllt.
  it('test_a7_export_einpassung: Hülle mittig im Rechteck, füllt Breite oder Höhe aus', () => {
    const punkte = modellEcken(2, 1);
    const ziel = new Vector3(0, 1.3, 0);
    const richtung = new Vector3(1, 0.8, 1.2).normalize();
    const frei = { links_px: 48, oben_px: 48, breite_px: 960, hoehe_px: 904 };
    const a = ausschnitt({ punkte, ziel, richtung, sichtfeld_grad: 40, breite_px: 1600, hoehe_px: 1000, frei, zentrieren: 'huelle' });
    const bild = projiziere(punkte, { ziel, richtung, ...a }, 1600, 1000, 40);
    const xs = bild.map((p) => p.x);
    const ys = bild.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    expect((minX + maxX) / 2).toBeCloseTo(528, 3);
    expect((minY + maxY) / 2).toBeCloseTo(500, 3);
    expect(minX).toBeGreaterThanOrEqual(48 - 1e-6);
    expect(maxX).toBeLessThanOrEqual(1008 + 1e-6);
    expect(minY).toBeGreaterThanOrEqual(48 - 1e-6);
    expect(maxY).toBeLessThanOrEqual(952 + 1e-6);
    const fuellt = Math.max((maxX - minX) / 960, (maxY - minY) / 904);
    expect(fuellt).toBeGreaterThan(0.999);
  });

  it('kein Platz (Rechteck ohne Fläche) → RangeError statt endloser Suche', () => {
    expect(() => ausschnitt({
      punkte: modellEcken(1, 1), ziel: new Vector3(), richtung: new Vector3(0, 0, 1), sichtfeld_grad: 40,
      breite_px: 100, hoehe_px: 100, frei: { links_px: 10, oben_px: 10, breite_px: 0, hoehe_px: 50 }, zentrieren: 'ziel',
    })).toThrow(RangeError);
  });
});
