/**
 * Einzige Stelle für die Umschaltung auf kleine Bildschirme (Handy hoch und quer, Tablet).
 * Die Grenzen „schmal“ und „mittel“ entsprechen den Mantine-Stufen sm (48em) und md (62em) der AppShell im Editor.
 */
import { useMediaQuery } from '@mantine/hooks';

export const ABFRAGE = {
  /** Kopfzeile in zwei Zeilen (Handy hoch) */
  zweizeilig: '(max-width: 41.99em)',
  /** Bauteilbaum als Reiter statt als Spalte links */
  schmal: '(max-width: 47.99em)',
  /** Eigenschaften als Reiter statt als Spalte rechts; Knöpfe im Kopf nur als Symbol */
  mittel: '(max-width: 61.99em)',
} as const;

/** Höhe der Kopfzeile in zwei Zeilen (px vor der Skalierung) */
export const KOPF_ZWEIZEILIG = 92;

export interface Bildschirm { zweizeilig: boolean; schmal: boolean; mittel: boolean }

export function useBildschirm(): Bildschirm {
  // sofort richtig statt erst nach dem ersten Zeichnen, sonst springt die Seite beim Öffnen
  const sofort = { getInitialValueInEffect: false };
  return {
    zweizeilig: useMediaQuery(ABFRAGE.zweizeilig, false, sofort),
    schmal: useMediaQuery(ABFRAGE.schmal, false, sofort),
    mittel: useMediaQuery(ABFRAGE.mittel, false, sofort),
  };
}

/** Reiter, die es nur auf kleinen Bildschirmen gibt, fallen nach dem Drehen oder Vergrößern auf die 3D-Ansicht zurück. */
export function aktiverReiter(reiter: string | null, b: Pick<Bildschirm, 'schmal' | 'mittel'>): string | null {
  if (reiter === 'bauteile' && !b.schmal) return '3d';
  if (reiter === 'eigenschaften' && !b.mittel) return '3d';
  return reiter;
}
