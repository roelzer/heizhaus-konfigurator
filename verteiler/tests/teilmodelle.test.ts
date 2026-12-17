import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { eingepasst, modellEndung, passendesModell, type TeilModell } from '../src/ansicht3d/teilmodelle';
import { detailForm } from '../src/ansicht3d/details';
import { berechneAufbau, huelle, type Koerper } from '../src/kern/aufbau';
import { VORLAGEN } from '../src/kern/vorlagen';

const box = (x: number, y: number, z: number) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(x, y, z))); return g; };
const klappe: Koerper = { art: 'zylinder', bauteil: 'a1', rolle: 'armatur', mitte: [1000, 500, -200], achse: 'y', durchmesser_mm: 200, laenge_mm: 50, form: 'klappe', teil: { schluessel: 'klappe', dn: 80 } };
const groesse = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());

describe('Herstellermodelle in der 3D-Ansicht', () => {
  it('passt ein Modell in Millimetern auf die Baulänge ein (Einheit egal)', () => {
    const g = eingepasst(box(200, 50, 180), klappe)!;
    const s = groesse(g);
    expect(s.y).toBeCloseTo(0.05, 5);
    expect(s.x).toBeCloseTo(0.2, 5);
    const mitte = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
    expect(mitte.toArray().map((v) => +v.toFixed(4))).toEqual([1, 0.5, -0.2]);
  });

  it('dreht die Durchflussachse des Modells auf die Körperachse', () => {
    // Modell in Metern, Durchfluss entlang x (Baulänge 0,12 m), Körper steht senkrecht
    const kh: Koerper = { ...klappe, laenge_mm: 120, form: 'kugelhahn' };
    const s = groesse(eingepasst(box(0.12, 0.09, 0.07), kh)!);
    expect(s.y).toBeCloseTo(0.12, 5);
    // Körper entlang z (Thermometer o. ä.)
    const quer: Koerper = { ...klappe, achse: 'z', laenge_mm: 300 };
    expect(groesse(eingepasst(box(80, 70, 300), quer)!).z).toBeCloseTo(0.3, 5);
  });

  it('wählt das Modell mit passender DN, sonst eines ohne DN', () => {
    const o = new THREE.Group();
    const m: TeilModell[] = [{ schluessel: 'klappe', dn: null, objekt: o }, { schluessel: 'klappe', dn: 80, objekt: o }, { schluessel: 'wmz', dn: 80, objekt: o }];
    expect(passendesModell(m, { schluessel: 'klappe', dn: 80 })).toBe(m[1]);
    expect(passendesModell(m, { schluessel: 'klappe', dn: 50 })).toBe(m[0]);
    expect(passendesModell(m, { schluessel: 'kugelhahn', dn: 80 })).toBeUndefined();
  });

  it('erkennt das Dateiformat am Inhalt', () => {
    const enc = (t: string) => new TextEncoder().encode(t).buffer as ArrayBuffer;
    expect(modellEndung(enc('glTF\u0002\u0000'))).toBe('glb');
    expect(modellEndung(enc('ISO-10303-21;\nHEADER;'))).toBe('step');
    expect(modellEndung(enc(' {"asset":{}}'))).toBe('gltf');
    expect(modellEndung(enc('MZ\u0090'))).toBeNull();
  });

  it('jede Detailform bleibt in ihrer Hülle (Maße der Exporte gelten weiter)', () => {
    const v = VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge();
    v.abgaenge[0].armaturen = { ...v.abgaenge[0].armaturen, absperrung: 'kugelhahn' };
    const aufbau = berechneAufbau(v);
    const geformt = aufbau.koerper.filter((k) => k.form);
    expect(geformt.length).toBeGreaterThan(30);
    const mat = new THREE.MeshStandardMaterial();
    for (const k of geformt) {
      const g = detailForm(k, () => mat);
      expect(g, k.form).not.toBeNull();
      const b = new THREE.Box3().setFromObject(g!);
      const h = huelle(k).map((x) => x * 0.001);
      const m = k.mitte.map((x) => x * 0.001);
      // Toleranz: Schraubenköpfe und Griffe dürfen etwas überstehen
      const tol = Math.max(0.03, Math.max(...h) * 0.35);
      for (let i = 0; i < 3; i++) {
        expect(b.min.getComponent(i), `${k.form} min ${i}`).toBeGreaterThan(m[i] - h[i] / 2 - tol);
        expect(b.max.getComponent(i), `${k.form} max ${i}`).toBeLessThan(m[i] + h[i] / 2 + tol);
      }
    }
  });
});
