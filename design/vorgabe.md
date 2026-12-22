# Design-Vorgabe – Heizhaus-Konfigurator

Stand: 2026-12-02 · Pflege: Designer

> **2026-12-21: §1 (Richtung), §3 (Orange als Knopf), §4 (nur Systemschriften), §5 (Radien) und die Lage von Meldung, Schriftfeld, Bedienhinweis und Ansichts-Knöpfen in §6 sind durch `docs/DESIGN.md` §23 ersetzt.** Bausteine und Zustände gelten sonst weiter, mit 32 px Höhe am Desktop. · Werte: `design/tokens.json` (einzige Quelle; im Code keine eigenen Farb-/Pixelwerte)

## 1. Gestaltungsrichtung: „Werkplan“
Die Oberfläche wirkt wie ein sauberer Ausführungsplan auf hellem Papier: Graphit-Text, feine Linien, Maßketten, ein Schriftfeld unten rechts – und **genau eine Signalfarbe (Signalorange)**, die immer heißt: „hier kannst du etwas tun“ (freie Kante, nächster Schritt).

Warum: Simon ist Anlagenplaner, liest täglich Pläne und zeigt das Ergebnis Kunden. Eine Plan-Optik ist ihm sofort vertraut, wirkt vor dem Kunden seriös und ist ohne Anleitung lesbar. Orange ist auf Baustellen die Farbe für Markierungen – passt zur Bedeutung „freie Kante“.

Ausdrücklich nicht: lila/blaue Verläufe, Glas-Effekte, Kachelraster mit Riesenzahlen, runde Pillen-Knöpfe, Emojis, dunkles „Gaming“-Thema, Schatten auf jeder Karte, Inter/Standard-Schrift ohne Grund.

## 2. Erkennungsmerkmal: das Schriftfeld
Die Stückliste ist als **Schriftfeld** gestaltet wie unten rechts auf einem technischen Plan (Rahmen 1 px `text`, innere Linien `linie`, Kopf mit Projektname aus dem Feld „Projekt“ – leer: „Heizhaus – Konfiguration“ –, darunter Datum und Plattenkennung „2 × 1“ in `familieZahl`). Dasselbe Schriftfeld steht 1:1 im PNG und PDF. So sieht der Kunde auf dem Ausdruck dasselbe wie am Bildschirm.

Unterstützend (kein zweites Merkmal, sondern Fachsprache): **Maßketten** an zwei Plattenkanten in der 3D-Ansicht (Länge und Breite, z. B. „12,116 m“), Linie mit 45°-Schrägstrichen an den Enden wie im Bauplan.

## 3. Farben
Siehe `tokens.json → farbe` und `szene3d`. Regeln:
- **Akzent (Signalorange) nur für:** freie Kanten in 3D und im Schema, Hinweisleiste „Nächster Schritt“, den Dach-Knopf, sobald er aktiv ist. Nirgends sonst (keine orangen Überschriften, Icons, Rahmen).
- Primärknopf-Standard ist **Graphit** (`text` mit weißer Schrift). Orange wird ein Knopf nur, wenn er der jetzt fällige nächste Schritt ist (Dach aufsetzen).
- Bedeutung nie nur über Farbe: freie Kante = orange **und** gestrichelt im Schema **und** Text „frei“; gesetzte Wand = grau gefüllt **und** Text „Wand“.
- Markierungen, Vorschau und Maßlinien in 3D unbeleuchtet rendern, sonst kippt der Kontrast je nach Blickwinkel.

## 4. Schrift
- **Nur Systemschriften** (Entscheidung Projektleiter): Text-Stapel „Segoe UI / system-ui / Roboto …“ (400/600) für alles, Festbreiten-Stapel „Consolas / ui-monospace …“ nur für Schriftfeld-Kopf und Maßzahlen in 3D. Keine Schriftdateien, nichts von fremden Servern (A8). Der Werkplan-Charakter entsteht aus Linien, Schriftfeld, Maßketten und der einen Signalfarbe – nicht aus einer Sonderschrift.
- Alle Zahlen tabellarisch (`tabular-nums`), rechtsbündig in der Stückliste, Einheit in `textLeise` direkt dahinter.
- Zahlenformat deutsch: Komma als Dezimaltrennzeichen, schmales Leerzeichen vor Einheit. Längen 3 Nachkommastellen („6,058 m“), Flächen 2 („73,40 m²“), Raum 2 („226,88 m³“, nur mit Dach, sonst „–“). Mal-Zeichen „ד, nicht „x“.

## 5. Abstände und Raster
4er-Raster: 4 / 8 / 12 / 16 / 24 / 32 / 48 px. Innenabstand Abschnitt 16 px, zwischen Abschnitten 24 px, zwischen Feld und Beschriftung 8 px. Radien 2–4 px.

## 6. Bausteine
Jeder Baustein hat die Zustände: normal, Hover (nur Maus), gedrückt, Fokus (Ring `fokus` 2 px + 2 px Abstand, immer sichtbar bei Tastatur, `:focus-visible`), deaktiviert (Grund `gesperrt`, Text `textLeise`, Mauszeiger „nicht erlaubt“, **mit Begründungstext daneben**).

| Baustein | Varianten | Aussehen / Regeln |
|---|---|---|
| **Knopf** | `primaer` (Graphit), `naechsterSchritt` (Orange), `sekundaer` (Rahmen `linieStark`, Grund `flaeche`), `still` (nur Text, unterstrichen bei Hover) | Höhe 44 px (Handy 48), Radius 2, Text 15/600, Innenabstand 0 16 px. Läuft etwas: Text wechselt („PDF wird erstellt …“), Knopf gesperrt, `aria-busy`. Ein Drehkreis ist **nicht** Pflicht (entschieden 2026-12-02: der Export dauert meist unter einer Sekunde, der Textwechsel genügt). |
| **Stepper** (Plattengröße) | – | Beschriftung über dem Feld („Länge (Wandlängen)“), darunter `[–] 2 [+]`: zwei Knöpfe 44×44 px, Zahl 22/600 mittig, darunter Maß in `textLeise` („12,116 m“). Bei 1 ist „–“ gesperrt, bei 4 „+“. Tastatur: Pfeil hoch/runter auf dem Feld ändert den Wert. Rolle `spinbutton` mit Min 1, Max 4. |
| **Grundriss-Schema** | – | Draufsicht der Platte als SVG, Seiten V(orne)/R(echts)/H(inten)/L(inks). Jeder Kantenabschnitt ist ein eigener **Knopf** (Dicke 44 px, Länge ≥ 44 px), Ecken als nicht klickbare 44×44-Quadrate. Frei = gestrichelter Rahmen 2 px `akzent`, Grund `akzentHell`, kleiner Text „frei“ nicht nötig, Name per Bildschirmleser. Wand = gefüllt `wand`, Kontur `wandKante`. Hover/Fokus = Ring `fokus` als **vollständiges Rechteck** 2 px mit 2 px Abstand um den ganzen Abschnitt (darf nicht abgeschnitten werden – Schema-Behälter mit 4 px Innenabstand bzw. ohne Beschnitt); dieselbe Kante wird in 3D mit `fokus3d` umrandet. Innenfläche: Platte `platte` mit Maßangabe „12,116 × 6,058 m“. `aria-pressed` true/false, Name z. B. „Vorne, Abschnitt 2 von 2: frei – Wand setzen“. Pfeiltasten wandern im Uhrzeigersinn über die Abschnitte, Enter/Leertaste schaltet. |
| **Hinweisleiste „Nächster Schritt“** | `akzent`, `erfolg` | Ein Satz, links 4 px Balken in Akzent-/Erfolgsfarbe, Grund `akzentHell`/`erfolgHell`. Steht immer über den Bedienschritten, `aria-live="polite"`. |
| **Meldung (Toast)** | `erfolg`, `warnung`, `fehler` | **Desktop: oben links in der 3D-Fläche**, 16 px vom Rand, Breite bis `masse.meldungBreiteMax_px` (480 px) – nie über dem Schriftfeld (unten rechts) oder dem Bedienhinweis (unten links). **Handy: volle Breite minus 2 × 16 px, unten in der 3D-Fläche angedockt** (16 px Abstand zur Unterkante der Szene), höchstens 3 Zeilen Text bei 390 px. Geändert 2026-12-02 nach Treue-Prüfung (vorher unten mittig: überdeckte das Schriftfeld; Handy: zu schmal, 7 Zeilen). Grund `*Hell`, linker Balken 4 px, Symbol + Text 15 px, Schließen-Knopf 44×44. Erfolg/Warnung verschwinden nach 6 s (nicht bei Hover/Fokus), Fehler bleibt bis geschlossen. `role="status"` (Fehler: `role="alert"`). Höchstens eine Meldung gleichzeitig, neue ersetzt alte. |
| **Schriftfeld** (Stückliste) | `bildschirm`, `export` | Tabelle mit Kopf (Zeile 1: Projektname 15/600, einzeilig, bei Überlänge „…“, voller Name als Tooltip; Zeile 2: Datum links, Kennung **bündig rechts** in `familieZahl` 12 px; die Linie unter Zeile 2 (2 px `text`) läuft über die **ganze Breite**) und 7 Zeilen. Breite am Desktop `masse.schriftfeldBildschirmBreite_px` (340 px), in der Bedienleiste volle Leistenbreite, nie breiter als der Behälter; Bezeichnungen brechen bei 340 px nicht um. Zeilen: Plattenmaß, Wände, Grundfläche, Dachfläche, Umbauter Raum (brutto), Innenraum (lichte Maße), Flachdach. Bezeichnung links 13 px `textLeise`, Wert rechts 17/600 tabellarisch. Echte `<table>` mit `<th scope="row">`. Wert-Änderung: Zeile 1 s lang Grund `akzentHell` (bei reduzierter Bewegung ohne Übergang, nur sofortiger Wechsel). |
| **Ansichts-Knöpfe** | – | Über der 3D-Fläche oben rechts, quadratisch 44×44, Grund `flaeche`, Schatten `schwebend`: „Ansicht zurücksetzen“ (Symbol Haus-Umriss + Tooltip/aria-label), „Draufsicht“, „Hilfe zur Bedienung“ (?). |
| **Bedienhinweis Szene** | Maus, Touch | Unten links in der 3D-Fläche, 13 px `textLeise` auf halbtransparentem `flaeche` (90 %): Maus „Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen“; Touch „1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand“. Verschwindet erst nach der ersten **tatsächlichen** Kamerabewegung (Drehen, Verschieben oder Zoomen hat die Ansicht verändert – OrbitControls-Ereignis „change“ nach Nutzereingabe), **nicht** schon beim reinen Klick/Tipp auf eine Kante („start“). Über „?“ wieder abrufbar. |
| **Zeiger-Schild** (nur Maus) | – | Folgt dem Mauszeiger mit 16 px Versatz nach rechts oben, Grund `text`, Schrift `weiss` 13 px, Innenabstand 4 × 8 px, Radius 2. Nur über freien Kanten/Wänden sichtbar. (So gebaut und bei der Treue-Prüfung bestätigt.) |
| **Eingabefeld** (Projekt) | – | Beschriftung darüber (13/600 `text`), Feld 44 px hoch (Handy 48), Grund `flaeche`, Rahmen 1 px `linieStark`, Radius 2, Text 15 px (Handy 16 px), Platzhalter `textLeise`. Darunter Hilfetext 13 px `textLeise`, rechts davon der Zähler ab `masse.projektZaehlerAb` Zeichen. Fokus: Ring `fokus`. `maxlength` = `masse.projektMaxZeichen`. Hilfetext per `aria-describedby` verbunden. |
| **Ersatzfläche** (Szene nicht möglich) | `laden`, `keinWebgl`, `verloren` | Füllt die 3D-Fläche, Grund `szene3d.hintergrund`. Textblock höchstens 44 Zeichen breit; Symbol Warndreieck 24 px in `fehler`, erster Satz kräftig. **Desktop: Textblock oben links** (32 px vom linken Rand, 96 px von oben) – nie unter dem schwebenden Schriftfeld. Handy: mittig in der Szene. Ansichts-Knöpfe (Zurücksetzen, Draufsicht) und Bedienhinweis sind bei `keinWebgl`/`verloren` **ausgeblendet**, „?“ bleibt. |

### Bausteine Auftrag 2 (Heiztechnik, Wandlagen)
| Baustein | Varianten | Aussehen / Regeln |
|---|---|---|
| **Umschalter** (Wandlagen) | 2 Optionen | Zwei aneinanderstoßende Knöpfe 44 × 44 px, gewählt: Grund `text`, Schrift `weiss`; nicht gewählt: wie `sekundaer`. Rolle `radiogroup`/`radio`, Pfeiltasten wechseln. Beschriftung darüber, Hilfetext darunter. |
| **Auswahlfeld** (Gerät) | – | Natives `select` 44 px (Handy 48), Rahmen `linieStark`, Gruppen per `optgroup`. Darunter Vorschauzeile 13 px `textLeise` mit Maßen; Zahlen tabellarisch. |
| **Kennzeichen „geschätzt“** | – | Kleines Etikett 12 px `textLeise`, Rahmen 1 px **gestrichelt** `linieStark`, Radius 2, Innenabstand 0 × 4 px. Tooltip und zugänglicher Name: „Maße vom Hersteller nicht veröffentlicht – im Modell geschätzt.“ Im Schriftfeld statt Etikett das Zeichen „≈“ vor dem Maß. |
| **Geräteliste** | normal, ausgewählt, mit Warnung | Zeilen `masse.geraetZeileHoehe_px` (56 px), Trennlinie `linie`. Zeile 1: Typ · kW (15/600), Zeile 2: Maße 13 px `textLeise` + ggf. Kennzeichen. Rechts Warndreieck 20 px `warnung`, wenn Prüfhinweis offen. Ausgewählt: linker Balken 4 px `fokus`, `aria-selected`. Rolle `listbox`. |
| **Steuerkreuz** | – | 3 × 3-Raster, vier Pfeilknöpfe 44 px (Handy 48), Mitte leer. Pfeil-Symbole 1,5 px Strich. Halten = Wiederholung (400 ms Verzögerung, dann alle 100 ms). Daneben Positionstext 13 px tabellarisch. |
| **Prüfhinweis** | `warnung`, `hinweis` | Zeile mit Symbol (Warndreieck `warnung` bzw. „i“ `textLeise`) + Satz 13 px; Lösungsknopf `sekundaer`, 44 px hoch (Handy 48), unter dem Satz. |
| **Auswahlleiste** (Handy, in der 3D-Fläche unten) | – | Volle Breite minus 2 × 16 px, 44 px hoch, Grund `flaeche`, Schatten `schwebend`, Text „{Typ} ausgewählt“ + Knopf „Werkzeuge ↓“. Verschwindet, wenn nichts ausgewählt ist. Liegt über dem Bedienhinweis; eine Meldung hat Vorrang und steht darüber. |

## 7. Symbole
Nur einfache Linien-Symbole, 1,5 px Strich, 20 px, Farbe = Textfarbe: Haus-Umriss (Ansicht zurücksetzen), Quadrat-von-oben (Draufsicht), Fragezeichen, Pfeil-nach-unten-in-Schale (Download), Haken, Ausrufezeichen-Dreieck, Kreuz. Als Inline-SVG, keine Symbol-Schrift, keine fremden Symbol-Server.

## 8. Pflichtboden (gilt für jeden Baustein)
- Alles per Tastatur bedienbar; die 3D-Fläche ist ein Zusatz, die **Wände lassen sich vollständig über das Grundriss-Schema setzen** (auch ohne WebGL).
- Fokus immer sichtbar (Ring `fokus`), Reihenfolge = Lesereihenfolge der Bedienleiste.
- Jedes Feld hat eine sichtbare Beschriftung; Symbol-Knöpfe ein `aria-label`; die 3D-Fläche hat `role="img"` mit `aria-label`, das den Stand beschreibt („Heizhaus 2 × 1, 4 von 6 Wänden, ohne Dach“).
- Kontraste: Text ≥ 4,5:1, Bedienelemente/Grafik ≥ 3:1 (gerechnet, siehe tokens.json).
- Klickflächen ≥ 44 × 44 px; in 3D über Trefferband + Finger-Toleranz (siehe DESIGN.md, Abschnitt Treffsicherheit).
- `prefers-reduced-motion`: keine Kamerafahrten, kein Einblenden, kein Puls.
- Sprache der Seite `de`, Titel „Heizhaus-Konfigurator“.
