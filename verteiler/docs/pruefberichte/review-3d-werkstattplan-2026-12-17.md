# Prüfbericht Reviewer – Verteiler 3D wie die Werkstattpläne (Modus paket)

Stand: `origin/main` (b5650c4a6c) .. `6926e2c`, nur `verteiler/`. Datum 2026-12-17.

🔴 **Plan-Treue ⚠️ teilweise** – Pumpengruppe am Boden, Rohrbögen, Notweiche, Klappen mit blauer Dichtung und Hebel, Schmutzfänger, Abscheider und Farbschema „Stahl“ sind gebaut. Die Stückliste passt aber nicht zum 3D-Bild, und es gibt drei neue Fälle, in denen Teile ineinander oder in die Wand ragen.

## Was der Diff tut (aus dem Code zurückübersetzt)
1. Neues Feld `Pumpengruppe.aufstellung` ('stutzen' | 'boden'). Gilt nur beim ersten oder letzten Abgang mit Seite „oben“, sonst schaltet das Programm still auf „Stutzen“ zurück (`bodenGruppeIndex`, aufbau.ts:110).
2. `bodenGruppe()` (aufbau.ts ab ca. 500): kurzer Vorlauf-Stutzen, Leitung mit Bögen hinunter auf 320 mm, ein oder zwei stehende Pumpen auf Grundrahmen, je Strang zwei Absperrungen, eine Endabsperrung, Manometer vor und hinter den Pumpen. Rücklauf oben hinaus mit Abscheider (ersetzt den Entlüfter am Sammler), Schmutzfänger, Absperrung und Thermometer.
3. `leitung()`/`bogenKoerper()`: achsparallele Leitungen mit 90°-Bögen. Ein Bogen ist ein Quader mit neuem Feld `bogen` und der Form 'bogen'. Die Leitung zur Druckhaltung nutzt das jetzt auch ohne Bodengruppe.
4. Notweiche (`Zubehoer.weicheBauart='notweiche'`): Bypass mit Klappe zwischen den Sammlern am Sammlerende ohne Gruppe. Die Behälter-Weiche kommt nach rechts, wenn die Gruppe links steht. Das Gefäß an der Wandkonsole kommt nach links, wenn die Gruppe rechts steht.
5. Zweite Absperrung oben an jedem Stutzen; Hebel jetzt quer zum Sammler (Vorlauf nach −z, Rücklauf nach +z).
6. Stückliste: Position „… am Anschluss“ (2 je Abgang), Grundrahmen und Absperrungen im Pumpenstrang, Notweiche statt Weiche.
7. Erkennung: Netzabgang mit Inline-Pumpe am Rand → `aufstellung='boden'` mit Annahme-Text; „Notweiche“ im Text → `weicheBauart='notweiche'`.
8. speicher.ts liest beide neuen Felder (nur der Wert 'boden' bzw. 'notweiche', sonst fehlt das Feld).
9. Darstellung: neue Detailformen (Torus-Bogen, stehende Pumpe, Grundrahmen, Abscheider), blaue Klappen und Schmutzfänger, schwarze Hebel. Farbschema „Stahl“ ist Vorgabe und blendet die Dämmung aus; die Wahl wird im Browser gemerkt (localStorage).
10. Oberfläche: Auswahl „Bauart der Weiche“ und „Aufstellung“.

Abgleich mit Simons Auftrag („pumpen usw. … ausschauen wie in der pdf“): Pumpen stehend auf Grundrahmen ✅, Bögen ✅, Klappen blau mit Hebel ✅, Schmutzfänger ✅, Abscheider ✅, Notweiche ✅. Einen schriftlichen Bauplan habe ich nicht bekommen, deshalb ⚠️ beim Abgleich.

## Stärken
- Saubere Bogen-Mathematik: Der Torus liegt genau an den Schenkelenden. Die Radien werden bei kurzen Schenkeln gekürzt und sind getestet.
- Alte Stände laden unverändert (Feld fehlt → Stutzen bzw. Behälter). Das ist getestet.
- Die Absperrungen stimmen zwischen 3D und Stückliste: 2 + 2 + 2 je Strang. Nachgezählt.
- Keine bestehende Testdatei geändert; alle Tests grün.

## Befunde

### Wichtig

**W1 – Hebel der Rücklauf-Klappen ragen bei Wandkonsole in die Wand** (Sicherheit 90, nachgestellt)
- Zeile: aufbau.ts:474 `const sz = achse === 'y' && mitte[2] < 0 ? -1 : 1;` → Am Rücklauf-Stutzen (z > 0) zeigt der Hebel nach +z. Genau dort steht bei Wandkonsole die Wand: `zWand = zRL + quer/2 + KONSOLE_WANDABSTAND_mm` (aufbau.ts, Gestell-Abschnitt, Kommentar „Wand hinter dem Rücklauf“).
- Auslöser: Vorlage „heizhaus-400“, Befestigung „Wandkonsole“. Die Wand liegt bei z = 475 mm, die Hebel reichen bis z = 520 mm: 8 von 20 Hebeln stecken 45 mm in der Wand, bei größeren DN mehr (Hebellänge 1,2 × Flansch).
- Folge: Das 3D-Bild zeigt Hebel in der Wand. Die Kollisionsprüfung gegen das Gebäude (plan/kollision.ts, nutzt `huelle`) meldet Treffer. Vorher zeigte der Hebel entlang −x und war frei. Dieselbe Fehlerart (Gefäß in der Wand) wurde früher schon behoben (Kommentar „Gefäß so weit von der Wand, dass es frei steht“).
- Geprüft: andere Aufrufer von `absperrung` (Bodengruppe, waagerechte Leitungen) zeigen ebenfalls nach +z; an der Wand liegen nur die Rücklauf-Stutzen.
- Fix: Bei `befestigung === 'wandkonsole'` den Rücklauf-Hebel seitlich (±x) oder nach −z stellen, oder seine Länge auf den freien Abstand begrenzen. Test: Bei Wandkonsole liegt kein Körper hinter `zWand`.

**W2 – Bodengruppe links + Behälter-Weiche + Druckhaltung an Wandkonsole: Weiche und Gefäß stecken ineinander** (Sicherheit 92, nachgestellt)
- Zeilen: aufbau.ts:291 `const rechts = gruppenSeite === -1;` schiebt die Weiche nach rechts. aufbau.ts:312 `const links = wand && gruppenSeite === 1;` lässt das Gefäß bei Gruppe links ebenfalls rechts.
- Auslöser: Gruppe am ersten Abgang, hydraulische Weiche (Behälter) an, Druckhaltung an, Befestigung Wandkonsole. Ergebnis: Weiche bei x = 2645 mm, Gefäß bei x = 2670 mm, also 4 Überschneidungen (Weiche × Gefäß, Weichen-Rücklauf × Gefäßleitung und Bogen, Weichen-Stütze × Gefäß). Derselbe Fall ohne Bodengruppe: 0 Überschneidungen. Die Änderung hat den Fehler also neu eingebaut.
- Fix: Steht die Weiche rechts, das Gefäß weiter nach außen setzen oder auf die freie Seite. Test für diese Kombination.

**W3 – Stückliste passt nicht zum 3D-Bild der Bodengruppe** (Sicherheit 88, nachgestellt)
- Abscheider: 3D zeigt bei `zubehoer.entluefter` einen großen Luft-/Schlammabscheider in Rohr-DN (aufbau.ts:558). In der Stückliste stehen weiter „Schnellentlüfter mit Absperrung DN 15“ und kein Abscheider.
- Manometer: 3D setzt bei der Gruppe 2 Manometer (aufbau.ts:548), die Stückliste zählt je Abgang 1 (stueckliste.ts, `manometer … 1`).
- Leitungen und Bögen der Gruppe (mehrere Meter DN-Rohr, mindestens 5 Bögen) fehlen ganz. Als Rohr steht nur die alte Stutzenlänge (2 × Stutzenhöhe) drin, obwohl der Vorlauf-Stutzen jetzt kurz ist.
- Folge: Wer nach der Stückliste bestellt, bekommt zu wenig Teile. Simon hat ausdrücklich „Stückliste stimmig zu 3D“ verlangt.
- Fix: Bei der Bodengruppe den Abscheider statt des Entlüfters aufführen, Manometer 2, dazu Rohrlänge und Bogenanzahl aus den Körpern der Gruppe. Test, der 3D-Teile und Stücklistenmengen gegeneinander zählt.

**W4 – Exporte und 2D-Ansichten zeichnen jeden Bogen als vollen Klotz** (Sicherheit 85, nachgestellt für STEP im Browser, gelesen für die übrigen)
- Ein Bogen ist ein `quader` mit `groesse = R + 2·rho`. Er wird so verwendet: Browser-STEP step-export.ts:24 (6 Flächen, Quader 222 × 222 × 89 mm bei DN 80), Server-STEP und -IFC (server/app/cad.py, `BRepPrimAPI_MakeBox`, Pydantic ignoriert das Feld `bogen`), IFC im Browser ifc-export.ts:95, 2D-Ansichten bzw. Werkstattzeichnung ansichten2d.ts:45 (Rechteck).
- Betrifft jede Bodengruppe (6 Bögen) und seit diesem Diff auch jede Druckhaltung ohne Bodengruppe, also bisher fehlerfreie Exporte.
- Folge: In CAD und Zeichnung sitzen an jeder Ecke Klötze statt Rohrbögen.
- Fix: In den Exportern `form === 'bogen'` erkennen und den Bogen als zwei kurze Zylinder oder einige Torus-Segmente ausgeben, in 2D als Bogen bzw. Linienzug. Für Kollision und Ausdehnung bleibt die Hülle. Test: STEP-Export eines Bogens hat keine Box-Flächen.

**W5 – Stille Rückfälle ohne Hinweis** (Sicherheit 85, nachgestellt)
- „Aufstellung: am Boden“ lässt sich bei jedem Abgang wählen (Eigenschaften.tsx:166). Bei mittleren Abgängen, bei Seite „unten“ oder beim zweiten Rand-Abgang passiert nichts (aufbau.ts:110), und pruefung.ts meldet nichts. Die Oberfläche zeigt „am Boden“, das 3D-Bild zeigt den Stutzen.
- Notweiche: Bei `zB − zA ≤ 70 mm` (aufbau.ts:281) wird nichts gezeichnet, die Stückliste führt die Notweiche trotzdem. Nachgestellt mit Achsabstand 150 oder 250 mm und Abgängen DN 150: 0 Teile in 3D, Stücklistenposition vorhanden.
- Fix: Hinweis in pruefung.ts für beide Fälle, oder die Wahl nur anbieten, wo sie wirkt.

### Klein
1. Doppelpumpe DN 200: Der Hebel der Strang-2-Klappe (Mitte z = −466, reicht bis −262) ragt in die Strang-1-Klappe (z −370 … −30). Nachgestellt. Fix: Hebel des hinteren Strangs nach −z drehen.
2. Mischer an der Bodengruppe ab DN 100: Das Mischerventil (y bis 1461) reicht in den Anfang des Bogens (ab ca. 1450 bei DN 100, ab ca. 1369 bei DN 150). Fix: Abstand 260 mm durch Bogenradius + Mischer/2 + Luft ersetzen.
3. Testqualität: Der Hüllen-Test erlaubt 35 % Toleranz. Grundrahmen und Pumpenstrang-Klappen werden nur per Regex geprüft, nicht nach Menge. Kein Test prüft Überschneidungen (W1, W2 und Klein 1 wären aufgefallen). Ein Test „keine Überschneidung fremder Bauteile“ für die Rand-Kombinationen würde W1/W2 finden.
4. Ansicht3D.tsx:18: `localStorage.getItem` ohne try, `setItem` dagegen mit try. Ist der Speicher gesperrt, kann `getItem` eine Ausnahme werfen (Sicherheit 70, nicht nachgestellt).
5. Kommentar `PUMPENGRUPPE.abstand_mm` („Abstand vom Sammleranfang bis zur ersten Pumpe“, masse.ts) wird nirgends genutzt: toter Wert. Kommentar modell.ts „nur beim ersten Abgang“ stimmt nicht mehr (auch der letzte geht).

### Unsichere Beobachtungen
- „Stahl“ ist jetzt Vorgabe und blendet eine eingeschaltete Dämmung im 3D aus (Hinweis steht in der Legende). Ob Simon das so will, kann ich nicht beurteilen (60).

## Pflichtfragen
1. Plan-Treue: Kernwunsch erfüllt. Stückliste nicht stimmig (W3). Kein schriftlicher Bauplan vorhanden (⚠️).
2. Schranke `--rolle entwickler`: ERGEBNIS OK, 1262 Tests, Build grün, 1 Sicherheitswarnung (siehe 8). Sie hat eine Zeile in docs/TESTNACHWEIS.md ergänzt; diese Datei war schon vorher geändert.
3. Testdaten-Sonderfälle: keine gefunden (gelesen).
4. Verschluckte Fehler: W5 (stille Rückfälle). Das catch in Ansicht3D.tsx ist harmlos: nur das Farbschema wird nicht gemerkt, Daten gehen nicht verloren.
5. Duplikate: keine. Absperrung und Schmutzfänger sind sauber in Hilfsfunktionen zusammengefasst.
6. Korrektheit und Randfälle: W1, W2, Klein 1 und 2. Ein einziger Abgang geht (Index 0). Abgang „unten“ fällt still zurück (W5). Absperrung „keine“: keine Teile, Stückliste stimmig. Kugelhahn und sehr kurzer Stutzen (300 mm): obere und untere Absperrung überlappen, aber pruefung.ts warnt dann ohnehin („Einbauten brauchen …“).
7. Testqualität: Klein 3.
8. Sicherheit: Schranke ohne Fehler. Einzige Warnung: das leere catch beim Merken des Farbschemas. Angriffsweg: keiner, nur eine Bedienvorliebe, keine Daten. Keine neue Datenoperation auf dem Server.
9. Neue Abhängigkeiten: keine.
10. Struktur: Maße zentral in masse.ts mit Einheit, Logik in kern/, Darstellung in ansicht3d/, wie in der Architektur. aufbau.ts wächst auf über 560 Zeilen; die Bodengruppe könnte eine eigene Datei bekommen (Geschmack).
11. Projektregeln (CLAUDE.md „Maße mit Einheit im Namen … zentral in einer Datei“): Nicht eingehalten bei fest eingetragenen Werten in `bodenGruppe` (250, 150, 60, 100, 260, 220 mm). Das ist ein Grenzfall der Regel und kein eigener Befund.
12. Datenmodell: Optionale Felder, alte Stände laden, gespeicherte Werte werden auf erlaubte eingeschränkt. Kommentare: Klein 5. Verlauf: Die Wandfreiheit wurde früher schon behoben (W1 baut die Fehlerart wieder ein).
13. Selbstprüfung des Entwicklers: nicht vorgelegt, nicht geprüft.
14. Bestehende Tests geändert: nein (Schranke OK).

## Ausgeführte Befehle
- `bash …/dev-team/scripts/pruefe-tests.sh --basis origin/main --rolle entwickler` → OK, 1262 Tests, Build grün.
- `cd verteiler && npx vitest run` → 14 Dateien, 147 Tests grün. `npx tsc --noEmit` → Exit 0.
- Eigene Nachstell-Skripte (esbuild-Bündel im Scratchpad, rufen `berechneAufbau`, `berechneStueckliste` und `flaechen` auf) → Werte wie oben bei W1–W5 und Klein 1–2.
- `fehlerprobe.py` → nicht nutzbar (ERR_MODULE_NOT_FOUND, die Kopie hat kein node_modules). Testlücken deshalb nur gelesen.

**Urteil:** 🔴 Nachbesserung nötig

## Behebung (Projektleiter, 17.12.2026)

| Befund | Behebung | Test (tests/darstellung-plaene.test.ts) |
|---|---|---|
| W1 Hebel in der Wand | Bei Wandkonsole zeigen die Rücklauf-Hebel wie früher kurz zur Seite | „Wandkonsole: kein Hebel ragt in die Wand …“ |
| W2 Weiche und Gefäß ineinander | Belegung neben dem Sammlerende wird gemerkt; das Gefäß steht außerhalb von Weiche bzw. Notweiche-Bügel, die Leitung setzt dort an | „Weiche und Ausdehnungsgefäß auf derselben Seite …“ |
| W3 Stückliste ≠ 3D | Abscheider DN des Abgangs statt Schnellentlüfter, zwei Manometer, Rohr (Richtwert) und Rohrbögen der Gruppe | „Stückliste passt zum 3D-Bild …“ |
| W4 Bögen als Klötze | `exportKoerper()` gibt Bögen als zwei Rohrstücke aus; genutzt in STEP, IFC und 2D (Server-Export wird vom Browser nicht mit Körpern aufgerufen) | „Exporte und 2D-Zeichnung geben Bögen als Rohrstücke aus …“ |
| W5 Stille Rückfälle | Hinweis in der Prüfung bei „am Boden“ ohne Wirkung; Notweiche bei engen Sammlern als Bügel neben dem Sammlerende | „Aufstellung „am Boden“ ohne Wirkung …“, „enge Sammler: Notweiche …“ |
| Klein: Hebel DN 200 | Strangabstand wächst mit Flansch und Hebel | „Doppelpumpe DN 200 …“ |
| Klein: Mischer im Bogen | Abstand über dem Mischer + Bogenradius + halber Rohr-Ø | „Mischer an der Bodengruppe …“ (DN 65–150) |
| Klein: Tests schwach | Hüll-Toleranz der neuen Formen 12 %, Mengen über Summen, Überschneidungsprüfungen | – |
| Klein: localStorage, masse.ts, Kommentar | Lesen abgesichert, ungenutzter Wert entfernt, Kommentar berichtigt | – |
