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
