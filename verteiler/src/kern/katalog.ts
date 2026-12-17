/**
 * Artikel-Zuordnung für die Stückliste. Phase 1: eingebaute Platzhalter-Liste (ohne echte Nummern und Preise).
 * Ab Phase 3 kommt der Katalog aus der Bauteilbibliothek (Server) und ersetzt diese Liste über setzeKatalog().
 */
export interface Artikel {
  schluessel: string;
  artikelnr: string;
  bezeichnung: string;
  preis_eur: number | null;
  gewicht_kg: number | null;
  hersteller?: string;
}

let katalog: Map<string, Artikel> = new Map();

export function setzeKatalog(liste: Artikel[]): void {
  katalog = new Map(liste.map((a) => [a.schluessel, a]));
}

export function artikel(schluessel: string): Artikel | undefined {
  return katalog.get(schluessel);
}

export function katalogListe(): Artikel[] {
  return [...katalog.values()];
}
