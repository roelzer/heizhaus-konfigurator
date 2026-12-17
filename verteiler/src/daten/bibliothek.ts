/**
 * Bauteilbibliothek und eigene Vorlagen: gleiche Schnittstelle für Einzelplatz (Browser-Speicher) und Server.
 */
import { KATEGORIEN, liesBauteilCsv, dekodiere, uebernimmZeile, zuKatalog, type Bauteil, type BauteilDaten } from '../kern/bauteile';
import { setzeKatalog } from '../kern/katalog';
import type { Verteiler } from '../kern/modell';
import { liesVerteiler } from '../kern/speicher';
import { anfrage } from './api';

export interface ImportErgebnis { neu: number; geaendert: number; fehler: { zeile: number; text: string }[] }
export interface EigeneVorlage { id: string; titel: string; beschreibung: string; verteiler: Verteiler }

export interface Bibliothek {
  art: 'lokal' | 'server';
  liste(): Promise<Bauteil[]>;
  neu(b: BauteilDaten): Promise<Bauteil>;
  aendere(id: Bauteil['id'], b: Partial<BauteilDaten>): Promise<Bauteil>;
  loesche(id: Bauteil['id']): Promise<void>;
  importiere(datei: File): Promise<ImportErgebnis>;
  /** 3D-Modell (GLB/GLTF/STEP) – nur mit Server */
  ladeModellHoch?(id: Bauteil['id'], datei: File): Promise<void>;
  /** 3D-Modell eines Bauteils herunterladen – nur mit Server */
  modell?(id: Bauteil['id']): Promise<ArrayBuffer>;
  vorlagen(): Promise<EigeneVorlage[]>;
  sichereVorlage(titel: string, beschreibung: string, v: Verteiler): Promise<void>;
  loescheVorlage(id: string): Promise<void>;
}

const B_SCHLUESSEL = 'verteiler-konfigurator:bauteile:v1';
const V_SCHLUESSEL = 'verteiler-konfigurator:vorlagen:v1';
export const MAX_CSV_BYTES = 5 * 1024 * 1024;

function bereinige(b: Partial<Bauteil>, id: Bauteil['id']): Bauteil {
  const t = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');
  const z = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  return {
    id, schluessel: t(b.schluessel, 120), kategorie: KATEGORIEN.includes(b.kategorie as never) ? (b.kategorie as Bauteil['kategorie']) : 'zubehoer',
    hersteller: t(b.hersteller, 120), bezeichnung: t(b.bezeichnung), artikelnr: t(b.artikelnr, 80), dn: z(b.dn), masse: {},
    gewicht_kg: z(b.gewicht_kg), preis_eur: z(b.preis_eur), modell_datei: false, aktiv: b.aktiv !== false,
  };
}

function liesLokal(): Bauteil[] {
  try {
    const roh = JSON.parse(localStorage.getItem(B_SCHLUESSEL) ?? '[]');
    return Array.isArray(roh) ? roh.map((b: Partial<Bauteil>) => bereinige(b, String(b.id ?? crypto.randomUUID()))).filter((b) => b.schluessel) : [];
  } catch { return []; }
}
function schreibeLokal(l: Bauteil[]) { localStorage.setItem(B_SCHLUESSEL, JSON.stringify(l)); setzeKatalog(zuKatalog(l)); }

function liesVorlagen(): EigeneVorlage[] {
  try {
    const roh = JSON.parse(localStorage.getItem(V_SCHLUESSEL) ?? '[]');
    if (!Array.isArray(roh)) return [];
    const r: EigeneVorlage[] = [];
    for (const x of roh) { try { r.push({ id: String(x.id), titel: String(x.titel ?? '').slice(0, 120), beschreibung: String(x.beschreibung ?? '').slice(0, 500), verteiler: liesVerteiler(x.verteiler) }); } catch { /* überspringen */ } }
    return r;
  } catch { return []; }
}

async function csvText(datei: File): Promise<string> {
  if (datei.size > MAX_CSV_BYTES) throw new Error('Die CSV-Datei darf höchstens 5 MB groß sein.');
  return dekodiere(new Uint8Array(await datei.arrayBuffer()));
}

export const lokaleBibliothek: Bibliothek = {
  art: 'lokal',
  async liste() { return liesLokal().sort((a, b) => a.kategorie.localeCompare(b.kategorie) || a.bezeichnung.localeCompare(b.bezeichnung)); },
  async neu(b) {
    const l = liesLokal();
    if (l.some((x) => x.schluessel === b.schluessel)) throw new Error(`Der Schlüssel „${b.schluessel}“ ist schon vergeben.`);
    const n = bereinige(b, crypto.randomUUID());
    schreibeLokal([...l, n]);
    return n;
  },
  async aendere(id, b) {
    const l = liesLokal();
    const i = l.findIndex((x) => x.id === id);
    if (i < 0) throw new Error('Bauteil nicht gefunden.');
    if (b.schluessel && l.some((x) => x.schluessel === b.schluessel && x.id !== id)) throw new Error(`Der Schlüssel „${b.schluessel}“ ist schon vergeben.`);
    l[i] = bereinige({ ...l[i], ...b }, id);
    schreibeLokal(l);
    return l[i];
  },
  async loesche(id) { schreibeLokal(liesLokal().filter((x) => x.id !== id)); },
  async importiere(datei) {
    const r = liesBauteilCsv(await csvText(datei));
    const l = liesLokal();
    let neu = 0, geaendert = 0;
    r.zeilen.forEach((z, k) => {
      const i = l.findIndex((x) => x.schluessel === z.schluessel);
      if (i >= 0) { l[i] = bereinige(uebernimmZeile(l[i], z, r.gesetzt[k]), l[i].id); geaendert++; } else { l.push(bereinige(z, crypto.randomUUID())); neu++; }
    });
    schreibeLokal(l);
    return { neu, geaendert, fehler: r.fehler };
  },
  async vorlagen() { return liesVorlagen(); },
  async sichereVorlage(titel, beschreibung, v) {
    localStorage.setItem(V_SCHLUESSEL, JSON.stringify([...liesVorlagen(), { id: crypto.randomUUID(), titel: titel.slice(0, 120), beschreibung: beschreibung.slice(0, 500), verteiler: v }]));
  },
  async loescheVorlage(id) { localStorage.setItem(V_SCHLUESSEL, JSON.stringify(liesVorlagen().filter((x) => x.id !== id))); },
};

export const serverBibliothek: Bibliothek = {
  art: 'server',
  async liste() { return (await anfrage<Partial<Bauteil>[]>('/bauteile')).map((b) => ({ ...bereinige(b, b.id ?? 0), modell_datei: !!b.modell_datei })); },
  async neu(b) { return anfrage<Bauteil>('/bauteile', { json: b }); },
  async aendere(id, b) { return anfrage<Bauteil>(`/bauteile/${encodeURIComponent(String(id))}`, { methode: 'PATCH', json: b }); },
  async loesche(id) { await anfrage(`/bauteile/${encodeURIComponent(String(id))}`, { methode: 'DELETE' }); },
  async importiere(datei) {
    if (datei.size > MAX_CSV_BYTES) throw new Error('Die CSV-Datei darf höchstens 5 MB groß sein.');
    const f = new FormData(); f.append('datei', datei);
    return anfrage<ImportErgebnis>('/bauteile/import', { form: f });
  },
  async ladeModellHoch(id, datei) {
    const f = new FormData(); f.append('datei', datei);
    await anfrage(`/bauteile/${encodeURIComponent(String(id))}/modell`, { form: f });
  },
  async modell(id) { return (await anfrage<Blob>(`/bauteile/${encodeURIComponent(String(id))}/modell`, { roh: true })).arrayBuffer(); },
  async vorlagen() {
    const roh = await anfrage<{ id: string | number; titel: string; beschreibung: string; verteiler: unknown }[]>('/vorlagen');
    const r: EigeneVorlage[] = [];
    for (const x of roh) { try { r.push({ id: String(x.id), titel: x.titel, beschreibung: x.beschreibung ?? '', verteiler: liesVerteiler(x.verteiler) }); } catch { /* überspringen */ } }
    return r;
  },
  async sichereVorlage(titel, beschreibung, v) { await anfrage('/vorlagen', { json: { titel, beschreibung, verteiler: v } }); },
  async loescheVorlage(id) { await anfrage(`/vorlagen/${encodeURIComponent(id)}`, { methode: 'DELETE' }); },
};

/** Katalog für die Stückliste neu laden (nach Start und nach Änderungen in der Bibliothek) */
export async function ladeKatalog(b: Bibliothek): Promise<void> {
  try {
    if (b.art === 'server') setzeKatalog(await anfrage('/katalog'));
    else setzeKatalog(zuKatalog(liesLokal()));
  } catch { /* Stückliste bleibt ohne Preise */ }
}
