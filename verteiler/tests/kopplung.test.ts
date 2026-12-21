/** Ein Link, zwei Reiter: Start-Plan nach „Mit vorhandenem Projekt verknüpfen“, Erkennen der gemeinsamen Adresse. */
import { describe, expect, it } from 'vitest';
import { istGekoppelt, liesStartPlan, vergissStartPlan, START_PLAN_SCHLUESSEL } from '../src/kern/kopplung';

function speicher() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('Kopplung', () => {
  it('erkennt die gemeinsame Adresse nur unter /verteiler/', () => {
    expect(istGekoppelt('/verteiler/')).toBe(true);
    expect(istGekoppelt('/verteiler/index.html')).toBe(true);
    expect(istGekoppelt('/')).toBe(false);
    expect(istGekoppelt('/verteiler/x')).toBe(false);
  });

  it('Start-Plan wird gelesen, bleibt beim Lesen liegen und wird danach gelöscht', () => {
    const s = speicher();
    expect(liesStartPlan(s)).toBeNull();
    s.setItem(START_PLAN_SCHLUESSEL, 'plan-1');
    expect(liesStartPlan(s)).toBe('plan-1');
    expect(liesStartPlan(s)).toBe('plan-1');
    expect(vergissStartPlan(s)).toBe(true);
    expect(liesStartPlan(s)).toBeNull();
  });

  it('fremde oder kaputte Werte und gesperrter Speicher ergeben keinen Start-Plan', () => {
    const s = speicher();
    s.setItem(START_PLAN_SCHLUESSEL, '../../etc');
    expect(liesStartPlan(s)).toBeNull();
    const gesperrt = { getItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
    expect(liesStartPlan(gesperrt)).toBeNull();
    expect(vergissStartPlan(gesperrt)).toBe(false);
  });
});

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
