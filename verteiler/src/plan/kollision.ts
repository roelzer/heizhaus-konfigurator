/** Kollisionsprüfung Verteiler ↔ Gebäudemodell (3D-Plan): jeder Verteiler-Körper als Quader gegen die Dreiecke des Modells. */
import * as THREE from 'three';
import { huelle, type Aufbau } from '../kern/aufbau';

export interface Kollision { bauteil: string; element: string }

export function pruefeKollision(aufbau: Aufbau, verteilerMatrix: THREE.Matrix4, plan: THREE.Object3D, toleranz_m = 0.005): Kollision[] {
  plan.updateMatrixWorld(true);
  const netze: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
  plan.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.visible && m.geometry && (m.material as THREE.Material)?.visible !== false) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      netze.push({ mesh: m, box: m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld) });
    }
  });
  const treffer = new Map<string, Kollision>();
  const tri = new THREE.Triangle();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const k of aufbau.koerper) {
    if (k.rolle === 'daemmung') continue;
    const g = huelle(k);
    const lokal = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(k.mitte[0] / 1000, k.mitte[1] / 1000, k.mitte[2] / 1000), new THREE.Vector3(g[0] / 1000 - 2 * toleranz_m, g[1] / 1000 - 2 * toleranz_m, g[2] / 1000 - 2 * toleranz_m));
    const box = lokal.clone().applyMatrix4(verteilerMatrix);
    for (const { mesh, box: mb } of netze) {
      if (!box.intersectsBox(mb)) continue;
      const key = `${k.bauteil}|${mesh.name}`;
      if (treffer.has(key)) continue;
      const pos = mesh.geometry.getAttribute('position');
      const idx = mesh.geometry.getIndex();
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i + 2 < n; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
        tri.set(a, b, c);
        if (box.intersectsTriangle(tri)) { treffer.set(key, { bauteil: k.bauteil, element: mesh.name || 'Gebäudeteil' }); break; }
      }
    }
  }
  return [...treffer.values()];
}
