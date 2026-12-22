/**
 * Zeichenaufrufe sparen und Plan-Kantenlinien ziehen (DESIGN-3D.md V0, V1).
 *
 * Die Detailformen bestehen aus hunderten kleiner Netze (Schrauben, Rippen, Flansche …). Jedes Netz kostet einen
 * Zeichenaufruf, mit Schatten zwei. Hier werden alle Netze einer Gruppe mit demselben Material zu einem Netz
 * zusammengefasst. Welches Dreieck zu welchem Bauteil gehört, steht in `userData.bereiche` – so bleibt die
 * Auswahl per Klick erhalten (`bauteilAusTreffer`).
 *
 * Dazu kommen dunkle, halb deckende Kantenlinien wie im Werkstattplan; das gewählte Bauteil bekommt gelbe Kanten.
 * Nur Darstellung: Lage, Maße und Kollision ändern sich nicht.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Kantenwinkel: Zylinder mit 32 Segmenten (11,25° je Facette) bekommen keine Längsstreifen, Ränder schon. */
const KANTEN_WINKEL_GRAD = 30;
export const KANTE = { farbe: 0x101418, deckkraft: 0.55 } as const;

interface Bereich { start: number; bauteil: string }

/** Welches Bauteil hat der Strahl getroffen? Funktioniert für zusammengefasste und einzelne Netze. */
export function bauteilAusTreffer(t: THREE.Intersection): string | null {
  const bereiche = t.object.userData.bereiche as Bereich[] | undefined;
  if (bereiche && t.faceIndex != null) {
    // letzter Bereich, dessen Start ≤ Dreieck ist (Bereiche sind aufsteigend)
    let unten = 0;
    let oben = bereiche.length - 1;
    while (unten < oben) {
      const mitte = (unten + oben + 1) >> 1;
      if (bereiche[mitte].start <= t.faceIndex) unten = mitte; else oben = mitte - 1;
    }
    return bereiche[unten]?.bauteil ?? null;
  }
  return (t.object.userData.bauteil as string | undefined) ?? null;
}

/** Nur Lage, Normalen und Texturkoordinaten, ohne Index – damit alle Teile zusammenpassen und Dreieck = Ecke / 3 gilt. */
function vereinheitlicht(geo: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.morphAttributes = {};
  g.clearGroups();
  g.applyMatrix4(matrix);
  return g;
}

/**
 * Fasst alle eigenen Netze unter `gruppe` nach Material zusammen und ersetzt sie durch wenige Netze plus Kantenlinien.
 * Netze mit `userData.geteilt` (Herstellermodelle) und Sprites bleiben unverändert.
 * @param gewaehlt Bauteil, dessen Kanten gelb werden (null = keins)
 */
export function fasseZusammen(gruppe: THREE.Group, gewaehlt: string | null, auswahlFarbe: number): void {
  gruppe.updateMatrixWorld(true);
  const inverse = gruppe.matrixWorld.clone().invert();
  const jeMaterial = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; bereiche: Bereich[]; dreiecke: number; schatten: boolean; reihenfolge: number }>();
  const kanten: THREE.BufferGeometry[] = [];
  const kantenGewaehlt: THREE.BufferGeometry[] = [];
  const weg: THREE.Object3D[] = [];
  const matrix = new THREE.Matrix4();

  gruppe.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.geteilt || Array.isArray(m.material)) return;
    const bauteil = (o.userData.bauteil as string | undefined) ?? '';
    matrix.multiplyMatrices(inverse, o.matrixWorld);
    const geo = vereinheitlicht(m.geometry, matrix);
    const mat = m.material as THREE.Material;
    let eintrag = jeMaterial.get(mat);
    if (!eintrag) {
      eintrag = { geos: [], bereiche: [], dreiecke: 0, schatten: false, reihenfolge: o.renderOrder };
      jeMaterial.set(mat, eintrag);
    }
    const letzter = eintrag.bereiche.at(-1);
    if (!letzter || letzter.bauteil !== bauteil) eintrag.bereiche.push({ start: eintrag.dreiecke, bauteil });
    eintrag.geos.push(geo);
    eintrag.dreiecke += geo.attributes.position.count / 3;
    eintrag.schatten ||= m.castShadow;
    if (!mat.transparent && !mat.userData.ohneKante) {
      const kante = new THREE.EdgesGeometry(m.geometry, KANTEN_WINKEL_GRAD).applyMatrix4(matrix);
      (bauteil && bauteil === gewaehlt ? kantenGewaehlt : kanten).push(kante);
    }
    weg.push(o);
  });

  for (const o of weg) o.removeFromParent();
  // Leere Hilfsgruppen der Detailformen entfernen
  for (const c of [...gruppe.children]) if (!c.userData.geteilt && c.children.length === 0 && !(c as THREE.Mesh).isMesh) c.removeFromParent();

  for (const [mat, e] of jeMaterial) {
    const geo = mergeGeometries(e.geos, false);
    for (const g of e.geos) g.dispose();
    if (!geo) continue;
    const netz = new THREE.Mesh(geo, mat);
    netz.userData.bereiche = e.bereiche;
    netz.userData.bauteil = e.bereiche.length === 1 ? e.bereiche[0].bauteil : undefined;
    netz.castShadow = e.schatten;
    netz.receiveShadow = !mat.transparent;
    netz.renderOrder = e.reihenfolge;
    gruppe.add(netz);
  }

  for (const [liste, farbe, deckkraft] of [[kanten, KANTE.farbe, KANTE.deckkraft], [kantenGewaehlt, auswahlFarbe, 1]] as const) {
    if (liste.length === 0) continue;
    const geo = mergeGeometries(liste, false);
    for (const g of liste) g.dispose();
    if (!geo) continue;
    const linien = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: farbe, transparent: true, opacity: deckkraft, depthWrite: false }));
    linien.userData.kanten = true;
    linien.renderOrder = 1;
    gruppe.add(linien);
  }
}
