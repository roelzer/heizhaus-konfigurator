# Erledigte Befunde (Urteil 🔴)

| Bericht | Befund | Commit mit Test |
|---|---|---|
| verteiler/docs/pruefberichte/review-gesamt-2026-12-16.md | 1 LAS Float32-Genauigkeit, 2 Kalibrierung beim Planwechsel, 3 CSV-Import löscht Preise, 4 Autospeichern 409/Status, 5 lokaler Speicher verliert Projekte, 6 Zahleneingabe, 7 Datenblatt-Umbruch, 8 Dämmung doppelt, 9 IFC-Umlaute | siehe Commit „Verteiler: Befunde aus dem Gesamt-Review behoben“ (Tests: plan.test.ts LAS/Zahlen, bauteile.test.ts Import, ablage.test.ts, kern.test.ts Dämmung, export.test.ts Datenblatt) |
| verteiler/docs/pruefberichte/review-unterlagen-3d-2026-12-17.md | Reviewer 1–7, Sicherheit 1–5 (PR #6) | Commit „Verteiler: Befunde aus Review und Sicherheitsprüfung behoben“ (Tests: erkennung.test.ts, textauslesen.test.ts, unterlagen-sicherheit.test.ts) |
| verteiler/docs/pruefberichte/review-unterlagen-3d-2026-12-17.md (Abschnitt PR #8) | Reviewer 1–6 (PR #8) | Commit „Verteiler: Befunde der Prüfung zur Plan-Erkennung behoben“ (Tests: unterlagen-plaene.test.ts) |
| verteiler/docs/pruefberichte/review-unterlagen-3d-2026-12-17.md (Abschnitt PR #10) | Reviewer 1–4 (PR #10), 5 bewusst gelassen | Commit „Verteiler: Befunde der Prüfung zu PR 10 behoben“ (Tests: plaene-beschriftung.test.ts, druckhaltung-plan.test.ts) |
| verteiler/docs/pruefberichte/review-3d-werkstattplan-2026-12-17.md | Reviewer W1–W5 und Kleinbefunde (PR #11) | Commit „Verteiler: Befunde der Prüfung zu PR 11 behoben“ (Tests: darstellung-plaene.test.ts) |
| verteiler/docs/pruefberichte/review-heizhaus-plan-2026-12-17.md | Reviewer 1–6 und Sicherheit S-001 (PR #12) | Commit „Verteiler: Befunde der Prüfung zu PR 12 behoben“ (Tests: heizhaus-plan.test.ts) |
| docs/pruefberichte/review-flachdach-pv-2026-12-21.md | Reviewer 1 und 4 (PR #16); 2 wartet auf Simon, 3 Architekt | Commit „Befunde Review PR 16: Tests PV-Modell, PV-Auswahl, Texte“ (Tests: pv-modell.test.js, pv-texte.test.js, pv-auswahl.test.js) |
| ohne Berichtsdatei (Prüflauf Verteiler-Auslegung, 2026-12-26) | Reviewer 1–4, Puffer-Hinweis, negative Dateiwerte | Commit „Verteiler: Zahlenfelder und Hinweise nach Review korrigiert“ (Tests: felder-tippen.test.tsx, auslegung.test.ts) |
