/** Maße des offenen Verteilers für den Reiter „Heizhaus“ (Simon, 21.12.2026). */
import { describe, expect, it } from 'vitest';

function speicher() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('Maße des Verteilers für den Reiter „Heizhaus“', () => {
  it('Hülle ohne Dämmung, Höhe ab Boden, ganze Millimeter; landet im Browser-Speicher', async () => {
    const { berechneAufbau } = await import('../src/kern/aufbau');
    const { VORLAGEN } = await import('../src/kern/vorlagen');
    const { verteilerMasse, merkeVerteilerMasse, VERTEILER_MASSE_SCHLUESSEL, VERTEILER_MASSE_ART } = await import('../src/kern/kopplung');
    const { verteilerHuelle } = await import('../src/kern/heizhausPlatz');
    const aufbau = berechneAufbau(VORLAGEN.find((v) => v.id === 'heizhaus-400')!.erzeuge());
    const m = verteilerMasse(aufbau, 'Heizhaus 400 kW');
    const h = verteilerHuelle(aufbau);
    expect(m).toMatchObject({ art: VERTEILER_MASSE_ART, version: 1, name: 'Heizhaus 400 kW' });
    expect(m.laenge_mm).toBe(Math.round(h.x1 - h.x0));
    expect(m.tiefe_mm).toBe(Math.round(h.z1 - h.z0));
    expect(m.hoehe_mm).toBeGreaterThan(500);
    for (const wert of [m.laenge_mm, m.tiefe_mm, m.hoehe_mm]) expect(Number.isInteger(wert)).toBe(true);
    const s = speicher();
    expect(merkeVerteilerMasse(s, m)).toBe(true);
    expect(JSON.parse(s.getItem(VERTEILER_MASSE_SCHLUESSEL)!)).toEqual(m);
    const gesperrt = { setItem: () => { throw new Error('voll'); } };
    expect(merkeVerteilerMasse(gesperrt, m)).toBe(false);
  });
});
