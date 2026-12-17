# Prüfbericht Reviewer – Heizhaus aus PDF-Plan erkennen und in 3D aufbauen (Modus paket)

Stand: `af8b7e9..879df2d` (Zweig `claude/project-thread-yb661v`), nur `verteiler/`. Datum 2026-12-17.
Kein Bauplan und kein Entwicklerbericht übergeben: Plan-Treue gegen Simons Auftrag geprüft, Selbstprüfung des Entwicklers „nicht geprüft“.

🔴 **Plan-Treue ✅ im Umfang, ❌ in der Verlässlichkeit.** PDF wählen → „Heizhaus erkennen“ → Wände, Räume, Tore/Türen, Kessel, Puffer, Fräse, Kamin, Raumhöhe → 3D-Heizhaus → Verteiler an eine freie Wand. Das ist gebaut. Es gibt aber Stellen, die still falsche Werte erzeugen oder Daten eines anderen Plans überschreiben.

Hinweis zum Arbeitsordner: Während der Prüfung lag im Arbeitsordner eine nicht committete Änderung an `heizhausErkennung.ts` und `tests/heizhaus-plan.test.ts` (Behebung S-001 aus dem Sicherheitsbericht). Sie ist **nicht** Teil dieser Prüfung. Alle Nachstellungen der Befunde liefen gegen eine Kopie von `HEAD` (`git archive HEAD`).

## Was der Diff tut (aus dem Code zurückübersetzt)
1. `plan/planVektor.ts`: liest Linien (auch Bézier als Sehnen) und Texte einer PDF-Seite über die pdf.js-Operatorliste. Begrenzung: 3 Mio. Punkte. Dazu kommen der Schalter „Texterkennung nötig?“ und die Rückrechnung von OCR-Wörtern aus einem gedrehten Seitenbild.
2. `kern/heizhausErkennung.ts`: findet die Leserichtung, den Maßstab aus Maßzahl und Maßlinie (sonst aus „M 1:50“), Wände als parallele Linienpaare (bevorzugt schraffiert), Öffnungen als Lücken, Räume über eine Rasterfüllung (50 mm), die Raumhöhe aus dem Text, Kreise (Fräse/Puffer/Kamin), Kessel und Schaltschrank aus der Beschriftung und dem umgebenden Rechteck. Gibt es keinen Grundriss, wird aus einer Ansicht mit Maßkette ein Rechteckraum gebaut.
3. `kern/heizhaus.ts`: Datenmodell `Heizhaus` (mm, Grundriss y oben) und abwehrendes Einlesen `liesHeizhaus` mit Obergrenzen.
4. `kern/heizhausPlatz.ts`: stellt den Verteiler an das längste freie Wandstück des Verteiler-Raums, mit der Rückseite zur Wand.
5. `ansicht3d/heizhaus3d.ts`: baut Bodenplatte, Wände mit Öffnungen und Sturz und die Einbauten. Wände, die zur Kamera zeigen, werden durchsichtig.
6. `plan/heizhausAusPdf.ts`: prüft höchstens 6 Seiten. Wird nichts gefunden, liest die Texterkennung auf höchstens 2 Seiten in zwei Drehlagen.
7. `Kundenplan.tsx` + `HeizhausBereich.tsx`: Knopf, Korrektur-Felder, Neusetzen der Kalibrierung (Maßstab, Drehung = −Lesewinkel, PDF-Seite), sofortiges Speichern, Verteiler aufstellen, Raumhöhe und Wandlänge in den Verteiler übernehmen.
8. `laden.ts`/`planablage.ts`: wählbare PDF-Seite, `Platzierung.heizhaus`. `texterkennung.ts`: `woerterAusBild`.

## Stärken
- Klare Trennung: Erkennung und Aufstellung rein rechnerisch in `kern/`, Darstellung in `ansicht3d/`, Browser-Teil in `plan/`.
- `liesHeizhaus` prüft jeden gespeicherten Wert und begrenzt ihn.
- Die Koordinatenkette Grundriss → 3D → Szene (`heizhausInnen`, `heizhausZuSzene`, `stelleVerteilerAuf`) ist nachgerechnet stimmig. Der Verteiler steht mit der Rückseite 100 mm vor der Wand (nachgestellt: Rückseite bei x = 4397, Wand innen bei 4497).
- Viele Annahmen erscheinen als Hinweis („Höhe … angenommen“).
- Testpläne sind erfunden. Im Diff stehen keine Kundennamen, Orte oder echten Pläne (Grep über alle hinzugefügten Wörter).

## Befunde

### Kritisch
**K1 – Erkennung schreibt in den falschen Plan / überschreibt Änderungen** (Sicherheit 80, nur gelesen)
- Stelle: `src/oberflaeche/Kundenplan.tsx:319–345`, `heizhausErkennen`. Nach `await heizhausAusPdf(...)` (Zeile 325, mit Texterkennung oft 30 s und mehr) folgen `const neuPlz = aufstellen(h, neuKal, plz);` (335), `setKal(neuKal);` (339) und `setPlz(neuPlz);` (340). Die Werte `plz` und `kal` stammen vom Klickzeitpunkt.
- Auslöser: Erkennung auf Plan A starten und während der Erkennung im Auswahlfeld (Zeile 368, `<Select … onChange={setAktivId}>`, nicht gesperrt) zu Plan B wechseln.
- Ablauf: Plan B ist geladen (`bereit.current = true`). Dann setzen `setKal`/`setPlz` die Kalibrierung und Platzierung von A in den Zustand. Der Speicher-Effekt (Zeile 219–225) schreibt sie nach 800 ms in Plan B. Kalibrierung, Durchbrüche und Verteiler-Lage von B sind damit verloren. Auch ohne Planwechsel gehen Änderungen verloren, die während der Erkennung an A gemacht wurden (Verteiler verschoben, Durchbruch gesetzt), weil `neuPlz` auf dem alten `plz` aufbaut.
- Geprüft: Es gibt keinen Abbruch-Schutz wie `ab` im Lade-Effekt. Das Auswahlfeld ist während `erkennt` nicht gesperrt.
- Fix: Nach dem `await` abbrechen, wenn `aktivId` (per Ref) ≠ `eintrag.id`. `setPlz((alt) => aufstellen(h, neuKal, alt))` als Updater-Funktion nutzen. Planwechsel und Hochladen sperren, solange `erkennt` gesetzt ist.

### Wichtig
**W1 – Eine Beschriftung überschreibt jede Öffnung im Umkreis von 4,5 m, ohne Prüfung** (Sicherheit 95, nachgestellt)
- Stelle: `src/kern/heizhausErkennung.ts` (HEAD) `oeffnungenAusText`, `let best … bestAbst = 4500` und `if (best) { o.art = best.art; o.breite_mm = best.b; o.hoehe_mm = best.h; o.beschriftet = true; }`.
- Auslöser (Testgrundriss mit zusätzlichem Text neben der Innentür):
  - `Tür 1010x2135` → **das Tor 3000 × 3000 wird zu „Tür 1010 × 2135, aus der Beschriftung“**, die Innentür ebenfalls.
  - `Tür 101x213` (Rohbaumaß in cm, auf deutschen Plänen üblich) → beide Öffnungen werden 101 × 213 **mm** groß, als „beschriftet“ markiert.
- Ablauf: Die Schleife sucht je Öffnung den nächsten Text mit Tür/Durchbruch. Art, Breite (gegen die gemessene Lücke) und Einheit werden nicht abgeglichen. Ein Text kann mehreren Öffnungen zugeordnet werden. Für das Tor prüft `torAusText` dagegen ±400 mm. Hier fehlt diese Prüfung.
- Folgen: Der Hinweis meldet einen falschen Wert als „aus der Beschriftung“. Im 3D hängt der Sturz auf 2,135 m bzw. 0,213 m über einem 3-m-Tor, und die Aufstellung rechnet mit einer kleineren Sperrzone. Eine Torhöhe ist für die Einbringung des Verteilers entscheidend.
- Fix: Einen Text nur der nächsten passenden Öffnung zuordnen. Übernehmen nur, wenn die Art passt (Tür ≠ Tor) und |Textbreite − gemessene Lücke| ≤ 15 % ist. Sonst ein Hinweis „Beschriftung … passt nicht zur gezeichneten Öffnung“. Zahlen unter 300 nie als mm übernehmen. Dazu Tests für genau diese zwei Eingaben.

**W2 – Gedrehte PDF-Seiten (/Rotate) und verschobene Seitenboxen: Heizhaus liegt nicht auf dem Planbild** (Sicherheit 85, Ursache nachgestellt)
- Stelle: `src/plan/planVektor.ts:32` `let ctm: M = [1, 0, 0, 1, 0, 0];`. Linien und Texte bleiben im PDF-Nutzerraum, aber `breite/hoehe` (Zeile 91) kommen aus dem Viewport. Planbild (`laden.ts`), OCR-Bild und `woerterAufSeite` arbeiten ebenfalls im Viewport.
- Nachgestellt mit pdf.js 6.5 in Node und selbst gebauter PDF mit `/Rotate 90`: Die Linie (100,100)–(300,100) kommt so aus `vektorenAusSeite`, die Seite meldet aber 595 × 842. Im angezeigten Bild liegt der Punkt bei (100, 742) und die Linie steht senkrecht. Mit MediaBox-Ursprung (1000, 2000) liegt der Nutzerpunkt (100,100) im Bild bei (−900, −1900).
- Folgen: Das 3D-Heizhaus und der Verteiler liegen um 90° gedreht bzw. verschoben neben dem Planbild. Durchbrüche, die auf dem Bild gesetzt werden, passen nicht zum Heizhaus. OCR-Maßzahlen landen bei solchen Seiten an falschen Stellen, die Texterkennung hilft dort also nicht. Der Test „um 90° gedreht“ dreht nur die Vektoren selbst und deckt das nicht ab. `vektorenAusSeite` hat keinen Test.
- Fix: `ctm` mit `viewport.transform` (Maßstab 1) beginnen und Texte mit `pdfjs.Util.transform(vp.transform, item.transform)` umrechnen. Danach y = `vp.height − y`. Dazu ein Test mit kleiner PDF (`/Rotate 90` und CropBox-Versatz) über pdf.js legacy.

**W3 – Angenommene Raumhöhe überschreibt die Raumhöhe des Verteilers** (Sicherheit 85, nur gelesen)
- Stelle: `Kundenplan.tsx:316` `if (!nurLesen) setze((w) => ae.aendereRaum(w, { hoehe_mm: h.hoehe_mm, … }))`. Steht nichts im Plan, ist `h.hoehe_mm` der Ersatzwert 3500 (`ERKENNUNG.raum_hoehe_mm`). In der Ansicht-Erkennung ist es „das größte senkrechte Maß“.
- Ablauf: Simon hat 2,80 m eingetragen. Der Plan hat keine Raumhöhe. „Heizhaus erkennen“ setzt 3,50 m. Danach rechnet `pruefung.ts:19–20` („Verteiler ist … höher als der Raum“) mit 3,50 m, und die Warnung bleibt aus.
- Datenmodell: `Heizhaus` merkt sich nicht, ob die Höhe gemessen oder angenommen ist. Das steht nur im Hinweistext.
- Fix: Feld `hoehe_quelle: 'plan' | 'annahme'`. Bei einer Annahme die Raumhöhe des Verteilers nicht überschreiben, sondern umgekehrt dessen Wert ins Heizhaus übernehmen.

**W4 – Abgeschnittener Plan wird ohne Hinweis erkannt** (Sicherheit 80, nur gelesen)
- Stelle: `planVektor.ts:43` setzt `abgeschnitten = true` und bricht ab. Kein Aufrufer wertet das aus (Grep: nur Zeilen 28/43/91).
- Folge: Bei sehr großen Plänen wird auf einem Teil der Linien erkannt. Fehlende Wände führen zu zusammengelegten oder falschen Räumen, ohne Meldung. Das widerspricht „lieber unklar als falsch“.
- Fix: in `heizhausAusPdf` als Meldung bzw. Hinweis weitergeben oder die Seite als „zu groß“ ablehnen.

**W5 – Rechenzeit-Bombe (= S-001 im Sicherheitsbericht), bestätigt** (Sicherheit 95, nachgestellt)
- Die Eingabe aus dem Abnahmetest S-001 (80.000 kurze Achsen-Linien, 20.000 Texte) braucht an `HEAD` **218 s**. Die Erkennung läuft im Hauptthread, der Tab friert ein. Zusätzlich liefert sie aus Zufallslinien ein Heizhaus.
- Die Behebung liegt nicht committet im Arbeitsordner und wurde hier nicht geprüft. Sie braucht eine eigene Nachprüfung.

### Klein
1. **Maße nicht zentral.** Regel `CLAUDE.md` (Repo-Wurzel): „Maße mit Einheit im Namen (z. B. `wandLaenge_m`), alle Maße zentral in einer Datei.“ Die fachlichen Annahmen (Türhöhe 2010, Torhöhe 3000, Raumhöhe 3500, Bedienraum 800, Wandabstand 100, Bodenplatte 0,2 m) stehen in `heizhausErkennung.ts`/`heizhausPlatz.ts`/`heizhaus3d.ts` statt in `kern/masse.ts` mit Quellenkennung „A = Annahme“. Dazu viele Zahlen direkt im Code (`600 / s`, `30 / s`, `1200`, `4500`, `250`).
2. **Testlücken.** Kein Test für `heizhausZuSzene`/`heizhausInnen` (Deckung von Heizhaus, Planbild und Verteiler) und keiner für `vektorenAusSeite`. In „verwirft Unsinn“ stehen alle Prüfungen in `if (l) { … }`, in „begrenzt sehr lange Listen“ gilt `l === null ||`. Beide bestehen auch, wenn `liesHeizhaus` alles verwirft. „meidet das Tor“ prüft nur `!== 'Wand unten'`.
3. **Durchbruch steht im 3D immer am Boden** (`heizhaus3d.ts:49` `const unten = 0;`), ohne Hinweis, dass die Lage angenommen ist.
4. **Mehr als 6 Seiten werden ohne Meldung übergangen** (`heizhausAusPdf.ts:25`). `dok.cleanup()` ohne `destroy()` lässt das Dokument im Worker liegen. Das gleiche Muster gab es schon vorher in `laden.ts`.
5. **Schranken-Warnung `texterkennung.ts` `.catch(() => undefined)`.** Schlägt das Zurücksetzen des Seitenmodus fehl, läuft die spätere Unterlagen-Texterkennung still im Modus „spärlich“. Die Folge ist harmlos (kein Angriffsweg, nur schlechtere OCR), eine Meldung fehlt trotzdem.

### Unsichere Beobachtungen
- (70) Die Erkennung setzt die Kalibrierung komplett neu. Durchbrüche (Weltkoordinaten) liegen danach nicht mehr auf dem Planbild. Das gilt vorbestehend auch für Neu-Kalibrieren.
- (60) Rückfall „Ansicht“: Jede Seite mit einer Maßkette „Wand | … | Wand“ ergibt einen Rechteckraum mit 4 m angenommener Tiefe. Wird so ein Fund gemacht, überspringt `heizhausAusPdf` die Texterkennung anderer Seiten.
- (50) Die Erkennung kappt Wände, Öffnungen und Hinweise nicht. `liesHeizhaus` kappt erst beim Neuladen (400 Wände), und der Server lässt 64 KB zu. Das Beispiel hat 1,5 KB, praktisch ist das also kaum relevant.
- (50) `umgebendesRechteck` nimmt das größte statt des kleinsten passenden Rechtecks. Liegt um einen Kessel ein weiteres geschlossenes Rechteck (≤ 6 m), wird der Kessel zu groß.

## Pflichtfragen
1. **Plan-Treue:** Gegen den Auftrag ist der Umfang erfüllt. Kein Bauplan da, Dateiliste deshalb ⚠️ nicht prüfbar. Nichts ist zu viel.
2. **Test-Schranke** `pruefe-tests.sh --basis af8b7e9 --rolle entwickler`: OK, 1262 bestanden, Build grün, Sicherheits-Schranke ohne Fehler (1 Warnung → Klein 5). Hinweis: Der Lauf erfasste den Arbeitsordner einschließlich der nicht committeten S-001-Änderung. Das Skript hat eine Zeile in `docs/TESTNACHWEIS.md` ergänzt.
3. **Testdaten-Sonderfälle:** keine gefunden.
4. **Verschluckte Fehler:** W4 (`abgeschnitten`), Klein 4 (Seitenlimit), Klein 5.
5. **Duplikate:** `ladePdf` und `heizhausAusPdf` binden pdf.js je gleich ein (3 Zeilen). Kein Befund.
6. **Korrektheit/Randfälle:** K1, W1, W2, W3, W5. Leerer Plan liefert eine Meldung (Test). Riesiger Plan: W5. Seite ohne Räume liefert „kein geschlossener Raum“.
7. **Testqualität:** Klein 2. Die Fehler aus W1/W2 deckt kein Test ab.
8. **Sicherheit:** Schranke ohne Fehler. Keine neuen serverseitigen Operationen (Ablage wie bisher, 64-KB-Grenze). Kein `innerHTML`/`eval`. Rechenzeit: W5.
9. **Abhängigkeiten:** keine neuen.
10. **Struktur:** passt zu `docs/ARCHITEKTUR.md` (kern/plan/ansicht3d). `heizhausErkennung.ts` hat 908 Zeilen, ist aber eine einzige Aufgabe. Grenzwertig, kein Befund.
11. **Projektregeln:** Klein 1.
12. **Datenmodell/Kommentare/Verlauf:** W3 (Herkunft der Höhe fehlt im Modell). Kommentare stimmen. Alle Dateien sind neu, kein Verlauf zu prüfen.
13. **Selbstprüfung des Entwicklers:** nicht geprüft, weil kein Bericht übergeben wurde.

## Abdeckung
| Datei | |
|---|---|
| heizhausErkennung.ts, heizhausPlatz.ts, planVektor.ts, heizhausAusPdf.ts, Kundenplan.tsx (Diff), heizhaus3d.ts | gründlich |
| heizhaus.ts, laden.ts, planablage.ts, texterkennung.ts, ansicht.ts, Tests | gelesen |
| HeizhausBereich.tsx | überflogen |

## Ausgeführte Befehle
- `cd verteiler && npx vitest run`: 15 Dateien, 178 Tests grün (Arbeitsordner).
- `npx tsc -b --noEmit`: Exit 0.
- `pruefe-tests.sh --basis af8b7e9 --rolle entwickler`: OK (siehe oben).
- Nachstellungen mit esbuild und Node gegen die `HEAD`-Kopie: W1 (Tor → Tür 1010×2135 bzw. 101×213), W5 (218 s), Ausrichtung des Verteilers (korrekt). Mit pdf.js: W2 (/Rotate 90, MediaBox-Versatz) und Rechteck/Bézier-Einlesen (korrekt).
- `fehlerprobe.py`: lief hier nicht (Modul-Auflösung, „UNGÜLTIG“). Ersatzweise wurde die gespiegelte Drehung von Hand nachgerechnet: Der bestehende Test hätte sie erkannt (Mitte außerhalb des Raums).

**Urteil:** 🔴 Nachbesserung nötig

## Behebung (Projektleiter, 2026-12-17)
Jeder Befund hat einen Test in `tests/heizhaus-plan.test.ts`; Gegenprobe: alle neuen Tests (außer dem für die ungedrehte Seite) schlagen am vorigen Stand 879df2d fehl.
1. **Ergebnis im falschen Plan:** Nach der Erkennung wird geprüft, ob noch derselbe Plan gewählt ist, sonst wird das Ergebnis mit Meldung verworfen. Grundlage sind der aktuelle Stand (Kalibrierung, Platzierung) statt der Werte vom Klick-Zeitpunkt. Die Planauswahl ist während der Erkennung gesperrt. (Oberfläche, kein Unit-Test; Browser-Lauf.)
2. **Beschriftung überschreibt Öffnungen:** `oeffnungenAusText` ordnet jede Beschriftung nur der nächsten passenden Öffnung zu; Tore werden nicht durch Tür-/Durchbruchsangaben ersetzt; das Textmaß darf nicht breiter als die Lücke sein; cm-Angaben (×10) erkannt. Tests „Tür 1010x2135 …“, „Angabe in cm …“.
3. **Gedrehte PDF-Seiten:** `vektorenAusSeite` rechnet Linien und Texte über `viewport.transform` in dieselbe Lage wie das Planbild und die Texterkennung (`/Rotate`, verschobene Seitenbox). Tests „gedrehte PDF-Seite“, „ungedrehte Seite bleibt unverändert“.
4. **Angenommene Raumhöhe:** Neues Feld `hoehe_angenommen`; dann bleibt die eingetragene Raumhöhe des Verteilers erhalten (Hinweis sagt das). Test „ohne Raumhöhe im Plan …“.
5. **Abgeschnittener Plan:** Hinweis „Plan sehr groß: nur ein Teil der Linien wurde gelesen – bitte genau prüfen.“; bei mehr als 6 Seiten Meldung „Nur die ersten 6 von N Seiten durchsucht.“
6. **Rechenzeit-Bombe (S-001):** Gitter-Textsuche und Obergrenzen, siehe `sicherheit-heizhaus-plan-2026-12-17.md`. Test „sehr dichter Plan …“ (unter 5 s, vorher 255 s).
- Klein: Annahme-Maße zentral in `src/kern/masse.ts` (`HEIZHAUS_ANNAHME`). Durchbrüche am Boden und die leere `catch`-Zeile beim Zurücksetzen der Texterkennung bleiben bewusst (Annahme mit Hinweis bzw. reines Aufräumen).
