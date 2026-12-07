# Entwurf Architektur Auftrag 3 (Zwischenstand, 2026-12-07)

Erster Architekt-Lauf brach wegen vollem Kontext ab, bevor er schrieb. Dies ist seine fertige Analyse – Grundlage für AE-41 ff. und docs/bauplaene-auftrag3.md. Projektleiter-Festlegungen am Ende.

1. **HSK-RA ausmustern statt löschen** (hält AE-39): Feld `ausgemustert: true` an ra*-Einträgen, neue Abfrage `angeboteneModelle()` in katalog.js, `modelle()` unverändert. v=1/v=2 mit ra* → Geräte entfallen, `status 'ok'` + Liste entfallener Geräte → Meldung M23 („HSK-RA-Kessel gibt es nicht mehr – entfernt.“). v=3 nimmt ra* nicht an. Endgültiger Rückbau später.
2. **„Heizkessel {kW} kW“** nur über Katalogfeld `bezeichnung`; Herstellertyp in neuem Feld `herstellerTyp: 'RHK-AK 150 P'`. `geraeteTitel` (src/export/schriftfeld.js:61) kürzt doppelte kW schon. ak1000: `leistung_kw` 910 → „Heizkessel 910 kW“.
3. **Datenmodell** (nur konfiguration.js baut Konfigurationen; neue Felder nur wenn vom Start abweichend):
   - `innenwaende?: {x1_dm,z1_dm,x2_dm,z2_dm}[]` – Mittellinie 10-cm-Raster, achsparallel, schräg/Länge 0 → RangeError; Dicke `wandDicke_m`, Höhe lichte Höhe; Invariante: innerhalb Innenfläche, kein Gerät überlappt; Innenwände untereinander ungeprüft; Gerät an Innenwand → `grund 'wand'`.
   - `oeffnungen?: {modell, wand: KantenId | 'innen-<n>', pos_dm}[]` – Außenwand muss stehen; Lage in [wandDicke, wandLaenge − wandDicke] bzw. [0, L]; keine Überlappung; Höhe > lichte Höhe nur Hinweis; Wand weg → Öffnungen entfallen mit Meldung.
   - `Geraet.rauchrohr?: { hoehe_dm?, kamin?: {lx_dm, lz_dm} }`; `normiereGeraet` reicht durch.
4. **Rauchrohr/Kamin** neues Modul `src/logik/rauchrohr.js`: Start lokal x = A/2, Höhe Katalogfeld `rauchrohrAchse_mm` (F9, geschätzt). Ziel: zugeordneter Multizyklon, sonst Kamin (Standard: in Kesselachse hinter Gebläsefläche). Führung erst längs, dann quer; Ende am Rand der Zielgrundfläche. Ziel bei lx ≤ A/2 → kein Rohr, Hinweis. Jede Richtungsänderung 90°-Bogen; `hoehe_dm` > Achse → +2 Bögen am Anfang, bei Zyklon +2 am Ende. Kamin senkrecht ab Oberkante Zyklon bzw. Boden; Mündung = gesamtHoehe_m + (kürzere Plattenseite/2)·tan 20° + 0,40 m (F12, Modellannahme). Referenz 2×1, 1 Lage, Dach: 3,091 + 3,029·0,36397 + 0,4 = 4,5935 m (nachrechnen). Kollisionen nur Hinweise.
5. **Hinweise zum ganzen Haus** (F13, F14, Rauchrohr, Öffnungen) in eigener Funktion + eigener Testkennung (`bauhinweiszeile`), NICHT in `pruefhinweise` (sonst brechen toEqual-Tests und app-auftrag2.test.js:95).
6. **Adresse v=3:** Länge zuerst ≤ 2000, für v1/v2 nach Versionslesen ≤ 400; v=2 behält 8 Geräte (Konstante in adresse.js); neue Schlüssel `i`, `o`; Geräteeintrag 5 oder 8 Teile (`.h.kx.kz`, `a` = automatisch). masse.js: `geraeteMax` 16, `innenwaendeMax` 16, `oeffnungenMax` 16 (Höchstfall ≈ 1480 Zeichen).
7. **Neue Bauteile** (Puffer, Verteiler, Druckhaltung, Schubboden, Schnecke, Stoker, Zellenradschleuse, Befülltrog, Hydraulikaggregat) als neue `typ` unter `geraete`; Öffnungen als Katalogabschnitt `oeffnungen`; R12 auf alle Abschnitte außer `quellen` ausweiten. Kessel enthalten Stoker/Schleuse schon.
8. **3D nur Anzeige** (keine neuen Pflichtmethoden an der Ansicht, AE-23); Innenwände zieht man im Grundriss der Oberfläche.
9. **Längen-Architekturtest:** ≤ 550 Zeilen je Datei unter src/; Ausnahmen ansicht.js 1200, app.js 920, aufstellung.js 660. Neuer Code in neue Dateien.
10. **Pakete:** T1 Logik + Katalog + Adresse v=3 → danach T2 3D ∥ T3 Oberfläche/Export (DESIGN §22 liegt jetzt vor, Commit de00bc6). T4 Rückbau HSK-RA zurückgestellt.

## Bestehende Tests, die der Tester vorab auf dem Arbeitsbranch anpasst (nichts unter tests/abnahme)
- Höchstzahl 8 → 16: aufstellung.test.js:122/124/128; heiztechnik-dom.test.js:104; texte-auftrag2.test.js:61/103.
- HSK-RA aus Auswahl: geraete-auswahl.test.js:13–18; heiztechnik-dom.test.js:55–63; oberflaechen-texte-auftrag2.test.js:143.
- Name „Heizkessel …“: katalog.test.js:108–109; stueckliste-geraete.test.js:26; aufstellung.test.js:376; app-auftrag2.test.js:93/314/328/354/362/365/380–381; heiztechnik-dom.test.js:65/133–134/174/245/255; oberflaechen-texte-auftrag2.test.js:70–114; texte-auftrag2.test.js:40–186; geraete-auswahl.test.js:27/59.

## Projektleiter-Festlegungen
- Höchstzahl Geräte 16 (Designer-Vorschlag, passt zu Punkt 6).
- Heizraum für F13/F14 im Schnellbau = ganzes Haus.
- Kein Linter (neue Abhängigkeit) in diesem Auftrag; stattdessen Längen-Architekturtest (Punkt 9). Linter als Frage in OFFENE_FRAGEN.md.
- Paketnamen A3-T1…T3 (nicht mit Prüfhinweisen P7–P14 aus DESIGN verwechseln).
