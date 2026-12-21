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
 * Oberkante des Abdeckblechs außen über Oberkante der obersten Wandlage in Metern.
 * Quelle: F6 (Containerbau-Beispiel, keine Norm).
 */
export const attikaHoehe_m = 0.5;

/**
 * Mindesthöhe der Abdichtungs-Aufkantung über der Dachfläche in Metern.
 * Quelle: F6 (Flachdachrichtlinie, mind. 15 cm).
 */
export const aufkantungMin_m = 0.15;

/**
 * Gefälle der Dachfläche quer zur Kehle (2 %).
 * Quelle: F6 (Flachdachrichtlinie, DIN 18531).
 */
export const dachGefaelle = 0.02;

/**
 * Gefälle der Kehle zu den Abläufen (1 %).
 * Quelle: F6, 2026-12-03 ergänzt aus Fachtexten; die Norm wurde nicht eingesehen, der Wert ist unsicher.
 */
export const kehlGefaelle = 0.01;

/**
 * Neigung des Abdeckblechs nach innen in Grad.
 * Quelle: F6 (2–3°, deutsche Werte).
 */
export const abdeckNeigung_grad = 3;

/**
 * Abstand der Tropfkante vor der Wandaußenseite in Metern.
 * Quelle: F6 (mind. 2 cm).
 */
export const tropfkanteAbstand_m = 0.02;

/**
 * Höhe der abgekanteten Tropfkante in Metern.
 * Quelle: Design §15 (Darstellungsannahme, keine Norm).
 */
export const tropfkanteHoehe_m = 0.03;

/**
 * Kleinster Abstand eines Ablaufs zu aufgehenden Bauteilen in Metern.
 * Quelle: F6 (mind. 30 cm).
 */
export const ablaufAbstandMin_m = 0.3;

/**
 * Abstand eines Attikagullys von der Dachecke (Innenecke der Attika) entlang der Traufseite in Metern.
 * Quelle: F6 (Ablauf mind. 30 cm von aufgehenden Bauteilen); 0,50 m Modellannahme (2026-12-21).
 */
export const gullyEckAbstand_m = 0.5;

/**
 * Versatz des Notüberlaufs neben dem Attikagully entlang der Attika in Metern.
 * Quelle: Annahme ohne Quelle (2026-12-21).
 */
export const notueberlaufVersatz_m = 0.6;

/**
 * Breite einer Abdichtungsbahn (Kunststoffbahn FPO/PVC) für die Nahtlinien auf dem Dach in Metern.
 * Quelle: Herstellerübliche Rollenbreite 2,05 m abzüglich Überlappung; Darstellungsannahme (2026-12-21).
 */
export const bahnBreite_m = 1.95;

/**
 * Höhe der Notüberlauf-Unterkante (Speier) über der Dachfläche am Tiefpunkt in Metern.
 * Quelle: Annahme ohne Quelle (F6: Notüberlauf-Höhe bleibt Modellannahme).
 */
export const speierHoehe_m = 0.05;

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
 * Mindestabstand der PV-Module zur Attika-Innenseite in Metern.
 * Quelle: K2 D-Dome 6.10 Ausschreibungstext (Mindestabstand zum Dachrand 600 mm).
 */
export const pvRandabstand_m = 0.6;

/**
 * Freihaltung um einen Kamin (ab Kaminaußenseite) für PV-Module in Metern.
 * Quelle: Annahme ohne Quelle (Wärme, Ruß, Schornsteinfeger-Zugang), 2026-12-21.
 */
export const pvKaminAbstand_m = 1.0;

/**
 * Modulneigung Ost-West-Aufständerung in Grad. Quelle: K2 D-Dome 6.10 (10°); photovoltaik.info (10–15°).
 */
export const pvOstWestNeigung_grad = 10;

/**
 * Modulneigung Süd-Aufständerung in Grad. Quelle: photovoltaik.info (flache Aufständerung 10–15°).
 */
export const pvSuedNeigung_grad = 15;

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
 * Sonnenhöhe, bis zu der sich Süd-Reihen nicht verschatten, in Grad: 21.12. mittags bei 50° N (90 − 50 − 23,4).
 * Quelle: Sonnenstand (astronomisch), Auslegung Annahme 2026-12-21.
 */
export const pvSonnenhoehe_grad = 16.6;
