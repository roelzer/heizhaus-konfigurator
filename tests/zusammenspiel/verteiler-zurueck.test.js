// Zusammenspiel Verteiler-Konfigurator → Heizhaus (Simon, 21.12.2026): Der Verteiler aus dem Reiter „Verteiler“
// lässt sich mit seinen echten Maßen im Heizhaus aufstellen.
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, geraeteListe } from '../../src/logik/konfiguration.js';
import { setzeVerteilerAusPlanung } from '../../src/logik/verteiler-planung.js';
import {
  VERTEILER_MASSE_SCHLUESSEL as SCHLUESSEL_HEIZHAUS, liesGeplantenVerteiler, erzeugeVerteilerUebergabe, bieteGeplantenVerteilerAn,
} from '../../src/oberflaeche/verteiler-knopf.js';
import {
  VERTEILER_MASSE_SCHLUESSEL as SCHLUESSEL_VERTEILER, verteilerMasse, merkeVerteilerMasse,
} from '../../verteiler/src/kern/kopplung.ts';
import { berechneAufbau } from '../../verteiler/src/kern/aufbau.ts';
import { VORLAGEN } from '../../verteiler/src/kern/vorlagen.ts';

function speicher() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

function geplanterSpeicher() {
  const s = speicher();
  const aufbau = berechneAufbau(VORLAGEN.find((v) => v.id === 'heizhaus-400').erzeuge());
  const m = verteilerMasse(aufbau, 'Heizhaus 400 kW');
  merkeVerteilerMasse(s, m);
  return { s, m };
}

describe('Kopplung Verteiler → Heizhaus', () => {
  it('beide Seiten benutzen denselben Speicher-Schlüssel', () => {
    expect(SCHLUESSEL_HEIZHAUS).toBe(SCHLUESSEL_VERTEILER);
  });

  it('was der Verteiler-Konfigurator ablegt, liest das Heizhaus und setzt es mit diesen Maßen ein', () => {
    const { s, m } = geplanterSpeicher();
    const geplant = liesGeplantenVerteiler(s);
    expect(geplant).not.toBeNull();
    expect(geplant.masse.laenge_cm).toBe(Math.ceil(m.laenge_mm / 10));
    expect(geplant.masse.breite_cm).toBe(Math.ceil(m.tiefe_mm / 10));
    const r = setzeVerteilerAusPlanung(erzeugeKonfiguration(2, 2), geplant.masse);
    expect(r.ok).toBe(true);
    expect(geraeteListe(r.konfig)[0].masse).toEqual(geplant.masse);
  });

  it('Knopf „Geplanten Verteiler einsetzen“: gesperrt ohne Planung, sonst ruft er mit den Maßen', () => {
    const leer = erzeugeVerteilerUebergabe({ holeKonfig: () => erzeugeKonfiguration(2, 1), speicher: speicher(), beiEinsetzen: () => {} });
    expect(leer.element.querySelector('[data-test="verteiler-einsetzen"]').disabled).toBe(true);
    const { s } = geplanterSpeicher();
    const aufrufe = [];
    const mitPlan = erzeugeVerteilerUebergabe({ holeKonfig: () => erzeugeKonfiguration(2, 1), speicher: s, beiEinsetzen: (g) => aufrufe.push(g) });
    const knopf = mitPlan.element.querySelector('[data-test="verteiler-einsetzen"]');
    expect(knopf.disabled).toBe(false);
    expect(mitPlan.element.querySelector('[data-test="verteiler-geplant"]').textContent).toContain('Heizhaus 400 kW');
    knopf.click();
    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0].masse).toEqual(liesGeplantenVerteiler(s).masse);
  });

  it('beim Start wird ein geplanter Verteiler einmal angeboten, aber nicht, wenn er schon im Haus steht', () => {
    const { s } = geplanterSpeicher();
    const gezeigt = [];
    const meldungen = { zeige: (meldung, aktion) => gezeigt.push({ meldung, aktion }) };
    expect(bieteGeplantenVerteilerAn([], meldungen, () => {}, s)).toBe(true);
    expect(gezeigt[0].aktion.text).toBe('Einsetzen');
    const drin = setzeVerteilerAusPlanung(erzeugeKonfiguration(2, 2), liesGeplantenVerteiler(s).masse).konfig;
    expect(bieteGeplantenVerteilerAn(geraeteListe(drin), meldungen, () => {}, s)).toBe(false);
    expect(bieteGeplantenVerteilerAn([], meldungen, () => {}, speicher())).toBe(false);
  });
});
