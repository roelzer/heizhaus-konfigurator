# Plan Auftrag 2: Heizungstechnik platzieren, Wandlagen, echtes Flachdach

**Stand:** 2026-12-03 · **Stufe:** Groß (Fachwerte, neues Modul, Datenmodell-Erweiterung) · **Profil:** web, mit Fachprüfer · **Status:** Entwurf

## 1. Ziel
Simon wählt Heizomat-Geräte (Kessel RHK-AK 30–1000 / HSK-RA 30–100, Multizyklon ab 150 kW, Aschebehälter) aus einer Liste, setzt sie ins Haus, verschiebt und dreht sie im Raster. Der Konfigurator zeigt Wartungsflächen, warnt bei zu wenig Raumhöhe oder blockierten Wartungsflächen und verhindert Überlappungen. Wände lassen sich in 1 oder 2 Lagen stapeln. Das Flachdach bekommt Gefälle, Attika mit Abdeckblech und Entwässerung. Geräte erscheinen in Stückliste und Export.

## 2. Anforderungen
A14–A23 in `docs/lastenheft.md` (bestätigt), Fachregeln F1–F8 in `fachwissen/regeln.md` (bestätigt). Paketzuordnung macht der Architekt.

## 3. Ausgangslage
Fertiger Konfigurator (M1+M2, 630 Tests grün) auf `dev-team/konfigurator`; Architektur `docs/ARCHITEKTUR.md`, Gestaltung `docs/DESIGN.md`. Wichtig aus Auftrag 1: Datenmodell nur in `src/logik/konfiguration.js`, Adresszeile mit Versionsfeld (`v=1`) – Erweiterung braucht neue Version mit Rückwärtslesbarkeit; Ansicht-Schnittstelle nur optional erweitern (versiegelte Abnahme-Attrappe); Maße nur in `src/masse.js`, Gestaltungswerte nur in `design/tokens.json`.

## 4. Lösung
Vom Architekten (Gerätekatalog als Datendatei mit Quellen, Datenmodell für Geräte und Wandlagen, Kollision/Wartungsflächen/Höhen als reine Logik, Dachaufbau-Geometrie, Bedienung Platzieren).

## 5. Arbeitspakete
Vom Architekten (höchstens 5 Pakete je Meilenstein, Baupläne).

## 6. Absicherung
- Jede bestätigte Fachregel F1–F7 als Eigenschaftstest über viele Eingaben (Fachprüfer prüft).
- Verdeckte Abnahmetests A14–A23 vom Tester vor dem Bauen.
- Bestehende Abnahmetests A1–A13 bleiben grün (Rückwärtsverträglichkeit, v.a. Adresszeile v=1 und Wandhöhe).

## 6b. Auslöser-Checkliste
| Auslöser | ja/nein – Begründung |
|---|---|
| Anmeldung/Rechte | nein |
| Personenbezogene/vertrauliche Daten | nein (Herstellerdaten sind öffentlich) |
| Datenbank/Datenmigration | **ja, klein** – Format der Adresszeile ändert sich (v=1 → v=2), alte Links müssen weiter lesbar sein |
| Serverbetrieb | nein |
| Netzwerk/Schnittstellen | nein – Gerätekatalog liegt als Datei im Paket, keine Abfragen zur Laufzeit |
| Updates/Signierung/Release | nein |
| Geheimnisse/Schlüssel | nein |
| Löschen/Überschreiben von Daten | nein |
| Desktop-Berechtigungen | nein |
| Neue fremde Abhängigkeiten | nein vorgesehen (three.js genügt) – Architekt bestätigt |
| Fremde Marken/Herstellernamen | Hinweis: Heizomat-Typbezeichnungen werden als Daten genannt; eigene vereinfachte Modelle, keine Logos/Herstellergrafiken |

## 7. Risiken
- Herstellermaße unvollständig (Aschetonnen) → als „geschätzt“ markiert.
- Bedienung Ziehen/Drehen in 3D auf dem Handy → Grundriss als Ausweichweg.
- Datenmodell-Erweiterung bricht alte Adressen/Abnahmetests → Versionierung, Rückwärtstests.
- Flachdach-Normen nicht eingesehen → Werte aus Fachquellen, so gekennzeichnet.

## 8. Harte Stopps
Wie Auftrag 1 (Hochladen nur mit Simons Ja; Merge nach main macht Simon).

## 9. Offene Fragen
Stopp 1 erledigt. Für Stopp 2 offen (aus Planprüfung 2026-12-03):
- A: lichte Höhe je Lage 2,300 m (gedämmt) oder 2,390 m – ändert für kein Katalog-Gerät die Warnung, nur die angezeigte Zahl.
- B: Innenraum-Zeile der Stückliste – B1 Innenmaße × Lagen × 2,591 m (bisher) oder B2 Innenmaße × lichte Höhe (rund 8–11 % kleiner, versiegelte Werte müssen neu freigegeben werden). Die Höhenwarnung nutzt in beiden Fällen die lichte Höhe (AE-21).
- C: umbauter Raum – Empfehlung jetzt C2 (Gefälleschicht zählt mit, DIN 277 in F6 bestätigt; Raumwerte mit Dach +1,3–1,4 %, versiegelte A6-Werte müssen neu freigegeben werden) oder C1 (ohne, alles bleibt).
- D: Spiegeln (Ascheseite links/rechts) – D1 Feld `gespiegelt` + Knopf jetzt (Empfehlung) oder D2 nur rechts (später nur mit Adressversion v=3).
- E: Grundfläche bei ak30/50/60 und ak1000 – Aufstellmaß A ist 55 bzw. 75 mm kürzer als die Einbringlänge (Fachprüfer Runde 2). E1 (Empfehlung): Grundflächen-Länge = größerer Wert von A und Einbringlänge, Korpuslänge im Modell = Grundflächen-Länge. E2: A beibehalten, als „Einbringlänge enthält Teile außerhalb A (nicht belegt)“ kennzeichnen.
- Hinweis: Anschlusshöhe Attika nach Kehlgefälle 0,1528 m bei 0,15 m Mindestwert (2,8 mm Reserve).
- Erledigt: F4 neu gefasst, F6/F7 ergänzt (Simon, 2026-12-03).
- Abschnittsnummer: Projektleiter-Vorschlag „3 Speichern“ bleibt, Heiztechnik wird 4 (versiegelter Test bleibt unverändert).
- Optional Gewicht in der Stückliste.
