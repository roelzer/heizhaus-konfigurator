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
interface LokalerSpeicher {
  projekte: Record<string, Projekt>;
  staende: Record<string, (Stand & { verteiler: Verteiler })[]>;
  /** Einträge, die diese Version nicht lesen kann (z. B. aus einer neueren App-Version): unverändert mitführen, nie löschen */
  unlesbar: Record<string, { projekt: unknown; staende: unknown }>;
}

export class SpeicherFehler extends Error {}

function liesLokal(): LokalerSpeicher {
  const text = localStorage.getItem(SCHLUESSEL);
  if (text === null) return { projekte: {}, staende: {}, unlesbar: {} };
  let roh: { projekte?: Record<string, unknown>; staende?: Record<string, unknown> };
  try { roh = JSON.parse(text); } catch {
    // nicht überschreiben: der Inhalt bleibt im Browser-Speicher, bis jemand ihn sichert
    throw new SpeicherFehler('Der Projektspeicher dieses Browsers ist beschädigt. Es wird nichts geändert. Bitte den Administrator fragen, bevor Daten gelöscht werden.');
  }
  const projekte: Record<string, Projekt> = {};
  const staende: LokalerSpeicher['staende'] = {};
  const unlesbar: LokalerSpeicher['unlesbar'] = {};
  for (const [id, p] of Object.entries((roh.projekte ?? {}) as Record<string, Projekt>)) {
    try {
      projekte[id] = { ...kopfAus(p, id), verteiler: liesVerteiler(p.verteiler), version: Number(p.version) || 1 };
      const st = roh.staende?.[id];
      staende[id] = Array.isArray(st) ? st.flatMap((x: Stand & { verteiler: unknown }) => { try { return [{ ...x, verteiler: liesVerteiler(x.verteiler) }]; } catch { return []; } }) : [];
    } catch {
      unlesbar[id] = { projekt: p, staende: roh.staende?.[id] ?? [] };
    }
  }
  return { projekte, staende, unlesbar };
}

function kopfAus(p: Partial<ProjektKopf>, id: string): ProjektKopf {
  const t = (x: unknown, max = 120) => (typeof x === 'string' ? x.slice(0, max) : '');
  return { id, name: t(p.name) || 'Projekt', kunde: t(p.kunde), ort: t(p.ort), notiz: t(p.notiz, 2000), geaendert_am: t(p.geaendert_am, 40), geaendert_von: t(p.geaendert_von, 80) };
}

function schreibeLokal(s: LokalerSpeicher) {
  // unlesbare Einträge an ihrer alten Stelle zurückschreiben, damit eine neuere App-Version sie wieder findet
  const projekte: Record<string, unknown> = { ...s.projekte };
  const staende: Record<string, unknown> = { ...s.staende };
  for (const [id, u] of Object.entries(s.unlesbar)) { projekte[id] = u.projekt; staende[id] = u.staende; }
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify({ projekte, staende })); }
  catch { throw new SpeicherFehler('Der Browser-Speicher ist voll. Bitte alte Projekte als Datei sichern und löschen oder mit Server arbeiten.'); }
}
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
