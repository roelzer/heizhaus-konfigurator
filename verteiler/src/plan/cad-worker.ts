/// <reference lib="webworker" />
/**
 * Hintergrund-Worker für STEP (occt-import-js) und IFC (web-ifc). Beide nutzen WebAssembly mit Code-Erzeugung,
 * die die strenge Sicherheitsrichtlinie der Hauptseite verbietet – im Worker gilt sie nicht, und die Seite bleibt bedienbar.
 * Ergebnis: Netze als Zahlenfelder (Meter, y oben), werden an die Seite übergeben.
 */
import occtFabrik from 'occt-import-js';
import occtWasm from 'occt-import-js/dist/occt-import-js.wasm?url';
import * as WebIFC from 'web-ifc';
import ifcWasm from 'web-ifc/web-ifc.wasm?url';

export interface WorkerNetz { name: string; gruppe: string; farbe: [number, number, number, number]; position: Float32Array; normal: Float32Array | null; index: Uint32Array }
export type WorkerAntwort = { ok: true; netze: WorkerNetz[] } | { ok: false; fehler: string };

declare const self: DedicatedWorkerGlobalScope;

async function step(daten: ArrayBuffer): Promise<WorkerNetz[]> {
  const occt = await (occtFabrik as (o: { locateFile: (p: string) => string }) => Promise<{ ReadStepFile: (d: Uint8Array, p: null) => { success: boolean; meshes: { name?: string; color?: number[]; attributes: { position: { array: number[] }; normal?: { array: number[] } }; index: { array: number[] } }[] } }>)({ locateFile: (p) => (p.endsWith('.wasm') ? occtWasm : p) });
  const r = occt.ReadStepFile(new Uint8Array(daten), null);
  if (!r.success) throw new Error('STEP-Datei konnte nicht gelesen werden.');
  return r.meshes.map((m, i) => {
    // mm, z oben → m, y oben
    const p = new Float32Array(m.attributes.position.array);
    const n = m.attributes.normal ? new Float32Array(m.attributes.normal.array) : null;
    for (let k = 0; k < p.length; k += 3) {
      const x = p[k] / 1000, y = p[k + 1] / 1000, z = p[k + 2] / 1000;
      p[k] = x; p[k + 1] = z; p[k + 2] = -y;
      if (n) { const ny = n[k + 1]; n[k + 1] = n[k + 2]; n[k + 2] = -ny; }
    }
    const c = m.color ?? [0.6, 0.65, 0.7];
    return { name: m.name || `Körper ${i + 1}`, gruppe: m.name || `Körper ${i + 1}`, farbe: [c[0], c[1], c[2], 1], position: p, normal: n, index: new Uint32Array(m.index.array) };
  });
}

async function ifc(daten: ArrayBuffer): Promise<WorkerNetz[]> {
  const api = new WebIFC.IfcAPI();
  await api.Init((p: string) => (p.endsWith('.wasm') ? ifcWasm : p), true);
  const id = api.OpenModel(new Uint8Array(daten), { COORDINATE_TO_ORIGIN: true });
  const netze: WorkerNetz[] = [];
  try {
    api.StreamAllMeshes(id, (mesh) => {
      let klasse = 'Sonstiges';
      try { klasse = api.GetNameFromTypeCode(api.GetLineType(id, mesh.expressID)) || klasse; } catch { /* egal */ }
      for (let i = 0; i < mesh.geometries.size(); i++) {
        const pg = mesh.geometries.get(i);
        const geo = api.GetGeometry(id, pg.geometryExpressID);
        const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
        const idx = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize());
        const m = pg.flatTransformation;
        const pos = new Float32Array(v.length / 2);
        const nor = new Float32Array(v.length / 2);
        for (let k = 0; k < v.length / 6; k++) {
          const x = v[k * 6], y = v[k * 6 + 1], z = v[k * 6 + 2];
          pos[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
          pos[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
          pos[k * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          const nx = v[k * 6 + 3], ny = v[k * 6 + 4], nz = v[k * 6 + 5];
          nor[k * 3] = m[0] * nx + m[4] * ny + m[8] * nz;
          nor[k * 3 + 1] = m[1] * nx + m[5] * ny + m[9] * nz;
          nor[k * 3 + 2] = m[2] * nx + m[6] * ny + m[10] * nz;
        }
        netze.push({ name: `${klasse} #${mesh.expressID}`, gruppe: klasse, farbe: [pg.color.x, pg.color.y, pg.color.z, pg.color.w], position: pos, normal: nor, index: new Uint32Array(idx) });
        geo.delete();
      }
    });
  } finally {
    api.CloseModel(id);
  }
  return netze;
}

self.onmessage = async (e: MessageEvent<{ art: 'step' | 'ifc'; daten: ArrayBuffer }>) => {
  try {
    const netze = e.data.art === 'step' ? await step(e.data.daten) : await ifc(e.data.daten);
    const transfer = netze.flatMap((n) => [n.position.buffer, n.index.buffer, ...(n.normal ? [n.normal.buffer] : [])]) as ArrayBuffer[];
    self.postMessage({ ok: true, netze } satisfies WorkerAntwort, transfer);
  } catch (err) {
    self.postMessage({ ok: false, fehler: (err as Error)?.message ?? String(err) } satisfies WorkerAntwort);
  }
};
