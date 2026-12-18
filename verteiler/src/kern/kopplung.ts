/**
 * Ein Link, zwei Reiter: Heizhaus-Konfigurator (/) und Verteiler-Konfigurator (/verteiler/) teilen sich die Adresse.
 * Beide merken sich im Browser-Speicher, wo man zuletzt war, damit der Wechsel zwischen den Reitern nichts verliert.
 * Rein (ohne React), damit es testbar bleibt; Speicherfehler (gesperrt, voll) schlucken die Aufrufer nicht still,
 * sondern bekommen null bzw. false zurück.
 */
import { liesUebergabeText, type HeizhausUebergabe } from './heizhausUebergabe';

/** Das zuletzt bearbeitete Heizhaus (schreibt der Heizhaus-Konfigurator bei jeder Änderung, bleibt liegen) */
export const AKTUELL_SCHLUESSEL = 'heizhaus-konfigurator:aktuell';
/** Das zuletzt geöffnete Verteiler-Projekt (liest der Reiter „Verteiler“ im Heizhaus-Konfigurator) */
export const LETZTES_PROJEKT_SCHLUESSEL = 'verteiler-konfigurator:letztes-projekt';
/** Plan, der beim nächsten Öffnen des Kundenplans gewählt wird (Sitzungsspeicher, einmal) */
export const START_PLAN_SCHLUESSEL = 'verteiler-konfigurator:start-plan';

const PROJEKT_ID = /^[\w-]{1,64}$/;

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
