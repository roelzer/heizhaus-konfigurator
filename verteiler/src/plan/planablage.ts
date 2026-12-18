/** Ablage der Kundenpläne: Einzelplatz in IndexedDB (Browser), sonst Server (/projekte/{id}/plaene). */
import { anfrage } from '../daten/api';
import type { Heizhaus } from '../kern/heizhaus';

export interface Kalibrierung { massstab: number; versatz_x: number; versatz_z: number; drehung_grad: number; /** Modell mit Z-Achse oben (CAD) statt Y oben – wird aufgerichtet */ z_oben?: boolean; /** angezeigte PDF-Seite (Standard 1) */ pdf_seite?: number }
export interface Durchbruch { x: number; y: number; z: number; breite_m: number; hoehe_m: number; text: string }
export interface Platzierung { x: number; z: number; drehung_grad: number; durchbrueche: Durchbruch[]; raumhoehe_m: number | null; /** aus dem Plan erkanntes Heizhaus (roh gespeichert, beim Laden mit liesHeizhaus prüfen) */ heizhaus?: Heizhaus | null }
export interface PlanEintrag { id: string; dateiname: string; groesse_bytes: number; hochgeladen_am: string; kalibrierung: Kalibrierung | null; platzierung: Platzierung | null }

export const STANDARD_KALIBRIERUNG: Kalibrierung = { massstab: 1, versatz_x: 0, versatz_z: 0, drehung_grad: 0 };
export const STANDARD_PLATZIERUNG: Platzierung = { x: 0, z: 0, drehung_grad: 0, durchbrueche: [], raumhoehe_m: null };

export interface PlanAblage {
  liste(projektId: string): Promise<PlanEintrag[]>;
  hochladen(projektId: string, datei: File): Promise<PlanEintrag>;
  datei(projektId: string, planId: string): Promise<ArrayBuffer>;
  aendere(projektId: string, planId: string, patch: { kalibrierung?: Kalibrierung; platzierung?: Platzierung }): Promise<void>;
  loesche(projektId: string, planId: string): Promise<void>;
}

const DB = 'verteiler-konfigurator-plaene';
function db(): Promise<IDBDatabase> {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('plaene', { keyPath: 'id' }); s.createIndex('projekt', 'projektId'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(new Error('Browser-Speicher für Pläne nicht verfügbar.'));
  });
}
type Gespeichert = PlanEintrag & { projektId: string; daten: Blob };
async function tx<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((ok, fehler) => {
    const r = f(d.transaction('plaene', modus).objectStore('plaene'));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(new Error(r.error?.name === 'QuotaExceededError' ? 'Browser-Speicher ist voll.' : 'Speichern im Browser fehlgeschlagen.'));
  });
}

export const lokalePlanAblage: PlanAblage = {
  async liste(projektId) {
    const alle = await tx<Gespeichert[]>('readonly', (s) => s.index('projekt').getAll(projektId) as IDBRequest<Gespeichert[]>);
    return alle.map(({ daten: _d, projektId: _p, ...e }) => e);
  },
  async hochladen(projektId, datei) {
    const e: Gespeichert = { id: `pl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, projektId, dateiname: datei.name.slice(0, 200), groesse_bytes: datei.size, hochgeladen_am: new Date().toISOString(), kalibrierung: null, platzierung: null, daten: datei };
    await tx('readwrite', (s) => s.put(e));
    const { daten: _d, projektId: _p, ...rest } = e;
    return rest;
  },
  async datei(_projektId, planId) {
    const e = await tx<Gespeichert | undefined>('readonly', (s) => s.get(planId) as IDBRequest<Gespeichert | undefined>);
    if (!e) throw new Error('Plan nicht gefunden.');
    return e.daten.arrayBuffer();
  },
  async aendere(_projektId, planId, patch) {
    const e = await tx<Gespeichert | undefined>('readonly', (s) => s.get(planId) as IDBRequest<Gespeichert | undefined>);
    if (!e) return;
    await tx('readwrite', (s) => s.put({ ...e, ...patch }));
  },
  async loesche(_projektId, planId) { await tx('readwrite', (s) => s.delete(planId)); },
};

const p = (projektId: string) => `/projekte/${encodeURIComponent(projektId)}/plaene`;
export const serverPlanAblage: PlanAblage = {
  async liste(projektId) {
    const l = await anfrage<(PlanEintrag & { id: number })[]>(p(projektId));
    return l.map((e) => ({ ...e, id: String(e.id) }));
  },
  async hochladen(projektId, datei) {
    const f = new FormData();
    f.append('datei', datei);
    const e = await anfrage<PlanEintrag & { id: number }>(p(projektId), { form: f });
    return { ...e, id: String(e.id) };
  },
  async datei(projektId, planId) {
    const b = await anfrage<Blob>(`${p(projektId)}/${encodeURIComponent(planId)}/datei`, { roh: true });
    return b.arrayBuffer();
  },
  async aendere(projektId, planId, patch) { await anfrage(`${p(projektId)}/${encodeURIComponent(planId)}`, { methode: 'PATCH', json: patch }); },
  async loesche(projektId, planId) { await anfrage(`${p(projektId)}/${encodeURIComponent(planId)}`, { methode: 'DELETE' }); },
};

export async function dwgZuDxfServer(daten: ArrayBuffer): Promise<string> {
  const f = new FormData();
  f.append('datei', new Blob([daten]), 'plan.dwg');
  const b = await anfrage<Blob>('/cad/dwg-zu-dxf', { form: f, roh: true });
  return b.text();
}
