// Verteiler-Teil der Projektdatei im Browser-Speicher: nie fremde Projekte überschreiben, nie einen beschädigten
// Speicher anfassen, „zuletzt geöffnet“ zeigt auf das abgelegte Projekt.
import { describe, it, expect } from 'vitest';
import { letztesVerteilerProjekt, legeVerteilerAb, VERTEILER_PROJEKTE_SCHLUESSEL } from '../../src/oberflaeche/projekt-speicher.js';
import { LETZTES_PROJEKT_SCHLUESSEL } from '../../src/oberflaeche/reiter.js';

function speicher(start = {}) {
  const daten = new Map(Object.entries(start));
  return {
    daten,
    getItem: (k) => (daten.has(k) ? daten.get(k) : null),
    setItem: (k, v) => { daten.set(k, String(v)); },
  };
}
const JETZT = new Date(2026, 11, 21, 14, 0);
const V = { id: 'p1', name: 'Verteiler Nord', kunde: 'K', ort: 'O', notiz: '', version: 2, verteiler: { abgaenge: [1] } };
const ablage = (sp) => JSON.parse(sp.getItem(VERTEILER_PROJEKTE_SCHLUESSEL));

describe('letztesVerteilerProjekt', () => {
  it('liefert das zuletzt geöffnete Projekt mit Id', () => {
    const sp = speicher({
      [LETZTES_PROJEKT_SCHLUESSEL]: 'p1',
      [VERTEILER_PROJEKTE_SCHLUESSEL]: JSON.stringify({ projekte: { p1: { name: 'A', verteiler: { x: 1 } } }, staende: {} }),
    });
    expect(letztesVerteilerProjekt(sp)).toEqual({ id: 'p1', name: 'A', verteiler: { x: 1 } });
  });

  it.each([
    ['kein Speicher', null],
    ['nichts gemerkt', speicher()],
    ['beschädigter Speicher', speicher({ [LETZTES_PROJEKT_SCHLUESSEL]: 'p1', [VERTEILER_PROJEKTE_SCHLUESSEL]: '{kaputt' })],
    ['Sonder-Id', speicher({ [LETZTES_PROJEKT_SCHLUESSEL]: '__proto__', [VERTEILER_PROJEKTE_SCHLUESSEL]: '{"projekte":{}}' })],
    ['Projekt gelöscht', speicher({ [LETZTES_PROJEKT_SCHLUESSEL]: 'p9', [VERTEILER_PROJEKTE_SCHLUESSEL]: '{"projekte":{}}' })],
  ])('%s → null, keine Ausnahme', (_, sp) => {
    expect(letztesVerteilerProjekt(sp)).toBeNull();
  });
});

describe('legeVerteilerAb', () => {
  it('neues Projekt wird mit seiner Id abgelegt und als zuletzt geöffnet gemerkt; andere bleiben', () => {
    const sp = speicher({ [VERTEILER_PROJEKTE_SCHLUESSEL]: JSON.stringify({ projekte: { alt: { name: 'Alt', verteiler: {} } }, staende: { alt: [{ id: 's1' }] } }) });
    expect(legeVerteilerAb(V, sp, JETZT)).toEqual({ ok: true, id: 'p1', kopie: false });
    const a = ablage(sp);
    expect(Object.keys(a.projekte).sort()).toEqual(['alt', 'p1']);
    expect(a.projekte.p1.verteiler).toEqual(V.verteiler);
    expect(a.staende).toEqual({ alt: [{ id: 's1' }], p1: [] });
    expect(sp.getItem(LETZTES_PROJEKT_SCHLUESSEL)).toBe('p1');
  });

  it('gleicher Stand schon vorhanden → nichts geschrieben außer „zuletzt geöffnet“', () => {
    const vorher = JSON.stringify({ projekte: { p1: { name: 'Lokal', verteiler: V.verteiler } } });
    const sp = speicher({ [VERTEILER_PROJEKTE_SCHLUESSEL]: vorher });
    expect(legeVerteilerAb(V, sp, JETZT)).toEqual({ ok: true, id: 'p1', kopie: false });
    expect(sp.getItem(VERTEILER_PROJEKTE_SCHLUESSEL)).toBe(vorher);
    expect(sp.getItem(LETZTES_PROJEKT_SCHLUESSEL)).toBe('p1');
  });

  it('anderer Stand unter derselben Id → Kopie daneben, Original unverändert', () => {
    const sp = speicher({ [VERTEILER_PROJEKTE_SCHLUESSEL]: JSON.stringify({ projekte: { p1: { name: 'Lokal', verteiler: { neuer: true } } } }) });
    const e = legeVerteilerAb(V, sp, JETZT);
    expect(e.ok && e.kopie).toBe(true);
    const a = ablage(sp);
    expect(a.projekte.p1.verteiler).toEqual({ neuer: true });
    expect(a.projekte[e.id].name).toBe('Verteiler Nord (aus Datei)');
    expect(sp.getItem(LETZTES_PROJEKT_SCHLUESSEL)).toBe(e.id);
  });

  it('dieselbe Datei mehrmals geöffnet → nur eine Kopie', () => {
    const sp = speicher({ [VERTEILER_PROJEKTE_SCHLUESSEL]: JSON.stringify({ projekte: { p1: { name: 'Lokal', verteiler: { neuer: true } } } }) });
    const erste = legeVerteilerAb(V, sp, JETZT);
    const zweite = legeVerteilerAb(V, sp, new Date(JETZT.getTime() + 60000));
    expect(zweite).toEqual({ ok: true, id: erste.id, kopie: true });
    expect(Object.keys(ablage(sp).projekte)).toHaveLength(2);
  });

  it('beschädigter Speicher wird nicht überschrieben', () => {
    const sp = speicher({ [VERTEILER_PROJEKTE_SCHLUESSEL]: '{kaputt' });
    expect(legeVerteilerAb(V, sp, JETZT)).toEqual({ ok: false });
    expect(sp.getItem(VERTEILER_PROJEKTE_SCHLUESSEL)).toBe('{kaputt');
  });

  it('volle oder gesperrte Ablage → ok: false statt Ausnahme', () => {
    const sp = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(legeVerteilerAb(V, sp, JETZT)).toEqual({ ok: false });
    expect(legeVerteilerAb(V, null, JETZT)).toEqual({ ok: false });
  });

  it('ohne Id aus der Datei bekommt das Projekt eine neue', () => {
    const sp = speicher();
    const e = legeVerteilerAb({ ...V, id: null }, sp, JETZT);
    expect(e.ok).toBe(true);
    expect(e.id).toMatch(/^p[0-9a-z]+$/);
  });
});
