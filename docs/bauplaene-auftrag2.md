# Baupläne Auftrag 2 (A14–A23, F1–F8)

Stand: 2026-12-03 (Architekt, Commits 59271ba/9f8cda6/8d8c57e) – Planprüfung Runde 1 und Runde 2 (F4 neu, F6/F7 ergänzt, Commit 86885b5; Architektur 78e216b) eingearbeitet. Festlegungen, Datenmodell und exakte Signaturen: `docs/ARCHITEKTUR.md` (§4 Erweiterung, §5 Testkennungen, §6.2, AE-17 bis AE-34). Gestaltung und Texte: `docs/DESIGN.md` §11–§18 (Texte §16 wörtlich), `design/tokens.json`, Skizzen `design/skizze-heiztechnik.svg`, `skizze-geraete.svg`, `skizze-dach.svg`. Fachregeln: `fachwissen/regeln.md` (F1–F8), Werte: `fachwissen/recherche/2026-12-03-*.md`.

## SCHNELLBAU (Simon, 2026-12-03) – gilt vor allem Folgenden
Simon: „ganz easy … einfach bauen dass es geht … kleines Tool, nicht Tage“. Entscheidungen: `docs/ENTSCHEIDUNGEN.md` (Stopp 2), ARCHITEKTUR AE-35 bis AE-39 (Commit b1124aa).
- **Drei Pakete:** **S1 Logik** = P7 + P8 + P9 + P10 (ein Entwickler, nacheinander in einem Branch) → dann **S2 3D** = P11 + P12 ∥ **S3 Oberfläche/Export** = P13 + P14 + P15. P16-Prüfliste macht der Projektleiter mit dem Produktprüfer.
- **Tests schlank:** je Funktion die im Bauplan genannten Standard- und Grenzfälle; Eigenschaftstests höchstens 200 Fälle, Adress-Rundreise 300; keine Tabellentests über alle 27 Modelle außer einem kompakten Katalogtest (alle Maßfelder gegen die Tabelle in P7, eine Schleife). Keine Testdatei länger als ca. 10 s.
- **Gestrichen:** Animationen außer Einschweben (Drehen, Lagenwechsel, Entfernen sofort); Finger-Ziehen in 3D (Maus zieht in 3D, Handy über Grundriss/Steuerkreuz); `test_a17_freie_lage_reihenfolge` mit nachgebautem Katalog; `test_a17_finger_nur_ausgewaehlt`.
- **Entscheidungen:** A 2,30 m; B2 Innenraum × `lichteHoehe_m` (2×1 mit Dach: 1 Lage 156.484014 `'156,48'`, 2 Lagen 312.968029 `'312,97'`); C2 umbauter Raum + Gefällevolumen (229.839787 / 420.015891); D1 Spiegeln (alle „[D1]“ gelten); E1 Grundflächen-Länge = max(A, Einbringlänge) → `ak30` 1440, `ak50` 1640, `ak60` 1840, `ak1000` 4950, Korpuslänge = Grundflächen-Länge; zugeordneter Multizyklon verstellt die Gebläsefläche seines Kessels nicht (Test: `mc202` zu `ak150` bei (20, 0, 0) → kein P1, kein P5; bei (20, 5, 0) → P5, kein P1).
- **Fester Hinweis** (Schriftfeld/Stückliste und Export, Text aus DESIGN §16): „Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.“
- **Bestehende Tests** mit Innenraum-/Raumwerten zieht der Tester vorher auf dem Hauptbranch nach; Entwickler ändern keine bestehenden Tests.

**Allgemein für alle Pakete:**
- Die versiegelten Abnahmetests A1–A13 (`tests/abnahme/`) bleiben unverändert grün. Wer sie rot macht, stoppt und meldet.
- U+202F (schmales Leerzeichen) in Tests immer als JavaScript-Escape (Backslash, u, 202f) schreiben, nie als Zeichen.
- Kein `masse.js` und kein Katalog außerhalb von `src/logik/`.
- Kein `.geraete`, `.lagen` oder `waende` außerhalb von `src/logik/` (R9).
- Keine Farb-, Pixel- oder Meterwerte im Code, außer in `masse.js` und `tokens.json`.
- Eigenschaftstests mit festem Startwert über `tests/hilfen/zufall.js` (legt P8 an), je mindestens 500 Fälle, keine neue Abhängigkeit.
- Testkennungen nur aus ARCHITEKTUR §5 (u. a. `geraetezeile-<index>`, `pruefhinweiszeile`, `geraete-hoechstzahl`, `zu-speichern`); Präfix-Regel §5 beachten.

**Entscheidungen von Simon, die das Bauen betreffen (Stopp 2):**
- **A:** Wert von `lichteHoeheEineLage_m` (A1 gedämmt 2,300 m empfohlen / A2 ungedämmt 2,390 m). P8 trägt den Wert ein; die Tests lesen ihn aus `masse.js`. Für kein Katalog-Gerät ändert die Wahl das Ergebnis der Höhenwarnung, nur die angezeigte Zahl (AE-21).
- **B:** Innenraum-Zeile. B1 (Empfehlung): Innenmaße × Lagen × 2,591 m, bei 1 Lage unverändert. B2: Innenmaße × `lichteHoehe_m` (AE-21); dann werden alle Innenraum-Werte rund 11 % (2,300) bzw. 8 % (2,390) kleiner, P8 rechnet mit `lichteHoehe_m`, und der Tester muss vor P8 die versiegelten Innenraum-Werte neu freigeben.
- **C:** C2 (Empfehlung, DIN 277 von Simon bestätigt): `umbauterRaum_m3` = bisherige Formel + `gefaelleVolumen_m3`; alle Raumwerte mit Dach steigen um 1,26–1,42 %, der Tester gibt vor P8 die versiegelten A6-Raumwerte mit Simons Ja neu frei. C1: ohne Gefälleschicht, alles bleibt.
- **D:** Spiegeln (Ascheseite links/rechts). D1 (Empfehlung): ARCHITEKTUR §6.2 „Nur bei D1“ betrifft P9, P10, P11, P13, P15 (je ein Zusatz unten, markiert „[D1]“). D2: alle Zusätze „[D1]“ entfallen.

## Meilensteine
- **M3 (Kern, Daten, 3D statisch):** **P7 ∥ P8** → **P9** → **P10 ∥ P11**
- **M4 (Bedienung, Export, Zusammenschluss):** **P12 ∥ P13 ∥ P14** → **P15** (darf neben P12 laufen) → **P16**
- **Für den Tester vor der Paketvergabe:** verdeckte Abnahmetests A14–A23 gegen die Schnittstellen aus ARCHITEKTUR.md §6.2. Für A16/A17 in der Oberfläche eine **neue** Attrappen-Datei; die versiegelte `abnahme-app-hilfen.js` bleibt unverändert.

| Nr. | MS | Was | Dateien | Abhängig von | Parallel möglich mit | Schwierigkeit | Anforderungen |
|---|---|---|---|---|---|---|---|
| P7 | M3 | Gerätekatalog mit Quellen | `src/katalog/geraete.json`, `src/katalog/katalog.js`, `tests/katalog/**` | – | P8 | mittel | A14, F1–F5, F8 |
| P8 | M3 | Wandlagen, Flachdach-Logik, Stückliste mit Lagen | `src/masse.js` (Ergänzung), `src/logik/konfiguration.js` (Bereich Felder `lagen`/`geraete`, `wandLagen`, `setzeLagen`), `src/logik/geometrie.js`, `src/logik/dach.js` (neu), `src/logik/stueckliste.js` (Bereich Lagen/Gefälle/`wandlagenZeile`), `tests/logik/lagen.test.js`, `dach.test.js`, `stueckliste-lagen.test.js`, `tests/hilfen/zufall.js` | – | P7 | schwer | A21, A22, F6, F7 |
| P9 | M3 | Geräte-Datenmodell und Aufstellung | `src/logik/konfiguration.js` (Bereich Geräte-Funktionen, `aendereRaster`), `src/logik/aufstellung.js` (neu), `tests/logik/aufstellung*.test.js`, `tests/logik/geraete-konfiguration.test.js` | P7, P8 | – | schwer | A17, A18, A19, A23, F1–F5, F7 |
| P10 | M3 | Adresszeile v=2, Stückliste Geräte, Puffer | `src/logik/adresse.js`, `src/logik/stueckliste.js` (Bereich `geraeteZeilen`, `pufferEmpfehlung_l`), `src/logik/format.js` (`formatiereMassMm`), `tests/logik/adresse-v2.test.js`, `stueckliste-geraete.test.js` | P9 | P11 | mittel | A11, A20, A22, F8 |
| P11 | M3 | 3D statisch: Wandlagen, Dachaufbau, Gerätemodelle, Wartungsflächen, Höhenmaßkette | `src/ansicht3d/szene.js`, `geraete-modelle.js` (neu), `dach-modell.js` (neu), `beschriftung.js` (Höhenmaßkette), `tests/ansicht3d/szene-auftrag2.test.js`, `geraete-modelle.test.js`, `dach-modell.test.js` | P8, P9 | P10 | mittel | A15, A18, A19, A21, A22 |
| P12 | M4 | 3D-Bedienung: Auswahl, Ziehen, Geister, Abstandsmaße, Höhenlinie, Animationen, Bildaufnahme | `src/ansicht3d/ansicht.js`, `szene.js` (Bereich Geister-Gerät, Auswahl-Kontur, Abstandsmaße, Höhenlinie), `treffer.js` (Ergänzung), `animation.js` (falls nötig), `tests/ansicht3d/aufstellung-*.test.js` | P11 | P13, P14, P15 | schwer | A15, A16, A17, A18, A19, A23 |
| P13 | M4 | Reine Oberflächen-Funktionen: Texte, Prüfhinweise, Grundriss-Geometrie | `src/oberflaeche/texte.js` (Ergänzung), `oberflaechen-texte.js` (Ergänzung), `aufstellung-plan.js` (neu), `tests/oberflaeche/texte-auftrag2.test.js`, `aufstellung-plan.test.js` | P10 | P12, P14 | mittel | A17–A20, A22, A23, F8 |
| P14 | M4 | Export: Schriftfeld mit Wandlagen, Geräteblock, Prüfhinweisen | `src/export/layout.js`, `schriftfeld.js`, `export.js`, `tests/export/auftrag2-*.test.js` | P10 | P12, P13 | mittel | A20, A22 |
| P15 | M4 | Oberfläche DOM: Abschnitt 4 Heiztechnik, Wandlagen-Umschalter, Grundriss mit Geräten, Schriftfeld, Verdrahtung | `src/oberflaeche/heiztechnik-dom.js` (neu), `schema-dom.js`, `schriftfeld-dom.js`, `app.js`, `stil.css`, `tests/oberflaeche/app-auftrag2.test.js`, `heiztechnik-dom.test.js` | P13, P14 (P12 nur über die Schnittstelle) | P12 | schwer | A14, A16–A20, A22, A23 |
| P16 | M4 | Zusammenschluss und Browser-Prüfliste | `tests/zusammenspiel/auftrag2*.test.js`, `docs/pruefliste-browser-auftrag2.md` (Projektleiter übernimmt); `src/main.js` nur falls nötig | P12, P15 | – | mittel | A14–A23 |

Gemeinsame Ressourcen: keine. In M3 teilen P8 und P9 `konfiguration.js`, P8 und P10 `stueckliste.js`; diese Pakete laufen deshalb nacheinander. P11 und P12 teilen `szene.js`; P12 beginnt erst nach P11, und keines der zu P12 parallelen Pakete (P13–P15) berührt `src/ansicht3d/`.

---

## Bauplan P7 – Gerätekatalog (mittel: viel Fachdaten-Sorgfalt, keine Logik)
**Dateien anlegen:** `src/katalog/geraete.json`, `src/katalog/katalog.js`, `tests/katalog/katalog.test.js`.
**Liefert** (ARCHITEKTUR.md §6.2): `modelle() → Modell[]`, `eintrag(modell) → Eintrag` (unbekannt → `Error('Unbekanntes Gerät: …')`), `quelle(kuerzel)`. Eingefroren, ohne Logik. `katalog.js` importiert nur `./geraete.json`. Nachschlagen nur mit `typeof modell === 'string' && Object.hasOwn(…)` (AE-24); `eintrag('constructor')`, `eintrag('__proto__')`, `eintrag('toString')`, `eintrag(42)` werfen `Error('Unbekanntes Gerät: …')`.

**Inhalt** – genau diese Modelle, in dieser Reihenfolge:
- Kessel RHK-AK: `ak30`, `ak50`, `ak60`, `ak75`, `ak100`, `ak150`, `ak200`, `ak300`, `ak400`, `ak500`, `ak600`, `ak800`, `ak1000`
- Kessel HSK-RA: `ra30`, `ra40`, `ra50`, `ra60`, `ra75`, `ra100`
- Multizyklone: `mc202`, `mc203`, `mc204`, `mc304`
- Aschebehälter: `at40`, `at240`, `at400`, `at900`

**Quellen-Kürzel** wie in der Recherche (`H-AK30`, `H-AK70`, `H-AK150`, `H-AK250`, `H-AK600`, `H-AK1000`, `H-RA30`, `H-RA70`, `H-WEB`), dazu `SCHAETZUNG` (Titel „Schätzung, Architekt 2026-12-03, vom Fachprüfer zu prüfen“). Jede Zahl als `{ wert, quelle, stelle, geschaetzt, herleitung? }` (R12).

**Feldzuordnung:**

| Feld | Herkunft |
|---|---|
| `bezeichnung` | z. B. „RHK-AK 150 P“, „HSK-RA 30 P“, „Multizyklon MC202“, „Aschebehälter 400 l“; `ak1000`: „RHK-AK 1000 P“ |
| `leistung_kw` | Typgröße; `ak1000` = **910** (Datenblatt H-AK1000, nicht Webseite) |
| `breite_mm` / `laenge_mm` / `hoehe_mm` | Einbringmaße B × L × H (F1, Recherche 1.2, 1.6, Nachtrag A) – nur Angabe (Stückliste, Vorschau) |
| `aufstellLaenge_mm` / `aufstellBreite_mm` (Kessel) | Grundfläche, F4 d, Nachtrag R2b: Kessellänge A × Breite mit Anbauteilen (Werte Tabelle unten) |
| `hoeheGeblaese_mm` | „Höhe über Rauchgasgebläse“: 1978 (AK 30–60), 1982 (AK 75–100), 2405 (150–200), 2592 (300–500), 2703 (600/800), 3643 (1000), 1795 (RA 30–60), 1867 (RA 75/100); Sicherheit mittel |
| `abgasrohr_mm` | Rauchrohr-Ø laut Tabelle |
| `gewicht_kg` | aus dem Datenblatt (Quelle und Stelle wie bei den Maßen); nur Kessel und Multizyklon, Aschebehälter ohne dieses Feld (AE-28); wird in dieser Runde nirgends angezeigt |
| `raumhoeheMin_mm` | F2: RA 2000; AK 30–100: 2150; 150/200: 2550; 300–500: 2800; 600/800: 2900; 1000: 3900 |
| `multizyklon` | `mc202` (150/200), `mc203` (300–500), `mc204` (600/800), `mc304` (1000), sonst `null` |
| `ascheVolumen_l` | F5: bis 100 kW und alle RA = 40; 150–800 = 400; 1000 = 900 |
| `aschebehaelterLage` | RHK `'seitlich'`, HSK `'hinten'` |
| `wartung.einschubAbstand_mm` | Lagerwand → Kessel-Stirnseite, F4 a (Tabelle unten; AK 70–101 und HSK-RA `geschaetzt: true`, Herleitung „aus Maßstab der Zeichnung, Nachtrag R1“) |
| `wartung.wandstreifenTiefe_mm` | 300 (AK ≤ 100, alle RA) bzw. 400 (AK ≥ 150) |
| `wartung.mindestmassAscheseite_mm` | F4 c: 890 (AK 30–100), 1400 (150/200), 2000 (300–800), 2500 (1000); alle RA `null` |
| `ascheUeberstandHinten_mm` | HSK-RA 700 (H-RA30 Bl. 1, Seitenansicht; RA 75/100 `geschaetzt: true`, „von RA 30–60 übertragen“); RHK `null` |
| `wartung.geblaese_mm` | 800, `ak1000` 1500 |
| `wartung.aschetuerLaenge_mm × aschetuerTiefe_mm` | AK ≤ 100: 800 × 800; AK 150–800: 1500 × 1400; `ak1000`: 4000 × 1600; RA 30–60: Kessellänge (1300/1500/1500/1700) × 1200; RA 75/100: 1200 × 1200 (Zuordnung mittel, `stelle` mit Hinweis) |
| Multizyklon `breite/laenge/hoehe_mm` | F3: MC202 910 × 1023 × 1940; MC203 1025 × 1212 × 2580; MC204 1025 × 1512 × 2580; MC304 1400 × 1530 × 3200 |
| Multizyklon `raumhoeheMin_mm` | 2800 / 3200 / 3500 / 4200 – oberer Wert der Spanne, Herleitung „Variante 40-l-Tonne, auf der sicheren Seite“ |
| Multizyklon `fuerLeistungVon_kw` / `fuerLeistungBis_kw` | 150–200 / 250–500 / 600–800 / 1000–1000 |
| Aschebehälter | `volumen_l` aus Datenblatt (nicht geschätzt); `form` 40 l `'zylinder'`, sonst `'fahrbar'`; Maße geschätzt: 40 l 400 × 400 × 500; 240 l 580 × 730 × 1070 (Vergleich Müllgroßbehälter EN 840); 400 l 800 × 1000 × 900 (Zeichnung AK 600 ≈ 940 mm inkl. Abstand); 900 l 1100 × 1400 × 1100 (Zeichnung AK 1000 ≈ 1243 mm inkl. Abstand); jeweils `geschaetzt: true` mit dieser `herleitung` |

**Tests** (Werte aus der Recherche; der Fachprüfer gleicht sie unabhängig mit den Datenblättern ab):
- `test_a14_modellliste`: genau 27 Modelle in der Reihenfolge oben; jeder Eintrag hat alle Pflichtfelder seines Typs.
- `test_f1_tabelle_alle_modelle`: Tabellentest über alle 27 Modelle und alle Felder (Werte aus Recherche 1.2, 1.3, 1.4, 1.6, Nachtrag A–C und F2/F5; der Fachprüfer gleicht unabhängig ab).
  | Modell | B/L/H | Gebl. | Ø | Raum | kg | kW | MZ | Asche | Lage | Gebl.-Fl. | Aschetür |
  |---|---|---|---|---|---|---|---|---|---|---|---|
  | ak30 | 680/1440/1610 | 1978 | 200 | 2150 | 900 | 30 | null | 40 | seitlich | 800 | 800×800 |
  | ak50 | 680/1640/1610 | 1978 | 200 | 2150 | 1000 | 50 | null | 40 | seitlich | 800 | 800×800 |
  | ak60 | 680/1840/1610 | 1978 | 200 | 2150 | 1150 | 60 | null | 40 | seitlich | 800 | 800×800 |
  | ak75 | 890/1595/1670 | 1982 | 200 | 2150 | 1400 | 75 | null | 40 | seitlich | 800 | 800×800 |
  | ak100 | 890/1845/1670 | 1982 | 250 | 2150 | 1500 | 100 | null | 40 | seitlich | 800 | 800×800 |
  | ak150 | 1400/2180/1780 | 2405 | 300 | 2550 | 2570 | 150 | mc202 | 400 | seitlich | 800 | 1500×1400 |
  | ak200 | 1400/2680/1780 | 2405 | 300 | 2550 | 3108 | 200 | mc202 | 400 | seitlich | 800 | 1500×1400 |
  | ak300 | 1700/3030/1990 | 2592 | 350 | 2800 | 5400 | 300 | mc203 | 400 | seitlich | 800 | 1500×1400 |
  | ak400 | 1700/3530/1990 | 2592 | 400 | 2800 | 6200 | 400 | mc203 | 400 | seitlich | 800 | 1500×1400 |
  | ak500 | 1700/3830/1990 | 2592 | 400 | 2800 | 6800 | 500 | mc203 | 400 | seitlich | 800 | 1500×1400 |
  | ak600 | 1960/4000/2060 | 2703 | 500 | 2900 | 8500 | 600 | mc204 | 400 | seitlich | 800 | 1500×1400 |
  | ak800 | 1960/4700/2060 | 2703 | 500 | 2900 | 9900 | 800 | mc204 | 400 | seitlich | 800 | 1500×1400 |
  | ak1000 | 2500/4950/2650 | 3643 | 600 | 3900 | 14000 | 910 | mc304 | 900 | seitlich | 1500 | 4000×1600 |
  | ra30 | 775/1300/1440 | 1795 | 200 | 2000 | 770 | 30 | null | 40 | hinten | 800 | 1300×1200 |
  | ra40 | 775/1500/1440 | 1795 | 200 | 2000 | 860 | 40 | null | 40 | hinten | 800 | 1500×1200 |
  | ra50 | 775/1500/1440 | 1795 | 200 | 2000 | 860 | 50 | null | 40 | hinten | 800 | 1500×1200 |
  | ra60 | 775/1700/1440 | 1795 | 200 | 2000 | 950 | 60 | null | 40 | hinten | 800 | 1700×1200 |
  | ra75 | 925/1750/1550 | 1867 | 200 | 2000 | 1300 | 75 | null | 40 | hinten | 800 | 1200×1200 |
  | ra100 | 925/2050/1550 | 1867 | 250 | 2000 | 1470 | 100 | null | 40 | hinten | 800 | 1200×1200 |

  Aufstellung je Kessel (A · B mit Anbauteilen · Einschubabstand · Wandstreifen · Mindestmaß Ascheseite · Überstand hinten; * = geschätzt):

  | Modell | A | B | Einschubabst. | Streifen | Mindestmaß | Überstand |
  |---|---|---|---|---|---|---|
  | ak30 | 1385 | 850 | 1150 | 300 | 890 | null |
  | ak50 | 1585 | 850 | 1150 | 300 | 890 | null |
  | ak60 | 1785 | 850 | 1150 | 300 | 890 | null |
  | ak75 | 1690 | 1084 | 1200* | 300 | 890 | null |
  | ak100 | 1940 | 1084 | 1200* | 300 | 890 | null |
  | ak150 | 2380 | 1562 | 1328 | 400 | 1400 | null |
  | ak200 | 2880 | 1562 | 1328 | 400 | 1400 | null |
  | ak300 | 3330 | 1884 | 1700 | 400 | 2000 | null |
  | ak400 | 3830 | 1884 | 1700 | 400 | 2000 | null |
  | ak500 | 4130 | 1884 | 1700 | 400 | 2000 | null |
  | ak600 | 4241 | 2146 | 1800 | 400 | 2000 | null |
  | ak800 | 4941 | 2146 | 1800 | 400 | 2000 | null |
  | ak1000 | 4875 | 2611 | 2300 | 400 | 2500 | null |
  | ra30 | 1300 | 775 | 1000* | 300 | null | 700 |
  | ra40 | 1500 | 775 | 1000* | 300 | null | 700 |
  | ra50 | 1500 | 775 | 1000* | 300 | null | 700 |
  | ra60 | 1700 | 775 | 1000* | 300 | null | 700 |
  | ra75 | 1750 | 925* | 1000* | 300 | null | 700* |
  | ra100 | 2050 | 925* | 1000* | 300 | null | 700* |

  Stellen: `ak1000` A = Summe der Teilmaße 624 + 3336 + 915 (mittel); AK 300–500 Breite 1884 (gedruckt; Summe 1612 + 2 × 135 = 1882); RA 75/100 Breite = Einbringbreite (Aufstellbreite nicht gelesen).

  Multizyklon B/L/H · Raum · kg · von–bis kW: mc202 910/1023/1940 · 2800 · 580 · 150–200; mc203 1025/1212/2580 · 3200 · 700 · 250–500; mc204 1025/1512/2580 · 3500 · 1050 · 600–800; mc304 1400/1530/3200 · 4200 · 1230 · 1000–1000.
  Aschebehälter Volumen · Form · B/L/H (alle drei Maße `geschaetzt: true`): at40 40 · zylinder · 400/400/500; at240 240 · fahrbar · 580/730/1070; at400 400 · fahrbar · 800/1000/900; at900 900 · fahrbar · 1100/1400/1100.
- `test_katalog_plausibel`: jeder Kessel `hoehe_mm < raumhoeheMin_mm` und `hoeheGeblaese_mm < raumhoeheMin_mm`; jeder Multizyklon `hoehe_mm < raumhoeheMin_mm`; jeder Aschebehälter geschätztes Außenvolumen ≥ `volumen_l` (`'fahrbar'` B·L·H, `'zylinder'` π/4·B·L·H, in Litern); jeder Kessel und Multizyklon `gewicht_kg` > 0, kein Aschebehälter hat `gewicht_kg`; jeder Kessel `aufstellBreite_mm ≥ breite_mm`, `einschubAbstand_mm > wandstreifenTiefe_mm`; jeder RHK `mindestmassAscheseite_mm ≥ aschetuerTiefe_mm`.
- `test_f2_raumhoehe`: alle 19 Kessel gegen die Tabelle in F2; jeder Multizyklon gegen die Werte oben.
- `test_f3_multizyklon`: Kessel unter 150 kW und alle RA haben `multizyklon: null`; jeder Kessel ab 150 kW verweist auf einen Multizyklon, dessen Spanne seine Typgröße enthält.
- `test_f5_aschevolumen`: alle Kessel gegen F5; jedes `at…` mit `geschaetzt: true` in allen drei Maßen und nicht leerer `herleitung`.
- `test_a14_eintrag_unbekannt`: `eintrag('xx')`, `'constructor'`, `'__proto__'`, `'toString'`, `42`, `undefined` werfen; Rückgaben sind eingefroren.

**Eskalation:** Ein Wert lässt sich in der Recherche nicht eindeutig finden → nicht raten, sondern als geschätzt mit Herleitung eintragen und melden.

---

## Bauplan P8 – Wandlagen, Flachdach-Logik, Stückliste mit Lagen (schwer: Fachregeln F6/F7, Rückwärtsverträglichkeit)
**Dateien:**
- `src/masse.js`: Ergänzung laut ARCHITEKTUR.md §6.2, inklusive `achsToleranz_m`; `lichteHoeheEineLage_m` nach Entscheidung A; `kehlGefaelle = 0.01` (Kommentar: F6 ergänzt, unsicher).
- `src/logik/konfiguration.js` (nur Bereich Datenmodell und Wandlagen): `baue()` setzt `lagen` und `geraete: []`; `wandLagen`, `setzeLagen` neu; `aendereRaster`, `schalteWand`, `setzeDach` reichen `lagen` und `geraete` unverändert weiter.
- `src/logik/geometrie.js`: `wandKoerper(…, lage = 0)`; `dachQuader` auf der obersten Lage.
- `src/logik/dach.js` (neu): `dachAufbau`, `dachflaecheHoehe_m`, `gesamtHoehe_m`.
- `src/logik/stueckliste.js`: `lagen`, `anzahlWandmodule`, `gefaelleVolumen_m3`, Wände-Text, `wandlagenZeile`.
- Tests: `tests/logik/lagen.test.js`, `dach.test.js`, `stueckliste-lagen.test.js`; neu `tests/hilfen/zufall.js` (`erzeugeZufall(start) → () => Zahl in [0, 1)`, mulberry32).

**Liefert:** ARCHITEKTUR.md §6.2 (`wandLagen`, `setzeLagen`, `dachAufbau`, `gesamtHoehe_m`, `wandlagenZeile`, Felder der Stückliste).

**Regeln:**
- Geometrie des Dachs nach AE-19/AE-33: eine Teilfläche je Feld (Reihe × Feld); Kehle bei z = Reihenmitte, Ablauf bei x = Feldmitte; Höhe = `yAblauf_m + kehlGefaelle · |x − ablaufX_m| + dachGefaelle · |z − kehleZ_m|` (nur über `dachflaecheHoehe_m`); Ränder an der Attika-Innenseite (±(B/2 − 0,15)) bzw. an Graten; Speier bei x = +(L/2 − 0,075) je Reihe, Unterkante = Kehlhöhe an der Attika-Innenseite + `speierHoehe_m`.
- Umbauter Raum nach Entscheidung C (Empfehlung C2: + `gefaelleVolumen_m3`); Innenraum × Lagen (B1).
- Ohne Dach `dachAufbau = null`.

**Tests:**
- `test_a22_lagen`: `setzeLagen(k, 2)` → `wandLagen` 2, Wände/Dach/Geräte gleich; gleicher Wert → dasselbe Objekt (`toBe`); `0`, `3`, `1.5`, `'2'` → `RangeError`.
- `test_a22_waende_je_lage`: `wandKoerper(k, 'vorne-0', 1)` y 2.591…5.182; Standardaufruf y 0…2.591.
- `test_a22_dach_oben`: 2 Lagen → `dachQuader` y 5.182…5.432; 1 Lage unverändert 2.591…2.841.
- `test_a22_stueckliste`: 2×1 voll + Dach, 2 Lagen → Innenraum 352.565288 (`'352,57'`), `waende` `'12 / 12 (2 Lagen)'`, `wandlagenZeile` zahl `'2'`; umbauter Raum bei C2 420.015891 (`'420,02'`), bei C1 417.051572; 1 Lage: Innenraum 176.282644, `'6 / 6'`, umbauter Raum bei C2 229.839787 (`'229,84'`), bei C1 226.875468.
- `test_a21_gefaellevolumen`: 1×1 1.431780; 2×1 2.964319; 3×2 9.390430; 4×4 25.712419; 1×4 6.107882; 4×1 6.029397. Herleitung (AE-33): je Feld 0,01 · (c₁² + c₂²)/2 · (a + b) + 0,02 · (a² + b²)/2 · (c₁ + c₂), c = Abstand Ablauf–Feldrand in x, a/b = Abstand Kehle–Reihenrand in z (Rand an der Attika: 3,029 − 0,15; sonst 3,029). Fachprüfer rechnet nach.
- `test_f6_eigenschaften` – alle 16 Größen × 1/2 Lagen, Grenzen aus `masse.js`, Höhen nur über `dachflaecheHoehe_m` auf einem Raster von höchstens 0,1 m plus allen Ecken, Graten und Abläufen:
  - Gefälle entlang jeder Kehle ≥ 0,01 und zum Ablauf fallend; Gefälle quer zur Kehle ≥ 0,02; die Fläche ist stetig an Graten.
  - Größter Hub ≤ 0,0909.
  - Anschlusshöhe (Attika-Oberkante innen − höchster Punkt der Dachfläche an der Attika-Innenseite) ≥ 0,15, kleinster Wert 0.152769 ± 1e-6 für `rasterZ ≥ 2`.
  - Abdeckblech Neigung zwischen 2° und 3°, nach innen fallend; Tropfkante ≥ 0,02 m vor der Wandaußenseite, 0,03 m hoch.
  - Anzahl Abläufe = `rasterX · rasterZ`, jeder ≥ 0,30 m von jeder Attika-Innenseite, jeder am tiefsten Punkt seiner Teilfläche.
  - Anzahl Speier = `rasterZ`; Unterkante = Kehlhöhe an der Attika-Innenseite + 0,05, unter der Attika-Oberkante innen; 1 Lage, 2×1: 2.919790.
  - `oberkanteAttika_m` = `lagen` · 2.591 + 0.5.
- `test_a21_gesamthoehe`: mit Dach 1 Lage 3.091, 2 Lagen 5.682; ohne Dach 2.591 / 5.182.
- `test_f7_lichte_hoehe_quelle`: `lichteHoeheEineLage_m` ist 2.300 oder 2.390 (Wert aus `masse.js`, Kommentar nennt die Quelle).
- `test_f7_zwei_lagen`: `lichteHoehe_m` bei 2 Lagen = 2 · `lichteHoeheEineLage_m` (4.600 bzw. 4.780, AE-34).

**Randfälle:** 1×4 und 4×1 (eine bzw. vier Reihen); Dach entfernen → `null`; versiegelte A4-Dachprüfung (Körper `dach` 2.591…2.841 bei 1 Lage) bleibt.
**Eskalation:** Ein versiegelter Abnahmetest wird rot → stoppen und melden.

---

## Bauplan P9 – Geräte-Datenmodell und Aufstellung (schwer: Kollision, Wartungsflächen, Höhen, viele Fälle)
**Dateien:** `src/logik/aufstellung.js` (neu); `src/logik/konfiguration.js`, nur Bereich Geräte: `geraeteListe`, `fuegeGeraetHinzu`, `fuegeGeraetEin`, `verschiebeGeraet`, `dreheGeraet`, `entferneGeraet`; `aendereRaster` entfernt Geräte, die nicht mehr passen; Tests `tests/logik/aufstellung.test.js`, `aufstellung-eigenschaften.test.js`, `geraete-konfiguration.test.js`.
**Nutzt:** `eintrag`, `modelle` (P7); `wandDicke_m`, `wandHoehe_m`, `geraeteMax`, `achsToleranz_m`, `lichteHoeheEineLage_m` (P8); neue Katalogfelder aus P7 (`aufstell…`, `wartung.*`, `ascheUeberstandHinten_mm`).
**Liefert:** alle Funktionen aus ARCHITEKTUR.md §6.2 für `konfiguration.js` und `aufstellung.js` (Typ `Ergebnis`).

**Regeln:**
- Grundfläche (AE-30): Kessel `aufstellBreite` (lokal z) × `aufstellLaenge` (lokal x); Multizyklon/Aschebehälter Einbring-B × L; gedreht nach §4.
- Überlappung mit Toleranz 1e-9 m; Berühren ist erlaubt.
- Grenze = Innenfläche. Liegt das Gerät über der Innenfläche, aber noch auf der Platte → `'wand'`; über die Platte hinaus → `'aussen'`.
- `dreheGeraet` = `drehung − 90` mod 360 um die Mitte; ist die neue Lage ungültig → `ok: false`, Drehung bleibt.
- `fuegeGeraetHinzu` → `freieLage`. Schleifenreihenfolge und Grenzformel genau nach ARCHITEKTUR §6.2: außen die Drehung 0, dann 270; z von groß nach klein; innen x von klein nach groß. Zwei Durchgänge (AE-32): zuerst nur Kandidaten ohne neue P1/P6 (weder beim neuen noch bei vorhandenen Geräten), dann nur kollisionsfrei. Laufzeit: Der Eigenschaftstest muss unter 30 s bleiben (Kandidaten zuerst per Rechteck-Kollision verwerfen, Wartungsflächen erst danach rechnen).
- `geraeteMaxAnzahl()` in `konfiguration.js` liefert `geraeteMax`.
- Wartungsflächen nach ARCHITEKTUR §6.2 / AE-31 (lokal, A = Aufstelllänge, B = Aufstellbreite):
  - Einschub x [−A/2 − e, −A/2], z ±B/2, darin `wandstreifen` x [−A/2 − e, −A/2 − e + s].
  - Gebläse x [A/2, A/2 + g], z ±B/2.
  - Aschetür x [A/2 − aL, A/2], z [B/2, B/2 + aT].
  - Mindestmaß x [A/2 − aL, A/2], z [B/2, B/2 + m] (nur wenn `m` ≠ `null`).
  - Nur Kessel haben Wartungsflächen. Verstellt durch `'wand'` (außerhalb der Innenfläche) und durch Grundflächen anderer Geräte, außer dem zugeordneten Aschebehälter in Aschetür- und Mindestmaß-Fläche und bei `'hinten'` in der Gebläse-Fläche.
  - P6 (`noetig_m`, `frei_m`, `durch`) nur, wenn die Aschetür-Fläche frei ist.
- Höhen nach AE-21/AE-34 (`lichteHoehe_m = lagen · lichteHoeheEineLage_m`). `zuordnung` greedy in Listenreihenfolge.
- P5: Die Mitte des zugeordneten Multizyklons liegt auf der Kesselachse (Abweichung ≤ `achsToleranz_m`) und auf der Gebläseseite hinter dem Kesselende.
- Vorschläge (AE-26, vom Kessel weg gerundet, lokale Lage in dm):
  - Multizyklon: x = ⌈(A/2 + g + L_MZ/2)·10 − 1e-6⌉, z = 0.
  - Aschebehälter `'seitlich'`: x = ⌊(A/2 − L_A/2)·10 + 1e-6⌋, z = ⌈(B/2 + B_A/2)·10 − 1e-6⌉ (B = Aufstellbreite).
  - Aschebehälter `'hinten'`: x = ⌊(A/2 + ü − L_A/2)·10 + 1e-6⌋ (ü = `ascheUeberstandHinten`), z = 0; liegt in der Gebläse-Fläche des eigenen Kessels, die er nicht verstellt (AE-31).
  - Danach mit der Kesseldrehung drehen (three.js `rotation.y`: x′ = x·cos θ + z·sin θ, z′ = −x·sin θ + z·cos θ), zur Kesselmitte addieren, gleiche Drehung wie der Kessel. Modell des Aschebehälters: das kleinste `at…` mit `volumen_l ≥ ascheVolumen_l`. Lage nicht frei → `freieLage`. `aufRaster_dm` bleibt fürs Ziehen, nicht für Vorschläge.

**Tests** (Werte aus Katalogmaßen und Formeln oben; Fachprüfer rechnet nach):
- `test_f1_grundflaeche`: `ak150` bei (0, 0), Drehung 0 → x ±1.19, z ±0.781; Drehung 90 → x ±0.781, z ±1.19.
- `test_a23_ueberlappung`: Zwei `ak30` bei x_dm 0 und 14 → zweites `ok: false`, `grund 'geraet'`, `mit 0`; bei x_dm 15 → ok (E1: Grundflächen-Länge 1440). Zwei `at40` bei x_dm 0 und 4 (Berühren) → ok.
- `test_a23_wand_aussen`: 1×1, `at40` bei x_dm 26 → ok; 27 → `'wand'`; 29 → `'aussen'`.
- `test_a23_drehen_abgewiesen`: Gerät nahe der Wand, Drehung ließe es herausragen → `ok: false`, Konfiguration unverändert (`toBe`).
- `test_a17_freie_lage`: leeres 2×1, `at40` → `{ x_dm: -57, z_dm: 26, drehung: 0 }`.
- `test_a17_kein_platz`: 1×1 mit zwei `ak1000` → drittes `'kein-platz'`.
- `test_a17_zu_viele`: 4×4 mit 8 `at40` → neuntes `'zu-viele'`.
- `test_a17_raster`: alle Lagen sind ganze Zahlen; `aufRaster_dm(0.24)` = 2, `(-0.26)` = −3, `(2.4015)` = 24.
- `test_m18_verkleinern`: 2×1 mit `at40` bei x_dm 50 → `aendereRaster(…, 1, 1)` → keine Geräte; bei x_dm 20 → bleibt.
- `test_f4_wartungsflaechen`:
  - `ak150` (0, 0), Drehung 0: Einschub x −2.518…−1.19, darin Wandstreifen x −2.518…−2.118; Gebläse x 1.19…1.99; Aschetür x −0.31…1.19 / z 0.781…2.181; Mindestmaß gleich groß wie die Aschetür-Fläche; alle frei in 2×1.
  - Drehung 90: Einschub z 1.19…2.518; Aschetür x 0.781…2.181, z −1.19…0.31.
  - z_dm 10 in 2×1: Aschetür verstellt durch `'wand'` bei z 2.879…3.181.
  - Ein anderes Gerät in der Gebläsefläche → verstellt durch dessen Index.
  - `ra30` hat 3 Flächen (kein Mindestmaß), `ak30` hat 4.
- `test_f2_f7_hoehe`: 1 Lage: `ak30` ok, `ra30` ok, `ak150` nicht ok mit `mitZweiLagenOk` true, `mc304` nicht ok, mit 2 Lagen ok; 2 Lagen: alle ok; Schwelle aus `masse.js`; `lichteHoehe_m` bei 2 Lagen = 2 · `lichteHoeheEineLage_m`.
- `test_f3_f5_zuordnung`: `ak150` + `mc202` + `at400` → beide zugeordnet; `ak150` + `at40` → `aschebehaelter: null` (P4); `ak150` allein → P3 und P4; `ak30` allein → nur P4; zwei `ak150`, ein `mc202` → zweiter Kessel P3.
- `test_f3_achse`: `mc202` bei x_dm 26, z 0 neben `ak150` (0, 0, 0) → kein P5; z_dm 5 → P5; auf der Einschubseite (x_dm −26) → P5.
- `test_vorschlaege`: Multizyklon zu `ak150` (0, 0, 0) → `{ modell 'mc202', x_dm 26, z_dm 0, drehung 0 }`; `ak150` bei Drehung 90 → `{ 'mc202', x_dm 0, z_dm -26, drehung 90 }`; Aschebehälter zu `ak150` (0, 0, 0) → `{ 'at400', x_dm 6, z_dm 12, drehung 0 }`; Aschebehälter zu `ra30` (0, 0, 0) → `{ 'at40', x_dm 11, z_dm 0, drehung 0 }` und kein P1 für `ra30`.
- `test_ae26_vorschlag_ohne_neue_warnung`: 4×4, 2 Lagen; für jeden der 19 Kessel × 4 Drehungen den Kessel allein bei (0, 0); ist `multizyklon` gesetzt → `fuegeGeraetEin(k, vorschlagMultizyklon(k, 0), Ende)`; dann den Aschebehälter-Vorschlag einsetzen. Erwartung: beide `ok`; `pruefhinweise` enthält für keinen Index P1, P5 oder P6; für Index 0 weder P3 noch P4.
- `test_a17_freie_lage_reihenfolge`: 1×1 mit einem Gerät, das bei Drehung 0 nirgends passt, bei 270 aber schon → Ergebnis hat Drehung 270 (erfüllt kein Katalog-Gerät das, mit einem nachgebauten Katalog-Eintrag im Test). `freieLage` für `at40` im leeren 2×1 bleibt `{ -57, 26, 0 }`.
- `test_geraete_max`: `geraeteMaxAnzahl()` = 8.
- `test_a17_freie_lage_wartung`: leeres 2×1, `ak30` → `{ x_dm: -40, z_dm: 15, drehung: 0 }` (Durchgang 1: Einschubfläche endet an der linken Innenwand, Mindestmaß-Fläche an der vorderen); 1×1 mit `ak1000` → Durchgang 2 greift, Ergebnis ist kollisionsfrei.
- `test_p6_mindestmass`: 2×1, `ak300` (0, 0, 0) → P6 `{ noetig_m 2.0, frei_m 1.937, durch 'wand' }`, kein P1; `ak300` bei z_dm −1 → kein P6; dazu ein nicht zugeordnetes `at40` bei (10, 26, 0) → P6 durch Index 1, `frei_m` 1.458 (Fachprüfer Runde 2: 2,4 − 0,942); ein zugeordnetes `at400` in der Fläche → kein P6.
- **[D1]** `test_spiegeln`: `spiegleGeraet` → Aschetür-Fläche liegt bei lokal −z, Grundfläche gleich, immer `ok`; Vorschlag `'seitlich'` liegt auf der gespiegelten Seite.
- `aufstellung-eigenschaften.test.js` – zufällige Folgen von 200 Aktionen (einfügen, verschieben, drehen, entfernen, Raster ändern, Lagen ändern) über alle Modelle: nach jeder Aktion alle Invarianten aus §4 erfüllt; abgewiesene Aktion → Eingabe unverändert; `pruefhinweise` wirft nie; verschieben und zurückschieben → gleiche Konfiguration.

**Randfälle:** Index außerhalb → `Error`; unbekanntes Modell → `Error`; Geräte und Wände sind unabhängig.
**Eskalation:** Ein Wert für eine Wartungsfläche ist laut Recherche nicht eindeutig zuzuordnen → Annahme kennzeichnen und melden.

---

## Bauplan P10 – Adresszeile v=2, Stückliste Geräte, Puffer (mittel)
**Dateien:** `src/logik/adresse.js`; `src/logik/stueckliste.js` (Bereich `geraeteZeilen`, `pufferEmpfehlung_l`); `src/logik/format.js`: `formatiereMassMm(b, l, h)` → `'1400 × 2180 × 1780 mm'` (ohne Tausenderpunkt); Tests `tests/logik/adresse-v2.test.js`, `stueckliste-geraete.test.js`.
**Nutzt:** P9 (`geraeteListe`, `fuegeGeraetEin`, `wandLagen`, `setzeLagen`), P7 (`eintrag`).
**Regeln:** AE-22. Prüfreihenfolge wie bisher; erlaubte Zeichen `[a-z0-9=&,x.-]`. Gerät `<modell>.<x>.<z>.<drehung>`. Zahl `/^-?(0|[1-9]\d{0,3})$/` ohne `-0`. Drehung ∈ {0, 90, 180, 270}. Aufbau über `setzeLagen` und `fuegeGeraetEin` in Listenreihenfolge. v=1 ohne `l`/`g`; v=2 mit allen sechs Schlüsseln, je genau einmal; immer die kleinste Version schreiben, die den Stand ausdrückt. AE-24: `g` nicht leer → zuerst Einträge zählen (Kommas + 1), mehr als `geraeteMax` → `ungueltig`, erst dann zerlegen; Modellname gegen `modelle()` prüfen, bevor `fuegeGeraetEin` aufgerufen wird. AE-25: Eine nicht minimale v=2-Adresse (1 Lage, keine Geräte) ist gültig.

**Tests:**
- `test_a11_v1_bleibt`: Konfiguration mit 1 Lage und ohne Geräte → exakt der bisherige v=1-Text.
- `test_a22_v2_schreiben`: 2×1 mit 2 Lagen → `'v=2&r=2x1&w=&d=0&l=2&g='`; 2×1, `ak30` bei (0, 0, 0) → `'v=2&r=2x1&w=&d=0&l=1&g=ak30.0.0.0'`.
- `test_a11_v2_rundreise`: 2000 Zufallskonfigurationen (Größe, Wände, Dach, Lagen, bis 8 Geräte) → `liesKonfiguration(schreibeKonfiguration(k))` = `{ status 'ok', konfig: k }`; jede Adresse ≤ 400 Zeichen.
- `test_a11_v2_manipuliert` – alle ergeben `ungueltig` und die Startkonfiguration, keiner wirft: Überlappung; Gerät außerhalb; unbekanntes Modell; Drehung 45; `x` = `01` bzw. `-0`; 9 Geräte; `l=3`; v=2 ohne `g`; v=1 mit `l`; doppeltes `g`; `g=ak30..0.0`; `g=ak30.0.0.0,`; Großbuchstaben; `g=AK30.0.0.0`; `'g=' + 'at40.0.0.0,'.repeat(40)`; `d=1` ohne alle Wände; `g=constructor.0.0.0`; `g=constructor.0.0.0,at40.0.0.0`; `'g=' + 'a,'.repeat(8) + 'a'` (9 Einträge).
- `test_a11_v2_nicht_minimal`: `liesKonfiguration('v=2&r=2x1&w=&d=0&l=1&g=')` → `status 'ok'`, `konfig` toEqual `erzeugeKonfiguration(2, 1)`; `schreibeKonfiguration(konfig)` → `'v=1&r=2x1&w=&d=0'`. Ebenso `'v=2&r=1x1&w=hinten-0&d=0&l=1&g='` → ok, Wand `hinten-0` gesetzt.
- `test_a20_geraetezeilen`: `ak150` → `{ bezeichnung 'RHK-AK 150 P', kennwert '150 kW', masse '1400 × 2180 × 1780 mm', geschaetzt false }`; `at400` → kennwert `'400 l'`, masse `'800 × 1000 × 900 mm'`, geschaetzt true; `mc202` → kennwert `'für 150–200 kW'`; `ak1000` → `'910 kW'`; Maße ohne Tausenderpunkt; kein `gewicht` in den Zeilen (AE-28).
- `test_f8_puffer`: `ak150` + `ak30` → 3600; `ak1000` → 18200; nur `at40` → `null`.

**[D1]** Gerät `<modell>.<x>.<z>.<drehung>.<0|1>` (letzter Teil = gespiegelt) statt vier Teilen; in allen Erwartungen oben `ak30.0.0.0` → `ak30.0.0.0.0`; in `test_a11_v2_manipuliert` zusätzlich: Spiegel-Teil `2` → `ungueltig`; nur vier Teile → `ungueltig`.

**Eskalation:** Ein versiegelter A11-Test wird rot → stoppen.

---

## Bauplan P11 – 3D statisch: Wandlagen, Dachaufbau, Gerätemodelle, Wartungsflächen (mittel)
**Dateien:** `src/ansicht3d/szene.js`, `geraete-modelle.js` (neu), `dach-modell.js` (neu), `beschriftung.js` (Höhenmaßkette); Tests `tests/ansicht3d/szene-auftrag2.test.js`, `geraete-modelle.test.js`, `dach-modell.test.js`.
**Nutzt:** `wandKoerper(…, lage)`, `wandLagen`, `dachQuader`, `dachAufbau`, `gesamtHoehe_m` (P8); `geraeteTeile`, `wartungsflaechen`, `hoehenPruefung` (P9); Tokens `geraete3d`, `wartung3d`, `dach3d`, `szene3d.wandlagenFuge` und die Darstellungsmaße des Designers.
**Liefert:** `baueSzenenInhalt` erweitert (Namen laut ARCHITEKTUR.md §6.2); `baueGeraetModell(teil) → THREE.Group`; `baueDachaufbau(aufbau) → THREE.Group`.
**Regeln:** Der Körper `dach` bleibt die Tragschicht; Attika, Gefälleschicht, Abdeckblech, Abläufe, Speier und Gefällepfeile kommen als eigene Namen dazu. Wände je Lage mit `userData.lage`; die Treffer-Körper der oberen Lage schalten denselben Abschnitt. Gerätemodelle nach Design §14: Teile bleiben im Grundriss innerhalb der Grundfläche (Ausnahmen: Stoker, Zellenradschleuse und Schleusenmotor liegen in der Einschubfläche zwischen Kessel-Stirnseite und Wandstreifen; Abgasrohr); ≤ 2000 Dreiecke je Gerät; geschätzte Geräte mit gestrichelter Kontur. Wartungsflächen als `'wartungsflaeche'`, verstellte Teile als `'wartung-verstellt'`. Höhenmaßkette bis `gesamtHoehe_m`. Wandstreifen als `'wandstreifen'`, Mindestmaß-Fläche als `'mindestmass'`. Dachfläche über `dachflaecheHoehe_m` (Kehle geneigt). **[D1]** Gespiegelte Geräte nach ARCHITEKTUR §6.2 „Nur bei D1“. Jedes Mesh trägt `userData.teil` mit den Namen aus ARCHITEKTUR §6.2 (AE-29).
**Tests** (Node, `beschriftung: false`, `Box3`):
- `test_a22_waende_2_lagen`: 2×1 voll, 2 Lagen → doppelt so viele `wand`; obere y 2.591…5.182.
- `test_a21_dachaufbau`: 2×1 voll + Dach: genau ein `dach` y 2.591…2.841 (wie versiegelt); `attika`-Oberkante 3.091; 2 `ablauf`, 1 `speier`; ohne Dach keins davon.
- `test_a15_geraet_im_grundriss`: für alle 27 Modelle × 4 Drehungen liegt der Hüllquader der geprüften Teile innerhalb von `geraetGrundflaeche` (Toleranz 1e-6), Unterkante y = 0. Geprüft: Kessel `sockel`, `korpus`, `geblaese`, `schaltkasten`; Multizyklon alle außer `stutzen`; Aschebehälter alle.
- `test_a15_teile_je_typ`: Die Menge der `userData.teil` enthält – Kessel: `sockel`, `korpus`, `tuer`, `schauglas`, `aschetuer`, `stoker`, `zellenradschleuse`, `geblaese`, `abgasrohr`, `schaltkasten`; Multizyklon: `fuss`, `zylinder`, `kegel`, `stutzen`, `aschetonne`; `at40`: `korpus`; fahrbare Behälter: `korpus`, `rad`, `buegel`.
- `test_a15_dreiecke`: jedes Gerätemodell ≤ 2000 Dreiecke.
- `test_a18_wartung`: `ak150` → 3 `wartungsflaeche`, 1 `wandstreifen`, 1 `mindestmass`; `ra30` → 3 `wartungsflaeche`, kein `mindestmass`; an der Wand verschoben → mindestens ein `wartung-verstellt`.
- `test_a15_einschub_im_bereich`: für alle 19 Kessel × 4 Drehungen liegt der Hüllquader von `stoker`, `zellenradschleuse`, `schleusenmotor` im Grundriss innerhalb der Einschub-Wartungsfläche (Toleranz 1e-6).
- `test_a21_kehle`: die Dachfläche im Modell hat an jedem Ablauf ihren tiefsten Punkt (Vergleich mit `dachflaecheHoehe_m`, 1e-6).
- `test_a19_hoehenmass`: Höhenmaßkette-Text `'3,091 m'` bei 1 Lage mit Dach.
**Randfälle:** versiegelte Szenen-Tests (A1–A4) bleiben grün; keine Texturen und keine Schatten.
**Eskalation:** Darstellungsmaße fehlen in den Tokens → stoppen und melden.

---

## Bauplan P12 – 3D-Bedienung (schwer)
**Dateien:** `src/ansicht3d/ansicht.js`, `szene.js` (nur Bereich Geister-Gerät, Auswahl-Kontur, Bodenrahmen, Abstandsmaße, Höhenlinie; der Bau aus P11 bleibt), `treffer.js` (`waehleGeraetTreffer`), bei Bedarf `animation.js`; Tests `tests/ansicht3d/aufstellung-treffer.test.js`, `aufstellung-ansicht.test.js` (mit der bestehenden three-/WebGL-Attrappe).
**Nutzt:** `verschiebeGeraet` (nur Gültigkeitsprüfung beim Ziehen), `aufRaster_dm`, `abstandZumInnenrand`, `hoehenPruefung`, `lichteHoehe_m`, `geraeteTeile` (P9).
**Liefert:** `erzeugeAnsicht(container, { verdeckung, aufstellung })` laut ARCHITEKTUR.md §6.2 – **keine neuen Methoden**.
**Regeln:** Auswahl per Klick/Tipp → `beiAuswahl(index)`, ins Leere → `beiAuswahl(null)`; Gerät verdeckt Kanten nach `waehleGeraetTreffer`. Ziehen: Maus auf jedem Gerät, Finger nur auf dem ausgewählten; Kamera währenddessen gesperrt; Bodenpunkt mit `aufRaster_dm`; gültig → Gerät folgt, sonst rotes Geister-Gerät und das echte bleibt an der letzten gültigen Stelle; beim Loslassen `beiVerschieben({ index, x_dm, z_dm })`, die Oberfläche entscheidet. `beiGeraetVorschau` nur bei Maus-Hover. Ausgewählt: Kontur, Bodenrahmen, Abstandsmaße. Höhenlinie bei zu hohem Gerät. Einschweben laut §6.2, Absinken beim Entfernen, Drehen und Lagen-Wechsel animiert, `prefers-reduced-motion` → sofort. `zustand()` bei jedem `zeige()`; Wartungsflächen nur, wenn `wartungZeigen`. `bildAufnehmen`: Auswahl-Kontur, Geister und Abstandsmaße nie im Bild; Wartungsflächen nur, wenn eingeschaltet.
**Tests:** `test_a17_geraet_treffer` (`[geraet 2 @3, wand @5]` → 2; `[wand @2, geraet 1 @4]` → `null`; `[]` → `null`); `test_a17_ziehen_rastet`; `test_a23_ziehen_ungueltig`; `test_a17_finger_nur_ausgewaehlt`; `test_a16_einschweben` (neues Gerät startet bei `einschwebenHoehe_m`; reduzierte Bewegung → sofort; Anzahl sinkt → keine Einschwebe-Animation); `test_ae23_ohne_aufstellung`; versiegelte A3/A5/A13-Tests bleiben grün.
**Im Browser:** Ziehen mit Maus und Finger, Geister, Einschweben (P16-Prüfliste).
**Eskalation:** neue Methode am Ansicht-Objekt nötig → stoppen und melden.

---

## Bauplan P13 – Reine Oberflächen-Funktionen (mittel)
**Dateien:** `src/oberflaeche/texte.js` (Ergänzung), `oberflaechen-texte.js` (Ergänzung), `aufstellung-plan.js` (neu); Tests `tests/oberflaeche/texte-auftrag2.test.js`, `aufstellung-plan.test.js`.
**Nutzt:** `geraeteListe`, `pruefhinweise`, `zuordnung`, `hoehenPruefung`, `abstandZumInnenrand`, `wartungsflaechen`, `innenflaeche`, `geraeteTeile` (P9); `geraeteZeilen`, `pufferEmpfehlung_l`, `wandlagenZeile` (P8/P10); `wandLagen`, `gesamtHoehe_m`; `formatiereLaenge`, `formatiereMassMm`.
**Liefert:** ARCHITEKTUR.md §6.2 für `texte.js` (inkl. `einsetzenKnopf(konfig)`), `oberflaechen-texte.js` und `aufstellung-plan.js`.
**Regeln:** Texte wörtlich aus Design §16; `pruefhinweisTexte` bietet „Auf 2 Wandlagen umstellen“ nur bei 1 Lage und `mitZweiLagenOk`; Positionstext mit 2 Nachkommastellen; `pfeilVerschiebung`: ↑ = hinten = −z, Umschalt = 10 dm.
**Tests:** `test_m15_texte` (vier Fassungen §16.2); `test_m16`; `test_m17`; `test_m18` (Einzahl/Mehrzahl); `test_p1_bis_p6` (P6-Text wörtlich aus DESIGN §16.3, Werte `noetig_m`/`frei_m` mit 2 Nachkommastellen; **[D1]** Ansage und Text zu „Spiegeln“ aus §16); `test_p2_aktion` (`ak150` bei 1 Lage → `'zwei-lagen'`, bei 2 Lagen kein P2); `test_a22_hilfetext` (`'Raumhöhe außen 2,591 m'` / `'5,182 m'`); `test_a17_position` (`'Abstand links 0,80 m · vorne 0,40 m'`); `test_plan` (`planGeometrie(2×1, 300)`); `test_pfeil` (`('hinten', false)` → `{ dx_dm: 0, dz_dm: -1 }`; `('rechts', true)` → `{ dx_dm: 10, dz_dm: 0 }`); `test_f8_text` („Puffer-Empfehlung: etwa 3.600 l (20 l je kW)“); `test_h11_einsetzen_knopf` (7 Geräte → `{ aktiv: true, hinweis: null }`; 8 Geräte → `{ aktiv: false, hinweis: 'Höchstens 8 Geräte je Haus.' }`, Text wörtlich aus DESIGN §16.1, Zahl aus `geraeteMaxAnzahl()`). Alle übrigen Texte gegen DESIGN §16 (jetzt vollständig) abgleichen, auch „{Typ} ausgewählt · Werkzeuge ↓“ und Abstandsmaße mit 2 Nachkommastellen.
**Eskalation:** Text fehlt in §16 → stoppen und melden.

---

## Bauplan P14 – Export: Schriftfeld mit Wandlagen, Geräteblock, Prüfhinweisen (mittel)
**Dateien:** `src/export/layout.js`, `schriftfeld.js`, `export.js`; Tests `tests/export/auftrag2-layout.test.js`, `auftrag2-schriftfeld.test.js`.
**Nutzt:** `wandlagenZeile`, `geraeteZeilen` (P8/P10); Tokens `export.$auftrag2`, `export.schriftfeldGeraete*`.
**Liefert:** `exportLayout(inhalt = {})` mit `{ wandlagen?, geraeteAnzahl?, pruefhinweise? }`, `exportAufnahmeVorgabe(inhalt = {})`, `zeichneSchriftfeld(…, zusatz = null)`, `exportiere(…, hilfen, zusatz = null)` mit `zusatz = { wandlagenZeile, geraeteZeilen, pruefhinweise }` laut §6.2 (AE-27, kein Feld `geraete`).
**Regeln:** Ohne Argument bzw. ohne `zusatz` exakt das bisherige Verhalten (versiegelte A7-Tests); Schriftfeld wächst nach oben; höchstens `export.schriftfeldGeraeteMax` Geräte, danach „und {n} weitere“; bei Schätzung „≈ “ vor den Maßen und Fußnote aus §16.5; Prüfhinweis-Zeile nur bei n > 0.
**Tests:** `test_a7_grundwert_unveraendert` (`exportLayout()` und `exportLayout({})` → Schriftfeld genau bei 1040 | 568, 520 × 392, 7 Zeilen; `exportAufnahmeVorgabe()` unverändert); `test_a20_layout_wachsen`; `test_a20_geraeteblock` (8 Geräte → 6 Zeilen + „und 2 weitere“; 6 Geräte → keine „weitere“-Zeile; `at400` mit „≈“; Fußnote; alles innerhalb der Fläche); `test_a22_wandlagen_zeile` (nur `exportLayout({ wandlagen: true })` hat eine 8. Zeile; Unterkante bleibt, Schriftfeld wächst nach oben); versiegelte A7-Tests bleiben grün.

---

## Bauplan P15 – Oberfläche DOM (schwer)
**Dateien:** `src/oberflaeche/heiztechnik-dom.js` (neu); `schema-dom.js` (Geräte im Grundriss, Ziehen); `schriftfeld-dom.js` (Zeile `schriftfeld-wandlagen` nach Plattenmaß, Geräteblock, Prüfhinweis-Zeile); `app.js` (Wandlagen-Umschalter, Abschnitt **4 Heiztechnik** als letzter Abschnitt **unter** „3 Speichern“ – Speichern bleibt unverändert, versiegelter Test –, Knopf `zu-speichern`, Auswahl-Zustand, Rückgängig, `aufstellung`-Optionen für `erzeugeAnsicht`, Export mit `zusatz` (`geraeteZeilen`)); `stil.css`; Tests `tests/oberflaeche/app-auftrag2.test.js`, `heiztechnik-dom.test.js` (jsdom, **neue** Fake-Ansicht, die `optionen.aufstellung` aufzeichnet).
**Nutzt:** P13, P14, P8–P10; Ansicht nur über die Schnittstelle (P12 per Attrappe).
**Regeln:** Design §12–§13, §16, §17; Testkennungen exakt aus ARCHITEKTUR.md §5 (Teil Auftrag 2); abgewiesene Aktion → Konfiguration bleibt (M15/M16); Rückgängig stellt die vorige Konfiguration wieder her, wenn seitdem nichts geändert wurde, sonst `fuegeGeraetEin` an alter Stelle (abgewiesen → M15); Prüfhinweis-Aktionen `setzeLagen(k, 2)` bzw. `fuegeGeraetEin(k, vorschlag…, ende)`; Tastatur R/Entf/Esc/Pfeile (**[D1]** zusätzlich Spiegeln, Taste laut DESIGN); **AE-23:** in Abläufen ohne Geräte keine zusätzlichen `zeige`-Aufrufe.
**Tests:** `test_a22_umschalter`; `test_a14_auswahl` (27 Optionen, `at400` „geschätzt“); `test_a17_einsetzen`; `test_a17_steuerkreuz`; `test_a23_drehen_abgewiesen`; `test_m17_rueckgaengig`; `test_p2_knopf`; `test_p3_p4_knoepfe`; `test_m18`; `test_a18_schalter`; `test_a17_3d_rueckrufe`; `test_a20_schriftfeld`; `test_ae23_ohne_geraete_keine_zusatzaufrufe`; `test_a11_projektname_nicht_in_v2`; `test_a14_abschnitte` (Überschriften in DOM-Reihenfolge „1 Bodenplatte“, „2 Wände“, „3 Speichern“, „4 Heiztechnik“); `test_h11_hoechstzahl` (nach 8 Geräten `geraet-einsetzen` `disabled`, `geraete-hoechstzahl` sichtbar mit „Höchstens 8 Geräte je Haus.“; nach Entfernen eines Geräts wieder aktiv und `hidden`); `test_zu_speichern` (ohne Geräte kein `zu-speichern`; ab 1 Gerät vorhanden; Klick setzt Fokus auf `projekt-eingabe`); `test_a17_ziehen_grundriss` (pointerdown/move/up auf `plan-geraet-0` verschiebt gerastet; ins andere Gerät gezogen → Lage unverändert + M15); `test_a20_schriftfeld_weitere` (Bildschirm-Schriftfeld mit 5 Geräten → 4 Zeilen + „und 1 weitere“). `pruefhinweiszeile` mit `data-nr="P6"` erscheint im Fall aus `test_p6_mindestmass`; **[D1]** `test_spiegeln_knopf` (`geraet-spiegeln` spiegelt das ausgewählte Gerät, Adresse enthält `.1`). Kennungen: Listenzeilen `geraetezeile-<index>`, Prüfhinweise `pruefhinweiszeile`.
**Randfälle:** ohne WebGL alles über Grundriss und Steuerkreuz; Handy-Auswahlleiste `auswahl-leiste`.
**Eskalation:** versiegelte Tests rot, neue Logik-Funktion oder Ansicht-Methode nötig → stoppen und melden.

---

## Bauplan P16 – Zusammenschluss und Browser-Prüfliste (mittel)
**Dateien:** `tests/zusammenspiel/auftrag2.test.js`, `tests/zusammenspiel/auftrag2-export.test.js`; Prüfliste als Datei im Scratchpad (der Projektleiter übernimmt sie nach `docs/pruefliste-browser-auftrag2.md`); `src/main.js` nur falls nötig.
**Tests:** jsdom-Ablauf mit echter Szene: 2 Lagen → `ak150` einsetzen (`geraet` + 3 `wartungsflaeche` + `wandstreifen` + `mindestmass`) → P3/P4 lösen (`mc202` in der Kesselachse, `at400`; danach weder P1, P5 noch P6) → verschieben, drehen (abgewiesen und gültig) → Dach (`attika`, `ablauf`) → Adresse v=2 → Neustart mit dieser Adresse = derselbe Stand → Platte verkleinern → M18. Node: Export mit Geräteblock, „≈“ bei `at400`. Alter v=1-Link aus Auftrag 1 lädt unverändert.
**Prüfliste (Browser):** A14–A23 mit Maus und Finger (390 × 844); Einschweben, Ziehen mit Geister-Gerät, Drehen, Rückgängig; Wartungsflächen ein/aus, auch im Export; Höhenlinie bei 1 Lage; Dach aus Fußgängersicht und von oben; Export PNG/PDF mit Geräteblock; alte Links; CSP-Konsole leer; 8 Geräte flüssig.
**Eskalation:** Fehler liegt in einem Modul → Befund mit Paket melden.

---

## Prüf-Schwerpunkt
1. **Gerät an der Wand drehen oder in ein anderes Gerät ziehen** → abgewiesen, Lage unverändert, M15 mit richtigem Grund; Finger dreht beim Kamera-Wischen kein Gerät. P9, P12, P15.
2. **Platte verkleinern bzw. Wandlagen 2 → 1 mit Geräten** → passende Geräte bleiben, andere entfallen mit M18; Höhenwarnung mit Knopf „Auf 2 Wandlagen umstellen“. P9, P13, P15.
3. **Alter Link (v=1) und manipulierter v=2-Link** → v=1 lädt unverändert; v=2 manipuliert → Start + M14. P10.
4. **Großes Dach (4×4, 2 Lagen)** → Anschlusshöhe ≥ 0,15 m (Reserve nur 2,8 mm), Abläufe ≥ 0,30 m, Kehle ≥ 1 %, Fläche ≥ 2 %; umbauter Raum stimmig zu Entscheidung C. P8.
5. **Kessel ab 150 kW ohne Zubehör und mit Multizyklon neben statt hinter dem Kessel** → P3/P4/P5, Lösungsknöpfe; geschätzte Aschebehälter überall als geschätzt erkennbar; Lösungsknopf erzeugt keine neue Warnung (AE-26). P9, P13, P14, P11.
6. **Kessel neu einsetzen** → steht so, dass Einschubfläche und Mindestmaß frei sind, wenn irgendwo Platz ist (AE-32); sonst kollisionsfrei mit Warnung. P9, P15.
