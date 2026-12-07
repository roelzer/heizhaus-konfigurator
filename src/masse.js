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
 * Höchstzahl der Geräte je Haus; so passen alle Geräte in eine Adresse mit höchstens 400 Zeichen.
 * Quelle: Architekt (docs/ARCHITEKTUR.md, Entscheidungslog 2026-12-03).
 */
export const geraeteMax = 8;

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
