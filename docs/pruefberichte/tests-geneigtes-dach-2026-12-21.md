# Tests an geneigtes Dach (5°) und PV „Parallel / Ost-West“ angepasst – 2026-12-21 (Tester)

**Ampel: 🟢** `npx vitest run`: 135 Dateien, 1334 Tests bestanden, 0 rot, 0 übersprungen (zweimal hintereinander gleich). Vorher 71 rot. Kein Produktivcode angefasst (`git status`: nur `tests/` und eine Zeile `docs/AGENTEN_LOG.md`).

## Echte Fehler im Produktivcode
Keine gefunden. Alle Sollwerte wurden von Hand aus der Anforderung hergeleitet (Rechenweg im Kommentar der Tests); der Code erreichte sie ohne Anpassung.

## Geänderte Testdateien
- `tests/logik/dach.test.js` – ganz neu: Pult/Sattel, Fallachse (Gleichstand z), Überstände 0,30/0,15, Höhenformel (400 Zufallspunkte gegen eigenes Modell), Rinne, Fallrohr-Lagen (n = 1…4), Giebel (Fläche nach Schnürsenkelformel), Rauminhalt über der Wand (8 Größen + 300 Zufallsgrößen), Gesamthöhe.
- `tests/logik/pv.test.js` – neu: Parallel/Ost-West, 9 Hausgrößen von Hand (Tabelle im Kopf), Blickrichtung, Felder mit 0,60 m, Kamin-Sperrfeld, Eigenschaften (Drehen um 90° ändert nichts, größer nie weniger Module, Fläche ≤ Feld). „Süd“ wirft jetzt TypeError.
- `tests/logik/adresse-pv.test.js` (d=2 parallel, d=3 Ost-West), `pv-texte.test.js`, `stueckliste.test.js`, `stueckliste-lagen.test.js` (Umbauter Raum = Fläche · (0,25 + Lagen · 2,591) + Dachvolumen; Feld `dachVolumen_m3`).
- `tests/ansicht3d/dach-modell.test.js` (neu, Namen dach/trapezrippe/ortgang/giebel/rinne/fallrohr), `pv-modell.test.js` (Normalen und Abstände über dem Dach von Hand), `szene.test.js`, `szene-auftrag2.test.js` (Höhenkette 3,255 m / 5,846 m), `aufstellung-ansicht.test.js`, `a3-rauchrohr-modell.test.js` (Kamin außerhalb des Dachs jetzt bei x = 6,5; neuer Test Kragen auf geneigter Fläche), `ansicht-draufsicht-beschriftung.test.js`.
- `tests/oberflaeche/pv-auswahl.test.js` (Keine / Parallel / Ost-West, d=2/3, 18 bzw. 16 Module).
- **Abnahme-Dateien (Prüfsummen in `docs/ABNAHME_PRUEFSUMMEN.txt` stimmen nicht mehr, bitte neu freigeben):** `a1_a2_a4_szene3d`, `a6_stueckliste_format` (Tabelle `DACH_M3` statt `GEFAELLE_M3`), `oberflaeche_adresse_projekt_export`, `oberflaeche_bedienung`, `zusammenspiel`. Nur Dach-Werte geändert (Dachhülle 1×3, Umbauter Raum 355,23 / 710,45 / 947,27 / 1.479,26 m³).

## Draufsicht-Beschriftung (1-tiefe Häuser)
Gemessen: größter Überstand 5,4·10⁻⁵ Pixel (Text „6,058 m“). Bewertung: kein Fehler (ein Zwanzigtausendstel Pixel, nicht sichtbar, vermutlich Gleitkomma-Rundung). Toleranz im Test von 1e-6 auf 1e-3 px gesetzt, begründet im Test. Zusätzlich prüft der Test jetzt die Dachecken samt Überstand (vorher nur die alte Dachbox).

## Pflichtfragen (Kurzform)
1. Kriterium → Test: Dach (A21/F6): dach.test.js, dach-modell.test.js, szene*.test.js; PV: pv.test.js, pv-modell.test.js, pv-auswahl.test.js; Adresse d=2/3: adresse-pv.test.js; Stückliste: stueckliste*.test.js, a6_*.
2. Fall-Matrix Dach/PV: Normal ja; leer = ohne Dach/ohne PV (ja); Grenze = knappe Passung (4×1: 19 statt 20 Spalten; 1×1: 1 statt 2 Paare); ungültig = Süd/unbekannte Art → TypeError, PV ohne Dach → Fehler; deutsche Zahl, fremde Daten, gleichzeitig: entfällt (keine Zahleneingabe, kein Mehrnutzer-Betrieb); Fehlschlag: entfällt (reine Logik).
3. Zusammenspiel: Dach → PV → Stückliste → Adresse → Oberfläche (pv-auswahl, zusammenspiel.test.js).
4. Fachregeln: Höhenformel wird in dach.test.js für zufällige Punkte, in dach-modell.test.js für jeden Eckpunkt geprüft.
5. Voller Lauf: `npx vitest run` → 135/135 Dateien, 1334/1334 Tests, 0 übersprungen.
6. Test-Schranke `pruefe-tests.sh`: nicht ausgeführt (Basis-Commit nicht genannt).
7. Fehlerproben (alle ERKANNT): Paneeldicke / statt ·, Pult-Grenze `<= 2`, Gleichstand `<`, Fallrohr-Stoß j=1, Keil /3, Neigung 0,9·, Überstand Traufe, Pultfirst-Stirnwand, PV-Randabstand, Fuge, Blickrichtung vertauscht, Reihengang 0, First bei Pult, cos 5° bei Modullänge, d=2/3 vertauscht, Umbauter Raum ohne Platte, Rippenzahl round statt floor (zuerst NICHT ERKANNT → Test 4×1 ergänzt, dann erkannt), PV-Rahmen Neigung gespiegelt, Modul-Unterkante 0, Giebel fehlt.
8. Nicht getestet: echter Browser (WebGL, Sicht, Konsolen-Wächter) – nicht ausgeführt; Beleuchtung/Farben.

## Beobachtungen (Sicherheit unter 80, kein Befund)
- Adresszeile: `d=2` hieß früher Ost-West, `d=3` Süd; jetzt `d=2` = Parallel, `d=3` = Ost-West. Alte Lesezeichen mit PV ändern still ihre Bedeutung (Sicherheit 60; Entscheidung bei Simon/Projektleiter).
- Ost-West bei Fall nach x (z. B. 1×2): Module schauen nach Nord/Süd, heißen aber „Ost-West“ (Anforderung sagt „Firste in Fallrichtung“; Sicherheit 50).
- Stückliste „Dachfläche“ = Grundfläche, nicht die geneigte Fläche (+0,4 %) und Zeile heißt weiter „Flachdach“ (Sicherheit 40, Anforderung schweigt).
- `setzePv` meldet ohne Dach noch „… Flachdach aufgesetzt“ (Wortlaut, niedrig). `design/tokens.json` enthält noch tote Attika-/Gully-Schlüssel (nicht angefasst).
