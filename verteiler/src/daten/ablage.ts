/**
 * Projektablage: gleiche Schnittstelle für Einzelplatz (Browser-Speicher) und Server (zentrale Datenbank).
 */
import type { Verteiler } from '../kern/modell';
import { liesVerteiler } from '../kern/speicher';
import { anfrage } from './api';

export interface ProjektKopf { id: string; name: string; kunde: string; ort: string; notiz: string; geaendert_am: string; geaendert_von: string }
export interface Projekt extends ProjektKopf { verteiler: Verteiler; version: number }
export interface Stand { id: string; nummer: number; titel: string; erstellt_am: string; erstellt_von: string }

export interface Ablage {
  art: 'lokal' | 'server';
  liste(suche?: string): Promise<ProjektKopf[]>;
  lade(id: string): Promise<Projekt>;
  neu(p: Omit<Projekt, 'id' | 'version' | 'geaendert_am' | 'geaendert_von'>): Promise<Projekt>;
  speichere(p: Projekt): Promise<Projekt>;
  loesche(id: string): Promise<void>;
  staende(id: string): Promise<Stand[]>;
  sichereStand(id: string, titel: string): Promise<void>;
  ladeStand(id: string, standId: string): Promise<Verteiler>;
}

const SCHLUESSEL = 'verteiler-konfigurator:projekte:v1';
interface LokalerSpeicher { projekte: Record<string, Projekt>; staende: Record<string, (Stand & { verteiler: Verteiler })[]> }

function liesLokal(): LokalerSpeicher {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}');
    const projekte: Record<string, Projekt> = {};
    const staende: LokalerSpeicher['staende'] = {};
    for (const [id, p] of Object.entries((roh.projekte ?? {}) as Record<string, Projekt>)) {
      try {
        projekte[id] = { ...kopfAus(p, id), verteiler: liesVerteiler(p.verteiler), version: Number(p.version) || 1 };
        staende[id] = Array.isArray(roh.staende?.[id]) ? roh.staende[id].map((s: Stand & { verteiler: unknown }) => ({ ...s, verteiler: liesVerteiler(s.verteiler) })) : [];
      } catch { /* kaputten Eintrag überspringen */ }
    }
    return { projekte, staende };
  } catch {
    return { projekte: {}, staende: {} };
  }
}

function kopfAus(p: Partial<ProjektKopf>, id: string): ProjektKopf {
  const t = (x: unknown, max = 120) => (typeof x === 'string' ? x.slice(0, max) : '');
  return { id, name: t(p.name) || 'Projekt', kunde: t(p.kunde), ort: t(p.ort), notiz: t(p.notiz, 2000), geaendert_am: t(p.geaendert_am, 40), geaendert_von: t(p.geaendert_von, 80) };
}

function schreibeLokal(s: LokalerSpeicher) { localStorage.setItem(SCHLUESSEL, JSON.stringify(s)); }
const jetzt = () => new Date().toISOString();

export const lokaleAblage: Ablage = {
  art: 'lokal',
  async liste(suche = '') {
    const q = suche.toLowerCase();
    return Object.values(liesLokal().projekte)
      .map(({ verteiler: _v, version: _n, ...k }) => k)
      .filter((k) => !q || `${k.name} ${k.kunde} ${k.ort}`.toLowerCase().includes(q))
      .sort((a, b) => b.geaendert_am.localeCompare(a.geaendert_am));
  },
  async lade(id) {
    const p = liesLokal().projekte[id];
    if (!p) throw new Error('Projekt nicht gefunden.');
    return p;
  },
  async neu(p) {
    const s = liesLokal();
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const projekt: Projekt = { ...p, id, version: 1, geaendert_am: jetzt(), geaendert_von: 'Dieser Rechner' };
    s.projekte[id] = projekt;
    s.staende[id] = [];
    schreibeLokal(s);
    return projekt;
  },
  async speichere(p) {
    const s = liesLokal();
    const neu = { ...p, version: p.version + 1, geaendert_am: jetzt(), geaendert_von: 'Dieser Rechner' };
    s.projekte[p.id] = neu;
    schreibeLokal(s);
    return neu;
  },
  async loesche(id) {
    const s = liesLokal();
    delete s.projekte[id];
    delete s.staende[id];
    schreibeLokal(s);
  },
  async staende(id) {
    return (liesLokal().staende[id] ?? []).map(({ verteiler: _v, ...k }) => k).reverse();
  },
  async sichereStand(id, titel) {
    const s = liesLokal();
    const p = s.projekte[id];
    if (!p) return;
    const liste = s.staende[id] ?? [];
    const nummer = (liste[liste.length - 1]?.nummer ?? 0) + 1;
    liste.push({ id: `s${nummer}`, nummer, titel: titel.slice(0, 120), erstellt_am: jetzt(), erstellt_von: 'Dieser Rechner', verteiler: p.verteiler });
    s.staende[id] = liste.slice(-50);
    schreibeLokal(s);
  },
  async ladeStand(id, standId) {
    const st = (liesLokal().staende[id] ?? []).find((x) => x.id === standId);
    if (!st) throw new Error('Stand nicht gefunden.');
    return st.verteiler;
  },
};

type ServerProjekt = Omit<Projekt, 'id'> & { id: number };
const ausServer = (p: ServerProjekt): Projekt => ({ ...kopfAus(p as unknown as ProjektKopf, String(p.id)), verteiler: liesVerteiler(p.verteiler), version: p.version });

export const serverAblage: Ablage = {
  art: 'server',
  async liste(suche = '') {
    const l = await anfrage<(ProjektKopf & { id: number })[]>(`/projekte?suche=${encodeURIComponent(suche)}`);
    return l.map((k) => kopfAus(k, String(k.id)));
  },
  async lade(id) { return ausServer(await anfrage<ServerProjekt>(`/projekte/${encodeURIComponent(id)}`)); },
  async neu(p) { return ausServer(await anfrage<ServerProjekt>('/projekte', { json: p })); },
  async speichere(p) {
    const { name, kunde, ort, notiz, verteiler, version } = p;
    return ausServer(await anfrage<ServerProjekt>(`/projekte/${encodeURIComponent(p.id)}`, { methode: 'PUT', json: { name, kunde, ort, notiz, verteiler, version } }));
  },
  async loesche(id) { await anfrage(`/projekte/${encodeURIComponent(id)}`, { methode: 'DELETE' }); },
  async staende(id) {
    const l = await anfrage<(Stand & { id: number })[]>(`/projekte/${encodeURIComponent(id)}/staende`);
    return l.map((s) => ({ ...s, id: String(s.id) }));
  },
  async sichereStand(id, titel) { await anfrage(`/projekte/${encodeURIComponent(id)}/staende`, { json: { titel } }); },
  async ladeStand(id, standId) {
    const s = await anfrage<{ verteiler: unknown }>(`/projekte/${encodeURIComponent(id)}/staende/${encodeURIComponent(standId)}`);
    return liesVerteiler(s.verteiler);
  },
};
