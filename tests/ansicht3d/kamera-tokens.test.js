// Kamera- und Rasterwerte aus design/tokens.json (szene3d.kamera, DESIGN.md §10 T13). Die Tokens sind
// hier bewusst verändert: Stünde ein Winkel fest im Code, bliebe er beim alten Wert.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Box3, MathUtils, Vector3 } from 'three';

vi.mock('../../design/tokens.json', async (importOriginal) => {
  const echt = (await importOriginal()).default;
  const t = structuredClone(echt);
  t.szene3d.kamera.startNeigung_grad = 20;
  t.szene3d.kamera.startDrehung_grad = 30;
  t.szene3d.kamera.maxNeigung_grad = 80;
  t.szene3d.kamera.einpassRand_px = 40;
  t.szene3d.kamera.bodenRasterUeberstand_felder = 3;
  return { default: t };
});

const { einpassung, startPosition, maxNeigung_rad, freiesRechteck } = await import('../../src/ansicht3d/kamera.js');
const { baueSzenenInhalt } = await import('../../src/ansicht3d/szene.js');
const { erzeugeKonfiguration } = await import('../../src/logik/konfiguration.js');

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0, height: 0, getContext: () => ({ measureText: () => ({ width: 10 }), fillText() {} }),
    }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Kamera aus szene3d.kamera', () => {
  it('test_a5_start_aus_tokens: Startrichtung aus startNeigung_grad und startDrehung_grad', () => {
    const e = einpassung(new Box3(new Vector3(-1, 0, -1), new Vector3(1, 2, 1)), 40, 1);
    const r = startPosition(e).sub(e.ziel).normalize();
    expect(r.y).toBeCloseTo(Math.sin(MathUtils.degToRad(20)), 9);
    expect(Math.atan2(r.x, r.z)).toBeCloseTo(MathUtils.degToRad(30), 9);
  });

  it('test_a5_neigung_aus_tokens: maxNeigung_grad', () => {
    expect(maxNeigung_rad).toBeCloseTo(MathUtils.degToRad(80), 12);
  });

  it('test_a5_rand_aus_tokens: einpassRand_px', () => {
    expect(freiesRechteck(500, 400, 0)).toEqual({ links_px: 40, oben_px: 40, breite_px: 420, hoehe_px: 320 });
  });

  it('test_a13_bodenraster_aus_tokens: Raster reicht bodenRasterUeberstand_felder über die Platte', () => {
    const raster = baueSzenenInhalt(erzeugeKonfiguration(1, 1), { beschriftung: false })
      .children.find((o) => o.name === 'bodenraster');
    const b = new Box3().setFromObject(raster);
    // Halbe Platte 3,029 + 3 Felder · 6,058 = 21,203 m.
    expect(b.max.x).toBeCloseTo(21.203, 5);
    expect(b.min.z).toBeCloseTo(-21.203, 5);
  });
});
