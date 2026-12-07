# Plan: 3D-Konfigurator für ein Heizhaus aus Container-Wandmodulen

**Stand:** 2026-12-02 · **Stufe:** Normal · **Profil:** web · **Status:** Entwurf, zur Planprüfung

## 1. Ziel
Simon öffnet eine Seite im Browser, wählt eine Bodenplatte (1–4 × 1–4 Wandlängen), klickt Wände an die Kanten und setzt bei geschlossenem Umfang ein Flachdach drauf. Dazu sieht er eine Stückliste und kann die Ansicht als PNG/PDF speichern.

## 2. Anforderungen
Siehe `docs/lastenheft.md`.
| Nr. | Anforderung (Simons Worte, gekürzt) | Arbeitspaket(e) |
|---|---|---|
| A1 | Bodenplatte auswählen (Raster Wandlängen) | P2, P4, P5 |
| A2 | Wand = Länge und Höhe 20-Fuß-Container | P1, P2, P4 |
| A3 | Wände per Kantenklick setzen/entfernen | P2, P4, P5 |
| A4 | Wenn fertig, Flachdach drauf | P2, P4, P5 |
| A5 | 3D-Ansicht drehen/zoomen | P4 |
| A6 | Stückliste mit Maßen | P2, P5 |
| A7 | Bild/PDF speichern | P3, P4, P5 |
| A8 | Läuft ohne Installation im Browser, Desktop + Handy | P1, P5 + Hosting-Entscheidung (Simon) |

## 3. Ausgangslage im Code
Leeres Projekt. Vorhanden: `docs/ARCHITEKTUR.md`, `tests/architektur/` (10 Tests, 3 rot bis P1), `docs/DESIGN.md`, `design/`.

## 4. Lösung
Statische Web-App: Vite 8 + three.js 0.187 (OrbitControls), Vitest 5, jsPDF 4 (nur beim PDF-Klick nachgeladen), Systemschriften, jsdom nur für Tests. Nichts wird zur Laufzeit aus dem Netz geladen.
**Grundmuster:** reiner Konfigurationskern `src/logik/` (Raster, Kanten, Wände, Dach-Freigabe, Geometrie in Metern, Stückliste, Zahlenformat) ohne Browser und ohne three.js; darum drei Adapter: `src/ansicht3d/` (three.js, Treffer-Entscheidung als reine Funktion), `src/oberflaeche/` (DOM, hält den Zustand, Texte als reine Funktionen), `src/export/` (Exportbild PNG/PDF). Alle Bauteilmaße in `src/masse.js`, alle Gestaltungswerte in `design/tokens.json`, alle Texte wörtlich aus `docs/DESIGN.md` §8. `src/main.js` verbindet Oberfläche und 3D-Ansicht; die Oberfläche importiert three.js nie (läuft auch ohne WebGL, Wände über das Grundriss-Schema).
Festlegungen AE-1…AE-12, Datenmodell, Schnittstellen, Betrieb: `docs/ARCHITEKTUR.md`.
Kernentscheidungen: Ecken mit Gehrung (Außenlänge jeder Wand bleibt 6,058 m); Größenwechsel behält Wände auf weiter existierenden Abschnitten, Dach immer weg (M3/M4a/M4b); umbauter Raum = Brutto-Rauminhalt Plattenunterkante bis Dachoberkante, nur mit Dach [Arbeitsannahme, Simon entscheidet]; Exportbild 1600 × 1000 px mit Schriftfeld unten rechts, PDF = dieses Bild auf A4 quer; Bildaufnahme rendert unmittelbar vor `toDataURL`, Leerbild-Prüfung → M7; „Flachdach abnehmen“ über `setzeDach(konfig, false)` [vorbehaltlich Simon].
Verworfen: pdf-lib (seit Jahren ohne neue Versionen); IBM-Plex-Schriften (unnötige Abhängigkeit); `preserveDrawingBuffer` (kostet Leistung, Rendern direkt vor Aufnahme genügt).

**ANNAHME:** Wanddicke optisch 0,15 m nach innen, Platte 0,25 m, Dach 0,25 m ohne Überstand.

## 5. Arbeitspakete
Vollständige Baupläne, Paketliste und Prüf-Schwerpunkt: **`docs/bauplaene.md`**.
**Gruppen:** Gruppe 1: P1 · Gruppe 2: P2 ∥ P3 · Gruppe 3: P4 ∥ P5 · **Meilenstein:** M1 = P1–P5.

## 6. Absicherung
- Testgetrieben, verdeckte Abnahmetests vom Tester vor dem Bauen.
- Architekturtests (`tests/architektur/`): Abhängigkeitsrichtung, kein three.js/DOM im Kern, keine Netzaufrufe/fremden Adressen, Maße nur in `masse.js`, Farb-/Pixelwerte nur aus Tokens, keine Kreise, erlaubte Abhängigkeiten, Test-/Build-Konfiguration.
- Neue Abhängigkeiten: three, jspdf (Laufzeit); vite, vitest, jsdom (Entwicklung) → Abhängigkeits-Schranke.

## 6b. Auslöser-Checkliste
| Auslöser | ja/nein – Begründung |
|---|---|
| Anmeldung/Rechte | nein – keine Anmeldung |
| Personenbezogene/vertrauliche Daten | nein – nur Rastermaße |
| Datenbank/Datenmigration | nein – nichts wird gespeichert |
| Serverbetrieb | nein für die App selbst (statische Dateien, keine Serverlogik); Ablage auf Webspace ist Simons Hosting-Entscheidung (Veröffentlichen) |
| Netzwerk/Schnittstellen | nein – keine Aufrufe nach außen, Bibliotheken werden gebündelt (Architekturtest) |
| Updates/Signierung/Release | nein |
| Geheimnisse/Schlüssel | nein |
| Löschen/Überschreiben von Daten | nein – Download erzeugt nur neue Datei mit Zeitstempel |
| Desktop-Berechtigungen | nein |
| Neue fremde Abhängigkeiten | **ja** – three.js, jsPDF, Vite, Vitest, jsdom → Abhängigkeits-Schranke, Sicherheitsprüfer |

## 7. Risiken
- Bedienung auf dem Handy (Kanten treffen mit dem Finger) → Trefferband, Toleranz, Mehrdeutigkeits-Regel, Grundriss-Schema als Ausweichweg; Produktprüfer mit Handy-Screenshots.
- Leeres Exportbild aus WebGL → Rendern direkt vor `toDataURL`, Leerbild-Prüfung mit Meldung M7.
- Kein WebGL / WebGL verloren → Ersatzfläche, Bedienung über Grundriss, Neustart-Knopf.

## 8. Harte Stopps
- Hochladen auf einen Webserver/Webspace ist Veröffentlichen: nur nach Simons ausdrücklichem Ja.
- Wählt Simon „einzelne HTML-Datei“: neue Abhängigkeit (vite-plugin-singlefile) → Architekt + Abhängigkeits-Schranke vor dem Einbau.

## 9. Offene Fragen an Simon (Stopp 2)
- Umbauter Raum: Brutto Plattenunterkante–Dachoberkante (empfohlen) / lichter Innenraum / beide.
- Hosting für A8: interner Webserver oder Webspace (empfohlen) / einzelne HTML-Datei / nur lokal.
- Zusatzknopf „Flachdach abnehmen“: ja / nein.
