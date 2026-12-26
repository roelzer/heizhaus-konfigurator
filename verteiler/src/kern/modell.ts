/**
 * Datenmodell des Verteilers – die einzige Stelle, an der es beschrieben ist.
 * Alle Maße in Millimetern (Suffix _mm), Leistungen in kW, Temperaturen in K bzw. °C.
 * Später (Phase 3) liegt genau dieses Objekt als JSON in der Projektdatenbank (Tabelle verteiler_staende).
 */

export const DN_REIHE = [25, 32, 40, 50, 65, 80, 100, 125, 150, 200] as const;
export type Nennweite = (typeof DN_REIHE)[number];

export type SammlerProfil = 'rund' | 'kasten';
export type Material = 'stahl' | 'edelstahl';
export type Anschlussseite = 'oben' | 'unten';
export type AbgangArt = 'erzeuger' | 'verbraucher' | 'puffer' | 'reserve';
export type Absperrung = 'klappe' | 'kugelhahn' | 'keine';
export type Mischer = 'keiner' | '3-wege' | '4-wege';
export type PumpenBauart = 'nasslaeufer' | 'inline';

export interface Pumpengruppe {
  bauart: PumpenBauart;
  hersteller: string;
  modell: string;
  /** Baulänge zwischen den Anschlüssen */
  baulaenge_mm: number;
  anschluss_dn: Nennweite;
  foerderhoehe_m: number;
  leistung_W: number;
  /** Doppelpumpe (zwei Pumpen nebeneinander, wie im HiCAD-Beispiel) */
  doppelpumpe: boolean;
  mischer: Mischer;
  ruecklaufanhebung: boolean;
  /**
   * Wo die Pumpe sitzt: im Stutzen (Standard) oder als Pumpengruppe am Boden neben dem Verteiler auf Grundrahmen
   * (stehende Netzpumpen wie in den ENERPIPE-Plänen; nur am ersten oder letzten Abgang mit Anschluss oben, sonst im Stutzen mit Hinweis). Fehlt = Stutzen.
   */
  aufstellung?: 'stutzen' | 'boden';
}

export interface Armaturen {
  absperrung: Absperrung;
  waermemengenzaehler: boolean;
  thermometer: boolean;
  manometer: boolean;
  schmutzfaenger: boolean;
  entleerung: boolean;
}

/** Angaben für die hydraulische Auslegung; ein fehlendes Feld heißt „nicht bekannt“ bzw. „automatisch“, nie 0 */
export interface HydraulikAngaben {
  /** Druckverlust außerhalb des Verteilers (Netz bzw. Kreis, Erzeuger), Vor- und Rücklauf zusammen */
  netz_kPa?: number;
  /** Druckverlust des Wärmemengenzählers bei Auslegungsmenge */
  zaehler_kPa?: number;
  /** kvs-Wert des gewählten Regelventils; fehlt = Vorschlag */
  kvs?: number;
  /** Druckverlust der mengenvariablen Strecke ohne Ventil; fehlt = aus dem Rohr am Verteiler geschätzt */
  strecke_kPa?: number;
}

export interface Abgang {
  id: string;
  name: string;
  art: AbgangArt;
  leistung_kW: number;
  spreizung_K: number;
  /** null = automatisch aus Volumenstrom */
  dn: Nennweite | null;
  seite: Anschlussseite;
  /** Höhe des Anschlussflanschs über der Sammlerachse */
  stutzenhoehe_mm: number;
  /** null = automatischer Mindestabstand zum vorigen Abgang */
  abstand_mm: number | null;
  armaturen: Armaturen;
  pumpe: Pumpengruppe | null;
  hydraulik?: HydraulikAngaben;
}

export interface Sammler {
  profil: SammlerProfil;
  /** null = automatisch aus Gesamtvolumenstrom */
  dn: Nennweite | null;
  material: Material;
  /** Achsabstand Vorlauf- zu Rücklaufsammler */
  achsabstand_mm: number;
  /** Höhe der Sammlerachse über Fußboden */
  achshoehe_mm: number;
  /** Überstand vor dem ersten und nach dem letzten Abgang */
  ueberstand_mm: number;
  /** Aufstellung: Stützen mit Fußplatten, Grundrahmen auf dem Boden oder Wandkonsolen (Wand hinter dem Rücklauf) */
  befestigung: Befestigung;
}
export type Befestigung = 'stuetzen' | 'rahmen' | 'wandkonsole';

export interface Zubehoer {
  entluefter: boolean;
  entleerung: boolean;
  hydraulischeWeiche: boolean;
  /**
   * Bauart der Weiche: Behälter (hydraulische Weiche als Standrohr) oder Notweiche (kurzer Bypass zwischen den Sammlern
   * mit Absperrklappe, normal zu – wie in den ENERPIPE-Plänen). Fehlt = Behälter.
   */
  weicheBauart?: 'behaelter' | 'notweiche';
  /** Nennweite des Weichenkörpers; fehlt = automatisch aus dem Volumenstrom */
  weicheDn?: number;
  /** Anschluss der Druckhaltung (Membran-Ausdehnungsgefäß) am Rücklaufsammler */
  druckhaltung: boolean;
  manometerSammler: boolean;
  thermometerSammler: boolean;
}

export interface Daemmung {
  aktiv: boolean;
  dicke_mm: number;
}

export interface Raum {
  /** lichte Raumhöhe (Kollisionsprüfung nach oben) */
  hoehe_mm: number;
  /** verfügbare Wandlänge für den Verteiler */
  wandlaenge_mm: number;
}

export interface Verteiler {
  version: 1;
  name: string;
  medium: 'heizung' | 'kaelte';
  vorlauf_C: number;
  sammler: Sammler;
  abgaenge: Abgang[];
  zubehoer: Zubehoer;
  daemmung: Daemmung;
  raum: Raum;
}

export const ARMATUREN_STANDARD: Armaturen = {
  absperrung: 'klappe',
  waermemengenzaehler: false,
  thermometer: true,
  manometer: false,
  schmutzfaenger: false,
  entleerung: true,
};
