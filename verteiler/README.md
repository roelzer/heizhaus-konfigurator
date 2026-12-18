# Verteiler-Konfigurator

Web-App für die Konstruktion: Heizungsverteiler parametrisch in 3D planen, in Kundenpläne einsetzen, prüfen und als Stückliste, Plan, Datenblatt, DXF, STEP oder IFC ausgeben. Teil des Repos `heizhaus-konfigurator`, aber eine eigene App (der Heizhaus-Konfigurator im Hauptordner bleibt unberührt).

## Schnellstart (Einzelplatz, ohne Server)
Voraussetzung: Node.js 20 oder neuer.
```
cd verteiler
npm ci --legacy-peer-deps
npm run dev
```
Dann im Browser `http://127.0.0.1:5180` öffnen. Ohne Server speichert die App alles im Browser (oben rechts steht „Einzelplatz“).

## Mit Server (Anmeldung, Rollen, zentrale Projekte)
Voraussetzung zusätzlich: Python 3.12. Einzelheiten in `server/README.md`.
```
cd verteiler/server
./start.sh          (Windows: start.bat)
```
Der Server läuft auf `http://127.0.0.1:8090`. Im Entwicklungsbetrieb leitet `npm run dev` alle Anfragen an `/api` dorthin weiter; die App zeigt dann die Anmeldung. Das Erst-Passwort für `admin@verteiler.local` steht nach dem ersten Start in `server/daten/ERSTES-PASSWORT.txt` und muss beim ersten Anmelden geändert werden.

Für den Betrieb im Firmennetz: `npm run build` erzeugt `verteiler/dist`; der Server liefert diese Oberfläche im Produktionsbetrieb selbst aus (eine Adresse für alles).

## Mit dem Heizhaus-Konfigurator koppeln

- Online liegt der Verteiler-Konfigurator unter `/verteiler/` derselben Adresse wie der Heizhaus-Konfigurator (der Cloudflare-Build baut beide).
- Im Heizhaus-Konfigurator unter „3 Speichern“ → „Verteiler planen“: Es öffnet sich der Verteiler-Konfigurator mit „Neues Projekt“. Das Heizhaus (Wände, Tore, Türen, Kessel, Puffer, Raumhöhe) kommt als Kundenplan mit, der Verteiler steht an der Stelle des dort gesetzten Verteilers bzw. an der längsten freien Wand.
- Lokal oder auf einem anderen Rechner: „Heizhaus-Datei speichern“ und die Datei `*.heizhaus.json` im Reiter „Kundenplan“ hochladen.
- Zurück: Im Kundenplan „Heizhaus im Heizhaus-Konfigurator öffnen“ (nur online unter `/verteiler/`).

## Befehle
| Befehl | Wirkung |
|---|---|
| `npm run dev` | Entwicklungsserver mit Vorschau |
| `npm test` | alle Tests (Rechenkern, Pläne, Exporte, Bibliothek) |
| `npm run typecheck` | Typprüfung |
| `npm run build` | fertige Oberfläche nach `dist/` |

## Beispieldaten
- Vorlagen beim Anlegen eines Projekts: „Heizhaus 400 kW mit Wärmepumpe“, „Beispiel nach HiCAD-Vorlage“, „Leer“.
- `beispieldaten/heizhaus-beispiel-grundriss.dxf`: erfundener Grundriss zum Ausprobieren von Kundenplan, Maßstab und Platzierung.
- `server/daten/bauteile_beispiel.csv`: Beispiel-Bauteile (ohne echte Preise) als Vorlage für den Excel-Import.

## Bedienung in fünf Schritten
1. **Projekt anlegen** und eine Vorlage wählen.
2. Links im **Bauteilbaum** Sammler oder Abgang anklicken, rechts die **Eigenschaften** ändern. „Abgang hinzufügen“ unten links.
3. Reiter **Kundenplan**: Plan hochladen, „Maßstab kalibrieren“ (zwei Punkte, echtes Maß), Verteiler „per Klick platzieren“, Raumhöhe angeben.
4. Reiter **Prüfung** zeigt Fehler und Warnungen; ein Klick springt zum Bauteil.
5. **Export**: Plan als PDF, Datenblatt mit Angebot, DXF, STEP, IFC, Bild, Stückliste. Firmenlogo unter „Schriftfeld und Logo“.

Preise: Bauteilbibliothek öffnen (Startseite oben), oder in der Stückliste „Fehlende Positionen in der Bibliothek anlegen“ und dort Artikelnummer und Preis eintragen, oder eine Excel-Liste als CSV importieren.

## Grenzen (ehrlich)
- Hydraulische Werte sind Vorschläge (Annahmen in `docs/pflichtenheft.md`, AN3); sie ersetzen keine Auslegung.
- DWG nur mit Server und installiertem ODA File Converter, sonst bitte als DXF speichern.
- PDF-Pläne: es wird Seite 1 gelesen, Maßstab immer kalibrieren.
- STEP/IFC-Export besteht aus facettierten Körpern (Zylinder als 24-Eck); für exakte Flächen Server mit OpenCascade.
- 3D-Modelle aus der Bibliothek werden gespeichert, im Verteiler aber noch als Ersatzkörper gezeigt.

Weitere Unterlagen: `docs/pflichtenheft.md` (Anforderungen und Stand), `docs/ARCHITEKTUR.md`, `docs/api.md` (Server-Schnittstelle).
