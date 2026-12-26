import { describe, expect, it } from 'vitest';
import { dateiFilter } from '../src/oberflaeche/dateiFilter';
import { begrenze, GANZ, zoomeUm, ZOOM_MAX } from '../src/oberflaeche/zoom';

describe('Zeichnung vergrößern', () => {
  it('der Punkt unter dem Finger bleibt stehen', () => {
    const a = zoomeUm(GANZ, 2, 100, 50, 400, 300);
    expect(a).toEqual({ k: 2, x: -100, y: -50 });
    const b = zoomeUm(a, 1.5, 100, 50, 400, 300);
    expect((100 - b.x) / b.k).toBeCloseTo(100, 9);
    expect((50 - b.y) / b.k).toBeCloseTo(50, 9);
  });
  it('bleibt zwischen ganzer Zeichnung und größter Stufe', () => {
    expect(zoomeUm(GANZ, 0.1, 10, 10, 400, 300)).toEqual(GANZ);
    expect(zoomeUm(GANZ, 1000, 10, 10, 400, 300).k).toBe(ZOOM_MAX);
  });
  it('lässt sich nicht aus dem Fenster schieben', () => {
    expect(begrenze({ k: 2, x: 500, y: -9999 }, 400, 300)).toEqual({ k: 2, x: 0, y: -300 });
  });
});

it('Dateiauswahl: am Handy ohne Endungsfilter, am PC mit', () => {
  expect(dateiFilter('.dxf', true)).toBeUndefined();
  expect(dateiFilter('.dxf', false)).toBe('.dxf');
});
