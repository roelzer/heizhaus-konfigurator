// Ein Link, zwei Reiter (Simon, 18.12.2026): Heizhaus-Reiter legt beim Wechsel das Heizhaus ab, der Verteiler liest es;
// der Verteiler merkt sich das offene Projekt, der Heizhaus-Reiter „Verteiler“ führt dorthin zurück.
// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende } from '../../src/logik/konfiguration.js';
import { schreibeKonfiguration } from '../../src/logik/adresse.js';
import {
  AKTUELL_SCHLUESSEL, LETZTES_PROJEKT_SCHLUESSEL, erzeugeAppReiter, merkeHeizhaus, verteilerAdresse,
} from '../../src/oberflaeche/reiter.js';
import {
  AKTUELL_SCHLUESSEL as AKTUELL_V, LETZTES_PROJEKT_SCHLUESSEL as LETZTES_V, heizhausReiterAdresse, liesAktuellesHeizhaus, merkeProjekt,
} from '../../verteiler/src/kern/kopplung.ts';

function speicher() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}

describe('Zwei Reiter unter einem Link', () => {
  it('beide Seiten benutzen dieselben Schlüssel', () => {
    expect(AKTUELL_SCHLUESSEL).toBe(AKTUELL_V);
    expect(LETZTES_PROJEKT_SCHLUESSEL).toBe(LETZTES_V);
  });

  it('Heizhaus ablegen → Verteiler liest es, Reiter „Heizhaus“ führt zum selben Stand zurück', () => {
    const k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    const s = speicher();
    expect(merkeHeizhaus(k, s)).toBe(true);
    const u = liesAktuellesHeizhaus(s);
    expect(u?.uebergabe.name).toBe('Heizhaus 2 × 1');
    expect(heizhausReiterAdresse(s, '/verteiler/')).toBe(`../#${schreibeKonfiguration(k)}`);
    // lesen löscht nicht: der Kundenplan kann es mehrmals holen
    expect(liesAktuellesHeizhaus(s)).not.toBeNull();
  });

  it('ohne abgelegtes Heizhaus führt der Reiter zur leeren Startseite; außerhalb von /verteiler/ gibt es keinen Reiter', () => {
    const s = speicher();
    expect(heizhausReiterAdresse(s, '/verteiler/')).toBe('../');
    expect(heizhausReiterAdresse(s, '/verteiler/index.html')).toBe('../');
    expect(heizhausReiterAdresse(s, '/')).toBeNull();
    s.setItem(AKTUELL_SCHLUESSEL, '{kaputt');
    expect(liesAktuellesHeizhaus(s)).toBeNull();
    expect(heizhausReiterAdresse(s, '/verteiler/')).toBe('../');
  });

  it('Verteiler merkt das offene Projekt, der Reiter „Verteiler“ öffnet es wieder', () => {
    const s = speicher();
    expect(verteilerAdresse(s)).toBe('./verteiler/');
    expect(merkeProjekt(s, 'p-123')).toBe(true);
    expect(verteilerAdresse(s)).toBe('./verteiler/#projekt=p-123');
    merkeProjekt(s, null);
    expect(verteilerAdresse(s)).toBe('./verteiler/');
    // fremde Werte werden nicht in die Adresse übernommen
    s.setItem(LETZTES_PROJEKT_SCHLUESSEL, 'x"><script>');
    expect(verteilerAdresse(s)).toBe('./verteiler/');
    expect(merkeProjekt(s, '../böse')).toBe(true);
    expect(s.getItem(LETZTES_PROJEKT_SCHLUESSEL)).toBeNull();
  });

  it('gesperrter Speicher: nichts bricht, Wechsel klappt trotzdem', () => {
    const gesperrt = { getItem: () => { throw new Error('gesperrt'); }, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('gesperrt'); } };
    expect(merkeHeizhaus(erzeugeKonfiguration(1, 1), gesperrt)).toBe(false);
    expect(verteilerAdresse(gesperrt)).toBe('./verteiler/');
    expect(liesAktuellesHeizhaus(gesperrt)).toBeNull();
    expect(merkeProjekt(gesperrt, 'p1')).toBe(false);
    expect(verteilerAdresse(null)).toBe('./verteiler/');
  });

  it('Klick auf „Verteiler“ legt das aktuelle Heizhaus ab und wechselt im selben Fenster; Strg-Klick bleibt dem Browser', () => {
    const s = speicher();
    s.setItem(LETZTES_PROJEKT_SCHLUESSEL, 'abc');
    const oeffne = vi.fn();
    const k = setzeAlleWaende(erzeugeKonfiguration(3, 1));
    const nav = erzeugeAppReiter({ holeKonfig: () => k, speicher: s, oeffne });
    const [heizhausReiter, reiter] = nav.querySelectorAll('[role=tab]');
    expect(heizhausReiter.textContent).toBe('Heizhaus');
    expect(heizhausReiter.getAttribute('aria-selected')).toBe('true');
    expect(reiter.textContent).toBe('Verteiler');
    reiter.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(oeffne).not.toHaveBeenCalled();
    expect(s.getItem(AKTUELL_SCHLUESSEL)).toBeNull();
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    reiter.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(oeffne).toHaveBeenCalledWith('./verteiler/#projekt=abc');
    expect(liesAktuellesHeizhaus(s)?.uebergabe.name).toBe('Heizhaus 3 × 1');
  });
});
