/**
 * Herstellermodelle (GLB/GLTF/STEP) aus der Bauteilbibliothek in der 3D-Ansicht.
 *
 * Zuordnung: Bibliotheks-Schlüssel wie in der Stückliste (klappe, kugelhahn, schmutzfaenger, wmz, pumpe:<Name>) und
 * passende DN (Bauteil ohne DN gilt für alle). Einpassen ohne Vorgaben zur Ausrichtung im Modell: Die Modellachse,
 * deren Länge der Baulänge am nächsten kommt, wird zur Durchflussachse; dann wird gleichmäßig auf die Baulänge
 * skaliert. Damit sind Einheit (mm oder m) und Ausrichtung des Herstellermodells egal; die Drehung um die
 * Durchflussachse bleibt wie im Modell.
 */
import * as THREE from 'three';
import type { Koerper, TeilBezug } from '../kern/aufbau';
import { ladePlan } from '../plan/laden';
import { platziereZylinder } from './details';

export interface TeilModell { schluessel: string; dn: number | null; objekt: THREE.Object3D }

/** Höchstens so viele Modelle laden (Speicher, Ladezeit) */
export const MAX_TEILMODELLE = 40;

export function passendesModell(modelle: TeilModell[], t: TeilBezug): TeilModell | undefined {
  return modelle.find((m) => m.schluessel === t.schluessel && m.dn === t.dn)
    ?? modelle.find((m) => m.schluessel === t.schluessel && m.dn === null);
}

/** Erkennt das Format am Inhalt (GLB-Kopf „glTF“, STEP-Kopf „ISO-10303-21“, sonst GLTF-JSON) */
export function modellEndung(daten: ArrayBuffer): 'glb' | 'step' | 'gltf' | null {
  const kopf = new TextDecoder('latin1').decode(new Uint8Array(daten, 0, Math.min(64, daten.byteLength)));
  if (kopf.startsWith('glTF')) return 'glb';
  if (kopf.trimStart().startsWith('ISO-10303-21')) return 'step';
  if (kopf.trimStart().startsWith('{')) return 'gltf';
  return null;
}

/** GLTF-JSON darf nur eingebettete Daten (data:-Adressen) enthalten – keine Abrufe fremder Adressen beim Anzeigen */
export function nurEingebettet(json: string): boolean {
  try {
    const g = JSON.parse(json) as { buffers?: { uri?: string }[]; images?: { uri?: string }[] };
    return [...(g.buffers ?? []), ...(g.images ?? [])].every((x) => x.uri === undefined || x.uri.startsWith('data:'));
  } catch { return false; }
}

export async function ladeTeilmodell(daten: ArrayBuffer): Promise<THREE.Object3D | null> {
  const endung = modellEndung(daten);
  if (!endung) return null;
  if (endung === 'gltf' && !nurEingebettet(new TextDecoder().decode(daten))) return null;
  const g = await ladePlan(`modell.${endung}`, daten);
  const box = new THREE.Box3().setFromObject(g.objekt);
  if (box.isEmpty()) return null;
  // Mittelpunkt in den Ursprung
  const mitte = box.getCenter(new THREE.Vector3());
  const huelle = new THREE.Group();
  g.objekt.position.sub(mitte);
  huelle.add(g.objekt);
  return huelle;
}

/** Kopie des Modells, eingepasst in die Hülle eines Zylinder-Körpers (Durchflussachse = Körperachse) */
export function eingepasst(modell: THREE.Object3D, k: Koerper): THREE.Group | null {
  if (k.art !== 'zylinder') return null;
  const kopie = modell.clone(true);
  const groesse = new THREE.Box3().setFromObject(kopie).getSize(new THREE.Vector3());
  const L = k.laenge_mm * 0.001;
  const ausdehnung = [groesse.x, groesse.y, groesse.z];
  // Achse mit dem Verhältnis zur Baulänge am nächsten bei 1 (logarithmisch, damit mm und m gleich behandelt werden)
  const kandidaten = ausdehnung.map((a, i) => ({ i, a }))
    .filter((c) => c.a > 0)
    .map((c) => ({ ...c, s: L / c.a }));
  if (!kandidaten.length) return null;
  // Einheit: Faktor auf 10er-Potenz runden (mm → m = 0,001), dann die Achse wählen, die am besten passt
  const achse = kandidaten.reduce((best, c) => {
    const fehler = Math.abs(Math.log10(c.s) - Math.round(Math.log10(c.s)));
    const bestF = Math.abs(Math.log10(best.s) - Math.round(Math.log10(best.s)));
    return fehler < bestF ? c : best;
  });
  const g = new THREE.Group();
  const innen = new THREE.Group();
  innen.add(kopie);
  // gewählte Achse auf lokal +Y drehen
  if (achse.i === 0) innen.rotation.z = Math.PI / 2;
  if (achse.i === 2) innen.rotation.x = -Math.PI / 2;
  innen.scale.setScalar(achse.s);
  g.add(innen);
  platziereZylinder(g, k, k.richtung ?? 1);
  return g;
}
