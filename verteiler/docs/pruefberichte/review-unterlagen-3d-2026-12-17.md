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
