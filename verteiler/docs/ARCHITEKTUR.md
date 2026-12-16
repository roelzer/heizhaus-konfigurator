# Architektur Verteiler-Konfigurator

## Bild in einem Satz
Wie ein Baukasten mit Bauanleitung: Das **Datenmodell** ist die Bestellung (was soll der Verteiler können), der **Rechenkern** ist die Bauanleitung (wo sitzt welches Teil, welche Stückliste, was passt nicht), und Oberfläche, 3D-Bild und Exporte sind verschiedene Arten, das Ergebnis zu zeigen. Ändert man die Bestellung, wird alles andere neu abgeleitet.

## Schichten (Abhängigkeit nur von oben nach unten)
```
oberflaeche/  (React + Mantine)        Bedienung, Formulare, Seiten
ansicht3d/    (three.js)               3D-Darstellung, Auswahl, Bild
export/       (jsPDF, Text)            PDF, DXF, STEP, IFC
plan/         (pdf.js, web-ifc, occt)  Kundenpläne lesen, kalibrieren, Kollision
daten/        (fetch, localStorage, IndexedDB)  Projekte, Pläne, Bibliothek – lokal oder Server
kern/         (reines TypeScript, ohne Browser)  Modell, Aufbau, Hydraulik, Stückliste, Prüfung, 2D-Ansichten
```
`kern/` kennt nichts von Browser, 3D oder Server und ist vollständig mit Vitest getestet.

## Datenmodell (eine Stelle)
`src/kern/modell.ts` – `Verteiler` mit `sammler`, `abgaenge[]` (je Abgang `armaturen` und `pumpe`), `zubehoer`, `daemmung`, `raum`. Alle Maße in mm mit Einheit im Namen. Einlesen fremder oder alter Dateien nur über `liesVerteiler()` (`kern/speicher.ts`), das jeden Wert prüft und begrenzt.

## Ablauf einer Änderung
1. Formular ruft eine Änderungsfunktion (`kern/aenderungen.ts`) – liefert ein neues Modell, nie Änderung am alten.
2. `verlauf.ts` merkt den Schritt (Rückgängig bis 200 Schritte).
3. `berechneAufbau()` berechnet alle Körper mit Lage und Maß (`aufbau.ts`), daraus `berechneStueckliste()`, `pruefe()` und `alleAnsichten()`.
4. 3D-Ansicht, Tabellen und Exporte zeigen nur diese Ergebnisse.
5. Nach 1,2 s ohne Änderung speichert die Ablage (lokal oder Server; Server erkennt gleichzeitige Änderungen über die Versionsnummer).

## Speicher
| Was | Einzelplatz | Server |
|---|---|---|
| Projekte und Versionen | localStorage | `/api/v1/projekte` (SQLite oder PostgreSQL) |
| Kundenpläne | IndexedDB | `/api/v1/projekte/{id}/plaene` (Dateiablage) |
| Bibliothek, Vorlagen | localStorage | `/api/v1/bauteile`, `/api/v1/vorlagen` |
| Schriftfeld, Logo | localStorage (je Browser) | localStorage (je Browser) |
Die App erkennt den Server beim Start selbst (`/api/v1/auth/ich`). Schnittstelle: `docs/api.md`.

## Schwere CAD-Formate
STEP (OpenCascade als WebAssembly) und IFC (web-ifc) laufen in einem eigenen Hintergrund-Worker (`plan/cad-worker.ts`), weil sie Code-Erzeugung brauchen, die die Sicherheitsrichtlinie der Seite verbietet. DWG geht nur über den Server.

## Sicherheit
- Strenge Content-Security-Policy in `index.html` (nur eigene Skripte, keine fremden Adressen).
- Alle Texte aus Dateien werden als Text angezeigt, nie als HTML. CSV-Exporte schützen vor Formel-Einschleusung.
- Server: argon2-Passwörter, HttpOnly-Cookie, CSRF-Token, Anmeldebremse, Rechte je Rolle, Größengrenzen und Inhaltsprüfung bei Uploads.
