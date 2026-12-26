/**
 * Alle Maße und Kennwerte an einer Stelle.
 * Quelle je Wert: N = Norm (Rohr EN 10220 Reihe 1 / Flansch EN 1092-1 PN16), A = Annahme (von Simon bzw. Fachprüfer zu bestätigen).
 */
import type { Nennweite } from './modell';

export interface RohrMass {
  /** Außendurchmesser, N: EN 10220 */
  aussen_mm: number;
  /** Wanddicke, N: EN 10220 (übliche Reihe für Heizungsrohr) */
  wand_mm: number;
  /** Flansch-Außendurchmesser PN16, N: EN 1092-1 */
  flansch_mm: number;
}

export const ROHR: Record<Nennweite, RohrMass> = {
  25: { aussen_mm: 33.7, wand_mm: 2.6, flansch_mm: 115 },
  32: { aussen_mm: 42.4, wand_mm: 2.6, flansch_mm: 140 },
  40: { aussen_mm: 48.3, wand_mm: 2.6, flansch_mm: 150 },
  50: { aussen_mm: 60.3, wand_mm: 2.9, flansch_mm: 165 },
  65: { aussen_mm: 76.1, wand_mm: 2.9, flansch_mm: 185 },
  80: { aussen_mm: 88.9, wand_mm: 3.2, flansch_mm: 200 },
  100: { aussen_mm: 114.3, wand_mm: 3.6, flansch_mm: 220 },
  125: { aussen_mm: 139.7, wand_mm: 4.0, flansch_mm: 250 },
  150: { aussen_mm: 168.3, wand_mm: 4.5, flansch_mm: 285 },
  200: { aussen_mm: 219.1, wand_mm: 6.3, flansch_mm: 340 },
};

/** Kastenprofil-Kantenlängen (quadratisches Hohlprofil) für Sammler, A */
export const KASTEN_KANTE_mm = [100, 120, 140, 160, 180, 200, 250, 300] as const;

/** Wasser: ρ·c in kWh/(m³·K) bei ca. 60–80 °C, A (üblicher Planungswert 1,163) */
export const WASSER_RHO_C_kWh_m3K = 1.163;

/** Höchstgeschwindigkeiten für den DN-Vorschlag. Sammler: 1,0 m/s nach Briefing 26.12.2026 (Andreas), vorher 0,5 */
export const V_MAX_ABGANG_m_s = 1.0;
export const V_MAX_SAMMLER_m_s = 1.0;

export const G_m_s2 = 9.81;

/** Ventilautorität mindestens 0,3 (Briefing 26.12.2026; Belimo empfiehlt 0,3 bis 0,7) */
export const AUTORITAET_MIN = 0.3;
/** Druckverlust des Regelventils: Mindestwert für den Vorschlag und Obergrenze für die Warnung, A */
export const VENTIL_DP_MIN_kPa = 3;
export const VENTIL_DP_MAX_kPa = 30;
/** Übliche kvs-Reihe (Stufung etwa 1,6), A – der genaue Wert steht im Datenblatt des Ventils */
export const KVS_REIHE = [0.63, 1, 1.6, 2.5, 4, 6.3, 10, 16, 25, 40, 63, 100, 160, 250, 400] as const;

/** Einzelwiderstände ζ (offene Armatur, sauberer Schmutzfänger), A – Schätzwerte, durch Datenblattwerte ersetzen */
export const ZETA = {
  sammler_aus: 0.5, sammler_ein: 1.0, bogen: 0.4, klappe: 0.5, kugelhahn: 0.2, schmutzfaenger: 5, abscheider: 3,
} as const;

/** Höchstgeschwindigkeit in der hydraulischen Weiche: 0,2 m/s (SBZ Monteur, Auslegungsbeispiel) */
export const V_MAX_WEICHE_m_s = 0.2;
export interface WeicheMass { dn: number; aussen_mm: number; wand_mm: number }
/** Rohrgrößen für den Weichenkörper, N: EN 10220 (Wanddicke übliche Reihe) */
export const WEICHE_REIHE: readonly WeicheMass[] = [
  { dn: 80, aussen_mm: 88.9, wand_mm: 3.2 }, { dn: 100, aussen_mm: 114.3, wand_mm: 3.6 }, { dn: 125, aussen_mm: 139.7, wand_mm: 4 },
  { dn: 150, aussen_mm: 168.3, wand_mm: 4.5 }, { dn: 200, aussen_mm: 219.1, wand_mm: 6.3 }, { dn: 250, aussen_mm: 273, wand_mm: 6.3 },
  { dn: 300, aussen_mm: 323.9, wand_mm: 7.1 }, { dn: 350, aussen_mm: 355.6, wand_mm: 8 }, { dn: 400, aussen_mm: 406.4, wand_mm: 8.8 },
  { dn: 500, aussen_mm: 508, wand_mm: 11 },
];

/** Druckhaltung: Anschlussleitung am Rücklaufsammler und Ausdehnungsgefäß als Platzhalter
 *  (Größe nach Berechnung), A – Darstellung, keine Auslegung */
export const DRUCKHALTUNG_DN = 25;
export const DRUCKHALTUNG_ROHR_mm = 33.7;
export const MAG_DURCHMESSER_mm = 480;
export const MAG_HOEHE_mm = 750;
/** Abstand der Gefäßachse vor der Vorderkante des Rücklaufsammlers bzw. hinter dem Sammlerende (Wandkonsole) */
export const MAG_ABSTAND_mm = 450;

/** Montagefreiheit zwischen zwei Flanschen nebeneinander, A */
export const MONTAGEFREIHEIT_mm = 100;
/** Mindestabstand Sammler-Unterkante zum Boden (Entleerung, Reinigung), A */
export const MIN_BODENFREIHEIT_mm = 300;
/** Mindestabstand Oberkante Bauteil zur Decke (Montage, Entlüften), A */
export const MIN_DECKENFREIHEIT_mm = 200;
/** Abstand der Gestellfüße entlang des Sammlers höchstens, A */
export const MAX_FUSSABSTAND_mm = 1500;
/** Fußplatte (quadratisch) und Stützen-Kante, A */
export const FUSSPLATTE_mm = 160;
export const STUETZE_KANTE_mm = 80;
/** Annahme: Grundrahmen aus U-Profil 80 mm (Höhe = Breite) */
export const RAHMEN_PROFIL_mm = 80;
/** Annahme: Abstand Rücklauf-Außenkante bis Wand bei Wandkonsolen */
export const KONSOLE_WANDABSTAND_mm = 150;
export const KONSOLE_PROFIL_mm = 60;

/** Bauhöhen von Armaturen (Länge entlang des Stutzens), A – Richtwerte bis zur Bauteilbibliothek (Phase 3) */
export const BAULAENGE_mm = {
  klappe: 50,
  kugelhahn: 120,
  waermemengenzaehler: 300,
  schmutzfaenger: 300,
  mischer: 200,
  flanschpaar: 40,
} as const;

/** Breite einer Pumpe quer zum Stutzen (für Abstand und Platzbedarf), A */
export const PUMPE_BREITE_mm = { nasslaeufer: 220, inline: 300 } as const;
/** Versatz der Mischer-Querverbindung VL↔RL über der Sammlerachse, A */
export const MISCHER_HOEHE_ANTEIL = 0.55;

/** Grenzen der Eingabefelder (Plausibilität, keine Fachregel) */
export const GRENZEN = {
  leistung_kW: { min: 0, max: 20000 },
  spreizung_K: { min: 3, max: 60 },
  stutzenhoehe_mm: { min: 300, max: 3000 },
  abstand_mm: { min: 150, max: 3000 },
  achsabstand_mm: { min: 150, max: 1500 },
  achshoehe_mm: { min: 200, max: 2500 },
  ueberstand_mm: { min: 100, max: 1500 },
  daemmung_mm: { min: 0, max: 200 },
  raumhoehe_mm: { min: 1500, max: 10000 },
  wandlaenge_mm: { min: 500, max: 50000 },
  druck_kPa: { min: 0, max: 2000 },
  kvs: { min: 0.1, max: 2000 },
  abgaenge_max: 40,
} as const;

/** Rohrbogen: Biegeradius als Vielfaches des Außendurchmessers (Bauart 3D nach EN 10253), A – nur Darstellung */
export const BOGEN_RADIUS_FAKTOR = 1.5;

/**
 * Pumpengruppe am Boden neben dem Verteiler (Netzpumpen auf Grundrahmen wie in den ENERPIPE-Plänen), A – Richtwerte
 * für die Darstellung, keine Auslegung: Höhe der Pumpenanschlüsse über dem Boden, Grundrahmen, Abstand der
 * parallelen Stränge (Mindestwert; bei großen Flanschen mehr).
 */
export const PUMPENGRUPPE = {
  anschlusshoehe_mm: 320,
  rahmen_hoehe_mm: 60,
  rahmen_breite_mm: 420,
  rahmen_tiefe_mm: 520,
  /** Achsabstand der beiden parallelen Pumpenstränge */
  strangabstand_mm: 620,
  /** Höhe der stehenden Pumpe (Gehäuse + Motor) über dem Anschluss */
  pumpe_hoehe_mm: 950,
  /** Abstand zwischen Formstücken auf der waagerechten Leitung */
  luft_mm: 120,
} as const;
/** Abscheider (Schlamm/Luft) im Netzrücklauf: Durchmesser-Faktor zum Rohr und Bauhöhe, A */
export const ABSCHEIDER = { faktor: 2.4, hoehe_mm: 380 } as const;

/** Heizhaus aus dem Plan: angenommene Maße, wenn der Plan nichts angibt (A, jeweils als Hinweis „bitte prüfen“ angezeigt) */
export const HEIZHAUS_ANNAHME = {
  /** Türhöhe: Rohbau-Richtmaß 2010 mm nach DIN 18100 */
  tuer_hoehe_mm: 2010,
  tor_hoehe_mm: 3000,
  durchbruch_hoehe_mm: 650,
  kessel_hoehe_mm: 2000,
  puffer_hoehe_mm: 2500,
  raum_hoehe_mm: 3500,
  /** Raumtiefe, wenn eine Ansicht keine Seitenansicht hat */
  raum_tiefe_mm: 4000,
  /** Aufstellung des Verteilers: Luft zur Wand, seitlich und Bedienraum davor */
  wandabstand_mm: 100,
  seitenluft_mm: 300,
  bedienraum_mm: 800,
} as const;
