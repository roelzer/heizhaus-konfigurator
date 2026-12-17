# Prüfung PR #6 – Vorschlag aus Unterlagen, 3D-Bauteile (17.12.2026)

## Reviewer (Urteil 🔴, alle Befunde behoben)
1. Leistung wurde nur teilweise gelesen („1.5 MW“ → 5000 kW, „1 400 kW“ → 400 kW, Bereiche „100-150 kW“ → 150 kW). Jetzt: linke Zahlgrenze, Bereiche und unlesbare Leistungen landen in „unklar“. Test: erkennung.test.ts „deutsche Zahlen …“.
2. Fehler beim Laden von Herstellermodellen wurden verschluckt. Jetzt Hinweis mit Teilnamen.
3. ZIP-Bomben-Schutz ohne Test. Test: textauslesen.test.ts „Schutz vor ZIP-Bomben“ (Angabe und gefälschte Größe).
4. Tests für „1.000 kW“ und „1.250,5 kW“ ergänzt.
5. PDF-Worker wird jetzt im finally freigegeben.
6. Hervorhebungs-Materialien und Bibliotheksmodelle werden freigegeben.
7. Abwahl in der Vorschau hängt jetzt am Abgang (Datei + Fundstelle), nicht an der Position.
- Beobachtung: gleiche Zeile zweimal in derselben Unterlage zählt jetzt als zwei Abgänge (Test).

## Sicherheitsprüfer (Urteil 🟡, behoben)
1. IFC-Regex quadratisch bei Dateien ohne Semikolon → satzweise Auswertung. Test: unterlagen-sicherheit.test.ts (50.000 Sätze < 2 s).
2. Lange Leerzeichen-Zeilen → Text auf 2 Mio. Zeichen, Zeilen auf 500 Zeichen gekürzt. Test.
3. DOCX-Tag-Regex → linear (`<[^<>]*>`). Test.
4. Gesamtgrenze 200 MB für Unterlagen, PDF-Text begrenzt.
5. GLTF mit fremden Adressen wird nicht geladen. Test.
6. Upload-Typen: Server prüft Planablage wie bisher (bestehende Prüfung, nicht geändert).
- Nicht geprüft: gitleaks/semgrep (nicht installiert).

## PR #7 Texterkennung (Reviewer 🟡, Sicherheit 🟡, behoben)
- Regel „Erzeuger und Verbraucher in einem Stück → unklar“ galt auch für getippten Text → nur noch für Texterkennung. Test erkennung.test.ts „getippter Text …“.
- ImageBitmap wird nach dem Verkleinern freigegeben.
- Bildbombe: Maße aus dem Dateikopf (PNG/JPEG/WEBP/GIF), über 100 Mio. Pixel wird nicht entpackt. Test textauslesen.test.ts.
- Versionen von tesseract.js und Sprachdaten exakt festgelegt.
- Offen (bewusst): Fortschrittsanzeige bei gleichzeitigen Aufrufen (Oberfläche ruft nacheinander auf); Installationsskript von tesseract.js (opencollective-postinstall, nur Hinweistext).

## PR #8 – Erkennung aus Verteiler-Zeichnungen und Aufstellplänen (Reviewer, Modus leicht)

Urteil 🔴, alle Befunde behoben (Tests in `tests/unterlagen-plaene.test.ts`, Block „Befunde aus der Prüfung“):
1. pdfZeilen verband ganze Stapel bündiger Zeilen → nur noch Paare, Listen bleiben getrennt, obere Zeile ohne Leistung.
2. `\bweiche\b` schaltete die hydraulische Weiche aus Sätzen → nur „Notweiche“, „hydraulische Weiche“ oder „Weiche“ allein.
3. „Eta“ (Wirkungsgrad) als Kesselhersteller → ETA nur in Großbuchstaben mit Leistung.
4. Dämmvorgabe aus fremden Sätzen → nur Dämm-Hinweis und Folgezeile, GEG-Prozent Pflicht.
5. GEG-Stufe bis 22 mm (20 mm) ergänzt.
6. „Asche“/„Kamin“ trafen Wäsche und Kaminkehrer → Wortgrenzen.

## PR #10 – Fünf Verteiler-Zeichnungen, Druckhaltung als Bauteil (Reviewer, Modus leicht)

Urteil 🔴, alle Befunde behoben (Tests in `tests/plaene-beschriftung.test.ts` „Befunde aus der Prüfung (PR 10)“ und `tests/druckhaltung-plan.test.ts`):
1. pdfZeilen verband Einträge mit eigener Bezeichnung („Kessel DN80“ über „Puffer DN100“) → nur reine Zusätze oder die fehlende Leistung werden angehängt.
2. Ausdehnungsgefäß ragte bei Wandkonsole in die Wand → dort neben dem Sammlerende, mit Abstand zur Wand.
3. „Öl“ wurde wegen `\b` nicht erkannt, „Wärmenetz Gas“ wurde Kessel → Unicode-Grenzen, Gas/Öl nicht bei Leitung, Anschluss, Zähler oder Netz.
4. Über 4000 Textstücke wurde nichts verbunden → Nachbarsuche über Raster, ohne Grenze.
5. „Res. Pumpe“ wird Reserve: bewusst so gelassen, „Res.“ steht in den Plänen für Reserve.
