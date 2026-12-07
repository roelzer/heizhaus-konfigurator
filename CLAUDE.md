# Heizhaus-Konfigurator

Gilt nur für dieses Projekt. Allgemeine Regeln stehen im Grundgesetz des Dev-Teams.

## Worum geht es
3D-Konfigurator im Browser: Bodenplatte im Raster von Containerlängen wählen, Wände (Maße 20-Fuß-Container: 6,058 m lang, 2,591 m hoch) per Klick an die Kanten setzen, bei geschlossenem Umfang Flachdach drauf. Für Simon (Planung Heizhäuser).

## Fachgebiet
Modulbau / Heizhaus aus Container-Maßen. Maße: ISO 668, 20′-Container außen 6,058 × 2,438 × 2,591 m.

## Technik
- Typ: Web-App, rein im Browser (statisch, kein Server, keine Daten nach außen)
- Sprache & Frameworks: JavaScript, Vite, three.js; Tests mit Vitest (Details legt der Architekt fest)
- Starten: `npm run dev`
- Setup-, Test- und Zusatzbefehle stehen **nur** in `.claude/dev-team.json`.

## Architekturregeln
- Konfigurationslogik (Raster, Kanten, Wände, Dach-Freigabe, Stückliste) getrennt von 3D-Darstellung und Oberfläche.
- Datenmodell an genau einer Stelle.
- Maße mit Einheit im Namen (z. B. `wandLaenge_m`), alle Maße zentral in einer Datei.

## Wichtige Dateien
- `docs/lastenheft.md` – Anforderungen A1–A8 mit Abnahmekriterien
- `docs/plan.md` – aktueller Plan
- `docs/STATUS.md` – Stand beim eigenständigen Bauen
- `docs/ARCHITEKTUR.md` – Architektur-Rückgrat (nur der Architekt)
- `docs/DESIGN.md`, `design/` – Gestaltung (nur der Designer)
- `docs/ENTSCHEIDUNGEN.md`, `docs/OFFENE_FRAGEN.md`, `docs/risiko-log.md`

## Entscheidungslog
- 2026-12-02 – Platte im Raster ganzer Wandlängen, Wände per Kantenklick, Ausgabe 3D + Stückliste + PNG/PDF – Simons Antworten
