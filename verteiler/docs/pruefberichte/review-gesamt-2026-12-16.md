# Review gesamt Verteiler-Konfigurator (2026-12-16)
Urteil: ROT. Basis 1c2bd5c..HEAD (63e8d39), nur verteiler/ ohne server/.

Geprueft: vitest 60/60 gruen (selbst ausgefuehrt), tsc --noEmit gruen. pruefe-tests.sh: NICHT OK, aber nur weil sie im Heizhaus-Wurzelordner laeuft (dessen dev-team.json, vitest dort nicht installiert) - nicht aussagekraeftig fuer verteiler.
Eigene Probe: scratchpad/p/probe.test.ts (LAS mit UTM-Offset, CSV 1.000 / 1.250,5 / 0,05 / 1,250, liesZahl).

## Wichtig
1. plan/las.ts:42-47 + plan/laden.ts:196 - Float32 vor Verschiebung. Punkte werden mit Landeskoordinaten (z. B. 500000 / 5400000) in Float32Array gespeichert, erst danach translate(-min). Probe: x=1.234 m relativ wird 1.21875 (1,6 cm Fehler bei Rechtswert 500000); bei Hochwert ~5,4 Mio. Rasterung 0,5 m. Massstab/Kollision gegen Punktwolke falsch. Fix: min vorab (double) abziehen, dann in Float32 schreiben.
2. oberflaeche/Kundenplan.tsx:70-100 - `plaene` wird nach dem Speichern der Kalibrierung nie aktualisiert (aendere() aktualisiert nur den Speicher). Wechsel Plan A -> B -> A (oder Upload/Loeschen eines Plans, das `plaene` aendert) laedt A mit alter Kalibrierung/Platzierung/Durchbruechen, setzt bereit=true, und der Speicher-Effekt (Z. ~131) ueberschreibt nach 800 ms den gespeicherten Stand. Datenverlust (nur gelesen, Sicherheit 85). Fix: nach aendere() den Eintrag in `plaene` nachfuehren.
3. daten/bibliothek.ts:98-103 (importiere lokal) - `{...l[i], ...z}`: leere/fehlende Spalten ergeben null/''. CSV nur mit schluessel;bezeichnung;artikelnr setzt alle Preise, Hersteller auf leer, aktiv=true. Preise still weg. Fix: nur Spalten uebernehmen, die in der Datei stehen und nicht leer sind; Hinweis "n Preise ueberschrieben".
4. oberflaeche/Editor.tsx:77-96 - Autospeichern mit veraltetem `p`. Aenderung waehrend laufendem Speichern: Timer nutzt Projekt mit alter `version` -> Server 409 "Gleichzeitig geaendert" beim Einzelnutzer; ausserdem setzt das erste Speichern danach 'gespeichert' obwohl neue Aenderung offen (beforeunload warnt nicht). Fix: Speichern seriell (Warteschlange), Version aus Antwort, Status nur setzen wenn v === gespeicherte v.
5. daten/ablage.ts:26-41, 72-80 - liesLokal ueberspringt nicht lesbare Projekte (z. B. version != 1) bzw. liefert bei kaputtem JSON leer; das naechste schreibeLokal schreibt den ganzen Speicher ohne diese Eintraege zurueck = endgueltig geloescht, ohne Meldung. Zwei Tabs ueberschreiben sich ebenfalls (Lesen-Aendern-Schreiben des ganzen Blobs). Fix: Rohdaten unveraendert mitfuehren / bei Lesefehler nicht schreiben und melden. Quota-Fehler beim localStorage kommt als englische Browser-Meldung.

## Klein
6. plan/kalibrierung.ts:20-23 - "6.058" (Container in m mit Punkt) wird 6058 m, "1.2.3" -> 1,2; Meldung zeigt es, aber keine Plausibilitaetswarnung (> 500 m).
7. export/pdf-export.ts:~170 (Datenblatt) - Abgangstabelle ohne Seitenumbruch: ab ca. 33 Abgaengen (max 40) laeuft Text ueber den Seitenrand und fehlt im PDF.
8. kern/pruefung.ts:16 - `oben = auf.max[1] + daemm`: Daemmkoerper schon in max enthalten bzw. Stutzenende ungedaemmt; kann falschen Fehler "hoeher als Raum" bis 200 mm zu frueh melden (Sicherheit 60).
9. export/ifc-export.ts:56-60 - 'Grundstück', 'Gebäude' roh mit Umlaut statt ifcText(); IFC-Datei ist ASCII-Format.
10. Tests: keine UI-Tests (Autospeichern, Kundenplan-Wechsel), kein LAS-Test mit grossem Offset, kein Import-Test ueber bestehende Preise.

## Gut
Rechenkern (Volumenstrom, Geschwindigkeit, Stueckliste, Konsolen-Laenge) stimmt bei Nachrechnung; deutsche Zahlen 1.000 / 1.250,5 / 0,05 korrekt in CSV und Kalibrierung (Probe); Exporte DXF/IFC/STEP werden von web-ifc/OpenCascade zurueckgelesen; CSV-Formelschutz; liesVerteiler klemmt Werte.
