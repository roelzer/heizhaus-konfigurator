// Zentrale Maß-Datei: Alle Bauteilmaße und Rastergrenzen stehen nur hier.
// Gelesen wird sie ausschließlich von src/logik/ (docs/ARCHITEKTUR.md, AE-14).

/**
 * Außenlänge einer Container-Wand in Metern (20-Fuß-Container).
 * Quelle: ISO 668.
 */
export const wandLaenge_m = 6.058;

/**
 * Höhe einer Container-Wand in Metern.
 * Quelle: ISO 668.
 */
export const wandHoehe_m = 2.591;

/**
 * Wanddicke in Metern, nach innen gemessen.
 * Quelle: Lastenheft (Platzhalter, vom Projektleiter festgelegt).
 */
export const wandDicke_m = 0.15;

/**
 * Dicke der Bodenplatte in Metern.
 * Quelle: Lastenheft (Platzhalter, vom Projektleiter festgelegt).
 */
export const plattenDicke_m = 0.25;

/**
 * Dicke des Flachdachs in Metern.
 * Quelle: Lastenheft (Platzhalter, vom Projektleiter festgelegt).
 */
export const dachDicke_m = 0.25;

/**
 * Kleinste Rasteranzahl je Richtung (Containerlängen).
 * Quelle: Lastenheft A1.
 */
export const rasterMin = 1;

/**
 * Größte Rasteranzahl je Richtung (Containerlängen).
 * Quelle: Lastenheft A1.
 */
export const rasterMax = 4;

/**
 * Start-Raster in x-Richtung (Länge der Platte).
 * Quelle: Projektleiter (Startgröße 2 × 1).
 */
export const startRasterX = 2;

/**
 * Start-Raster in z-Richtung (Breite der Platte).
 * Quelle: Projektleiter (Startgröße 2 × 1).
 */
export const startRasterZ = 1;

/**
 * Höchstzahl der Wandlagen übereinander (A22).
 * Quelle: Lastenheft A22.
 */
export const wandLagenMax = 2;

/**
 * Höchstzahl der Geräte je Haus; mit Adresse v=3 (höchstens 2000 Zeichen) passen 16 Geräte (AE-46).
 * Quelle: Architekt (docs/ARCHITEKTUR.md §6.3, Auftrag 3).
 */
export const geraeteMax = 16;

/**
 * Höchstzahl der Innenwände je Haus (A24).
 * Quelle: Architekt (docs/ARCHITEKTUR.md §6.3, AE-46).
 */
export const innenwaendeMax = 16;

/**
 * Höchstzahl der Öffnungen (Tore, Türen, Lüftung) je Haus (A25).
 * Quelle: Architekt (docs/ARCHITEKTUR.md §6.3, AE-46).
 */
export const oeffnungenMax = 16;

/**
 * Lichte Innenhöhe einer Wandlage in Metern, gedämmter Container.
 * Quelle: F7, Entscheidung A (Simon, 2026-12-03); Schunk Mobilraum. Ungedämmt wären es etwa 2,390 m.
 */
export const lichteHoeheEineLage_m = 2.3;

/**
 * Größte seitliche Abweichung eines Multizyklons von der Kesselachse in Metern.
 * Quelle: Annahme ohne Quelle (P5).
 */
export const achsToleranz_m = 0.1;

/**
 * Mindesthöhe der Kaminmündung über dem (fiktiven) First in Metern.
 * Quelle: F12, 1. BImSchV § 19.
 */
export const kaminUeberFirst_m = 0.4;

/**
 * Höhe der Kaminmündung über dem fiktiven First bei Kesseln über `kaminGrossAb_kW` Nennwärmeleistung in Metern.
 * Quelle: VDI 3781 Blatt 4 (Juli 2017), Zuschlag HÜ, wiedergegeben in den LAI-Auslegungsfragen zur 1. BImSchV
 * (Stand 13.03.2026), Frage 31. Planwert für ein einzelnes Gebäude; die 1. BImSchV selbst nennt nur 0,40 m.
 */
export const kaminUeberFirstGross_m = 1;

/** Bis einschließlich dieser Nennwärmeleistung in kW gilt der kleine Zuschlag. Quelle: wie `kaminUeberFirstGross_m`. */
export const kaminGrossAb_kW = 400;

/**
 * Ab dieser Feuerungswärmeleistung in kW verlangt VDI 3781 Blatt 4 3,0 m Zuschlag und statt der 1. gilt die
 * 44. BImSchV (§ 1). Wird nicht gerechnet, nur gemeldet (P19).
 */
export const feuerungsleistungMittelgross_kW = 1000;

/** Kesselwirkungsgrad zur Schätzung der Feuerungswärmeleistung aus der Nennleistung. Quelle: Annahme (geschätzt), 2026-12-22. */
export const kesselWirkungsgrad = 0.9;

/**
 * Neigung des fiktiven Firsts bei Flachdach (Dachneigung unter 20°) in Grad.
 * Quelle: F12, 1. BImSchV § 19.
 */
export const fiktiverFirstNeigung_grad = 20;

/**
 * Unterkante einer Zuluft-Öffnung über Plattenoberkante in Metern.
 * Quelle: Annahme (DESIGN §22.3), keine Norm.
 */
export const zuluftUnterkante_m = 0.3;

/**
 * Abstand der Oberkante einer Abluft-Öffnung unter der lichten Decke in Metern.
 * Quelle: Annahme (docs/ARCHITEKTUR.md §6.3), keine Norm.
 */
export const abluftAbstandDecke_m = 0.1;

/**
 * PV-Modul (Standardmodul 108 Halbzellen): Länge, Breite in Metern und Nennleistung in Watt.
 * Quelle: übliche Modulmaße 2025/26 (1722 × 1134 mm, 430–450 Wp); K2 D-Dome 6.10 nimmt 1448–2390 × 960–1196 mm. Annahme (2026-12-21).
 */
export const pvModulLaenge_m = 1.722;
export const pvModulBreite_m = 1.134;
export const pvModulLeistung_W = 440;

/**
 * Mindestabstand der PV-Module zu Traufe, Ortgang und First (gemessen ab Wandaußenseite) in Metern.
 * Quelle: K2 D-Dome 6.10 Ausschreibungstext (Mindestabstand zum Dachrand 600 mm); Windsog-Randbereich.
 */
export const pvRandabstand_m = 0.6;

/**
 * Freihaltung um einen Kamin (ab Kaminaußenseite) für PV-Module in Metern.
 * Quelle: Annahme ohne Quelle (Wärme, Ruß, Schornsteinfeger-Zugang), 2026-12-21.
 */
export const pvKaminAbstand_m = 1.0;

/**
 * Modulneigung Ost-West-Aufständerung gegen die Dachfläche in Grad. Quelle: K2 D-Dome 6.10 (10°); photovoltaik.info (10–15°).
 */
export const pvOstWestNeigung_grad = 10;

/**
 * Fuge zwischen zwei Modulen einer Reihe (Klemme) in Metern. Quelle: Annahme (übliche Klemmbreite ~20 mm).
 */
export const pvModulFuge_m = 0.02;

/**
 * Spalt am First einer Ost-West-Doppelreihe in Metern. Quelle: Annahme (Darstellung), 2026-12-21.
 */
export const pvFirstSpalt_m = 0.05;

/**
 * Gang zwischen zwei Ost-West-Doppelreihen in Metern. Quelle: Annahme (Wartung, Hinterlüftung), 2026-12-21.
 */
export const pvReihenGang_m = 0.3;

/**
 * Höhe der Modul-Unterkante über der Dachfläche in Metern. Quelle: Annahme (Ballastwanne/Basisschiene), 2026-12-21.
 */
export const pvUnterkante_m = 0.1;

/**
 * Neigung des flach geneigten Dachs (Pult- bzw. flaches Satteldach aus Trapezblech/Sandwichpaneel) in Grad.
 * Quelle: Simon 2026-12-21 („ein Flachdach ist doch nicht komplett flach“); Trapezblech-Dächer üblich 3–10°,
 * Flachdach bis 5° (Baunetz Glossar). Annahme 5°.
 */
export const dachNeigung_grad = 5;

/**
 * Dicke des Dachpaneels (Sandwich-Trapezblech, gedämmt) in Metern. Quelle: übliche Paneele 80–140 mm, Annahme 0,12 m.
 */
export const dachpaneelDicke_m = 0.12;

/** Dachüberstand an der Traufe (tiefe Seite, mit Rinne) in Metern. Quelle: Annahme (Container-/Modulbau), 2026-12-21. */
export const dachUeberstandTraufe_m = 0.3;

/** Dachüberstand am Ortgang (seitlich) und am Pultfirst in Metern. Quelle: Annahme, 2026-12-21. */
export const dachUeberstandOrtgang_m = 0.15;

/** Rippenabstand des Trapezblechs in Metern. Quelle: übliche Sandwichpaneele (1000 mm Deckbreite, 3 Rippen), Annahme. */
export const trapezRippe_m = 0.333;

/** Abstand eines Fallrohrs vom Ende der Traufe in Metern. Quelle: Annahme, 2026-12-21. */
export const fallrohrEckAbstand_m = 0.3;

/**
 * Fangweite beim Andocken in Metern: So nah (quer zur Achse bzw. am Anschluss) muss ein Multizyklon,
 * eine Zellenradschleuse oder eine Förderschnecke an ihrem Partner stehen, damit sie einrastet.
 * Quelle: Projektleiter (Simon, 21.12.2026: „muss sich am Kessel ausrichten“), Bedienwert ohne Fachbezug.
 */
export const andockFang_m = 0.8;

/**
 * Grenzen für die Maße eines Verteilers aus der Verteiler-Planung in Zentimetern (Länge, Tiefe, Höhe).
 * Quelle: Projektleiter (Plausibilitätsgrenzen, damit kein kaputter Wert ins Haus kommt).
 */
export const verteilerLaengeMin_cm = 30;
export const verteilerLaengeMax_cm = 1500;
export const verteilerTiefeMin_cm = 10;
export const verteilerTiefeMax_cm = 300;
export const verteilerHoeheMin_cm = 10;
export const verteilerHoeheMax_cm = 500;
