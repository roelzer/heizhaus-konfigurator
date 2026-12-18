/**
 * Kundenpläne laden (im Browser, keine Daten nach außen): Bild, PDF, DXF, (DWG über Server), GLTF/GLB, OBJ, IFC, STEP, LAS.
 * Ergebnis ist ein three.js-Objekt in Metern, y nach oben; 2D-Pläne liegen auf dem Boden (y = 0).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { liesDxf } from './dxf';
import { liesLas } from './las';
import type { WorkerAntwort, WorkerNetz } from './cad-worker';
import { liesUebergabeText, type HeizhausUebergabe } from '../kern/heizhausUebergabe';

export type PlanArt = 'bild' | 'pdf' | 'dxf' | 'dwg' | 'gltf' | 'obj' | 'ifc' | 'step' | 'las' | 'heizhaus';
export interface GeladenerPlan {
  objekt: THREE.Group;
  art: PlanArt;
  dimension: '2d' | '3d';
  /** Ebenen (DXF-Layer bzw. IFC-Klassen) → Kind-Gruppen von objekt, ein-/ausblendbar */
  ebenen: { name: string; gruppe: THREE.Object3D }[];
  /** Hinweis zum Maßstab (z. B. „Einheit nicht angegeben, mm angenommen“) */
  hinweis: string;
  /** Vorgeschlagener Faktor, wenn die Einheit aus der Größe erraten wurde (nur bei neuen Plänen ohne Kalibrierung) */
  massstabVorschlag?: number;
  /** Vorschlag „Z-Achse oben“ (nur OBJ, aus der Form geraten) */
  zObenVorschlag?: boolean;
  /** Heizhaus aus dem Heizhaus-Konfigurator (Datei *.heizhaus.json) */
  uebergabe?: HeizhausUebergabe;
}

/** OBJ hat keine feste Hochachse. Ein Raum ist meist breiter und tiefer als hoch: Ist die Y-Ausdehnung
 *  größer als die Z-Ausdehnung, liegt das Modell vermutlich mit Z oben (CAD-Export). */
export function zObenAusForm(groesse: [number, number, number]): boolean {
  return groesse[1] > groesse[2] * 1.05;
}

/** Ab dieser Ausdehnung (in Modelleinheiten) gilt ein Modell ohne Einheit als Millimeter-Modell:
 *  1.000 m wären ein ganzes Gewerbegebiet, 1.000 mm ein Schrank. */
export const OHNE_EINHEIT_MM_AB = 1000;

/** Rät die Einheit eines Modells ohne Einheitenangabe aus seiner größten Ausdehnung. */
export function einheitAusGroesse(groesse: [number, number, number]): { faktor: number; hinweis: string } {
  const fmt = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const masse = groesse.map(fmt).join(' × ');
  if (Math.max(...groesse) > OHNE_EINHEIT_MM_AB) {
    return { faktor: 0.001, hinweis: `Datei ohne Einheit, Größe ${masse}. Millimeter angenommen (Faktor 0,001). Stimmt das nicht, unten die Einheit ändern.` };
  }
  return { faktor: 1, hinweis: `Datei ohne Einheit, Größe ${masse}. Meter angenommen. Stimmt das nicht, unten die Einheit ändern.` };
}

export const ENDUNGEN: Record<string, PlanArt> = {
  png: 'bild', jpg: 'bild', jpeg: 'bild', pdf: 'pdf', dxf: 'dxf', dwg: 'dwg', gltf: 'gltf', glb: 'gltf',
  obj: 'obj', ifc: 'ifc', step: 'step', stp: 'step', las: 'las', json: 'heizhaus',
};
export const MAX_PLAN_BYTES = 100 * 1024 * 1024;

export function artVon(dateiname: string): PlanArt | null {
  const e = dateiname.toLowerCase().split('.').pop() ?? '';
  return ENDUNGEN[e] ?? null;
}

/** Text aus DXF: UTF-8, bei Fehlern Windows-1252 (ältere AutoCAD-Dateien) */
export function dekodiere(daten: ArrayBuffer): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(daten); } catch { return new TextDecoder('windows-1252').decode(daten); }
}

export async function ladePlan(dateiname: string, daten: ArrayBuffer, dwgZuDxf?: (d: ArrayBuffer) => Promise<string>, pdfSeite = 1): Promise<GeladenerPlan> {
  if (daten.byteLength > MAX_PLAN_BYTES) throw new Error('Datei ist größer als 100 MB.');
  const art = artVon(dateiname);
  if (!art) throw new Error('Dateiformat wird nicht unterstützt. Möglich: DXF, DWG, PDF, PNG, JPG, IFC, STEP, OBJ, GLTF/GLB, LAS und Heizhaus-Dateien (.heizhaus.json).');
  switch (art) {
    case 'bild': return ladeBild(daten);
    case 'pdf': return ladePdf(daten, pdfSeite);
    case 'dxf': return dxfObjekt(dekodiere(daten), 'dxf');
    case 'dwg': {
      if (!dwgZuDxf) throw new Error('DWG braucht den Server mit eingerichtetem Konverter. Bitte die Zeichnung als DXF speichern und hochladen.');
      return dxfObjekt(await dwgZuDxf(daten), 'dwg');
    }
    case 'gltf': return ladeGltf(daten);
    case 'obj': return ladeObj(dekodiere(daten));
    case 'ifc': return ladeIfc(daten);
    case 'step': return ladeStep(daten);
    case 'las': return ladeLasObjekt(daten);
    case 'heizhaus': return ladeHeizhausDatei(daten);
  }
}

/** Heizhaus-Datei: kein Planbild, das Heizhaus selbst zeichnet der Kundenplan aus der Übergabe */
function ladeHeizhausDatei(daten: ArrayBuffer): GeladenerPlan {
  const u = liesUebergabeText(dekodiere(daten));
  if (!u) throw new Error('Das ist keine Heizhaus-Datei aus dem Heizhaus-Konfigurator (oder sie ist beschädigt).');
  return { objekt: gruppe('Plan'), art: 'heizhaus', dimension: '2d', ebenen: [], hinweis: '', uebergabe: u };
}

function gruppe(name: string) { const g = new THREE.Group(); g.name = name; return g; }

async function bildZuEbene(bild: ImageBitmap | HTMLCanvasElement, breite_m: number): Promise<THREE.Mesh> {
  const tex = new THREE.Texture(bild as unknown as HTMLImageElement);
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const hoehe_m = (breite_m * bild.height) / bild.width;
  const geo = new THREE.PlaneGeometry(breite_m, hoehe_m);
  geo.rotateX(-Math.PI / 2);
  geo.translate(breite_m / 2, 0.002, hoehe_m / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }));
}

async function ladeBild(daten: ArrayBuffer): Promise<GeladenerPlan> {
  const bild = await createImageBitmap(new Blob([daten]));
  const g = gruppe('Plan');
  // Annahme bis zur Kalibrierung: 1 Pixel = 1 cm
  g.add(await bildZuEbene(bild, bild.width * 0.01));
  return { objekt: g, art: 'bild', dimension: '2d', ebenen: [{ name: 'Bild', gruppe: g.children[0] }], hinweis: 'Maßstab unbekannt (angenommen 1 Pixel = 1 cm). Bitte mit „Maßstab kalibrieren“ einstellen.' };
}

async function ladePdf(daten: ArrayBuffer, nr = 1): Promise<GeladenerPlan> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const dok = await pdfjs.getDocument({ data: new Uint8Array(daten.slice(0)), enableXfa: false }).promise;
  const seitenNr = Number.isInteger(nr) && nr >= 1 && nr <= dok.numPages ? nr : 1;
  const seite = await dok.getPage(seitenNr);
  const v1 = seite.getViewport({ scale: 1 });
  const faktor = Math.min(4, 4096 / Math.max(v1.width, v1.height));
  const vp = seite.getViewport({ scale: faktor });
  const c = document.createElement('canvas');
  c.width = Math.floor(vp.width);
  c.height = Math.floor(vp.height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
  // Annahme: Plan im Maßstab 1:100 (1 pt = 0,3528 mm Papier = 35,28 mm Natur)
  const breite_m = (v1.width * 0.3528 * 100) / 1000;
  const g = gruppe('Plan');
  g.add(await bildZuEbene(c, breite_m));
  void dok.cleanup();
  return { objekt: g, art: 'pdf', dimension: '2d', ebenen: [{ name: `PDF Seite ${seitenNr}`, gruppe: g.children[0] }], hinweis: `PDF Seite ${seitenNr} von ${dok.numPages}, Maßstab 1:100 angenommen. Bitte mit „Maßstab kalibrieren“ prüfen.` };
}

export function dxfObjekt(text: string, art: 'dxf' | 'dwg'): GeladenerPlan {
  const d = liesDxf(text);
  const g = gruppe('Plan');
  const ebenen: GeladenerPlan['ebenen'] = [];
  const farben = [0x14212b, 0x4f5d6b, 0x2446e8, 0x17703f, 0x9a5300, 0xb42318];
  d.ebenen.forEach((name, i) => {
    const pos: number[] = [];
    for (const l of d.linien) {
      if (l.ebene !== name) continue;
      for (let k = 0; k + 1 < l.punkte.length; k++) {
        const a = l.punkte[k], b = l.punkte[k + 1];
        // DXF: x rechts, y oben (Draufsicht) → Szene: x, z = −y
        pos.push(a[0] * d.einheit_m, 0.003, -a[1] * d.einheit_m, b[0] * d.einheit_m, 0.003, -b[1] * d.einheit_m);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const lin = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: farben[i % farben.length] }));
    lin.name = name;
    g.add(lin);
    ebenen.push({ name, gruppe: lin });
  });
  return { objekt: g, art, dimension: '2d', ebenen, hinweis: d.einheitBekannt ? '' : 'Die DXF nennt keine Einheit, Millimeter angenommen. Bitte mit „Maßstab kalibrieren“ prüfen.' };
}

async function ladeGltf(daten: ArrayBuffer): Promise<GeladenerPlan> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<{ scene: THREE.Group }>((ok, fehler) => loader.parse(daten, '', ok as never, (e) => fehler(new Error(`GLTF nicht lesbar: ${String((e as unknown as Error)?.message ?? e)}. Bitte GLB oder GLTF mit eingebetteten Daten verwenden.`))));
  const g = gruppe('Plan');
  g.add(gltf.scene);
  return { objekt: g, art: 'gltf', dimension: '3d', ebenen: gltf.scene.children.map((c, i) => ({ name: c.name || `Teil ${i + 1}`, gruppe: c })), hinweis: '' };
}

function ladeObj(text: string): GeladenerPlan {
  const o = new OBJLoader().parse(text);
  const g = gruppe('Plan');
  g.add(o);
  const gr = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  const { faktor, hinweis } = einheitAusGroesse([gr.x, gr.y, gr.z]);
  const zOben = zObenAusForm([gr.x, gr.y, gr.z]);
  const achse = zOben ? ' Z-Achse oben angenommen (Modell aufgerichtet).' : '';
  return { objekt: g, art: 'obj', dimension: '3d', ebenen: o.children.map((c, i) => ({ name: c.name || `Teil ${i + 1}`, gruppe: c })), hinweis: hinweis + achse, massstabVorschlag: faktor, zObenVorschlag: zOben };
}

function imWorker(art: 'step' | 'ifc', daten: ArrayBuffer): Promise<WorkerNetz[]> {
  return new Promise((ok, fehler) => {
    const w = new Worker(new URL('./cad-worker.ts', import.meta.url), { type: 'module' });
    const zeit = setTimeout(() => { w.terminate(); fehler(new Error('Einlesen dauert zu lange (über 3 Minuten) – Datei zu groß oder beschädigt.')); }, 180_000);
    w.onmessage = (e: MessageEvent<WorkerAntwort>) => { clearTimeout(zeit); w.terminate(); if (e.data.ok) ok(e.data.netze); else fehler(new Error(e.data.fehler)); };
    w.onerror = (e) => { clearTimeout(zeit); w.terminate(); fehler(new Error(e.message || 'Einlesen fehlgeschlagen.')); };
    w.postMessage({ art, daten }, [daten]);
  });
}

function netzeZuGruppe(netze: WorkerNetz[], maxEbenen = 200): { g: THREE.Group; ebenen: GeladenerPlan['ebenen'] } {
  const g = gruppe('Plan');
  const gruppen = new Map<string, THREE.Group>();
  const matCache = new Map<string, THREE.Material>();
  for (const n of netze) {
    let kg = gruppen.get(n.gruppe);
    if (!kg) { kg = gruppe(n.gruppe); gruppen.set(n.gruppe, kg); g.add(kg); }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(n.position, 3));
    if (n.normal) bg.setAttribute('normal', new THREE.BufferAttribute(n.normal, 3));
    bg.setIndex(new THREE.BufferAttribute(n.index, 1));
    if (!n.normal) bg.computeVertexNormals();
    const [r, gg, b, a] = n.farbe;
    const key = `${r.toFixed(2)}-${gg.toFixed(2)}-${b.toFixed(2)}-${a.toFixed(2)}`;
    let m = matCache.get(key);
    if (!m) { m = new THREE.MeshStandardMaterial({ color: new THREE.Color(r, gg, b), transparent: a < 1, opacity: a, side: THREE.DoubleSide, roughness: 0.75 }); matCache.set(key, m); }
    const mesh = new THREE.Mesh(bg, m);
    mesh.name = n.name;
    kg.add(mesh);
  }
  return { g, ebenen: [...gruppen.entries()].slice(0, maxEbenen).map(([name, gruppe]) => ({ name, gruppe })) };
}

async function ladeIfc(daten: ArrayBuffer): Promise<GeladenerPlan> {
  const { g, ebenen } = netzeZuGruppe(await imWorker('ifc', daten));
  return { objekt: g, art: 'ifc', dimension: '3d', ebenen, hinweis: 'IFC wurde in den Ursprung verschoben. Lage mit „Drehung“ und Platzierung anpassen.' };
}

async function ladeStep(daten: ArrayBuffer): Promise<GeladenerPlan> {
  const { g, ebenen } = netzeZuGruppe(await imWorker('step', daten));
  return { objekt: g, art: 'step', dimension: '3d', ebenen, hinweis: 'STEP in Millimetern angenommen.' };
}

function ladeLasObjekt(daten: ArrayBuffer): GeladenerPlan {
  const w = liesLas(daten);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(w.punkte, 3));
  // Punkte liegen schon relativ zum Minimum (siehe liesLas)
  const pkt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x4f5d6b, size: 0.01 }));
  const g = gruppe('Plan');
  g.add(pkt);
  return { objekt: g, art: 'las', dimension: '3d', ebenen: [{ name: `Punktwolke (${w.anzahl.toLocaleString('de-DE')} Punkte)`, gruppe: pkt }], hinweis: 'Punktwolke in den Ursprung verschoben.' };
}
