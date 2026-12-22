/**
 * Ein Link, zwei Reiter: Heizhaus-Konfigurator (/) und Verteiler-Konfigurator (/verteiler/) teilen sich die Adresse.
 * Beide merken sich im Browser-Speicher, wo man zuletzt war, damit der Wechsel zwischen den Reitern nichts verliert.
 * Rein (ohne React), damit es testbar bleibt; Speicherfehler (gesperrt, voll) schlucken die Aufrufer nicht still,
 * sondern bekommen null bzw. false zurück.
 */
import { liesUebergabeText, type HeizhausUebergabe } from './heizhausUebergabe';
import type { Aufbau } from './aufbau';
import { verteilerHuelle } from './heizhausPlatz';

/** Das zuletzt bearbeitete Heizhaus (schreibt der Heizhaus-Konfigurator bei jeder Änderung, bleibt liegen) */
export const AKTUELL_SCHLUESSEL = 'heizhaus-konfigurator:aktuell';
/** Das zuletzt geöffnete Verteiler-Projekt (liest der Reiter „Verteiler“ im Heizhaus-Konfigurator) */
export const LETZTES_PROJEKT_SCHLUESSEL = 'verteiler-konfigurator:letztes-projekt';
/** Plan, der beim nächsten Öffnen des Kundenplans gewählt wird (Sitzungsspeicher, einmal) */
export const START_PLAN_SCHLUESSEL = 'verteiler-konfigurator:start-plan';

const PROJEKT_ID = /^[\w-]{1,64}$/;

/** Außenmaße des offenen Verteilers für den Reiter „Heizhaus“ (liest src/oberflaeche/verteiler-knopf.js dort) */
export const VERTEILER_MASSE_SCHLUESSEL = 'verteiler-konfigurator:verteiler-masse';
export const VERTEILER_MASSE_ART = 'verteiler-konfigurator:masse';

export interface VerteilerMasse {
  art: typeof VERTEILER_MASSE_ART;
  version: 1;
  name: string;
  /** längs (Sammler), quer (Wandabstand), Höhe ab Boden; ohne Dämmung, in mm */
  laenge_mm: number;
  tiefe_mm: number;
  hoehe_mm: number;
}

/** Außenmaße aus dem Aufbau: Hülle ohne Dämmung (wie beim Aufstellen im Heizhaus), Höhe ab Boden */
export function verteilerMasse(aufbau: Aufbau, name: string): VerteilerMasse {
  const h = verteilerHuelle(aufbau);
  return {
    art: VERTEILER_MASSE_ART,
    version: 1,
    name: name.slice(0, 80),
    laenge_mm: Math.round(h.x1 - h.x0),
    tiefe_mm: Math.round(h.z1 - h.z0),
    hoehe_mm: Math.round(aufbau.max[1] - Math.min(0, aufbau.min[1])),
  };
}

/** Legt die Maße für den Reiter „Heizhaus“ ab; false, wenn der Speicher gesperrt oder voll ist */
export function merkeVerteilerMasse(speicher: Pick<Storage, 'setItem'>, masse: VerteilerMasse): boolean {
  try { speicher.setItem(VERTEILER_MASSE_SCHLUESSEL, JSON.stringify(masse)); return true; } catch { return false; }
}

/** Läuft der Verteiler unter /verteiler/ derselben Adresse wie der Heizhaus-Konfigurator? */
export function istGekoppelt(pfad: string): boolean {
  return /\/verteiler\/(index\.html)?$/.test(pfad);
}

/** Aktuelles Heizhaus aus dem Reiter „Heizhaus“ lesen (ohne es zu löschen); null, wenn keins da oder kaputt */
export function liesAktuellesHeizhaus(speicher: Pick<Storage, 'getItem'>): { text: string; uebergabe: HeizhausUebergabe } | null {
  let text: string | null = null;
  try { text = speicher.getItem(AKTUELL_SCHLUESSEL); } catch { return null; }
  if (text === null) return null;
  const uebergabe = liesUebergabeText(text);
  return uebergabe ? { text, uebergabe } : null;
}

/** Adresse des Reiters „Heizhaus“: zurück zum zuletzt bearbeiteten Heizhaus. Null, wenn nicht gekoppelt. */
export function heizhausReiterAdresse(speicher: Pick<Storage, 'getItem'>, pfad: string): string | null {
  if (!istGekoppelt(pfad)) return null;
  const adresse = liesAktuellesHeizhaus(speicher)?.uebergabe.adresse ?? '';
  return adresse ? `../#${adresse}` : '../';
}

/** Merkt das offene Projekt (null = Projektliste); false, wenn der Speicher gesperrt ist */
export function merkeProjekt(speicher: Pick<Storage, 'setItem' | 'removeItem'>, id: string | null): boolean {
  try {
    if (id && PROJEKT_ID.test(id)) speicher.setItem(LETZTES_PROJEKT_SCHLUESSEL, id);
    else speicher.removeItem(LETZTES_PROJEKT_SCHLUESSEL);
    return true;
  } catch { return false; }
}

/** Plan-Id für den nächsten Start des Kundenplans lesen (nur lesen: React rendert im Entwicklungsmodus doppelt) */
export function liesStartPlan(speicher: Pick<Storage, 'getItem'>): string | null {
  try {
    const id = speicher.getItem(START_PLAN_SCHLUESSEL);
    return id && PROJEKT_ID.test(id) ? id : null;
  } catch { return null; }
}
/** … und danach einmal löschen; false, wenn der Speicher gesperrt ist */
export function vergissStartPlan(speicher: Pick<Storage, 'removeItem'>): boolean {
  try { speicher.removeItem(START_PLAN_SCHLUESSEL); return true; } catch { return false; }
}

/** Browser-Speicher, oder null, wenn der Browser ihn sperrt (schon der Zugriff kann dort einen Fehler werfen) */
export function lokalerSpeicher(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}
export function sitzungsSpeicher(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.sessionStorage; } catch { return null; }
}
