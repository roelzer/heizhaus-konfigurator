/**
 * 3D-Modell des erkannten Heizhauses: Bodenplatte, Wände mit Öffnungen (Sturz über Tor und Tür),
 * Puffer, Kessel, Fräse, Kamin. Meter, y nach oben; Grundriss (x, y) → 3D (x, −y). Ohne Dach, damit man hineinsieht.
 */
import * as THREE from 'three';
import type { Heizhaus, HhObjekt, HhWand } from '../kern/heizhaus';

export const HEIZHAUS_FARBEN = {
  wand: 0xc9c7c0,
  boden: 0xb5b2aa,
  kante: 0x6f6c66,
  puffer: 0x4f97b8,
  kessel: 0x5aa35a,
  fraese: 0x8f8a80,
  kamin: 0x55585c,
  schaltschrank: 0x9aa0a6,
  sonstiges: 0xa9a59c,
} as const;

const BODEN_DICKE_M = 0.2;

function material(farbe: number, opacity = 1) {
  return new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.9, metalness: 0, transparent: opacity < 1, opacity });
}

function quader(b: number, h: number, t: number, mat: THREE.Material, kanten = true): THREE.Object3D {
  const g = new THREE.BoxGeometry(b, h, t);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (!kanten) return m;
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: HEIZHAUS_FARBEN.kante }));
  m.add(l);
  return m;
}

/** Abschnitte einer Wand: [von, bis, unten, oben] in mm entlang der Wand, mit Lücken für Öffnungen */
export function wandAbschnitte(w: HhWand, hh: Heizhaus): [number, number, number, number][] {
  const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
  if (len < 1) return [];
  const ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len;
  const loecher: [number, number, number, number][] = [];
  for (const o of hh.oeffnungen) {
    const dx = o.mitte[0] - w.a[0], dy = o.mitte[1] - w.a[1];
    const entlang = dx * ux + dy * uy, quer = Math.abs(-dx * uy + dy * ux);
    if (quer > w.dicke_mm / 2 + 30 || entlang < -o.breite_mm / 2 || entlang > len + o.breite_mm / 2) continue;
    if (Math.abs(o.richtung[0] * ux + o.richtung[1] * uy) < 0.9) continue;
    // Unterkante: Tor und Tür am Boden; ein Durchbruch ohne Höhenangabe ebenfalls am Boden (Förderschnecke, Rohre)
    const unten = 0;
    loecher.push([Math.max(0, entlang - o.breite_mm / 2), Math.min(len, entlang + o.breite_mm / 2), unten, Math.min(hh.hoehe_mm, unten + o.hoehe_mm)]);
  }
  loecher.sort((a, b) => a[0] - b[0]);
  const out: [number, number, number, number][] = [];
  let pos = 0;
  for (const [a, b, u, o] of loecher) {
    if (a > pos) out.push([pos, a, 0, hh.hoehe_mm]);
    if (u > 0) out.push([Math.max(a, pos), b, 0, u]);
    if (o < hh.hoehe_mm) out.push([Math.max(a, pos), b, o, hh.hoehe_mm]);
    pos = Math.max(pos, b);
  }
  if (pos < len) out.push([pos, len, 0, hh.hoehe_mm]);
  return out.filter((x) => x[1] - x[0] > 1 && x[3] - x[2] > 1);
}

function objekt(o: HhObjekt): THREE.Object3D {
  const farbe = HEIZHAUS_FARBEN[o.art];
  const mat = material(farbe);
  const h = o.hoehe_mm / 1000;
  let m: THREE.Object3D;
  if (o.durchmesser_mm != null) {
    const r = o.durchmesser_mm / 2000;
    if (o.art === 'fraese') {
      // Fräse liegt im Bunkerboden: flache Scheibe mit Nabe
      const g = new THREE.Group();
      const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 64), mat);
      scheibe.position.y = 0.03;
      const nabe = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.15, r * 0.12), Math.max(0.15, r * 0.12), h, 32), mat);
      nabe.position.y = h / 2;
      g.add(scheibe, nabe);
      m = g;
    } else {
      const g = new THREE.CylinderGeometry(r, r, h, 48);
      const zyl = new THREE.Mesh(g, mat);
      zyl.castShadow = true;
      zyl.position.y = h / 2;
      m = new THREE.Group().add(zyl);
    }
  } else {
    const q = quader((o.breite_mm ?? 500) / 1000, h, (o.tiefe_mm ?? 500) / 1000, mat);
    q.position.y = h / 2;
    m = new THREE.Group().add(q);
  }
  m.position.set(o.mitte[0] / 1000, 0, -o.mitte[1] / 1000);
  m.name = o.name;
  return m;
}

/** Wand ausblenden (fast durchsichtig), wenn ihre Außenseite zur Kamera zeigt; Kanten bleiben sichtbar */
function durchsichtigZurKamera(m: THREE.Mesh, normale: THREE.Vector3) {
  const mat = m.material as THREE.MeshStandardMaterial;
  const welt = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  m.userData.wandNormale = normale;
  m.onBeforeRender = (_r, _s, kamera) => {
    m.getWorldPosition(welt);
    m.parent?.getWorldQuaternion(q);
    n.copy(normale).applyQuaternion(q);
    const vorne = n.dot(kamera.position.clone().sub(welt)) > 0;
    const ziel = vorne ? 0.12 : 1;
    if (mat.opacity !== ziel) {
      mat.opacity = ziel;
      mat.transparent = ziel < 1;
      mat.depthWrite = ziel === 1;
      mat.needsUpdate = true;
    }
  };
}

export function heizhausObjekt(hh: Heizhaus): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Heizhaus';
  const wandMat = material(HEIZHAUS_FARBEN.wand);
  // Bodenplatte unter allen Wänden
  const xs = hh.waende.flatMap((w) => [w.a[0], w.b[0]]), ys = hh.waende.flatMap((w) => [w.a[1], w.b[1]]);
  if (xs.length) {
    const d = Math.max(...hh.waende.map((w) => w.dicke_mm));
    const x0 = Math.min(...xs) - d / 2, x1 = Math.max(...xs) + d / 2, y0 = Math.min(...ys) - d / 2, y1 = Math.max(...ys) + d / 2;
    const platte = quader((x1 - x0) / 1000, BODEN_DICKE_M, (y1 - y0) / 1000, material(HEIZHAUS_FARBEN.boden), false);
    platte.position.set((x0 + x1) / 2000, -BODEN_DICKE_M / 2 - 0.003, -(y0 + y1) / 2000);
    platte.name = 'Bodenplatte';
    g.add(platte);
  }
  // Mitte des Hauses: Wände, deren Außenseite zur Kamera zeigt, werden durchsichtig (Blick ins Haus wie bei einem Puppenhaus)
  const mx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, my = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 0;
  hh.waende.forEach((w, i) => {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    if (len < 1) return;
    // Normale im Grundriss, vom Hausmittelpunkt weg
    let nx = -(w.b[1] - w.a[1]) / len, ny = (w.b[0] - w.a[0]) / len;
    if (nx * ((w.a[0] + w.b[0]) / 2 - mx) + ny * ((w.a[1] + w.b[1]) / 2 - my) < 0) { nx = -nx; ny = -ny; }
    const normale = new THREE.Vector3(nx, 0, -ny);
    // lokale x-Achse (cos θ, 0, −sin θ) soll in Wandrichtung (dx, 0, −dy) zeigen
    const winkel = Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
    for (const [a, b, u, o] of wandAbschnitte(w, hh)) {
      const q = quader((b - a) / 1000, (o - u) / 1000, w.dicke_mm / 1000, wandMat.clone());
      durchsichtigZurKamera(q as THREE.Mesh, normale);
      const mitte = (a + b) / 2 / len;
      q.position.set((w.a[0] + (w.b[0] - w.a[0]) * mitte) / 1000, (u + o) / 2000, -(w.a[1] + (w.b[1] - w.a[1]) * mitte) / 1000);
      q.rotation.y = winkel;
      q.name = `Wand ${i + 1}`;
      g.add(q);
    }
  });
  for (const o of hh.objekte) g.add(objekt(o));
  return g;
}
