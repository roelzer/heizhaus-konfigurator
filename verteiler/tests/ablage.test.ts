import { beforeEach, describe, expect, it } from 'vitest';

const speicher = new Map<string, string>();
let voll = false;
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => { if (voll) throw new Error('QuotaExceededError'); speicher.set(k, v); },
  removeItem: (k: string) => { speicher.delete(k); },
  clear: () => speicher.clear(), key: () => null, length: 0,
} as Storage;

const { lokaleAblage } = await import('../src/daten/ablage');
const { VORLAGEN } = await import('../src/kern/vorlagen');
const K = 'verteiler-konfigurator:projekte:v1';

describe('lokale Ablage', () => {
  beforeEach(() => { speicher.clear(); voll = false; });
  it('unlesbare Projekte (z. B. aus neuerer Version) bleiben beim Speichern erhalten', async () => {
    speicher.set(K, JSON.stringify({ projekte: { fremd: { name: 'Neu', verteiler: { version: 99 } } }, staende: { fremd: [{ x: 1 }] } }));
    await lokaleAblage.neu({ name: 'A', kunde: '', ort: '', notiz: '', verteiler: VORLAGEN[0].erzeuge() });
    const roh = JSON.parse(speicher.get(K)!);
    expect(roh.projekte.fremd).toEqual({ name: 'Neu', verteiler: { version: 99 } });
    expect(roh.staende.fremd).toEqual([{ x: 1 }]);
    expect(Object.keys(roh.projekte)).toHaveLength(2);
  });
  it('beschädigter Speicher wird gemeldet und nicht überschrieben', async () => {
    speicher.set(K, '{kaputt');
    await expect(lokaleAblage.liste()).rejects.toThrow(/beschädigt/);
    await expect(lokaleAblage.neu({ name: 'A', kunde: '', ort: '', notiz: '', verteiler: VORLAGEN[0].erzeuge() })).rejects.toThrow(/beschädigt/);
    expect(speicher.get(K)).toBe('{kaputt');
  });
  it('voller Speicher: deutsche Meldung', async () => {
    voll = true;
    await expect(lokaleAblage.neu({ name: 'A', kunde: '', ort: '', notiz: '', verteiler: VORLAGEN[0].erzeuge() })).rejects.toThrow(/Speicher ist voll/);
  });
  it('Version steigt bei jedem Speichern', async () => {
    const p = await lokaleAblage.neu({ name: 'A', kunde: '', ort: '', notiz: '', verteiler: VORLAGEN[0].erzeuge() });
    const p2 = await lokaleAblage.speichere(p);
    expect(p2.version).toBe(p.version + 1);
    expect((await lokaleAblage.lade(p.id)).version).toBe(p2.version);
  });
});
