# DESIGN – Heizhaus-Konfigurator

Stand: 2026-12-02 · Modus: Entwurf + Vorgabe · Designer
**Ab 2026-12-21 gilt für Aufbau, Optik und Dichte §23 „Profi-Oberfläche“ (am Ende dieser Datei); wo §23 abweicht, geht es den älteren Abschnitten vor.**
Bezieht sich auf: `docs/lastenheft.md` (A1–A8), `docs/plan.md`
Werte: `design/tokens.json` · Bausteine und Regeln: `design/vorgabe.md` · Skizzen: `design/skizze-desktop.svg`, `design/skizze-handy.svg`, `design/skizze-kanten.svg`, `design/skizze-export.svg` – Skizzen zeigen Anordnung; Texte darin können gekürzt sein. **Verbindlich sind die Texte in §8.** `skizze-desktop.svg` und `skizze-handy.svg` stammen aus dem Stand vor Stopp 2 und zeigen Projekt-Feld, „Alle Wände setzen“ und die 7. Schriftfeld-Zeile noch nicht – dafür gelten die Text-Skizzen in §3; `skizze-export.svg` ist aktuell.

---

## 1. Kontext
Simon (Anlagenplaner Heizhäuser/Fernwärme) stellt am Büro-PC oder unterwegs auf dem Handy in ein bis zwei Minuten ein Heizhaus aus Container-Wandmodulen zusammen – oft, um es einem Kunden direkt zu zeigen oder als PDF zu schicken. Er ist Fachmann, will aber keine Anleitung lesen.
Wichtigste Aufgabe: **Wände schnell und treffsicher an die Kanten setzen und das Ergebnis vorzeigbar ausgeben.**
Folge für die Gestaltung: Die 3D-Ansicht ist die Bühne (groß), die Bedienung bleibt knapp und immer in derselben Reihenfolge (Platte → Wände → Dach → Speichern), jeder Schritt meldet sofort zurück.

## 2. Gestaltungsrichtung
**„Werkplan“**: helles Planpapier, Graphit, feine Linien, Maßketten, Schriftfeld – und genau eine Signalfarbe (Orange) für „hier kannst du etwas tun“. Begründung und Verbote: `design/vorgabe.md` Abschnitt 1.
**Erkennungsmerkmal:** die Stückliste als **Schriftfeld** wie auf einem technischen Plan – am Desktop unten rechts in der 3D-Ansicht, im PDF/PNG an derselben Stelle.

---

## 3. Bildschirmaufbau
> Ersetzt durch §23.2 (Desktop) und §23.3 (Handy) – hier nur noch zur Geschichte.

Es gibt **einen** Bildschirm mit festen Bereichen. Kein Seitenwechsel, keine Dialoge außer der Hilfe.

### 3.1 Desktop (ab 900 px Breite; Referenz 1280 × 800) – Skizze `design/skizze-desktop.svg`
```
+------------------------------------------------------------------------------------------+
| Heizhaus-Konfigurator                    Container-Wandmodule 6,058 × 2,591 m (ISO 20′)  |  Kopfleiste 52 px
+-------------------------------------------------------------+----------------------------+
|                                               [⌂] [▢] [?]   | NÄCHSTER SCHRITT           |
|                                                             | ▌Setzen Sie Wände an die   |
|            3D-ANSICHT (Bühne)                               | ▌orangen Kanten. 2 von 6 W.|
|                                                             | [ Flachdach aufsetzen ]    |  gesperrt +
|        ____________ 12,116 m ____________                   |  Noch 4 Kanten ohne Wand.  |  Begründung
|       /  orange Kante  /  Wand  /                           |----------------------------|
|      /________________/________/                            | 1  BODENPLATTE             |
|                                                             | Länge         Breite       |
|                                                             | [–]  2  [+]   [–]  1  [+]  |
|                                                             | 12,116 m      6,058 m      |
|                                                             |----------------------------|
|                                    +----------------------+ | 2  WÄNDE                   |
|                                    | Heizhaus Nahwärme N… | |     H1    H2               |
|                                    | 02.12.2026      2×1  | |  L1 [ Platte  ] R1         |
|                                    | Plattenmaß 12,116 ×  | |     V1    V2               |
|                                    | Wände         2 / 6  | |  Abschnitt wählen =        |
|  Linke Maustaste: drehen ·         | Grundfläche  73,40 m²| |  Wand setzen oder entfernen|
|  Rechte: verschieben · Rad: zoomen | Dachfläche        –  | | [   Alle Wände setzen    ] |
|                                    | Umb. Raum (brutto) – | |----------------------------|
|                                    | Innenraum (licht)  – | | 3  SPEICHERN               |
|                                    | Flachdach      nein  | | Projekt                    |
|                                    +----------------------+ | [z. B. Heizhaus Nahwärme…] |
|                                                             | Erscheint im Schriftfeld … |
|                                                             | [↓ PNG]   [↓ PDF]          |
+-------------------------------------------------------------+----------------------------+
          3D-Fläche: Rest der Breite (≈ 912 px)                   Bedienleiste 368 px, scrollt
```
- **Bedienleiste rechts** (368 px, eigener Scrollbereich, Grund `papier`): Statusleiste mit Dach-Knopf → 1 Bodenplatte → 2 Wände (Grundriss-Schema) → 3 Speichern (Projekt-Feld + PNG/PDF). Mit „Alle Wände setzen“ und dem Projekt-Feld passt die Leiste bei 800 px Höhe **nicht mehr ganz** ohne Scrollen: Statusleiste, Bodenplatte und Grundriss bleiben sichtbar, „3 Speichern“ wird gescrollt. Das ist gewollt (Speichern ist der letzte Schritt); die Statusleiste nennt ihn, sobald das Dach liegt.
- **Schriftfeld** schwebt unten rechts in der 3D-Fläche (Breite `masse.schriftfeldBildschirmBreite_px` = 340 px, Abstand 16 px zum Rand, Schatten `schwebend`). Die Kamera-Einpassung muss das Modell so legen, dass es nicht unter dem Schriftfeld liegt – Regel und Maße in `tokens.json → szene3d.kamera.$einpassen`.
- Ansichts-Knöpfe oben rechts in der 3D-Fläche, Bedienhinweis unten links.

### 3.2 Handy hochkant (unter 900 px Breite; Referenz 390 × 844) – Skizze `design/skizze-handy.svg`
```
+------------------------------+
| Heizhaus-Konfigurator    [?] |  Kopfleiste 48 px
+------------------------------+
|                    [⌂] [▢]   |
|   3D-ANSICHT                 |  52svh (300–480 px), bleibt oben stehen (sticky)
|   (1 Finger drehen,          |
|    2 Finger zoomen)          |
+------------------------------+
| ▌Setzen Sie Wände an die     |  Statusleiste: immer direkt unter der 3D-Ansicht
| ▌orangen Kanten. 2 von 6 Wä. |  (gleicher Text wie Desktop, §8)
| [   Flachdach aufsetzen    ] |  volle Breite, 48 px
|  Noch 4 Kanten ohne Wand.    |
+------------------------------+  ab hier scrollt der Inhalt unter der Szene
| SCHRIFTFELD (Stückliste)     |
| 1 BODENPLATTE  [–]2[+] [–]1[+]|
| 2 WÄNDE  (Grundriss-Schema)  |
| [   Alle Wände setzen      ] |
| 3 SPEICHERN  Projekt [_____] |
|              [PNG] [PDF]     |
+------------------------------+
```
- Reihenfolge unter der Szene: Statusleiste → **Schriftfeld** (live mitlesbar direkt unter der Szene) → Bodenplatte → Wände (Schema + „Alle Wände setzen“) → Speichern (Projekt-Feld, dann PNG/PDF). Das Projekt-Feld hat Schriftgröße 16 px (kein Auto-Zoom in iOS).
- Ausgeblendet am Handy: Kopfleisten-Untertitel (Container-Maße stehen im Schriftfeld), Tooltip am Mauszeiger, Ansichts-Knopf „Hilfe“ wandert in die Kopfleiste.
- Umbrüche: Stepper Länge/Breite stehen nebeneinander (je 171 px); Speichern-Knöpfe nebeneinander je halbe Breite; Schriftfeld-Kopf bricht in zwei Zeilen.
- Gesten: Die 3D-Fläche fängt alle Berührungen ab (kein Seiten-Scrollen beim Drehen). Gescrollt wird nur im Bereich darunter. Doppeltipp-Zoom des Browsers ist auf der 3D-Fläche aus.

### 3.3 Handy quer / niedrige Fenster (Höhe unter 500 px)
Wie Desktop nebeneinander, Bedienleiste 300 px, Schriftfeld nicht schwebend, sondern als erster Abschnitt in der Bedienleiste.

---

## 4. Abläufe (je Anforderung, mit Rückmeldung nach jeder Aktion)

**A8 – Öffnen**
1. Simon öffnet die Seite. → Sofort sichtbar: Kopfleiste, Bedienleiste, in der 3D-Fläche „3D-Ansicht wird vorbereitet …“ (Zustand Z-Laden).
2. Szene steht (Ziel: unter 2 s am Büro-PC). → Platte 2 × 1 liegt da, alle 6 Kanten orange, Statusleiste: „Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.“ (Z0)

**A1 – Bodenplatte wählen**
1. Klick/Tipp auf „+“ bei Länge (oder Pfeil hoch im Feld). → Zahl wird 3, darunter „18,174 m“; Platte wächst in 3D; Kamera passt sich an (450 ms, bei reduzierter Bewegung sofort); Maßkette zeigt neue Länge; Schriftfeld-Zeile „Plattenmaß“ blinkt kurz hell auf; Schema bekommt Abschnitte V3/H3.
2. **Regel (Entscheidung Projektleiter, ARCHITEKTUR `aendereRaster`):** Wände auf Abschnitten, die es nach der Änderung noch gibt (gleiche Seite, gleiche Nummer), bleiben stehen; Wände auf weggefallenen Abschnitten (nur beim Verkleinern) entfallen; das Dach geht bei jeder Größenänderung weg. Fällt etwas weg → Warnmeldung M3 oder M4 (Texte Abschnitt 8). Kein Bestätigungsdialog.
3. Grenzen: Bei 1 bzw. 4 ist „–“ bzw. „+“ gesperrt (Hilfetext beim Fokus: „Mindestens 1 / höchstens 4 Wandlängen“).

**A2/A3 – Wand setzen und entfernen (3D)**
1. Maus über eine orange Kante → Geister-Wand in Orange (35 %) mit Kontur an genau dieser Stelle, Mauszeiger Hand, kleines Schild am Zeiger „Vorne 2 – Wand setzen“.
2. Klick → Wand steht (wächst 200 ms von unten, bei reduzierter Bewegung sofort); Markierung dort weg; Statusleiste „3 von 6 Wänden“; Schriftfeld aktualisiert; Schema-Abschnitt gefüllt.
3. Maus über eine gesetzte Wand → Wand rot überlagert + rote Kontur, Schild „Vorne 2 – Wand entfernen“. Klick → Wand weg, Kante wieder orange.
4. **Finger:** Finger auf orange Kante legen → sofort Geister-Wand (Druck-Zustand). Loslassen ohne Bewegung = Wand gesetzt. Finger bewegt sich (> 8 px) → Vorschau verschwindet, es wird gedreht, nichts gesetzt. Zwei Finger setzen nie etwas.

**A3 – Wand setzen über das Grundriss-Schema (gleichwertiger Weg, Tastatur, ohne 3D)**
1. Tab in das Schema → erster Abschnitt „Vorne 1“ (vorne-0, unten links in der Draufsicht) hat Fokusring; in 3D bekommt dieselbe Kante eine blaue Kontur. Das Schema ist **ein** Tab-Halt (Roving Tabindex), danach geht Tab weiter zu „Alle Wände setzen“, dann „Projekt“, dann „PNG speichern“, „PDF speichern“.
2. Pfeiltasten (rechts/unten = vorwärts, links/oben = rückwärts) wandern **im Uhrzeigersinn auf dem Bildschirm, ab „Vorne 1“** (Draufsicht: vorne unten, hinten oben): vorne-0, links-n … links-0, hinten-0 … hinten-n, rechts-0 … rechts-n, vorne-n … vorne-1, am Ende wieder vorne-0. Beispiele: 2 × 1 → vorne-0, links-0, hinten-0, hinten-1, rechts-0, vorne-1; 2 × 2 → vorne-0, links-1, links-0, hinten-0, hinten-1, rechts-0, rechts-1, vorne-1 (links rückwärts, weil der Index links vorne am größten ist). Pos1/Ende springen zum ersten/letzten. Enter/Leertaste setzt/entfernt.
   Namen für Menschen: Nummer = Index + 1 („vorne-0“ heißt „Vorne 1“). Der Index wächst bei hinten/vorne nach rechts (+x), bei links/rechts nach vorne (+z) – also ist „Vorne 1“ von der Startkamera aus gesehen der linke vordere Abschnitt. Rückmeldung wie oben; Bildschirmleser liest „Vorne 1: Wand gesetzt. 1 von 6 Wänden.“

**A4 – Flachdach**
1. Solange Kanten frei sind: Knopf „Flachdach aufsetzen“ gesperrt, darunter „Noch 4 Kanten ohne Wand.“
2. Letzte Wand gesetzt → Statusleiste wird grün: „Umfang geschlossen – Flachdach kann aufgesetzt werden.“; Knopf wird orange und aktiv (kein Blinken; einmaliger kurzer Hell-Puls 600 ms, entfällt bei reduzierter Bewegung).
3. Klick → Dach senkt sich 300 ms auf die Wände (reduzierte Bewegung: sofort), bündig, ohne Überstand. Knopf wird sekundär „Flachdach abnehmen“ (A9). Schriftfeld: Dachfläche, Umbauter Raum (brutto) und Innenraum (lichte Maße) gefüllt, „Flachdach: ja“. Statusleiste grün: „Fertig. Speichern Sie die Ansicht als PNG oder PDF.“ Ansage „Flachdach aufgesetzt.“
4. **A9 – Flachdach abnehmen:** Klick auf „Flachdach abnehmen“ → nur das Dach verschwindet (hebt sich 200 ms ab, reduzierte Bewegung: sofort), alle Wände bleiben. Knopf wird wieder orange „Flachdach aufsetzen“ (aktiv), Statusleiste grün „Umfang geschlossen – Flachdach kann aufgesetzt werden.“, Schriftfeld: Dachfläche, beide Raumzeilen „–“, „Flachdach: nein“. Ansage „Flachdach abgenommen.“ Keine Meldung (gewollte Aktion). Der Fokus bleibt auf dem Knopf.
5. Wand entfernen bei Dach → Dach verschwindet sofort, Warnmeldung M2, Statusleiste zurück auf orange „Setzen Sie Wände …“, Dach-Hinweis „Noch 1 Kante ohne Wand.“

**A10 – Alle Wände setzen**
1. Ort: Abschnitt „2 Wände“, direkt unter dem Grundriss-Schema, Knopf `sekundaer`, volle Breite, Text „Alle Wände setzen“.
2. Aktiv, solange mindestens ein Abschnitt frei ist. Klick → alle freien Abschnitte bekommen eine Wand, vorhandene bleiben. 3D: neue Wände wachsen gleichzeitig (200 ms, reduzierte Bewegung: sofort). Schema gefüllt, Schriftfeld aktualisiert, Statusleiste grün „Umfang geschlossen – Flachdach kann aufgesetzt werden.“, Dach-Knopf orange und aktiv. Ansage „{w} Wände gesetzt. Alle {gesamt} Kanten haben eine Wand.“ Keine Meldung (die grüne Statusleiste ist die Rückmeldung).
3. Danach ist der Knopf gesperrt; **der Tastaturfokus springt auf den Dach-Knopf** (nächster Schritt, und der Fokus geht nicht an einem gesperrten Knopf verloren).
4. Gesperrt (alle belegt, auch bei Dach drauf): darunter Hinweis „Alle Kanten haben eine Wand.“

**A11 – Stand merken (Adresszeile)**
1. Jede Änderung an Plattengröße, Wänden oder Dach schreibt den Stand still in die Adresszeile (ohne neuen Verlaufseintrag pro Klick). Kein Speichern-Knopf, keine Meldung.
2. Neuladen / Lesezeichen / geteilter Link → derselbe Stand erscheint, ohne Meldung. Projektname wird **nicht** gemerkt (Hinweistext unter dem Feld sagt das).
3. Gemerkte Daten ungültig oder manipuliert → Startkonfiguration 2 × 1 ohne Wände, Adresszeile wird bereinigt, **Warnmeldung M14** (Abschnitt 8). Keine Meldung, wenn die Adresse gar keinen Stand enthält.

**A12 – Projektname**
1. Ort: Abschnitt „3 Speichern“, oberhalb der Speichern-Knöpfe (der Name gehört zum Ausdruck). Eingabefeld, volle Breite, Beschriftung „Projekt“, Platzhalter „z. B. Heizhaus Nahwärme Nord“, darunter Hilfetext „Erscheint im Schriftfeld und im Export. Wird beim Neuladen nicht gemerkt.“
2. Höchstens **60 Zeichen** (`masse.projektMaxZeichen`); das Feld nimmt nicht mehr an. Ab 50 Zeichen zeigt der Hilfetext rechts einen Zähler „{n} / 60“.
3. Eingabe → Schriftfeld-Kopf zeigt den Namen sofort (ohne Hell-Puls). Leer oder nur Leerzeichen → „Heizhaus – Konfiguration“. Führende/folgende Leerzeichen werden für die Anzeige entfernt. Der Text wird immer als reiner Text gezeigt (Sonderzeichen wie < > & erscheinen so, wie getippt).
4. Enter im Feld löst nichts aus (kein Formular-Absenden).

**A5 – Anschauen**
Ziehen = drehen, rechte Maustaste/Umschalt+Ziehen bzw. zwei Finger = verschieben, Rad/Kneifen = zoomen. Knopf „Ansicht zurücksetzen“ fährt in die Startansicht, „Draufsicht“ blickt senkrecht von oben. Grenzen: Kamera nie unter den Boden (Neigung höchstens 85°), Zoom zwischen 0,5- und 4-fachem Einpass-Abstand (`szene3d.kamera`; ersetzt die frühere Angabe „15 % bis 100 % der Fläche“). Die Szene wird nicht automatisch gedreht.

**A6 – Stückliste**
Jede Änderung → Schriftfeld sofort neu, geänderte Zeilen kurz hell hinterlegt. Kein Knopf „berechnen“.

**A7 – Speichern**
1. Klick „PDF“ → Knopf gesperrt, Text „PDF wird erstellt …“ mit Drehkreis (Z-Export läuft).
2. Fertig → Download startet, Erfolgsmeldung M5 mit Dateiname. Knopf wieder normal.
3. Fehler → Fehlermeldung M6/M7, Knopf wieder bedienbar, nichts an der Konfiguration verändert.

---

## 5. Zustände

| Nr | Zustand | 3D-Fläche | Statusleiste (Text, Farbe) | Dach-Knopf | Schema | Schriftfeld | Speichern |
|---|---|---|---|---|---|---|---|
| Z-Laden | Seite lädt / Szene startet | Grund `hintergrund`, mittig „3D-Ansicht wird vorbereitet …“ (kein Drehkreis länger als nötig) | wie Z0 | gesperrt | bedienbar | gefüllt mit Startwerten | gesperrt, „Erst wenn die 3D-Ansicht bereit ist.“ |
| Z0 | Start / leer: Platte 2 × 1, keine Wand | Platte, 6 orange Kanten, Maßketten, Bodenraster, Bedienhinweis | orange: „Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.“ | gesperrt, „Noch 6 Kanten ohne Wand.“ | alle frei; „Alle Wände setzen“ aktiv | Kopf „Heizhaus – Konfiguration“; Wände 0 / 6, Dachfläche „–“, Umbauter Raum (brutto) „–“, Innenraum (lichte Maße) „–“, Flachdach „nein“ | bedienbar (auch ohne Wände) |
| Z1 | Wände teilweise | gesetzte Wände grau mit Fugenlinien zwischen Modulen, Rest orange | orange: „… 4 von 6 Wänden.“ | gesperrt, „Noch 2 Kanten ohne Wand.“ | gemischt | live | bedienbar |
| Z2 | Umfang geschlossen, Dach möglich | keine orange Markierung mehr | **grün**: „Umfang geschlossen – Flachdach kann aufgesetzt werden.“ | **aktiv, orange** | alle Wand; „Alle Wände setzen“ gesperrt + „Alle Kanten haben eine Wand.“ | Flachdach „nein“, beide Raumzeilen „–“ | bedienbar |
| Z3 | Dach drauf | Dach anthrazit bündig | grün: „Fertig. Speichern Sie die Ansicht als PNG oder PDF.“ | sekundär „Flachdach abnehmen“, aktiv (A9) | alle Wand; „Alle Wände setzen“ gesperrt | Dachfläche, Umbauter Raum (brutto), Innenraum (lichte Maße), „ja“ | bedienbar |
| Z3→Z2 | Flachdach abgenommen (A9) | Dach weg, Wände bleiben | grün „Umfang geschlossen – …“ | aktiv, orange | alle Wand | beide Raumzeilen „–“, „nein“ | bedienbar |
| Z3→Z1 | Wand entfernt bei Dach | Dach weg, Kante orange | orange „Noch 1 Kante ohne Wand.“ + Meldung M2 | gesperrt | – | Flachdach „nein“ | – |
| Z-Viel | Platte 4 × 4 (16 Abschnitte) | Kamera weiter weg; Maßzahlen bleiben 12 px lesbar (Bildschirmgröße) | „… von 16 Wänden.“ | wie oben | Schema 16 Abschnitte, jeder ≥ 44 px (Handy 358 px breit: (358 − 2·44)/4 ≈ 67 px) | gleich | gleich |
| Z-Schmal | Platte 4 × 1 | – | – | – | Schema behält Seitenverhältnis nicht, Mindesthöhe so, dass kurze Seiten 44 px + Innenfläche 44 px haben | – | – |
| Z-Exp-läuft | Export | Szene bleibt bedienbar | unverändert | – | – | – | betroffener Knopf: „PNG wird erstellt …“ / „PDF wird erstellt …“, gesperrt, `aria-busy`; anderer Knopf ebenfalls gesperrt |
| Z-Exp-fertig | – | – | – | – | – | – | Meldung M5 (grün, 6 s) |
| Z-Projekt-lang | Projektname 60 Zeichen | – | – | – | – | Kopfzeile Projekt einzeilig, mit „…“ gekürzt (Abschnitt 7/8), voller Name als Tooltip und für Bildschirmleser | Zähler „60 / 60“ unter dem Feld |
| Z-Adresse-ungültig | gemerkter Stand in der Adresszeile unbrauchbar (A11) | Start 2 × 1 wie Z0 | wie Z0 | wie Z0 | wie Z0 | wie Z0 | Meldung M14 (Warnung, 6 s) |
| Z-Exp-Fehler | – | – | – | – | – | – | Meldung M6 bzw. M7 (rot, bleibt) |
| Z-kein-WebGL | WebGL fehlt | Ersatzfläche mit Text M8 (siehe Texte), Symbol Warndreieck | normal weiter | normal | **voll bedienbar – Hauptweg** | live | PNG/PDF gesperrt, darunter „Bild-Export braucht die 3D-Ansicht.“ |
| Z-WebGL-verloren | Browser beendet 3D mitten in der Arbeit | Ersatzfläche M9 mit Knopf „3D-Ansicht neu starten“ (Konfiguration bleibt erhalten) | normal | normal | bedienbar | live | gesperrt bis Neustart |
| Z-kein-JS | JavaScript aus | statischer Text M10 | – | – | – | – | – |
| Keine Berechtigung | entfällt (keine Anmeldung, A8) | | | | | | |

Desktop und Handy haben dieselben Zustände **und dieselben Texte der Hinweisleiste** (sie hängen nur von der Konfiguration und davon ab, ob 3D verfügbar ist – damit `naechsterSchritt` rein testbar bleibt). Unterschiede gibt es nur an zwei Stellen, beide mit wörtlichen Fassungen in §8: (1) **Bedienhinweis in der Szene** – Maus- oder Touch-Fassung, Merkmal `pointer: coarse`; (2) **Ersatzfläche M8** – Desktop- oder Handy-Fassung, Merkmal **Fensterbreite unter `masse.umbruchHandy_px` (900 px)** = Handy-Fassung. Alle anderen Texte (Statusleiste, Schema-Hilfe, Meldungen, Hilfe-Dialog) gibt es nur in einer Fassung. Dazu kommt die Anordnung (Abschnitt 3.2). Startraster ist immer **2 × 1** (Entscheidung Projektleiter).

---

## 6. 3D-Darstellung – Kanten, Vorschau, Treffsicherheit
Skizze: `design/skizze-kanten.svg`

### 6.1 Was man sieht
| Element | Darstellung (Werte in `tokens.json → szene3d`) |
|---|---|
| Bodenraster | feine Linien im Abstand 6,058 m auf dem Boden, zeigt das Container-Raster |
| Platte | Beton hell, 0,25 m dick, dünne Kontur |
| Freie Kante | orange Streifen `markierungBreite_m` = 0,30 m breit, außen bündig, `markierungHoehe_m` = 0,02 m über der Plattenoberkante; **Lücke `markierungLuecke_m` = 0,25 m an jedem Abschnittsende**, damit man sieht, dass eine Seite aus mehreren Abschnitten besteht. Unbeleuchtet. |
| Gesetzte Wand | stahlgrau, Kontur dunkel, senkrechte Fugenlinie zwischen benachbarten Wänden (zeigt die Module) |
| Dach | anthrazit, bündig, Kontur |
| Vorschau setzen | Geister-Wand in voller Größe, Orange 35 % + volle Kontur |
| Vorschau entfernen | rote Überlagerung 30 % + rote Kontur auf der Wand |
| Fokus aus Schema | blauer Streifen `fokus3dBreite_m` (0,30 m, unbeleuchtet) auf der Kante bzw. am Wandfuß plus blaue Kontur (eine 1-px-Linie allein war in der Treue-Prüfung kaum sichtbar) |
| Maßketten | an Vorder- und linker Kante, `masskettenAbstand_m` = 1,0 m vor der Platte, Text in Bildschirmgröße 12 px, z. B. „12,116 m“ |
| Seitenbuchstaben | „V“, „R“, „H“, „L“ klein am Boden vor jeder Seite, Abstand `seitenLabelAbstand_m` (2,2 m) – außerhalb der Maßkette, damit sie sich nicht überdecken (dieselben Namen wie im Schema) |

### 6.2 Treffsicherheit (wichtig für den Finger)
1. **Trefferband statt dünner Linie:** Jeder freie Abschnitt hat eine unsichtbare Trefferfläche: über die Abschnittslänge (minus 0,25 m je Ende), **1,2 m breit** (0,6 m außen, 0,6 m innen), flach auf der Platte; zusätzlich zählt die Fläche der Geister-Wand (also auch ein Tipp „in die Luft“, wo die Wand stehen würde). Gesetzte Wände: Trefferfläche = Wandkörper.
2. **Bildschirm-Toleranz:** Trifft der Strahl nichts, wird der Abschnitt genommen, dessen Mittellinie auf dem Bildschirm am nächsten liegt – bis **28 px** (Finger) bzw. **8 px** (Maus).
3. **Mehrdeutigkeit:** Liegen zwei Abschnitte innerhalb von 6 px gleich nah (z. B. an einer Ecke von weit weg), passiert **nichts**, stattdessen Hinweis M11 („Näher heranzoomen oder im Grundriss unten wählen“).
4. **Tippen vs. Drehen:** Als Tipp zählt nur: Bewegung ≤ 8 px und Dauer ≤ 450 ms, ein Finger. Alles andere ist Kamera.
5. **Druck-Zustand am Handy:** Weil es kein Hover gibt, erscheint die Vorschau beim Aufsetzen des Fingers – der Nutzer sieht vor dem Loslassen, was passiert, und kann durch Wegziehen abbrechen.
6. **Ausweg immer da:** Das Grundriss-Schema hat Knöpfe ≥ 44 px – wer die Kante in 3D nicht trifft, tippt sie dort.

### 6.3 Kamera
Startansicht schräg von vorne rechts, ca. 30° von oben, Modell inkl. Wandhöhe vollständig sichtbar (Desktop: nicht unter dem Schriftfeld). Plattengröße ändern → automatisch neu einpassen. Wände setzen → Kamera bleibt, wo sie ist.

---

## 7. Export (PNG und PDF) – Skizze `design/skizze-export.svg`
PNG und Plan-Seite des PDFs (Seite 1) zeigen **dasselbe Bild** (ARCHITEKTUR AE-6/AE-7); nur das PDF hat bei Kamin-Warnungen dahinter eine Hinweisseite (siehe unten). Alle Zahlen: `tokens.json → export`.
- **Exportbild:** 1600 × 1000 px (`export.bildBreite_px` / `export.bildHoehe_px`), Grund weiß (`export.hintergrund`, spart Toner). Darin die 3D-Aufnahme in voller Bildgröße aus der aktuellen Kamera (ohne Markierungen, Trefferbänder, Vorschau, Fokus; mit Maßketten und Seitenbuchstaben; Bodenraster hellgrau).
- **Rahmen** wie ein Planblatt: 2 px `text`, Abstand 24 px zum Bildrand (`export.rand_px`, `export.rahmen_px`).
- **Lage des Schriftfelds:** **unten rechts innerhalb des Rahmens**, rechter und unterer Abstand zum Rahmen je 16 px (`export.schriftfeldAbstand_px`), Breite 520 px (`export.schriftfeldBreite_px`). Höhe = Projektzeile 48 px + Metazeile 32 px + **7 Zeilen** × 40 px + Fußzeile 32 px = **392 px** (`export.schriftfeldProjekt_px`, `export.schriftfeldMeta_px`, `export.schriftfeldZeile_px`, `export.schriftfeldFuss_px`). Linke obere Ecke also bei x = 1600 − 24 − 16 − 520 = **1040 px**, y = 1000 − 24 − 16 − 392 = **568 px**. Grund weiß, Rahmen 2 px `text`, Linie unter der Metazeile 2 px `text`, innere Linien 1 px `linie`. Schrift: Projektzeile 22 px kräftig `familieText` `text`; Metazeile 18 px `familieZahl` (Datum links `textLeise`, Kennung rechts `text`); Bezeichnung 20 px `textLeise`; Wert 24 px kräftig `text` rechtsbündig tabellarisch; Fußzeile 13 px `textLeise`; Innenabstand links/rechts 16 px. (Entspricht `schriftfeldGroesse_px(7)` → 520 × 392.)
- **Projektzeile kürzen:** verfügbare Breite 520 − 2 × 16 = **488 px**. Passt der Name (gemessen in der Exportschrift) nicht, wird er am Ende Zeichen für Zeichen gekürzt, Leerzeichen am Schnitt entfernt und „…“ (U+2026, ein Zeichen) angehängt, bis er in 488 px passt. Keine zweite Zeile. Gleiche Regel am Bildschirm (dort per Textüberlauf mit „…“); der volle Name steht dort als Tooltip und im zugänglichen Namen.
- **Inhalt Schriftfeld:** Projektzeile = Projektname aus A12, leer → „Heizhaus – Konfiguration“ · Metazeile: Datum „TT.MM.JJJJ“ links, Kennung „2 × 1“ rechts · die 7 Zeilen wie am Bildschirm · Fußzeile **„Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058 × 2,591 m“** (Entscheidung Projektleiter: ja; der Text steht im Programm, nicht in `tokens.json`).
- **Kamera-Hinweis:** Das Modell soll im Exportbild nicht unter dem Schriftfeld liegen – für die Aufnahme dieselbe Einpassregel wie am Desktop (freie Fläche links/oben vom Schriftfeld).
- **PDF:** A4 quer, das Exportbild mittig, auf 277 mm Breite skaliert (10 mm Rand links/rechts, oben/unten entsprechend), Dokumenttitel „{Projektzeile} – {Kennung}“, z. B. „Heizhaus Nahwärme Nord – 2 × 1“, leer → „Heizhaus – Konfiguration – 2 × 1“ (im Titel ungekürzt). Der Dateiname enthält den Projektnamen **nicht**.
- **Kamin-Warnung im Schriftfeld (PNG und PDF):** Die betroffene Kamin-Zeile im Block „Innenausbau“ endet mit „– Höhe prüfen“. Steckt eine Warnung in nicht gezeigten Zeilen, heißt die Sammelzeile „und {n} weitere – Kaminhöhe prüfen“ (`textLeise` wie bisher). Auslöser: P9, P17, P18, P19.
- **Hinweisseite (nur PDF, nur bei Kamin-Warnungen):** eigene Seite A4 quer hinter dem Plan, Titel „Hinweise zum Kamin“ (16 pt), darunter jeder Hinweis im Volltext (11 pt, Zeilenabstand 5,5 mm, 4 mm zwischen Hinweisen), Rand 20 mm (2 × `export.pdfRand_mm`), Standardschrift des PDFs (Helvetica). Reicht der Platz nicht, folgen weitere Seiten mit demselben Titel. Ohne Warnung bleibt es bei der Plan-Seite.
- **Dateiname (Entscheidung Projektleiter):** `heizhaus_<X>x<Z>_JJJJ-MM-TT-HHMM.png` bzw. `.pdf`, X = rasterX, Z = rasterZ, z. B. `heizhaus_2x1_2026-12-02-1430.pdf`.
- Exportiert wird auch unfertig (ohne Dach, ohne Wände) – das Schriftfeld zeigt den Stand ehrlich.

---

## 8. Texte (verbindlich, Sie-Form, deutsch)

**Kopfleiste:** „Heizhaus-Konfigurator“ · Untertitel „Container-Wandmodule 6,058 × 2,591 m (ISO 20′)“

**Abschnitte:** „1 Bodenplatte“, „2 Wände“, „3 Speichern“. Stepper: „Länge (Wandlängen)“, „Breite (Wandlängen)“. Schema-Hilfe (eine Fassung): „Abschnitt wählen = Wand setzen oder entfernen“.

**Zahl und Einheit:** Zwischen Zahl und Einheit steht in **allen** Texten dieses Dokuments, der Vorgabe, der Oberfläche und dem Export das schmale geschützte Leerzeichen **U+202F** (z. B. „73,40 m²“, „6,058 m“). Auch beim Malzeichen in Maßangaben („12,116 × 6,058 m“) stehen U+202F um das „ד. Das gilt auch für die Plattenkennung „2 × 1“. Ausgenommen sind nur technische Angaben in diesem Dokument (px, ms) und Dateinamen.

**Bedienhinweis in der Szene** (zwei Fassungen, Merkmal `pointer: coarse`):
- Maus: „Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen“
- Touch: „1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand“

**Hinweisleiste „Nächster Schritt“** (`naechsterSchritt(konfig, …)`, Überschrift „Nächster Schritt“, gleich auf Desktop und Handy; einzige Abhängigkeit außer der Konfiguration: ob die 3D-Ansicht verfügbar ist):
| Lage | art | Text (wörtlich) |
|---|---|---|
| Kanten frei (auch 0 Wände) | `akzent` | „Setzen Sie Wände an die orangen Kanten. {n} von {gesamt} Wänden.“ (derselbe Text auch ohne 3D – die Abschnitte im Grundriss sind ebenfalls orange) |
| alle Kanten belegt, kein Dach | `erfolg` | „Umfang geschlossen – Flachdach kann aufgesetzt werden.“ |
| Dach drauf, 3D verfügbar | `erfolg` | „Fertig. Speichern Sie die Ansicht als PNG oder PDF.“ |
| Dach drauf, **ohne 3D-Ansicht** | `erfolg` | „Fertig. Bild-Export braucht die 3D-Ansicht.“ (Text des Architekten, bestätigt) |

Zahlen als Ziffern, {gesamt} = Anzahl Abschnitte (2 × 1 → 6). „Wänden“ bleibt auch bei 1 („1 von 6 Wänden“ ist korrekt).

**Dach-Hinweis** (Text direkt unter dem Dach-Knopf, je Zustand):
| Zustand | Dach-Knopf | Dach-Hinweis (wörtlich) |
|---|---|---|
| Kanten frei (Z0, Z1, auch Z-Laden und ohne 3D) | „Flachdach aufsetzen“, gesperrt | „Noch {k} Kanten ohne Wand.“ – bei k = 1: „Noch 1 Kante ohne Wand.“ |
| Umfang geschlossen, kein Dach (Z2) | „Flachdach aufsetzen“, aktiv | kein Text (ausgeblendet) |
| Dach drauf (Z3) | „Flachdach abnehmen“, aktiv (A9) | kein Text (ausgeblendet) |

**Alle-Wände-Hinweis** (Text direkt unter „Alle Wände setzen“): mindestens ein Abschnitt frei → kein Text (ausgeblendet); alle belegt → „Alle Kanten haben eine Wand.“

**Projekt-Feld:** Beschriftung „Projekt“ · Platzhalter „z. B. Heizhaus Nahwärme Nord“ · Hilfetext „Erscheint im Schriftfeld und im Export. Wird beim Neuladen nicht gemerkt.“ · Zähler ab 50 Zeichen „{n} / 60“ · Standardtitel bei leerem Feld „Heizhaus – Konfiguration“.

**Ohne 3D zusätzlich unter den Speichern-Knöpfen:** „Bild-Export braucht die 3D-Ansicht.“ · **Während Z-Laden:** „Erst wenn die 3D-Ansicht bereit ist.“

**Knöpfe:** „Flachdach aufsetzen“ · „Flachdach abnehmen“ · „Alle Wände setzen“ · Ladezustand „PNG wird erstellt …“ / „PDF wird erstellt …“ · „PNG speichern“ · „PDF speichern“ · aria-labels: „Ansicht zurücksetzen“, „Draufsicht“, „Hilfe zur Bedienung“, „Länge verringern“, „Länge erhöhen“, „Breite verringern“, „Breite erhöhen“, „Meldung schließen“.

**Schriftfeld (Zeilen):** „Plattenmaß“ → „12,116 × 6,058 m“ · „Wände“ → „4 / 6“ · „Grundfläche“ → „73,40 m²“ · „Dachfläche“ → „–“ bzw. „73,40 m²“ · „Umbauter Raum (brutto)“ → „–“ ohne Dach bzw. „226,88 m³“ mit Dach · „Innenraum (lichte Maße)“ → „–“ ohne Dach bzw. „176,28 m³“ mit Dach · „Flachdach“ → „nein“ / „ja“. **7 Zeilen** in dieser Reihenfolge. Innenraum 2 × 1 voll mit Dach = 11,816 × 5,758 × 2,591 m = 176,2829… → „176,28 m³“ (lichte Länge/Breite = Außenmaß − 2 × 0,15 m Wanddicke, lichte Höhe = Wandhöhe; Rechenregel legt der Architekt fest).

**Schriftfeld-Kopf (Bildschirm):** Zeile 1 Projektname (leer → „Heizhaus – Konfiguration“), einzeilig, bei Überlänge mit „…“ gekürzt, voller Name als Tooltip; Zeile 2 Datum links, Kennung rechts. Beispielwerte 2 × 1 nach ARCHITEKTUR AE-5: 12,116 × 6,058 = 73,3987 → „73,40 m²“; Raum = 73,3987 × (0,25 + 2,591 + 0,25) = 226,88 m³, nur mit Dach. Schmales Leerzeichen (U+202F) vor der Einheit.

**Schild am Mauszeiger:** „{Seite} {Nr} – Wand setzen“ / „{Seite} {Nr} – Wand entfernen“ (Seite: Vorne, Rechts, Hinten, Links)

**Bildschirmleser-Ansagen (aria-live):** „{Seite} {Nr}: Wand gesetzt. {n} von {gesamt} Wänden.“ · „… Wand entfernt …“ · „Flachdach aufgesetzt.“ · „Flachdach abgenommen.“ · „{w} Wände gesetzt. Alle {gesamt} Kanten haben eine Wand.“ (bei w = 1: „1 Wand gesetzt. …“) · „Platte jetzt {L} × {B} Wandlängen, {l} × {b} m.“

**Meldungen:**
| Nr | Art | Text |
|---|---|---|
| M2 | Warnung | „Flachdach entfernt – an {Seite} {Nr} fehlt jetzt eine Wand.“ |
| M3 | Warnung | „Plattengröße geändert. Das Flachdach wurde entfernt.“ (nur Dach weg, keine Wand) |
| M4a | Warnung | „Plattengröße geändert. 1 Wand wurde entfernt, weil es ihren Abschnitt nicht mehr gibt.“ / „… {w} Wände wurden entfernt, weil es ihre Abschnitte nicht mehr gibt.“ (Wände weg, kein Dach war drauf) |
| M4b | Warnung | „Plattengröße geändert. 1 Wand und das Flachdach wurden entfernt.“ / „… {w} Wände und das Flachdach wurden entfernt.“ (Wände und Dach weg) |
| – | keine Meldung | Größe geändert, nichts entfallen (Rückmeldung nur über 3D, Stepper-Maß und Schriftfeld) |
| M5 | Erfolg | „PDF gespeichert: {dateiname} (Ordner ‚Downloads‘).“ bzw. „PNG gespeichert: {dateiname} (Ordner ‚Downloads‘).“ |
| M13 | Fehler (Logik-Fehler, bleibt bis geschlossen) | „Das hat nicht geklappt: {fehlertext} Ihre bisherige Konfiguration ist unverändert.“ – {fehlertext} = Meldung der Logik (ARCHITEKTUR §5), mit Punkt am Ende ergänzt, falls er fehlt. Ohne Fehlertext: „Das hat nicht geklappt: Unbekannter Fehler. Ihre bisherige Konfiguration ist unverändert.“ (bestätigt 2026-12-02). Beispiel: „Das hat nicht geklappt: Unbekannter Kantenabschnitt: vorne-7. Ihre bisherige Konfiguration ist unverändert.“ |
| M6 | Fehler | PDF: „Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.“ · PNG: „Das PNG konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.“ (Kein Verweis aufs andere Format, weil PNG und PDF dasselbe Bild nutzen.) |
| M7 | Fehler | „Das Bild war leer und wurde nicht gespeichert. Bitte noch einmal versuchen.“ (falls die Szene als leeres Bild ausgelesen wird – Risiko aus dem Plan) |
| M8 | Ersatzfläche | Zwei Fassungen, Merkmal: **Fensterbreite unter `masse.umbruchHandy_px` (900 px) → Handy-Fassung**, sonst Desktop-Fassung (bei Größenänderung des Fensters mitwechseln).<br>Desktop: „3D-Ansicht nicht verfügbar. Ihr Browser kann hier keine 3D-Grafik anzeigen (WebGL ist ausgeschaltet oder wird nicht unterstützt). Sie können trotzdem planen: Wände im Grundriss rechts setzen, die Stückliste rechnet mit. Für die 3D-Ansicht die Seite in aktuellem Chrome, Edge, Firefox oder Safari öffnen.“<br>Handy: „3D-Ansicht nicht verfügbar. Ihr Browser kann hier keine 3D-Grafik anzeigen (WebGL ist ausgeschaltet oder wird nicht unterstützt). Sie können trotzdem planen: Wände im Grundriss unten setzen, die Stückliste rechnet mit. Für die 3D-Ansicht die Seite in aktuellem Chrome, Edge, Firefox oder Safari öffnen.“ |
| M9 | Ersatzfläche | „Die 3D-Ansicht wurde vom Browser beendet (zu wenig Grafikspeicher). Ihre Konfiguration ist erhalten.“ + Knopf „3D-Ansicht neu starten“ |
| M10 | statisch | „Der Konfigurator braucht JavaScript. Bitte im Browser einschalten und die Seite neu laden.“ |
| M11 | Hinweis (Warnung, 4 s) | „Nicht eindeutig getroffen. Bitte näher heranzoomen oder den Abschnitt im Grundriss wählen.“ |
| M12 | Ersatzfläche Laden | „3D-Ansicht wird vorbereitet …“ |
| M14 | Warnung (6 s) | „Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit 2 × 1 ohne Wände.“ (A11; nur wenn die Adresse einen Stand enthielt) |

**Hilfe (Dialog über „?“):** drei Zeilen – „Drehen: linke Maustaste ziehen / 1 Finger“, „Verschieben: rechte Maustaste / 2 Finger“, „Zoomen: Mausrad / 2 Finger kneifen“ + „Wände: orange Kante anklicken oder antippen oder im Grundriss wählen. Nochmals wählen entfernt die Wand.“ + „Ihr Stand steht in der Adresszeile: Lesezeichen setzen oder Link kopieren, um ihn wiederzufinden. Der Projektname wird nicht gemerkt.“ (eine Fassung für alle Geräte) Schließen mit Esc oder dem Kreuz-Knopf oben rechts (aria-label „Hilfe schließen“, bestätigt 2026-12-02), Fokus kehrt zum „?“ zurück.

---

## 9. Übergabe-Hinweise für den Architekten

### 9.1 Bausteine (aus `design/vorgabe.md`)
1. Kopfleiste · 2. Statusleiste mit Dach-Knopf (Hinweisleiste + Knopf `naechsterSchritt`/`sekundaer`) · 3. Stepper ×2 · 4. Grundriss-Schema (SVG, Abschnitte als echte Knöpfe) · 5. Schriftfeld (`bildschirm` und `export`, eine Quelle, Kopf mit Projektzeile, 7 Zeilen) · 5b. Eingabefeld „Projekt“ (A12) · 5c. Knopf „Alle Wände setzen“ mit Hinweis (A10) · 6. Knopf mit Ladezustand (PNG/PDF) · 7. Meldung (eine gleichzeitig) · 8. Ansichts-Knöpfe · 9. Bedienhinweis · 10. Ersatzfläche (Laden, kein WebGL, WebGL verloren) · 11. Hilfe-Dialog · 12. 3D-Szene mit Elementen aus Abschnitt 6.1.

### 9.1b Testkennungen – nur Zuordnung
**Die einzige Liste der `data-test`-Namen ist ARCHITEKTUR.md §5.** Diese Tabelle führt keine eigenen Namen ein, sie sagt nur, an welchem Bedienelement der jeweilige Name aus §5 sitzt (Stand der Liste: 2026-12-02). Pflicht-Merkmale (Attribute) stehen dort; die Spalte „Hinweis“ verweist nur auf die passenden Texte/Zustände in diesem Dokument.
| `data-test` | Bedienelement (Baustein) | Hinweis |
|---|---|---|
| `raster-x-minus` / `raster-x-plus` | Knöpfe „–“ / „+“ des Steppers **Länge** | gesperrt bei 1 bzw. 4 (`disabled`) |
| `raster-x-wert` | Zahl im Stepper Länge (Element mit `role="spinbutton"`) | Textinhalt = Zahl 1–4 |
| `raster-z-minus` / `raster-z-plus` / `raster-z-wert` | dasselbe für Stepper **Breite** | |
| `kante-<kantenId>` (z. B. `kante-vorne-0`) | Abschnitts-Knopf im **Grundriss-Schema** | `aria-pressed="true"` = Wand, `"false"` = frei |
| `dach-knopf` | Knopf „Flachdach aufsetzen“ / „Flachdach abnehmen“ in der Statusleiste | ein Element, Text wechselt; gesperrt = `disabled` |
| `naechster-schritt` | nur der Text-Container der Hinweisleiste „Nächster Schritt“ (nicht die Überschrift, nicht der Dach-Knopf) | Texte und `art` aus §8 „Hinweisleiste“ |
| `dach-hinweis` | Begründungstext direkt unter dem Dach-Knopf | Texte je Zustand aus §8 „Dach-Hinweis“; leer = ausgeblendet |
| `schriftfeld` | Schriftfeld-Tabelle am Bildschirm (Desktop schwebend, Handy in der Liste – es gibt immer genau eins im DOM) | |
| `zeile-<schluessel>` | Zeile `<tr>` im Schriftfeld: `zeile-plattenmass`, `zeile-waende`, `zeile-grundflaeche`, `zeile-dachflaeche`, `zeile-umbauterRaum`, (neu, A6: Zeile „Innenraum (lichte Maße)“ – Schlüssel legt der Architekt fest), `zeile-flachdach` | 7 Zeilen, Reihenfolge wie §8 |
| `png-knopf` / `pdf-knopf` | Knöpfe „PNG speichern“ / „PDF speichern“ | `aria-busy="true"` während Export |
| `meldung` | die (einzige) Meldung/Toast | Art und Nummer aus §8 „Meldungen“ (`data-nr` = M2, M3, M4a, M4b, M5, M6, M7, M11, M13; M8/M9/M12 sind Ersatzfläche, M10 ist statischer Text ohne JavaScript) |
| `ansicht` | Container der 3D-Fläche (enthält bei Bedarf die Ersatzfläche) | |
| `ersatzflaeche` | Ersatzfläche im `ansicht`-Container | `laden` = M12, `keinWebgl` = M8, `verloren` = M9 |
| `ansicht-neustart` | Knopf „3D-Ansicht neu starten“ in der Ersatzfläche M9 | |

**Vorschläge für neue Kennungen (A10–A12; der Architekt entscheidet in ARCHITEKTUR §5, bis dahin gelten sie nicht):**
| Vorschlag | Bedienelement | Wozu im Test |
|---|---|---|
| `projekt-eingabe` | Eingabefeld „Projekt“ (A12) | Name tippen, Schriftfeld-Kopf prüfen, `maxlength` 60 |
| `alle-waende-knopf` | Knopf „Alle Wände setzen“ (A10) | Klick → alle `kante-*` mit `aria-pressed="true"`, Knopf `disabled` |
| `alle-waende-hinweis` | Text „Alle Kanten haben eine Wand.“ unter dem Knopf | leer und ausgeblendet, solange Abschnitte frei sind (wie `dach-hinweis`) |
| `schriftfeld-projekt` | Projektzeile im Schriftfeld-Kopf | Standardtitel bei leerem Feld, Kürzung mit „…“ |
| `zeile-innenraum` | 7. Zeile im Schriftfeld | entsteht automatisch über `zeile-<schluessel>`, wenn der Schlüssel `innenraum` heißt (Schlüsselname ist ebenfalls Vorschlag) |


### 9.2 Was der Entwickler bauen muss (Zustände)
Alle Zeilen der Tabelle in Abschnitt 5; jeder Text aus Abschnitt 8 wörtlich; Desktop- und Handy-Anordnung (3.1–3.3); Hover-, Druck- und Fokus-Vorschau in 3D; reduzierte Bewegung.

### 9.3 Was testbar sein muss (Vorschlag, ohne Browser in der Logik)
- **Statusleisten-Text und Dach-Knopf-Zustand** als reine Funktion des Konfigurationsstands (Z0, Z1, Z2, Z3; Zähler und Mehrzahl „Kante/Kanten“).
- **Zahlenformat** (Komma, Nachkommastellen, „ד, m/m²/m³) als reine Funktion.
- **Meldungs-Auswahl** bei Plattenänderung (M3, M4a, M4b oder keine; Einzahl/Mehrzahl „Wand/Wände“) und bei Wand-Entfernen mit Dach (M2 mit Abschnittsnamen).
- **Abschnittsnamen** (Vorne 1 … Links n, Uhrzeigersinn) und Reihenfolge der Pfeiltasten-Navigation im Schema.
- **Treffer-Entscheidung** als reine Funktion mit Bildschirmkoordinaten: nächster Abschnitt ≤ 28/8 px, Mehrdeutigkeit (≤ 6 px Unterschied) → keine Aktion, Tipp-Erkennung (≤ 8 px, ≤ 450 ms, 1 Finger).
- **Dateiname** des Exports.
- **Projektzeile:** leer/nur Leerzeichen → Standardtitel; Kürzung mit „…“ auf 488 px (Messfunktion austauschbar, damit ohne Browser testbar); Sonderzeichen erscheinen als Text.
- **Alle Wände setzen:** freie Abschnitte werden belegt, vorhandene bleiben; Knopf-/Hinweis-Zustand je Konfiguration.
- **Adresszeile (A11):** Stand → Adresse → Stand ergibt dasselbe; ungültige Adresse → Startkonfiguration + M14; leere Adresse → Start ohne Meldung.
- **Innenraum-Zeile:** „–“ ohne Dach, 176,28 m³ bei 2 × 1 mit Dach.
- **Schema-Geometrie:** jeder Abschnitt ≥ 44 px bei 358 px Breite für alle 16 Plattengrößen.
- Mit Browser (Produktprüfer / `treue`): Screenshots 1280×800 und 390×844 für Z0, Z1, Z2, Z3, Z-Viel, Z-kein-WebGL, Export-Meldungen; Tastatur-Durchlauf durch die Bedienleiste; PNG nicht leer.
- Architekturtest-Idee: keine Farb-Hexwerte oder px-Zahlen außerhalb der Token-Einlese-Stelle.

### 9.4 Entscheidungen und offene Punkte
Entschieden (Projektleiter, 2026-12-02):
- Plattengröße ändern: Wände auf weiter vorhandenen Abschnitten bleiben (Meldungen M3/M4a/M4b).
- **Systemschriften**, kein IBM Plex, keine Schrift-Abhängigkeit (`tokens.json → schrift`). Hinweis an den Architekten: `@fontsource/*` in ARCHITEKTUR (Modultabelle, R1, AE-7) entfällt; das Exportbild zeichnet mit denselben Systemschrift-Stapeln.
- Startraster 2 × 1.
- Export-Fußzeile „Skizze, unverbindlich“: ja.

Von Simon freigegeben (Stopp 2, 2026-12-02): A9 „Flachdach abnehmen“ fest, A10 „Alle Wände setzen“, A11 Stand in der Adresszeile, A12 Projektname, A6 zweite Raumzeile „Innenraum (lichte Maße)“, A13 voller Umfang dieses Entwurfs.

---

## 10. Treue-Prüfung 2026-12-02 – Abweichungen und Vorgaben für den Entwickler
Geprüft per Screenshot (Playwright, Chromium mit Software-WebGL) bei 1280 × 800, 390 × 844 und 844 × 390, Zustände Z0, Z1, Z2, Z3, Z-Viel, Meldungen M2/M4b/M5/M14, Hilfe, Zeiger-Schild (setzen/entfernen), Fokus im Schema, Projektname 60 Zeichen, ohne WebGL, Exportbild PNG. Nicht prüfbar: „Export läuft“ (zu schnell für einen Screenshot), PDF-Datei, echtes Handy.

Bereits durch Token-Änderung behoben (nur `design/tokens.json`, wirkt sofort): Licht (`szene3d.licht` 1,6/2,2) und Dachfarbe (`szene3d.dach` #666D73). Nachmessung: Dachoberseite in der Draufsicht RGB (106, 113, 119) gegenüber Token (102, 109, 115) – innerhalb der Abnahme; Wände etwa 90 % der Token-Helligkeit.

| Nr | Abweichung (Beleg) | Schwere | Vorgabe / Abhilfe |
|---|---|---|---|
| T1 | Modell liegt in der Startansicht zum Teil **unter dem schwebenden Schriftfeld** (Desktop Z0–Z3, Z-Viel) | hoch | Einpassung nach `szene3d.kamera.$einpassen` (freies Rechteck links vom Schriftfeld); prüfbar: projizierte Modell-Hülle schneidet das Schriftfeld-Rechteck für keine der 16 Größen |
| T2 | Meldung **überdeckt das Schriftfeld** (Desktop M2, M4b, M5); am Handy nur ~190 px breit, 7 Zeilen über der Szene (M14) | hoch | Lage neu: `design/vorgabe.md` Baustein Meldung (Desktop oben links, Handy volle Breite unten in der Szene) |
| T3 | Ohne WebGL: **Schriftfeld überdeckt den Text M8** (Desktop); Ansichts-Knöpfe bleiben sichtbar | hoch | Baustein Ersatzfläche: Textblock oben links, Ansichts-Knöpfe und Bedienhinweis ausblenden, Warndreieck in `fehler` |
| T4 | Dach und Wände **viel zu dunkel** (Dach fast schwarz, Wände ~#5A6066 statt #9BA5AC) | mittel | behoben über Tokens (siehe oben); Entwickler: Abnahme `szene3d.licht.$abnahme` als Screenshot-Test aufnehmen |
| T5 | Schriftfeld-Kopf: Linie unter Datum/Kennung läuft nur über die halbe Breite, Kennung nicht rechtsbündig (alle Größen) | mittel | Zeile 2 über volle Breite (z. B. `colspan="2"`), Kennung rechtsbündig |
| T6 | Schriftfeld 300 px: „Umbauter Raum (brutto)“ und „Innenraum (lichte Maße)“ brechen um, „24,232 × 24,232 m“ stößt an den Rand | mittel | Breite 340 px (`masse.schriftfeldBildschirmBreite_px`) |
| T7 | Handy quer (844 × 390): Schriftfeld breiter als die Bedienleiste, rechter Rand abgeschnitten | mittel | In der Bedienleiste: Breite 100 % der Leiste (`masse.niedrigBedienleisteBreite_px` 300) |
| T8 | Fokusring im Grundriss nur oben/unten sichtbar (abgeschnitten); Fokus in 3D als 1-px-Linie kaum erkennbar | mittel (Pflichtboden) | vollständiges Rechteck 2 px + 2 px Abstand; 3D-Fokus als Streifen `fokus3dBreite_m` |
| T9 | Seitenbuchstabe „L“/„V“ überdeckt Maßzahl (Z0, Z-Viel) | niedrig | `szene3d.seitenLabelAbstand_m` 2,2 m |
| T10 | Exportbild: Modell füllt fast das ganze Blatt (stößt oben links fast an den Rahmen); Maßzahl und Seitenbuchstaben sehr klein | mittel | Einpassung Export nach `szene3d.kamera.$einpassen` (Rand 48 px); Schrift `schrift.groesse.mass3dExport` 20 px |
| T11 | Bedienhinweis verschwindet schon bei reinem Klick | niedrig | erst bei tatsächlicher Kamerabewegung (Baustein Bedienhinweis) |
| T12 | Hinweisleiste bricht zwischen Zahl und „von“ um („… Kanten. 0 / von 6 Wänden.“) | niedrig | geschütztes Leerzeichen U+00A0 zwischen {n} und „von“ und zwischen „von“ und {gesamt} |
| T13 | Feste Werte im Code statt Tokens (Reviewer) | mittel | einlesen aus: `masse.niedrigFensterHoehe_px`, `masse.szeneHoeheHandy*`, `schrift.groesse.eingabeHandy`, `masse.schriftfeldBildschirmBreite_px`, `bewegung.meldungDauer_ms`/`meldungDauerKurz_ms`/`hervorhebung_ms`/`dachSenken_ms`/`dachAbheben_ms`/`wandWachsen_ms`/`puls_ms`, `szene3d.kamera.*`, `szene3d.licht.richtungVon_xyz`, `masse.linieDuenn_px`/`linieStark_px`/`symbolStrich_px` (statt `radius.klein` für Linien) |

Bestätigt wie gebaut: Ablauf und Texte der Hinweisleiste, Dach-Knopf/-Hinweis, „Alle Wände setzen“ samt Fokussprung auf den Dach-Knopf, Pfeiltasten-Reihenfolge (Vorne 1 → Links 1), Vorschau setzen/entfernen, Zeiger-Schild, Hilfe-Dialog, Projektname-Kürzung mit „…“ am Bildschirm und im Export, Lage und Inhalt des Export-Schriftfelds, Handy-Reihenfolge, Ersatzfläche am Handy.

---

# Auftrag 2 – Heiztechnik, Wandlagen, echtes Flachdach (Entwurf 2026-12-03)
Bezieht sich auf A14–A23 (`docs/lastenheft.md`) und F1–F8 (`fachwissen/regeln.md`). Gestaltungsrichtung bleibt **„Werkplan“**. Neue Werte: `design/tokens.json` → `geraete3d`, `wartung3d`, `dach3d`, `szene3d.wandlagenFuge`, `masse.geraet*`, `export.schriftfeldGeraete*`. Skizzen: `design/skizze-heiztechnik.svg` (Bedienleiste + Grundriss), `design/skizze-geraete.svg` (Gerätemodelle, Wartungsflächen), `design/skizze-dach.svg` (Attika-Schnitt, Dachaufsicht).
**Runde 2 (2026-12-03, nach F4 neu / F6 / F7 ergänzt, ARCHITEKTUR AE-30 bis AE-34):** Kessel auf Aufstellmaß (§14), Einschubfläche mit Wandstreifen und Mindestmaß-Fläche Ascheseite (§14, H4/H12), Prüfhinweis P6 (§16.3), Kehle mit 1 % (§15), HSK-RA-Tonne hinten (§14), Aufstellmaß in der Vorschau (§12.2), Spiegeln (§19, **D1 entschieden**). **Nachtrag Schnellbau §20 geht allem vor** (nur Einschweben animiert, kein Finger-Ziehen in 3D, Zyklon in Gebläse-Fläche, Korpuslänge E1, Text `pruefgrenzen`).

## 11. Kontext und Leitidee
Simon stellt jetzt nicht mehr nur die Hülle zusammen, sondern prüft, **ob die Heiztechnik hineinpasst**: Grundfläche, Wartungsflächen, Raumhöhe. Wichtigster Moment: ein Kessel schwebt ins Haus, und Simon sieht sofort, ob er passt oder was fehlt („zu hoch“, „Zyklon fehlt“). Darum: Geräte hell und plastisch gegen die stahlgrauen Wände; Prüfhinweise sind **Warnungen, keine Sperren** (außer Überlappung, A23); jede Warnung sagt, was zu tun ist, und bietet – wo möglich – den Knopf dafür an.

## 12. Bedienleiste – neue Reihenfolge
> Anordnung ersetzt durch §23.2.3; Bedienung und Texte gelten weiter.

Statusleiste → **1 Bodenplatte** (mit neuer Einstellung **Wandlagen**) → **2 Wände** → **3 Speichern** (unverändert) → **4 Heiztechnik (neu)**.
Festlegung (Planprüfung 2026-12-03, Projektleiter; Simon kann bei Stopp 2 widersprechen): „3 Speichern“ bleibt wie in Auftrag 1 und im versiegelten Abnahmetest. Heiztechnik ist ein **freiwilliger Zusatz** und steht deshalb als Abschnitt 4 **unter** Speichern; Nummern und sichtbare Reihenfolge stimmen überein (keine Nummer außer der Reihe). Die Statusleiste führt weiter nur über Wände und Dach zu Speichern (Heiztechnik ist kein Pflichtschritt). Der Export zeigt immer den aktuellen Stand – wer nach dem Setzen der Geräte speichert, scrollt zu „3 Speichern“ zurück.
Nachteil (bewusst in Kauf genommen): Nach der Arbeit in „4 Heiztechnik“ liegt Speichern oberhalb. Abhilfe: Unter dem Abschnitt 4 steht, sobald mindestens ein Gerät gesetzt ist, ein stiller Verweis **„Zu Speichern ↑“** (Knopf `still`, springt zu Abschnitt 3 und setzt den Fokus auf das Projekt-Feld).

### 12.1 Wandlagen (A22) – im Abschnitt „1 Bodenplatte“ unter den Steppern
- Beschriftung „Wandlagen“, Umschalter mit zwei Knöpfen **[1] [2]** (Rolle `radiogroup`, je 44 × 44 px, gewählter Knopf Graphit gefüllt, anderer sekundär). Darunter Hilfetext „Raumhöhe außen 2,591 m“ bzw. „Raumhöhe außen 5,182 m“.
- Umschalten → Wände aller belegten Abschnitte erscheinen in der zweiten Lage bzw. verschwinden – **sofort, ohne Bewegung** (Schnellbau, §20); ein aufgesetztes Dach **bleibt** und sitzt sofort auf der obersten Lage; Kamera passt sich neu ein; Schriftfeld (Wandlagen, Wände, Raum) aktualisiert; Höhenwarnungen der Geräte werden neu berechnet. Ansage „Jetzt 2 Wandlagen, Raumhöhe außen 5,182 m.“ Keine Meldung.
- In 3D: zwischen den Lagen eine waagerechte Fugenlinie (`szene3d.wandlagenFuge`); senkrechte Modulfugen in beiden Lagen. Markierungen freier Kanten bleiben am Boden (eine Wand setzen = beide Lagen dieses Abschnitts).
- Zusätzliche **Höhenmaßkette** senkrecht an der vorderen linken Ecke: Gesamthöhe bis Oberkante Attika-Abdeckblech (z. B. „3,091 m“ bei 1 Lage mit Attika 0,50 m; Wert aus Logik), Stil wie die übrigen Maßketten.

### 12.2 Abschnitt „4 Heiztechnik“ (A14, A17–A20, A23)
Ort: letzter Abschnitt der Bedienleiste, unter „3 Speichern“. Aufbau von oben nach unten (Skizze `design/skizze-heiztechnik.svg`):
1. **Gerät wählen**: Auswahlfeld (natives `select`, am Handy bedienbar), gruppiert: „Kessel RHK-AK“, „Kessel HSK-RA“, „Multizyklon“, „Aschebehälter“. Eintrag: „RHK-AK 150 P · 150 kW“. Multizyklon-Einträge nur in den Größen ab 150 kW (F3), z. B. „MC202 · für 150–200 kW“. Darunter eine **Vorschauzeile** zum gewählten Eintrag: „B × L × H 1400 × 2180 × 1780 mm · Raumhöhe mind. 2550 mm“; bei geschätzten Maßen zusätzlich das Kennzeichen **[geschätzt]**.
   **Nur bei Kesseln** eine zweite Vorschauzeile (Runde 2, Entscheidung Designer): „Aufstellmaß B × L 1562 × 2380 mm · Länge mit Einschub und Gebläseseite 4508 mm“ (= Aufstellbreite × Kessellänge A; Länge = Einschubabstand + A + Gebläse-Freifläche, im Beispiel 1328 + 2380 + 800). Grund: Kollision und Wartungsflächen rechnen jetzt mit dem Aufstellmaß, nicht mit dem Einbringmaß der ersten Zeile; ohne diese Zeile wundert sich Simon, warum ein „1400 breiter“ Kessel mit 1562 kollidiert, und er sieht vor dem Setzen nicht, ob der Kessel samt Einschub in eine Containerlänge (6058 mm) passt. Ist der Einschubabstand geschätzt (AK 70–101, HSK-RA), steht vor der Länge „≈“ (z. B. AK 70: „≈ 3690 mm“ = 1200 + 1690 + 800). Stil wie die erste Zeile (`textKlein`, `textLeise`).
2. Knopf **„Ins Haus setzen“** (`primaer`, volle Breite). → Gerät erscheint an der ersten freien Stelle (Suche im 10-cm-Raster ab Innenecke vorne links, so dass weder Gerät noch Wand überlappt), **schwebt ein** (A16, `geraete3d.einschweben_ms`), ist danach ausgewählt; Liste und Schriftfeld aktualisiert; Ansage „RHK-AK 150 P ins Haus gesetzt.“ Kein freier Platz → Gerät wird nicht gesetzt, Meldung M16.
3. **Geräteliste** (Rolle `listbox`, je Zeile 56 px): links Typ und Leistung („RHK-AK 150 P · 150 kW“), darunter klein die Maße („1400 × 2180 × 1780 mm“) und ggf. [geschätzt]; bei einem Aschebehälter, der einem Kessel zugeordnet ist (`zuordnung`), zusätzlich „ · gehört zu {Kesseltyp}“ (Runde 2 – macht sichtbar, warum die Tonne in der Wartungsfläche ihres Kessels stehen darf, H13); rechts Warnsymbol (Dreieck in `warnung`), wenn ein Prüfhinweis offen ist. Klick/Tipp oder Pfeil hoch/runter + Enter wählt aus. Ausgewähltes Gerät: Grund `flaeche`, linker Balken 4 px `fokus` (bewusst nicht Orange – Orange bleibt dem „nächsten Schritt“ vorbehalten).
4. **Werkzeuge für das ausgewählte Gerät** (nur sichtbar, wenn eins ausgewählt ist), direkt unter der Liste:
   - **Steuerkreuz** „Verschieben“: vier Pfeilknöpfe 44 × 44 px (← ↑ → ↓) um eine Mitte; jeder Druck verschiebt um 10 cm; gedrückt halten wiederholt nach 400 ms alle 100 ms. Daneben die Position: „Abstand links 0,80 m · vorne 0,40 m“ (zum Innenrand). Pfeile beziehen sich auf die **Draufsicht** (↑ = nach hinten).
   - **„Drehen 90°“** (sekundär, dreht im Uhrzeigersinn um die Gerätemitte).
   - *Nur bei D1:* **„Spiegeln“** (sekundär, nur bei Kesseln) zwischen „Drehen 90°“ und „Entfernen“ – siehe §19.
   - **„Entfernen“** (Knopf `still` in `fehler`-Farbe).
5. **Prüfhinweise** zum Haus (nur wenn vorhanden): Liste der offenen Hinweise aller Geräte, je Hinweis ein Satz und – wo möglich – ein Knopf zur Lösung (Texte §16.3).
6. Schalter **„Wartungsflächen zeigen“** (Kontrollkästchen, Standard an).
7. Puffer-Empfehlung (`textLeise`, Text §16.3) und – sobald Geräte da sind – Verweis „Zu Speichern ↑“ (§12).

**Höchstzahl (8 Geräte, Festlegung Architekt):** Ist sie erreicht, ist „Ins Haus setzen“ gesperrt (`gesperrt`), darunter der Text „Höchstens 8 Geräte je Haus.“ (`textLeise`, Text §16.1).

**Leer (H0):** Text „Noch keine Heiztechnik im Haus. Wählen Sie ein Gerät und setzen Sie es ins Haus.“, Auswahlfeld und Knopf sichtbar, keine Liste, keine Werkzeuge.

### 12.3 Verschieben, Drehen, Auswählen – alle Wege
| Weg | Bedienung | Rückmeldung |
|---|---|---|
| 3D, Maus | Klick auf Gerät = auswählen. **Ziehen auf einem Gerät** verschiebt es auf dem Boden (Kamera bleibt stehen), rastet in 10-cm-Schritten. Ziehen daneben dreht wie bisher die Kamera. Mauszeiger über Gerät: „move“-Zeiger, Zeiger-Schild „RHK-AK 150 P – ziehen zum Verschieben“. | Gerät folgt; an ungültiger Stelle bleibt das echte Gerät an der letzten gültigen Position stehen, ein **rotes Geister-Gerät** (`geraete3d.abgewiesen`) zeigt die Zeigerposition. Loslassen dort → bleibt an letzter gültiger Position, Meldung M15. |
| 3D, Finger | Tippen = auswählen. **Kein Ziehen von Geräten in 3D** (Schnellbau, §20): Ein-Finger-Ziehen dreht immer die Kamera, zwei Finger = Kamera. Verschieben am Handy über Grundriss (Ziehen dort erlaubt) oder Steuerkreuz. | Auswahl: Kontur blau, Auswahlleiste (§17) |
| Grundriss | Geräte erscheinen im Grundriss-Schema als Rechtecke (Grundfläche maßstäblich, `korpus` mit Kontur, Einschub-Seite mit kleinem Dreieck markiert) samt Wartungsflächen. Klick/Tipp wählt aus, Ziehen verschiebt (gleiche Regeln). Wände bleiben dort wie bisher schaltbar. | wie 3D |
| Steuerkreuz | Pfeilknöpfe, 10 cm je Druck | Position-Text aktualisiert; an der Grenze wird der Schritt abgewiesen → Pfeilknopf kurz `gesperrt`-Grund 200 ms, Hinweis M15 (kurz) |
| Tastatur | Fokus auf Geräteliste: ↑/↓ wählt Gerät, Enter bestätigt. Fokus auf einem Steuerkreuz-Knopf: Pfeiltasten verschieben direkt (10 cm, mit Umschalt 1 m). **R** dreht, **Entf** entfernt (wenn Fokus in Liste oder Werkzeugen). Esc hebt die Auswahl auf. | Ansage „RHK-AK 150 P: links 0,90 m, vorne 0,40 m.“ (gebündelt, höchstens alle 500 ms) |
| Drehen | Knopf „Drehen 90°“ oder R | Gerät dreht **sofort** (keine Bewegung, §20). Wäre die neue Lage ungültig: **keine Drehung**, Gerät wackelt nicht, Meldung M15 mit Grund. |
| Entfernen | Knopf „Entfernen“ oder Entf | Gerät verschwindet **sofort** (kein Absinken, §20), Meldung M17 mit Knopf „Rückgängig“ (6 s). Fokus geht auf die nächste Zeile bzw. auf „Gerät wählen“. |

**Grundriss, Runde 2:** Kessel als Rechteck in **Aufstellmaß** (Grundfläche), darin der Korpus als zweite, dünne Konturlinie (Einbringbreite, mittig) – so sieht man den Rand für Anbauteile; am Gebläse-Ende im Rand der Ascheseite ein kleines dunkles Rechteck (Schaltkasten, `geraete3d.tuer`) – zeigt, auf welcher Seite die Ascheseite liegt; Einschub-Strang als schmales Rechteck (Stoker-Ø × Stranglänge) in `stahl` vor der Stirnseite, das Einschub-Dreieck bleibt an der Stirnseite. Wandstreifen, Mindestmaß-Kontur, Tonne hinten wie §14. Zeichenreihenfolge im Grundriss: Flächen → Wandstreifen → verstellt → Geräte → Mindestmaß-Kontur → Maße.
**Grenze für Geräte:** immer die **Innenfläche** = Platte minus Wanddicke ringsum, **unabhängig davon, ob dort schon eine Wand steht**. So kann ein später gesetzter Wandabschnitt nie mit einem Gerät kollidieren. (Architekt bestätigt die Regel.)
**Plattengröße verkleinert / Wände entfernt:** Geräte, die nicht mehr in die Innenfläche passen, werden entfernt, Meldung M18. Wandlagen 2 → 1: Geräte bleiben, Höhenwarnungen erscheinen.

## 13. Zustände Heiztechnik (Desktop und Handy gleich)
| Nr | Zustand | 3D | Abschnitt 4 Heiztechnik | Schriftfeld |
|---|---|---|---|---|
| H0 | keine Geräte | – | Leertext, Auswahl + „Ins Haus setzen“ | kein Geräteblock |
| H1 | Gerät(e) gesetzt, keins ausgewählt | Geräte, Wartungsflächen (blau schraffiert) | Liste ohne Markierung, keine Werkzeuge | Geräteblock |
| H2 | Gerät ausgewählt | blaue Kontur + blauer Bodenrahmen; **Abstandsmaße** vom Gerät zum Innenrand in x und z (Maßkettenstil); Wartungsfläche des Geräts kräftiger (Deckkraft × 2) | Zeile markiert, Werkzeuge sichtbar | unverändert |
| H3 | Ziehen/Drehen abgewiesen (vorübergehend) | rotes Geister-Gerät während des Ziehens | – | – |
| H4 | Wartungsfläche verstellt (A18) | verstellter Teil der Fläche **rot** gefüllt/schraffiert, Gerätekontur `warnKontur`. Gilt auch für die Einschubfläche samt **Wandstreifen**: ragt sie über den Innenrand (Kessel zu nah an der Wand) oder steht ein Gerät darin, wird der verstellte Teil rot – im Wandstreifen rot **kreuz**schraffiert, damit der Streifen erkennbar bleibt | Warnsymbol in der Zeile, Prüfhinweis P1 („an der Einschubseite“) | Zeile „Prüfhinweise“ |
| H5 | Gerät zu hoch (A19) | Gerätekontur `warnKontur`; zusätzlich eine rot gestrichelte waagerechte Linie rund um das Gerät auf Höhe der lichten Raumhöhe | Prüfhinweis P2, ggf. Knopf „Auf 2 Wandlagen umstellen“ | Zeile „Prüfhinweise“ |
| H6 | Kessel ohne passenden Multizyklon / Aschebehälter (F3, F5) | – | Hinweis P3/P4 mit Knopf „{Typ} hinzufügen“ | Zeile „Prüfhinweise“ |
| H7 | Multizyklon nicht in Verlängerung der Kesselachse (F3) | – | Hinweis P5 | Zeile „Prüfhinweise“ |
| H8 | kein Platz beim Einsetzen | – | Meldung M16 | – |
| H9 | viele Geräte (Liste > 5 Zeilen) | – | Liste wächst, Bedienleiste scrollt; Werkzeuge stehen immer unter der Liste, die ausgewählte Zeile wird in Sicht gescrollt | „und {n} weitere“ ab 5. Gerät |
| H10 | ohne WebGL | Ersatzfläche | voll bedienbar über Grundriss + Steuerkreuz | wie sonst |
| H11 | Höchstzahl erreicht (8 Geräte) | – | „Ins Haus setzen“ gesperrt, darunter „Höchstens 8 Geräte je Haus.“ | wie H9 |
| H12 | Mindestmaß Ascheseite unterschritten (P6, Runde 2) | Kontur der Mindestmaß-Fläche **rot** statt blau (Strich-Punkt bleibt, keine Füllung), dazu ein rotes Maß von der Kessel-Längsseite bis zum Hindernis mit „{frei} m“ (`planzeichen.mindestmassFrei`); Gerätekontur `warnKontur` | Warnsymbol in der Zeile, Prüfhinweis P6 | Zeile „Prüfhinweise“; im Export nur die rote Kontur (kein Maß) |
| H13 | Zugeordneter Aschebehälter steht in der Fläche seines Kessels (seitlich in Aschetür-/Mindestmaß-Fläche; HSK-RA hinten in der Gebläse-Fläche) | **kein** Rot, keine `warnKontur`, Fläche bleibt blau; ist der Kessel ausgewählt (H2), bekommt der zugeordnete Behälter einen dünnen blau gestrichelten Bodenrahmen (`geraete3d.auswahlZugeordnet`) – liest sich als „gehört dazu“ | Zeile des Behälters: „ · gehört zu {Kesseltyp}“ | – |

Prüfhinweise sind **gelb-braun (`warnung`), nie rot** – rot ist nur „abgewiesen“ und „verstellt“. Hinweise P3–P5 sind neutrale Empfehlungen (Symbol „i“ in `textLeise`, kein Warndreieck).

## 14. Gerätemodelle in 3D (A15, A16) – Skizze `design/skizze-geraete.svg`
Grundsatz: **erkennbar wie eine Anlage auf einer Werkzeichnung**, nicht fotorealistisch. Einfache Grundkörper (Quader, Zylinder, Kegel) mit Konturlinien; keine Logos, keine Schrift, keine Herstellerfarben. Farben `geraete3d`, Darstellungsmaße `geraete3d.teile`.
**Maße (Runde 2, AE-30):** Kessel stehen auf ihrem **Aufstellmaß** – Grundfläche = Kessellänge A (lokal x) × Breite mit Anbauteilen (lokal z), aus der Logik als `laenge_m` × `breite_m`. Der **Korpus** ist Einbringbreite (`korpusBreite_m`) × A × Einbringhöhe und sitzt **mittig** in der Grundfläche; der Rand links und rechts (Rand = (`breite_m` − `korpusBreite_m`) / 2, z. B. AK 150: (1,562 − 1,400) / 2 = 0,081 m) nimmt Schaltkasten und Griffe auf. Multizyklon und Aschebehälter: Einbringmaße B × L × H (F3, F5). Anbauteile: Lage aus der Recherche, Proportionen plausibel.
**Grenzregel:** Kein Teil des Kesselmodells ragt in der Draufsicht über die Grundfläche hinaus – **außer** dem Einschub-Strang (liegt in der Einschubfläche), dem Abgasrohrstück und dem Asche-Stutzen HSK-RA (liegen in der Gebläse-Fläche). Passt ein Anbauteil nicht in den Rand, wird es flacher gezeichnet (Tiefe = Rand); ist der Rand kleiner als 0,01 m, nur als Konturrechteck auf der Korpusseite. (Prüfbar mit Test P11 „Modell in der Grundfläche“, AE-30, mit genau diesen drei Ausnahmen.)
Lokale Achsen wie ARCHITEKTUR §6.2: lokal +x = Einschubseite → Gebläseseite, lokal +z = Ascheseite.

**Kessel (RHK-AK und HSK-RA)**
| Teil | Form | Lage / Proportion |
|---|---|---|
| Sockel | flacher Quader `sockel`, Höhe `sockelHoehe_m`, 3 cm eingerückt | unter dem Korpus |
| Korpus | Quader `korpusBreite_m` × A × Einbringhöhe (minus Sockel), Kanten 1 px Kontur, oben 2 cm umlaufende Fase angedeutet (zweite Konturlinie) | mittig in der Grundfläche, Längsachse = lokal x |
| Einschub-Strang | **Zellenradschleuse** (Quader `zellenradschleuse_m`) mit **Schleusenmotor** (Zylinder `antrieb`, stehend oben auf der Schleuse) am wandseitigen Ende, daran das **Stoker-Rohr** (Ø `stokerDurchmesserBis101kW_m` bzw. `…Ab150kW_m`, `stahl`) **waagerecht** bis in die Stirnseite. Gesamtlänge in x = **Einschubabstand − Wandstreifen** (`einschubAbstand_m − wandstreifenTiefe_m`, je Größe 1150 − 300 = 0,85 m … 2300 − 400 = 1,90 m); Rohrlänge = Gesamtlänge − Schleusenlänge. Unterkante `stokerUnterkante_m` (Recherche: „Einschub-Unterkante an der Wand 600–700 mm“). | mittig zur Kesselachse (Recherche: Einschub sitzt in der Kesselmitte), vor der Einschub-Stirnseite. Der Strang beginnt am inneren Rand des Wandstreifens und endet an der Stirnseite – so liegt er immer vollständig in der Einschubfläche, und der Wandstreifen bleibt sichtbar frei. Waagerecht statt schräg (Runde 1: 20°): bei bis zu 1,90 m Länge würde ein schräges Rohr bis in die Feuerraumtür steigen. Der Strang hat immer diese Länge, auch wenn die Einschubfläche vor der Wand endet (AE-31: Einschub kann verlängert werden). |
| Feuerraumtür | flacher Quader `tuer` (`tuerVorstand_m`), `tuerBreite_anteil` der Korpusbreite, mit Griffleiste; Oberkante `tuerOben_anteil` unter Korpus-Oberkante, Höhe `tuerHoehe_anteil` – endet unten aber mind. `tuerAbstandStoker_m` über der Stoker-Oberkante (sonst unten gekürzt) | an der **Einschub-Stirnseite**, mittig über dem Stoker |
| Schauglas | Zylinderscheibe Ø `schauglasDurchmesser_m` `schauglas`, innen kleiner Kreis `glut` | Mitte der Feuerraumtür |
| Ascheraumtür | flacher Quader `tuer`, Länge `aschetuerLaenge_m` (in x), Höhe `aschetuerHoehe_anteil`, Unterkante `aschetuerUnten_anteil` des Korpus; Vorstand = kleiner von `tuerVorstand_m` und Rand | an der **Ascheseite** (lokal +z), `aschetuerAbstandEnde_m` vom Gebläse-Ende. Runde 1 hatte sie an der Stirnseite; jetzt dort, wo die Fläche „vor der Aschetür“ liegt (F4 c, ARCHITEKTUR §6.2) – Bild und Prüfhinweis P1 passen so zusammen |
| Rauchgasgebläse | Zylinder liegend `stahl` (Ø = Abgasrohr-Ø + `geblaeseDurchmesserZuschlag_m`) mit Motor `antrieb` seitlich (Motor auf die Grundfläche begrenzt) | **oben auf dem Korpus am Gebläse-Ende** (lokal +x) |
| Abgasrohr | Zylinder `abgasrohr`, Ø laut F1, waagerecht in +x vom Gebläse weg, `abgasrohrStueckLaenge_m` lang, Ende offen (dunkler Ring) | Höhe Rauchrohrachse laut Recherche; ragt in die Gebläse-Fläche (erlaubt) |
| Schaltkasten | flacher Quader `tuer`, `schaltkasten_m` (Länge × Höhe), Tiefe = kleiner von `schaltkastenTiefe_m` und Rand | im **Rand an der Ascheseite** (lokal +z), am Gebläse-Ende oben, Oberkante 0,05 m unter Korpus-Oberkante (F4 c: Schaltschrank steht auf der Ascheseite) |
| Seitengriffe | zwei Bügel `korpusKante`, `griffBuegel_m` (Länge × Dicke), Tiefe = kleiner von `griffTiefeMax_m` und Rand | im **Rand der Gegenseite** (lokal −z), bei 25 % und 75 % der Länge, auf 60 % der Höhe |
| Asche-Stutzen (nur HSK-RA, `aschebehaelterLage 'hinten'`) | kurzes Rohr `stahl`, Ø `ascheStutzenDurchmesser_m`, waagerecht in +x, Achshöhe `ascheStutzenHoehe_m`, Länge = `ascheUeberstandHinten_mm` − Tonnenlänge (700 − 400 = 300 mm) | am Kesselfuß hinten (Gebläse-Ende), mittig – führt sichtbar zur Tonne und bleibt auch ohne Tonne stehen |
| Aschebehälter des Kessels | eigenes Gerät (siehe unten) | RHK-AK: seitlich in der Aschetür-Fläche (lokal +z); HSK-RA: **hinten** in der Kesselachse, ragt `ascheUeberstandHinten_mm` (700) hinter den Kessel in die Gebläse-Fläche (H13). Gestrichen: „Spiegeln = Drehen 180°“ (stimmt nicht; Spiegeln siehe §19, nur bei D1) |

**HSK-RA-Tonne hinten – so, dass es nicht nach Konflikt aussieht (H13):** (1) die Gebläse-Fläche unter und neben der Tonne bleibt **blau** (die Logik zählt den zugeordneten Behälter dort nicht als Verstellung, AE-31); (2) die Tonne bekommt keine `warnKontur`, nur ihre normale gestrichelte Kontur (geschätzt); (3) der Asche-Stutzen verbindet Kesselfuß und Tonne sichtbar – das Auge liest „Teil der Anlage“, nicht „Fremdkörper“; (4) ist der Kessel ausgewählt, bekommt die Tonne den dünnen gestrichelten Bodenrahmen `auswahlZugeordnet`; (5) in der Liste „ · gehört zu HSK-RA 30“. Steht dagegen ein **nicht zugeordnetes** Gerät dort, wird der Schnitt wie immer rot (H4). Gleiches gilt für den seitlichen Behälter eines RHK-AK in Aschetür- und Mindestmaß-Fläche.

**Multizyklon** (ab 150 kW): Sockel mit vier kurzen Füßen; **Zylinder** oben (ca. 55 % der Höhe, Ø = kleineres Grundmaß) `stahl`, darunter **Kegel** (Trichter) bis zur Tonne; Rauchgas-Eintritt als kurzer Rohrstutzen oben zur Kesselseite, Austritt oben zur anderen Seite; **Aschetonne** unter dem Kegel. Hauptmaße B × L × H laut F3.
**Aschebehälter**: 40 l = stehender Zylinder (≈ Ø 0,40 × 0,50 m, **geschätzt**); 240/400/900 l = fahrbarer Kasten mit vier Rädern und Bügelgriff (Maße **geschätzt**). Schätzmaße festgelegt vom Architekten (B × L × H): 40 l 400 × 400 × 500 mm, 240 l 580 × 730 × 1070 mm, 400 l 800 × 1000 × 900 mm, 900 l 1100 × 1400 × 1100 mm. Darstellungsmaße der Anbauteile: `tokens.json → geraete3d.teile`. Geschätzte Geräte haben eine **gestrichelte Kontur** (`geraete3d.geschaetztKante`) und in Liste/Schriftfeld das Kennzeichen [geschätzt].
**Wartungsflächen** (A18, F4 neu, AE-31): Rechtecke am Boden je Kessel laut ARCHITEKTUR §6.2 – **Einschubfläche** (voller Abstand Lagerwand → Stirnseite, Breite = Aufstellbreite; Einschub-Strang liegt darauf), **Gebläse-Fläche**, **Fläche vor der Aschetür** – je blau 14 % gefüllt, 45°-Schraffur, gestrichelter Rand (`wartung3d`); verstellter Teil rot (`wartung3d.blockiert`). Im Grundriss genauso (Schraffur 3 px Abstand). Abschaltbar über „Wartungsflächen zeigen“; im Export immer sichtbar, wenn der Schalter an ist.
**Wandstreifen** (Freihaltestreifen an der Lagerwand, F4 a, Name `'wandstreifen'`): Teil der Einschubfläche an ihrem **wandseitigen Ende**, Tiefe `wandstreifenTiefe_m` (0,30 m bis 101 kW und HSK-RA, 0,40 m ab AK 150), Breite = Aufstellbreite. Darstellung wie in der Herstellerzeichnung: gleiche blaue Füllung, aber **Kreuzschraffur** (±45°, `wartung3d.wandstreifen`) und ein **durchgezogener** Rand (statt gestrichelt) – so hebt er sich innerhalb der Einschubfläche ab, ohne eine neue Farbe zu brauchen. Liegt 1 mm über der Einschubfläche (kein Flimmern). Verstellt (Kessel zu nah an der Wand, Gerät im Streifen): verstellter Teil rot gefüllt, **rot kreuz**schraffiert (`wartung3d.blockiert`), Rand bleibt durchgezogen; Hinweis P1 „an der Einschubseite“ (kein eigener Text). Grundriss: genauso, Kreuzschraffur 3 px.
**Mindestmaß-Fläche Ascheseite** (F4 c, nur RHK-AK, Name `'mindestmass'`): Gang von der Kessel-Längsseite (Ascheseite) bis zur gegenüberliegenden Wand bzw. zum nächsten Gerät, Tiefe 0,89 / 1,40 / 2,00 / 2,00 / 2,50 m. Sie überlappt die Aschetür-Fläche – darum **nur Kontur, keine Füllung, keine Schraffur**: Strich-Punkt-Linie (Planzeichen „Grenze“) in Wartungsblau, 1,5 px (`wartung3d.mindestmass`), an der äußeren Kante zusätzlich ein kurzer Endstrich. Beschriftung nur, wenn der Kessel ausgewählt ist (H2): an der äußeren Kante „Gang mind. {nötig} m“ (12 px, `wartung3d.mindestmass.wert`). **Unterschritten (H12, P6):** Kontur rot (`wartung3d.mindestmassUnterschritten`), dazu ein rotes Maß von der Kessel-Längsseite bis zum Hindernis mit „{frei} m“ (`planzeichen.mindestmassFrei`, Maßkettenstil); keine Füllung, damit es nicht mit „verstellt“ (P1, rot gefüllt) verwechselt wird. Grundriss: gleiche Kontur und gleiches Maß. **Export:** Kontur (blau bzw. rot) wie in 3D, wenn „Wartungsflächen zeigen“ an ist; kein Maß, keine Beschriftung (wie alle Abstandsmaße, §16.5).
Reihenfolge von unten nach oben (bei Überlappung): Einschub-/Gebläse-/Aschetür-Fläche → Wandstreifen → verstellte Teile → Mindestmaß-Kontur → Maße.
**Einschweben (A16):** Start `einschwebenHoehe_m` über dem Boden, Deckkraft 0 → 1 in der ersten Hälfte, Dauer `einschweben_ms`; Wartungsfläche blendet am Ende ein. Reduzierte Bewegung: sofort.
**Detailgrenze:** ≤ 2000 Dreiecke je Gerät, keine Texturen, keine Schatten.

## 15. Flachdach (A21, F6) – Skizze `design/skizze-dach.svg`
Sichtbare Merkmale (Maße aus der Logik, Farben `dach3d`):
1. **Attika** umlaufend auf der obersten Wandlage, Gesamthöhe 0,50 m über Oberkante Wand (F6), außen bündig mit der Wand, Außenseite in Wandfarbe (wirkt wie die Fortsetzung der Wand), Innenseite `attikaInnen` (hochgeführte Abdichtung, sichtbar mind. 15 cm über der Dachfläche).
2. **Abdeckblech** oben auf der Attika, hell (`abdeckblech`), 2–3° **Gefälle nach innen** (in 3D als leicht schräge Oberseite), außen **Tropfkante**: 2 cm vor der Wand vorstehend und 3 cm nach unten abgekantet, dunkle Konturlinie an der Unterkante – so liest man aus der Fußgängerperspektive „Dachrand mit Blech“.
3. **Dachfläche** innerhalb der Attika in `abdichtung`, **Gefälle 2 % zur Kehle, Kehle 1 % zum Ablauf** (Geometrie leicht geneigt, Höhen nur aus `dachflaecheHoehe_m`; von außen unsichtbar, wie in echt). Runde 1 hatte „je Dachfläche ein Pfeil, mittig“ – **ersetzt in Runde 2 (F6 ergänzt, AE-33):** Je **Wandlängen-Feld** liegt eine Kehle in Feldmitte parallel zu x, darauf in Feldmitte der Ablauf; die Fläche fällt mit 2 % quer zur Kehle, die Kehle selbst mit 1 % von den Feldrändern zum Ablauf. Planzeichen je Feld (alle `dach3d.gefaellePfeil`, weiß, unbeleuchtet, auch im Export):
   - **Kehllinie:** dünne weiße Strichlinie auf der Kehle über die ganze Feldlänge (`dach3d.kehllinie`), unterbrochen am Ablauf (Abstand `kehllinieLueckeAblauf_m` vom Ablaufrand).
   - **Zwei Pfeile „2 %“** quer zur Kehle, einer je Feldhälfte (vorne/hinten), Spitze zur Kehle; Länge `gefaellePfeilLaenge_anteil` der Strecke Reihenrand → Kehle (höchstens `gefaellePfeilLaengeMax_m`), Spitze endet `gefaellePfeilAbstandKehle_m` vor der Kehle. Lage in x: ein Achtel der Feldlänge rechts vom linken Feldrand (`gefaellePfeilLage_anteil`; bei 6,058 m also 0,76 m vom Feldrand, 2,27 m links vom Ablauf) – beide Pfeile auf derselben Linie, ruhiges Bild, und sie liegen links vom Anfang des linken „1 %“-Pfeils, damit sich Pfeilspitzen und Texte nicht treffen.
   - **Zwei Pfeile „1 %“** auf der Kehllinie, je einer links und rechts vom Ablauf, Spitze zum Ablauf; Länge `kehlPfeilLaenge_anteil` der Strecke Feldrand → Ablauf (höchstens `kehlPfeilLaengeMax_m`), Spitze endet `kehlPfeilAbstandAblauf_m` vor dem Ablaufrand. Text „1 %“ über dem Pfeil (zur Kehle versetzt um `gefaelleTextAbstand_m`), damit Linie und Zahl sich nicht decken. Pfeilspitze kleiner als bei 2 % (`kehlPfeilSpitze_m`) – die Rangfolge „Fläche vor Kehle“ bleibt lesbar.
   - Kein Pfeil kreuzt einen Ablauf oder einen Grat; Texte stehen immer waagerecht lesbar zur Kamera (Billboard wie die Maßzahlen), Größe `gefaelleText_px` (im Export `schrift.groesse.mass3dExport`).
   - Viele Felder (z. B. 4 × 4 = 16 Felder, 64 Pfeile): bewusst alle zeichnen – die Pfeile sind der einzige Hinweis auf die Entwässerung. Grat- und Feldgrenzen bleiben ohne eigene Linie (die Geometrie zeigt sie über die Schattierung).
4. **Dachablauf**: runder Rost Ø 0,25 m (`ablauf`, dunkel, heller Ring), am Tiefpunkt, mind. 0,30 m von der Attika (F6).
5. **Notüberlauf/Speier**: Rechteckrohr 0,15 × 0,10 m durch die Attika an der tiefen Seite, 0,25 m nach außen ragend, Unterkante knapp über der Dachfläche (`speier`).
6. **Bei 2 Wandlagen** identisch, nur höher; Fuge zwischen den Lagen sichtbar.
7. **Dach drauf, Wand entfernen / Wandlagen ändern:** Verhalten wie bisher (Dach weg bzw. sitzt auf oberster Lage); die Attika gehört zum Dach (verschwindet mit ihm).
8. Die Statusleisten-Texte bleiben; „Flachdach aufsetzen“ setzt jetzt den ganzen Dachaufbau. Einsenken 300 ms wie bisher.

## 16. Texte Auftrag 2 (verbindlich, Ergänzung zu §8)
### 16.1 Beschriftungen
- Abschnitte: „3 Speichern“ bleibt unverändert; neu „4 Heiztechnik“ (unter Speichern).
- Verweis unter Abschnitt 4 (sobald Geräte da sind): „Zu Speichern ↑“ (aria-label „Zu Abschnitt 3 Speichern springen“).
- Höchstzahl erreicht (unter „Ins Haus setzen“): „Höchstens 8 Geräte je Haus.“
- „Wandlagen“ · Knöpfe „1“, „2“ (aria-label „1 Wandlage“, „2 Wandlagen“) · Hilfetext „Raumhöhe außen {h} m“.
- „Gerät wählen“ · Gruppen „Kessel RHK-AK“, „Kessel HSK-RA“, „Multizyklon“, „Aschebehälter“ · Eintrag „{Typ} · {kW} kW“ bzw. Zyklon „{Typ} · für {von}–{bis} kW“ bzw. Asche „Aschebehälter {l} l“.
- Vorschau: „B × L × H {b} × {l} × {h} mm · Raumhöhe mind. {r} mm“ (Raumhöhe nur bei Kessel/Zyklon).
- Kennzeichen „geschätzt“; Tooltip/aria: „Maße vom Hersteller nicht veröffentlicht – im Modell geschätzt.“
- Knöpfe: „Ins Haus setzen“ · „Drehen 90°“ · „Entfernen“ · „Rückgängig“ · Steuerkreuz aria-labels „Nach links schieben“, „Nach hinten schieben“, „Nach rechts schieben“, „Nach vorne schieben“.
- Position: „Abstand links {x} m · vorne {z} m“.
- Leer: „Noch keine Heiztechnik im Haus. Wählen Sie ein Gerät und setzen Sie es ins Haus.“
- Schalter: „Wartungsflächen zeigen“.
- Zeiger-Schild über Gerät: „{Typ} – ziehen zum Verschieben“.
- Liste aria-label: „Geräte im Haus“; Zeile zugänglicher Name: „{Typ}, {kW} kW, {b} × {l} × {h} mm{, Maße geschätzt}{, Prüfhinweis offen}“.
- Auswahlleiste in der 3D-Fläche (nur Handy, §17): „{Typ} ausgewählt · Werkzeuge ↓“ (Knopf).
- 3D-Beschriftungen: Abstandsmaße (H2) „{x} m“ mit 2 Nachkommastellen wie die Maßketten; Höhenmaßkette (§12.1) „{Gesamthöhe} m“ mit 3 Nachkommastellen, z. B. „3,091 m“; Gefällepfeile auf der Dachfläche (§15) „2 %“ (quer zur Kehle) und „1 %“ (entlang der Kehle zum Ablauf); Mindestmaß-Fläche (§14, nur bei ausgewähltem Kessel) „Gang mind. {nötig} m“; rotes Maß bei P6 „{frei} m“ (beide 2 Nachkommastellen).
- Vorschau, zweite Zeile nur bei Kesseln (§12.2): „Aufstellmaß B × L {b} × {a} mm · Länge mit Einschub und Gebläseseite {g} mm“ – {b} = Aufstellbreite, {a} = Kessellänge A, {g} = Einschubabstand + A + Gebläse-Freifläche; bei geschätztem Einschubabstand „≈ {g} mm“. Zugänglicher Name der Vorschau liest beide Zeilen nacheinander.
- Geräteliste, zweite Zeile bei zugeordnetem Aschebehälter: „{b} × {l} × {h} mm · gehört zu {Kesseltyp}“ (mit „≈“ wie gehabt, z. B. „≈ 400 × 400 × 500 mm · gehört zu HSK-RA 30“); zugänglicher Name ergänzt „, gehört zu {Kesseltyp}“. Passt die Zeile nicht in die Listenbreite, wird sie am Ende mit „…“ gekürzt (kein Umbruch, Zeilenhöhe bleibt 56 px); voller Text im zugänglichen Namen und als `title`. Das Kennzeichen [geschätzt] steht in diesem Fall rechts in der ersten Zeile, links vom Warnsymbol.

### 16.2 Meldungen (Fortsetzung der Nummern)
| Nr | Art | Text |
|---|---|---|
| M15 | Warnung (4 s) | „Geht nicht: {Typ} würde in die Wand ragen.“ · „Geht nicht: {Typ} würde {anderer Typ} überlappen.“ · „Geht nicht: {Typ} würde aus dem Haus ragen.“ (Drehen: „Drehen geht nicht: …“ mit gleichem Grund) |
| M16 | Warnung (6 s) | „Für {Typ} ist im Haus kein freier Platz. Vergrößern Sie die Bodenplatte oder verschieben Sie andere Geräte.“ |
| M17 | Erfolg (6 s) mit Knopf „Rückgängig“ | „{Typ} entfernt.“ |
| M18 | Warnung (6 s) | „Plattengröße geändert. {Typ} wurde entfernt, weil es nicht mehr ins Haus passt.“ / „… {n} Geräte wurden entfernt, weil sie nicht mehr ins Haus passen.“ |

### 16.3 Prüfhinweise (Abschnitt 4, Liste; je Gerät, Reihenfolge wie Geräteliste)
| Nr | Art | Text | Knopf |
|---|---|---|---|
| P1 | Warnung | „{Typ}: Wartungsfläche {Seite} ist verstellt (durch {Wand/anderer Typ}).“ – {Seite} = „an der Gebläseseite“, „an der Einschubseite“, „vor der Aschetür“ | – |
| P2 | Warnung | „{Typ} braucht mind. {r} m Raumhöhe, das Haus hat innen {h} m.“ | bei 1 Lage und 2 Lagen würden reichen: „Auf 2 Wandlagen umstellen“ |
| P3 | Hinweis | „Für {Kesseltyp} ist ein Multizyklon {MC-Typ} vorgesehen.“ | „{MC-Typ} hinzufügen“ (setzt ihn in Verlängerung der Kesselachse, falls frei, sonst an die erste freie Stelle) |
| P4 | Hinweis | „Für {Typ} fehlt ein Aschebehälter ({l} l).“ | „Aschebehälter {l} l hinzufügen“ |
| P5 | Hinweis | „{MC-Typ} steht nicht in Verlängerung der Kesselachse von {Kesseltyp} (Gebläseseite).“ | – |
| P6 | Warnung (Runde 2, F4 c) | Hindernis Wand (`durch: 'wand'`): „{Typ}: An der Ascheseite sind nur {frei} m frei, nötig sind mind. {nötig} m bis zur Wand. Schieben Sie den Kessel von der Wand weg.“ · Hindernis Gerät (`durch: <index>`): „{Typ}: An der Ascheseite sind nur {frei} m frei, nötig sind mind. {nötig} m bis {anderer Typ}. Schieben Sie eines der beiden Geräte weg.“ · *Nur bei D1* wird an beide Fassungen ein eigener Satz angehängt: „Oder spiegeln Sie den Kessel.“ | **kein Knopf** |

Zu P6: {frei} = `frei_m`, {nötig} = `noetig_m`, beide mit 2 Nachkommastellen, Komma, schmales Leerzeichen vor „m“ (z. B. „1,60 m“, „2,00 m“); {Typ}/{anderer Typ} = Bezeichnung wie in der Geräteliste („RHK-AK 150 P“, „Aschebehälter 400 l“, „MC202“). `data-nr="P6"`, `data-art="warnung"`, Warndreieck in `warnung` wie P1/P2. Reihenfolge innerhalb eines Geräts nach Nummer (P1 … P6). P6 erscheint nicht, wenn die Aschetür-Fläche schon verstellt ist (dann P1, ARCHITEKTUR §6.2). Folge aus den Zahlen (F4 c, gelesen): P6 kann nur auftreten, wenn das Mindestmaß tiefer ist als die Aschetür-Fläche – AK 30–101 (0,89 > 0,80 m), AK 250–800 (2,00 > 1,40 m), AK 1000 (2,50 > 1,60 m); bei AK 150–200 sind beide 1,40 m tief, dort meldet immer P1. Beispiele und Tests darum mit AK 250, nicht mit AK 150. Beispiel: „RHK-AK 250 P: An der Ascheseite sind nur 1,60 m frei, nötig sind mind. 2,00 m bis zur Wand. Schieben Sie den Kessel von der Wand weg.“

Unterhalb der Liste, wenn Geräte da sind: „Puffer-Empfehlung: etwa {l} l (20 l je kW)“ (F8, nur Hinweis, `textLeise`).

### 16.4 Ansagen (aria-live)
„{Typ} ins Haus gesetzt.“ · „{Typ} ausgewählt.“ · „{Typ}: links {x} m, vorne {z} m.“ · „{Typ} gedreht.“ · „{Typ} entfernt.“ · „Jetzt {n} Wandlagen, Raumhöhe außen {h} m.“ · bei neuem Prüfhinweis: „Prüfhinweis: {Text}“ – gilt auch für P6, z. B. „Prüfhinweis: RHK-AK 250 P: An der Ascheseite sind nur 1,60 m frei, nötig sind mind. 2,00 m bis zur Wand. Schieben Sie den Kessel von der Wand weg.“ Ist ein P6 erledigt (Gang wieder breit genug), keine eigene Ansage (wie bei P1). *Nur bei D1:* „{Typ} gespiegelt.“ (§19).

### 16.5 Schriftfeld und Export (A20)
- Neue Grundzeile **„Wandlagen“** → „1“ / „2“ (nach „Plattenmaß“). „Wände“ zählt Module: „12 / 12 (2 Lagen)“.
- **Geräteblock** unter den Grundzeilen: Kopfzeile „Heiztechnik“ (13/600 versal wie Abschnittsköpfe), je Gerät eine Zeile: links „RHK-AK 150 P · 150 kW“, rechts „1400 × 2180 × 1780 mm“ (Bildschirm: nur links, siehe `masse.schriftfeldGeraeteMaxBildschirm`); geschätzte Werte mit nachgestelltem „≈“ vor der Maßangabe („≈ 400 × 600 × 700 mm“) und Fußnote im Export „≈ Maße geschätzt (vom Hersteller nicht veröffentlicht)“.
- Mehr Geräte als Platz (Bildschirm: mehr als `masse.schriftfeldGeraeteMaxBildschirm` = 4; Export: mehr als `export.schriftfeldGeraeteMax` = 6): Zeile „und {n} weitere“ ({n} = nicht aufgeführte Geräte).
- Bei offenen Prüfhinweisen Zeile „Prüfhinweise“ → „{n} offen“ in `warnung`. (Ehrlich gegenüber dem Kunden: eine Skizze mit offenen Punkten.)
- Export: Grundwert bleibt **7 Zeilen** (`export.schriftfeldZeilenAnzahl`, 520 × 392 px, versiegelter Test A7). Die Zeile „Wandlagen“ und der Geräteblock kommen nur hinzu, wenn sie angefordert werden (Architekt: `exportLayout({ wandlagen: true, … })`); dann wächst das Schriftfeld nach oben (`export.$auftrag2`); Einpassung des Modells wie bisher links davon. Wartungsflächen im Export nur, wenn „Wartungsflächen zeigen“ an ist; Auswahl-Kontur, Geister, Abstandsmaße nie im Export.
- Runde 2: Mit „Wartungsflächen zeigen“ zeigt der Export auch den **Wandstreifen** (Kreuzschraffur) und die **Mindestmaß-Kontur** (Strich-Punkt, blau bzw. bei P6 rot), aber nie das rote „{frei} m“-Maß und nie die Beschriftung „Gang mind. …“. Gefällepfeile „2 %“ und „1 %“ samt Kehllinie immer, wenn ein Dach drauf ist. Schriftfeld und Stückliste zeigen weiter das **Einbringmaß** (AE-30); die Aufstell-Vorschauzeile gibt es nur am Bildschirm.

## 17. Handy (390 px)
> Ersetzt durch §23.3, wo abweichend.

- Abschnitt „4 Heiztechnik“ als letzter Abschnitt unter „3 Speichern“. Auswahlfeld volle Breite (natives Auswahlrad), „Ins Haus setzen“ 48 px.
- Werkzeuge: Steuerkreuz 3 × 3-Raster mit 48-px-Knöpfen links, rechts daneben „Drehen 90°“ und „Entfernen“ untereinander. *Nur bei D1:* rechts drei Knöpfe untereinander „Drehen 90°“, „Spiegeln“, „Entfernen“ (je 48 px, Abstand 8 px = 160 px – so hoch wie das Steuerkreuz mit 3 × 48 px + 2 × 8 px).
- Aufstell-Vorschauzeile (§12.2) bricht nach „mm ·“ um (zwei Zeilen, am Handy und in der 368 px breiten Bedienleiste am Desktop), nichts wird ausgeblendet.
- Mindestmaß-Beschriftung und rotes „{frei} m“-Maß wie am Desktop (Billboard-Text 12 px); bei sehr kleiner Darstellung dürfen sich Maßtexte überdecken – verbindlich ist der Prüfhinweis-Text in der Liste.
- Wird ein Gerät in 3D angetippt, scrollt die Bedienleiste **nicht** automatisch (die 3D-Ansicht steht oben fest); stattdessen erscheint am unteren Rand der 3D-Fläche eine schmale Leiste „RHK-AK 150 P ausgewählt · Werkzeuge ↓“ (Knopf, springt zu den Werkzeugen).
- Kein Ziehen von Geräten in 3D (§12.3, §20) – Verschieben am Handy über Grundriss oder Steuerkreuz; Ein-Finger-Ziehen in 3D dreht immer die Kamera.

## 18. Übergabe-Hinweise für den Architekten (Auftrag 2)
### 18.1 Bausteine
Umschalter „Wandlagen“ (radiogroup) · Auswahlfeld mit Gruppen + Vorschauzeile · Kennzeichen „geschätzt“ · Geräteliste (listbox) · Steuerkreuz · Werkzeugleiste (Drehen, Entfernen) · Prüfhinweis-Liste mit Lösungsknöpfen · Kontrollkästchen „Wartungsflächen zeigen“ · Meldung mit Knopf „Rückgängig“ · Auswahlleiste in der 3D-Fläche (Handy) · Schriftfeld-Geräteblock · 3D: Kesselmodell (parametrisch nach B/L/H, Abgasrohr-Ø, Gebläse), Multizyklon, Aschebehälter (Zylinder bzw. fahrbar), Wartungsfläche, Geister-Gerät, Abstandsmaße, Höhenlinie, Attika mit Abdeckblech/Tropfkante, geneigte Dachfläche, Gefällepfeil, Ablauf, Speier, Lagenfuge, Höhenmaßkette.
**Runde 2 dazu:** Aufstell-Vorschauzeile (Kessel) · Listen-Zusatz „gehört zu …“ · Prüfhinweis P6 (ohne Knopf) · 3D/Grundriss: Kesselmodell auf Aufstellmaß (Korpus mittig, Anbauteile im Rand, Einschub-Strang mit Länge aus `einschubAbstand_m − wandstreifenTiefe_m`, Ascheraumtür und Schaltkasten an der Ascheseite, Asche-Stutzen HSK-RA), Wandstreifen (Kreuzschraffur), Mindestmaß-Kontur (Strich-Punkt) mit Beschriftung und rotem „frei“-Maß, Bodenrahmen „zugeordnet“, Kehllinie und Pfeile „2 %“/„1 %“ je Feld. *Nur bei D1:* Knopf „Spiegeln“, Positionszusatz „Ascheseite …“, Umklapp-Bewegung (§19).

### 18.2 Reine Funktionen (ohne Browser testbar) – Vorschlag
- Startplatz-Suche (erste freie Stelle im 10-cm-Raster ab Innenecke vorne links) inkl. „kein Platz“.
- Verschieben/Drehen prüfen → gültig oder Grund (`wand` | `geraet:{id}` | `aussen`) – liefert die Texte M15.
- Wartungsflächen je Gerät und Drehung; Schnitt mit Wänden/Geräten → verstellte Teilflächen (P1).
- Höhenprüfung gegen lichte Höhe je Wandlagen (P2) und „2 Lagen würden reichen“.
- Passender Multizyklon/Aschebehälter je Kessel (P3/P4), Achsprüfung (P5).
- Geräte, die nach Plattenänderung nicht mehr passen (M18).
- Texte: Geräteeintrag, Vorschauzeile, Positionstext (Komma, U+202F, „m“ mit 2 Nachkommastellen), Ansagen, Schriftfeld-Geräteblock inkl. „und {n} weitere“ und „≈“.
- Pfeil → Verschiebung in Draufsicht-Koordinaten (↑ = −z).
- Schriftfeld-Höhe Export mit 0–n Geräten und Prüfhinweis-Zeile.
- Runde 2: Text P6 (beide Fassungen, Zahlformat, bei D1 mit Zusatzsatz); Aufstell-Vorschauzeile inkl. „≈“ bei geschätztem Einschubabstand und Länge = Einschubabstand + A + Gebläse-Freifläche (z. B. AK 150: 4508 mm); Listenzeile „gehört zu …“. Dafür braucht die Logik je Kesselmodell ein Kennzeichen, ob `einschubAbstand_mm` geschätzt ist (AK 70–101, HSK-RA – laut F4 „ca.“/„geschätzt“), z. B. `einschubGeschaetzt: true` – **Bitte an den Architekten**, steht noch nicht im Datenmodell §6.2.
- Runde 2: Einschub-Strang-Länge = `einschubAbstand_m − wandstreifenTiefe_m` (rein, testbar in `geraeteTeile` bzw. Modellmaßen); Test P11 „Modell in der Grundfläche“ mit den drei Ausnahmen aus §14 (Strang, Abgasrohrstück, Asche-Stutzen).

### 18.3 data-test-Vorschläge (der Architekt entscheidet in ARCHITEKTUR §5)
`wandlagen-1`, `wandlagen-2`, `geraet-auswahl` (select), `geraet-vorschau`, `geraet-einsetzen`, `geraete-liste`, **`geraetezeile-<index>`** (Listenzeile, Index ab 0, `aria-selected`, `data-warnung="ja|nein"`), `geraet-links`/`geraet-hinten`/`geraet-rechts`/`geraet-vorne` (Steuerkreuz), `geraet-position`, `geraet-drehen`, `geraet-entfernen`, `geraete-hoechstzahl` (Text „Höchstens 8 Geräte je Haus.“), `pruefhinweise` (Liste), **`pruefhinweiszeile`** (ein Hinweis, mehrfach; `data-nr="P1"…"P6"`, `data-geraet="<index>"`, `data-art="warnung|hinweis"`), `pruefhinweis-aktion`, `wartung-zeigen`, `puffer-hinweis`, `zu-speichern`, `meldung-rueckgaengig`, `schriftfeld-wandlagen` (Festlegung Architekt), `schriftfeld-geraete`, `schriftfeld-pruefhinweise`, `plan-geraet-<index>`, `auswahl-leiste`.
Runde 2 neu: **`geraet-aufstellmass`** (zweite Vorschauzeile, nur bei Kesseln vorhanden; bewusst nicht `geraet-vorschau-…`, damit `geraet-vorschau` kein Anfangsstück wird). *Nur bei D1:* **`geraet-spiegeln`** (Knopf, Kennung vom Architekten) und **`geraet-ascheseite`** (Positionszusatz „Ascheseite rechts|links“, `data-seite="rechts|links"`). Grundriss: Wandstreifen und Mindestmaß-Kontur brauchen keine eigene Kennung (in Tests über die Logik `wartungsflaechen` prüfen); 3D-Namen `'wandstreifen'`, `'mindestmass'` wie ARCHITEKTUR §6.2, dazu `'kehllinie'` und Pfeile weiter `'gefaellepfeil'` mit `userData { art: 'flaeche' | 'kehle' }`.
Namensregel: Keine Kennung ist Anfangsstück einer anderen Familie, die man zählt. Listenzeilen heißen `geraetezeile-…` (nicht `geraet-…`, das wären auch Steuerkreuz und Werkzeuge), Prüfhinweise `pruefhinweiszeile` (nicht `pruefhinweis`, das ist Anfang von `pruefhinweise` und `pruefhinweis-aktion`). Zählen also immer über `[data-test^="geraetezeile-"]` bzw. `[data-test="pruefhinweiszeile"]`.

### 18.4 Offene Punkte (an Projektleiter/Architekt)
- Regel „Geräte immer in der Innenfläche, auch ohne Wand“ bestätigen.
- ~~Ablauf-Anordnung bei großen Dächern~~ – erledigt durch AE-19/AE-33 (ein Ablauf je Feld, Kehle 1 %); Design §15 zeigt je Feld Kehllinie, 2 × „2 %“, 2 × „1 %“.
- Runde 2: Kennzeichen „Einschubabstand geschätzt“ im Datenmodell (§18.2) – für „≈“ in der Aufstell-Vorschau.
- Runde 2: Entscheidung D (Spiegeln) offen bei Simon – Design dafür in §19, entfällt bei D2 vollständig.
- Lichte Höhe je Wandlage (F7) und Attika-Einfluss auf umbauten Raum: Architekt/Fachprüfer.
- Höchstzahl Geräte: **8** (Festlegung Architekt) – gestaltet in §12.2/H11, Text in §16.1.
- Reihenfolge „3 Speichern“ vor „4 Heiztechnik“ (§12): Festlegung Projektleiter, Simon bestätigt oder widerspricht bei Stopp 2.

## 19. Nur bei Entscheidung D1 – Knopf „Spiegeln“ (Runde 2, Simon entscheidet)
> **Dieser ganze Abschnitt gilt nur, wenn Simon D1 wählt** (Empfehlung Architekt, ARCHITEKTUR §6.2 „Nur bei D1“). Bei **D2 entfällt er vollständig**, ebenso alle mit *Nur bei D1* markierten Stellen in §12.2, §16.3 (Zusatzsatz P6), §16.4, §17 und §18.3. Nichts anderes hängt davon ab.

**Wozu:** Der Hersteller zeichnet Aschetonne und Schaltschrank wahlweise links oder rechts (F4 c, „spiegelbar“). Spiegeln ist **nicht** Drehen 180° – beim Drehen wandert auch der Einschub auf die andere Seite, beim Spiegeln bleiben Einschub und Gebläse, wo sie sind, nur die Ascheseite wechselt die Längsseite.

**Ort:** Abschnitt „4 Heiztechnik“ → Werkzeuge des ausgewählten Geräts, **zwischen „Drehen 90°“ und „Entfernen“**. Knopf `sekundaer`, 44 px hoch (Handy 48 px), Beschriftung **„Spiegeln“**. Desktop: „Drehen 90°“ und „Spiegeln“ nebeneinander (je halbe Breite, Abstand 8 px), „Entfernen“ darunter rechtsbündig wie bisher. Handy: siehe §17.
**Nur bei Kesseln:** Bei Multizyklon und Aschebehälter ist der Knopf **nicht vorhanden** (nicht gesperrt – Spiegeln hat dort keine Bedeutung; ein grauer Knopf würde eine Erklärung verlangen).
**Taste:** **S** (wie R für Drehen: nur wenn der Fokus in der Geräteliste oder in den Werkzeugen liegt; nie in Textfeldern). Tooltip/`title`: „Ascheseite wechseln (S)“.
**Zugänglicher Name:** „{Typ} spiegeln: Ascheseite und Schaltkasten auf die andere Längsseite“.

**Wirkung und Rückmeldung:**
1. Das Modell klappt um die Längsachse: Ascheraumtür, Schaltkasten und Seitengriffe wechseln die Seite, Fläche „vor der Aschetür“ und Mindestmaß-Kontur ebenso; Einschub-Strang, Feuerraumtür, Gebläse, Abgasrohr und Einschub-/Gebläse-Fläche bleiben. Wechsel **sofort**, ohne Bewegung (§20).
2. Spiegeln ist **immer erlaubt** (die Grundfläche ist mittig symmetrisch, ARCHITEKTUR §6.2) – es gibt keine Abweisung und keine M15-Variante.
3. Ansage: **„{Typ} gespiegelt.“** Keine Meldung (wie beim Drehen). Entstehen oder verschwinden dadurch Prüfhinweise (P1, P6), erscheinen sie wie gewohnt in der Liste; neue werden zusätzlich angesagt („Prüfhinweis: …“).
4. Positionstext bekommt einen Zusatz: „Abstand links 0,80 m · vorne 0,40 m · **Ascheseite rechts**“ bzw. „… · Ascheseite links“ (Kennung `geraet-ascheseite`). „rechts/links“ gilt in Blickrichtung vom Einschub zum Gebläse; das sagt der Tooltip der Angabe: „Rechts oder links, gesehen vom Einschub zum Gebläse.“ Am Desktop eigene Zeile unter der Position (die Bedienleiste ist zu schmal für drei Teile in einer Zeile), am Handy ebenso.
5. Ein **zugeordneter seitlicher Aschebehälter wird nicht mitbewegt** – bewegt wird nur, was ausgewählt ist (vorhersehbar, rückgängig durch nochmal Spiegeln). Steht er danach auf der falschen Seite, bleibt er ohne Warnung stehen; der Knopf „Aschebehälter … hinzufügen“ (P4) erscheint nicht, weil er ja da ist. *Bitte an den Architekten:* prüfen, ob der Behälter mitwandern soll (dann eine Regel in `spiegleGeraet`, Design ändert sich nur in Punkt 5).
6. Grundriss und 3D zeigen die Seite über den Schaltkasten (kleines dunkles Rechteck im Rand, §12.3 Grundriss Runde 2) und die Ascheraumtür – kein zusätzliches Symbol.
7. Export, Schriftfeld, Stückliste: keine eigene Angabe (das Bild zeigt die Seite).

**Texte (verbindlich, Ergänzung §16):** Knopf „Spiegeln“ · aria-label „{Typ} spiegeln: Ascheseite und Schaltkasten auf die andere Längsseite“ · Tooltip „Ascheseite wechseln (S)“ · Position „Ascheseite rechts“ / „Ascheseite links“ · Tooltip dazu „Rechts oder links, gesehen vom Einschub zum Gebläse.“ · Ansage „{Typ} gespiegelt.“ · Zusatzsatz P6 „Oder spiegeln Sie den Kessel.“
**Kennungen:** `geraet-spiegeln` (Knopf), `geraet-ascheseite` (`data-seite="rechts|links"`).
**Zustände:** kein Kessel ausgewählt → kein Knopf; Kessel ausgewählt → Knopf bedienbar; Gerät ohne Spiegeln (Zyklon, Behälter) → kein Knopf; während der Umklapp-Bewegung weitere Drücke werden gesammelt und nacheinander ausgeführt (zweimal S = zurück); ohne WebGL (H10) → Knopf und Taste wirken genauso, sichtbar im Grundriss.

## 20. Nachtrag Schnellbau (Simon, 2026-12-03) – geht allem davor vor
1. **D1 entschieden:** Spiegeln gilt. Alle Stellen „*Nur bei D1*“ (§12.2, §16.3 Zusatzsatz P6, §16.4, §17, §18.3, §19) sind normaler Teil des Entwurfs; Hinweise „entfällt bei D2“ sind gegenstandslos.
2. **Bewegungen in Auftrag 2 – nur das Einschweben ist animiert:**

| Aktion | Bewegung |
|---|---|
| Gerät ins Haus setzen (A16) | **Einschweben** `geraete3d.einschweben_ms` (reduzierte Bewegung: sofort) – einzige Animation in Auftrag 2 |
| Drehen 90° | sofort |
| Spiegeln | sofort (`geraete3d.spiegeln_ms` = 0) |
| Entfernen | sofort, kein Absinken |
| Verschieben (Steuerkreuz, Tastatur, Ziehen mit Maus / im Grundriss) | sofort, 10-cm-Raster |
| Wandlagen 1 ↔ 2 (Wände der 2. Lage, Dach hebt/senkt sich) | sofort; Kamera passt sich ohne Fahrt an |
| Wartungsflächen ein/aus, Prüfhinweise, Mindestmaß-Kontur | sofort |
| Aus Auftrag 1, unverändert gebaut | Wand wachsen 200 ms, Dach aufsetzen 300 ms / abnehmen 200 ms, Knopf-Puls 600 ms, Kamera 450 ms bei „Ansicht zurücksetzen“/„Draufsicht“ |

3. **Kein Finger-Ziehen von Geräten in 3D.** Am Handy (und überall bei Touch): Tippen wählt aus; verschieben nur im Grundriss (Ziehen dort erlaubt) oder mit dem Steuerkreuz. Maus-Ziehen in 3D bleibt (§12.3). Die Zeiger-Schild-Aufforderung „ziehen zum Verschieben“ erscheint nur bei Maus.
4. **Zugeordneter Multizyklon** darf in der Gebläse-Fläche seines Kessels stehen: wie H13 – Fläche bleibt blau, keine `warnKontur`, bei Auswahl des Kessels dünner gestrichelter Rahmen `auswahlZugeordnet` um den Zyklon. Ein nicht zugeordneter Zyklon dort wird rot (H4).
5. **E1 – Kesselkorpus-Länge = max(Kessellänge A, Einbringlänge L)** (statt A). Korpus mittig in der Grundfläche; ob die Grundfläche dafür mitwächst, legt der Architekt fest – das Modell folgt der Grenzregel §14 mit der Grundfläche aus der Logik.
6. **Prüfgrenzen-Hinweis (fester Text, verbindlich):** „Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.“
   - **Schriftfeld (Bildschirm):** letzte Zeile unter allen Zeilen, `textKlein` in `textLeise`, über volle Breite, darf umbrechen (2 Zeilen). Immer sichtbar, auch ohne Geräte.
   - **Export (PNG/PDF):** im Schriftfeld über der Fußzeile, `export.schriftFuss_px`, `textLeise`, zweizeilig; Höhe `export.schriftfeldPruefgrenzen_px` (zählt **nur** dazu, wenn angefordert, wie die Zeile „Wandlagen“ – die 7 Grundzeilen/392 px des versiegelten Tests A7 bleiben unverändert; Architekt: `exportLayout({ pruefgrenzen: true, … })`).
   - **Stückliste** (falls getrennt angezeigt): gleicher Text unter der Tabelle.
   - Kennung **`pruefgrenzen`** (Bildschirm; im Export kein DOM).

## 21. Geräte löschen – × an jeder Zeile, „Entfernen“ als richtiger Knopf (Simon, 2026-12-03)
Anlass: „Man muss die Erzeuger auch löschen können.“ Löschen gibt es (Auswahl → „Entfernen“, Entf), ist aber zu unauffällig. Geht §12.2/§16/§17 vor, wo es widerspricht. Verhalten nach dem Löschen (sofort, M17 mit „Rückgängig“, Ansage „{Typ} entfernt.“) bleibt wie §12.4/§16/§20.

### 21.1 Struktur (Barrierefreiheit – verbindlich)
Ein `role="option"` darf **keinen** Knopf enthalten, und ein `listbox` darf nur Optionen enthalten. Deshalb stehen die ×-Knöpfe in einer **eigenen Spalte neben** der Liste, nicht in ihr:

```
div.geraete-tabelle   (kein role; trägt Rahmen 1 px linie, radius.klein; CSS-Grid: Spalten 1fr | Kreuzspalte)
├─ div.geraete-liste   role="listbox" aria-label="Geräte im Haus"  (Spalte 1, grid-row 1 / span n, grid-template-rows: subgrid)
│   ├─ div.geraete-zeile role="option" …   (unverändert, data-test geraetezeile-<i>)
│   └─ …
└─ div.geraete-kreuze  role="group" aria-label="Geräte entfernen"  (Spalte 2, grid-row 1 / span n, grid-template-rows: subgrid)
    ├─ button.zeile-entfernen  type="button" aria-label="{Typ} entfernen"  data-test="geraet-entfernen-<i>"
    └─ …
```
- Zeile *i* und Kreuz *i* teilen sich über `subgrid` dieselbe Rasterzeile → immer gleich hoch, auch wenn ein Titel umbricht. Rahmen/Trennlinie (`linie`, 1 px) zieht über beide Spalten; der Rahmen wandert vom `listbox` auf `.geraete-tabelle`.
- Die ausgewählte Zeile färbt **auch ihr Kreuzfeld** mit `flaeche` (Kennzeichen am Knopf z. B. `data-gewaehlt="ja"`), damit die Zeile optisch ganz bleibt; der linke Balken `fokus` bleibt an der Option.
- Tastatur: Liste bleibt **ein** Tab-Halt (Pfeile, Enter, Entf wie §12.4). Danach folgen die Kreuze als normale Knöpfe in Listenreihenfolge (je ein Tab-Halt, höchstens 8). Kein eigenes Pfeiltasten-Verhalten in der Kreuzspalte.
- **Klick auf × wählt die Zeile nicht aus** – es ist ein eigenes Element außerhalb der Option, also keine Auswahl, kein Ansage „ausgewählt“, kein Kamerasprung. Der Entwickler braucht dafür einen Rückruf mit Index (z. B. `beiEntfernen(index)`), nicht „das Ausgewählte entfernen“.

### 21.2 Aussehen des ×
| Merkmal | Vorgabe |
|---|---|
| Lage | rechts am Zeilenende, rechts neben Warnsymbol/Maßen, über die ganze Zeilenhöhe |
| Trefferfläche | Breite `masse.klickflaecheMin_px` (44), Handy `masse.knopfHoeheHandy_px` (48); Höhe = Zeilenhöhe (mind. `geraetZeileHoehe_px` 56) |
| Symbol | SVG-Kreuz, `masse.entfernenKreuz_px` (12) Kantenlänge, Strich `masse.symbolStrich_px`, `aria-hidden="true"`; kein Textzeichen „×“ (unscharf, Schriftabhängig) |
| Ruhe | Symbol `textLeise`, Grund transparent (bzw. `flaeche` bei ausgewählter Zeile), linker Trennstrich 1 px `linie` zur Option |
| Hover / Fokus | Symbol `fehler`, Grund `fehlerHell`; Fokus zusätzlich der übliche sichtbare Fokusring (`fokus`, wie alle Knöpfe), nach innen versetzt, damit er nicht abgeschnitten wird |
| Gedrückt | wie Hover, ohne Bewegung |
| Tooltip | `title` = gleicher Text wie aria-label |

### 21.3 Texte
- aria-label/Tooltip des ×: **„{Typ} entfernen“**, z. B. „HSK-RA 30 P entfernen“. {Typ} = derselbe Name wie im aria-label der Zeile. Gibt es zwei gleiche Typen, Nummer wie in der Liste anhängen, falls die Liste eine führt; sonst genügt die Reihenfolge.
- Knopf in den Werkzeugen: Beschriftung **„Entfernen“**, aria-label „{Typ} entfernen“.
- **Keine Rückfrage.** Rückgängig in M17 (6 s) und Strg+Z genügen.

### 21.4 Fokus nach dem Löschen
| Gelöscht über | Fokus danach |
|---|---|
| × in Zeile *i* | × der neuen Zeile *i* (das nachrückende Gerät); war es die letzte Zeile → × von *i−1*; Liste leer → Auswahlfeld „Gerät wählen“ (`geraet-auswahl`) |
| „Entfernen“-Knopf oder Entf | Zeile *i* der Liste (wird Tab-Halt, **nicht** ausgewählt); sonst *i−1*; Liste leer → „Gerät wählen“ (wie §12.4) |
| „Rückgängig“ | Fokus auf die wiederhergestellte Zeile |

Auswahl: Wird das ausgewählte Gerät gelöscht → keine Auswahl, Werkzeuge verschwinden. Wird ein **anderes** Gerät per × gelöscht → das ausgewählte bleibt ausgewählt (Index rückt ggf. nach).

### 21.5 „Entfernen“ als richtiger Knopf
- Klasse `knopf sekundaer gefahr`: Grund `flaeche`, Text `fehler`, Rand 1 px `fehler`, Höhe `knopfHoehe_px` (Handy `knopfHoeheHandy_px`), `schnitt-kraeftig`. Hover: Grund `fehlerHell`. Kontrast fehler/flaeche 6,3:1 (tokens).
- **Kein** gefüllter roter Knopf (Rot-Fläche bliebe Fehlern vorbehalten), **kein** `still` mehr.
- Lage: in **einer Reihe** mit „Drehen 90°“ und „Spiegeln“ in `.werkzeug-knoepfe`, Reihenfolge Drehen · Spiegeln · Entfernen, gleiche Breite (flex 1), Abstand `abstand-xs`. Ohne Spiegeln (kein Kessel): Drehen · Entfernen. Ersetzt die Lage „darunter rechtsbündig“ aus §19.
- Handy (390 px): bleibt wie §17 – rechts neben dem Steuerkreuz untereinander Drehen, Spiegeln, Entfernen (je 48 px); Entfernen zuletzt.

### 21.6 Zustände
| Zustand | Liste | Kreuzspalte |
|---|---|---|
| Leer (0 Geräte) | Text „Noch keine Geräte …“ (§16) | entfällt ganz (keine leere Spalte, kein Rahmen) |
| 1–8 Geräte | Zeilen | je Zeile ein × |
| Gerät ausgewählt | Zeile `flaeche` + Balken | Kreuzfeld `flaeche` |
| Zeile mit Warnung | Warnsymbol vor den Maßen | × unverändert (nicht gelb) |
| Handy 390 px | Titel darf umbrechen, Maße mit „…“ | 48 px breit, Zeile wächst mit (subgrid) |

### 21.7 Übergabe (Kennungen und Tests)
- Neue Kennungen: `geraet-entfernen-<index>` (×), Gruppe `geraete-kreuze`. `geraet-entfernen` (Werkzeugknopf) bleibt.
- Tests: × entfernt das richtige Gerät ohne `aria-selected` zu ändern; ausgewähltes anderes Gerät bleibt ausgewählt; Fokusregeln §21.4 (Mitte, letzte Zeile, letzte verbleibende); kein `button` innerhalb `[role=option]` und nur `option` im `listbox`; aria-label „{Typ} entfernen“; M17 + Rückgängig auch nach ×.
- CSS nur über Tokens (`klickflaecheMin_px`, `knopfHoeheHandy_px`, `entfernenKreuz_px`, `symbolStrich_px`, `fehler`, `fehlerHell`, `flaeche`, `linie`, `textLeise`).

## 22. Auftrag 3 – Innenausbau, Öffnungen, Rauchrohr/Kamin, neue Bauteile (Schnellbau, 2026-12-07)
Grundlage: `docs/plan-auftrag3.md` (A24–A30), `fachwissen/regeln.md` F9–F17. **§20 gilt weiter:** einzige Animation ist das Einschweben neuer Geräte; alles andere sofort. **Kein Finger-Ziehen in 3D** (auch nicht für Wände, Öffnungen, Rohre). Maus-Ziehen in 3D nur für Geräte/Innenwände/Griffe wie §12.3. Werte: `design/tokens.json` → `innenausbau3d`, `rauchrohr3d`, `grundriss`, neue Farben in `geraete3d`. Prüfhinweise bleiben `warnung` (gelb-braun), nie rot (§13); rot nur „abgewiesen“.

### 22.1 Bedienleiste – Reihenfolge
> Anordnung ersetzt durch §23.2.3 (Reiter 1 Hülle · 2 Heiztechnik · 3 Innenausbau); Inhalte gelten weiter.

Statusleiste → 1 Bodenplatte → 2 Wände → 3 Speichern → 4 Heiztechnik → **5 Innenausbau (neu)**. Nummern 1–4 bleiben. Abschnitt 5 ist freiwillig wie 4; der Verweis „Zu Speichern ↑“ (§12) wandert ans Ende von Abschnitt 5, sobald im Haus Geräte, Innenwände oder Öffnungen sind.

```
5 INNENAUSBAU
  Innenwände
  [ Wand ziehen ]  (Umschaltknopf, aria-pressed)       Hilfetext darunter (textKlein, textLeise)
  ▸ Wand über Maße einfügen   (aufklappbar, <details>)
      Start x [ 0,00 ] m   Start z [ 0,00 ] m
      Länge   [ 3,00 ] m   Richtung (•) nach rechts  ( ) nach hinten
      [ Wand einfügen ]
  Liste „Innenwände“ (listbox + ×-Spalte wie §21)
  Werkzeuge der gewählten Innenwand (Steuerkreuz, Länge, Entfernen)
  ───
  Öffnungen
  Öffnung wählen [ Rolltor 3,50 × 3,00 m      ▾ ]   Maßzeile darunter
  [ An Wand setzen ]
  Liste „Öffnungen“ (listbox + ×-Spalte wie §21)
  Werkzeuge der gewählten Öffnung (← →, Abstand, Aufschlag)
  ───
  Prüfhinweise Raum (F13, F14)
  Zu Speichern ↑
```

### 22.2 Innenwände ziehen (A24)
**Werkzeug-Modus „Wand ziehen“** (Knopf `sekundaer`, volle Breite; aktiv = Graphit gefüllt wie gewählter Wandlagen-Knopf, `aria-pressed="true"`). Nur ein Modus gleichzeitig: Aktivieren beendet „An Wand setzen“ und hebt jede Auswahl auf.

| Schritt | Maus (3D und Grundriss) | Rückmeldung |
|---|---|---|
| Modus an | Klick „Wand ziehen“ | Hilfetext: „Klicken Sie auf den Startpunkt. Esc bricht ab.“ · Zeiger in der 3D-Fläche: Fadenkreuz · Fangpunkt (`innenausbau3d.fangPunkt`, Ø `fangPunkt_px`) folgt der Maus im 10-cm-Raster der Innenfläche (Ursprung Innenecke vorne links); innerhalb `fangAbstand_m` rastet er auf Innenrand der Außenwand, Fläche einer anderen Innenwand oder deren Ende |
| Start | Klick | Startpunkt als gefüllter Fangpunkt; ab jetzt Gummiband: Geister-Wand (`szene3d.vorschauSetzen`, volle Raumhöhe, Wanddicke) **achsparallel** – die Achse mit der größeren Mausbewegung gewinnt; Längen-Schild in der Wandmitte „3,40 m“ (`innenausbau3d.laengenSchild`, 2 Nachkommastellen); Hilfetext: „Klicken Sie auf den Endpunkt. Esc bricht ab.“ |
| Ungültig | Zeiger so, dass die Wand ein Gerät, eine Öffnung oder eine andere Wand längs überlappt oder kürzer als `innenwandMin_m` ist | Geister-Wand in `geraete3d.abgewiesen` (rot), Schild „Geht nicht: würde {Typ} schneiden“; Klick setzt nichts (M19) |
| Ende | Klick | Wand erscheint **sofort** (kein Wachsen), ist **nicht** ausgewählt; Modus bleibt an für die nächste Wand (Hilfetext wieder „Startpunkt“); Liste + Schriftfeld aktualisiert; Ansage „Innenwand {n}, {l} m, eingefügt.“ |
| Abbrechen | Esc während Gummiband → nur diese Wand verworfen, Modus bleibt · Esc ohne Gummiband oder Knopf erneut → Modus aus, Fokus auf „Wand ziehen“ | Ansage „Wand ziehen beendet.“ |
| Kamera | Ziehen (Bewegung > `masse.tippBewegungMax_px`) dreht wie immer die Kamera, setzt keinen Punkt | – |

**Touch:** Im Modus „Wand ziehen“ reagiert die 3D-Fläche nicht auf Tippen (Hilfetext dann: „Am Touchscreen: Start und Ende im Grundriss antippen oder Maße eingeben.“). Im **Grundriss** gilt Tippen-Tippen wie Klick-Klick (kein Ziehen nötig).
**Tastatur/Handy-Ausweichweg:** aufklappbarer Bereich „Wand über Maße einfügen“ mit Feldern (Typ `text`, `inputmode="decimal"`, Komma erlaubt, Rundung auf 0,10 m beim Verlassen): „Start x“ und „Start z“ (Abstand von der Innenecke vorne links, Hilfetext „von der Innenecke vorne links“), „Länge“, Richtung als `radiogroup` „nach rechts“ / „nach hinten“. Knopf „Wand einfügen“. Fehler stehen **unter dem Feld** (`fehler`, `aria-describedby`), Feld bekommt `aria-invalid`; die Wand wird nicht eingefügt.

**Auswahl, Verschieben, Löschen** (wie Geräte §12.3/§21):
- Liste „Innenwände“ (`listbox`, Zeile 56 px): „Innenwand {n}“, darunter „{l} m · {quer|längs} · ab x {x} m, z {z} m“. ×-Spalte genau wie §21 (`innenwand-entfernen-<i>`, aria-label „Innenwand {n} entfernen“).
- Klick auf die Wand in 3D/Grundriss oder Zeile = auswählen: Kontur `geraete3d.auswahl`, Längen-Schild bleibt sichtbar.
- Werkzeuge: Steuerkreuz (10 cm, Umschalt 1 m; Maus-Ziehen in 3D erlaubt, Touch nur Grundriss/Steuerkreuz), Feld „Länge“ (wächst vom Startpunkt aus), Knopf „Entfernen“ (`knopf sekundaer gefahr`, §21.5). Kein Drehen (Richtung über Maße neu einfügen).
- Öffnungen in einer Innenwand wandern mit; wird sie gelöscht, gehen ihre Öffnungen mit (M17-Text „Innenwand {n} mit {k} Öffnungen entfernt.“ + Rückgängig).
- Darstellung 3D: Farbe `innenausbau3d.innenwand` (heller als Außenwand, damit man innen etwas sieht), Kontur `szene3d.wandKante`, Höhe = lichte Raumhöhe (Architekt). Grundriss: gefüllter Balken in `grundriss.innenwand`, maßstäblich.

### 22.3 Öffnungen – Tor, Tür, Zuluft/Abluft (A25)
1. **Auswahlfeld „Öffnung wählen“** mit Gruppen (`optgroup`): „Tore“ (Rolltor, Sektionaltor je Katalogmaß, Eintrag „Rolltor {b} × {h} m“), „Türen“ („Tür {b} × {h} m“, „Tür zweiflügelig …“ falls Katalog), „Lüftung“ („Zuluft {b} × {h} cm · {A} cm²“, „Abluft …“). Darunter Maßzeile `textKlein`: „Breite × Höhe {b} × {h} m · passt in ein Wandmodul“; Tore über 2,3 m Höhe zusätzlich „nur bei 2 Wandlagen“ (F16) – bei 1 Lage ist der Eintrag `disabled` mit Zusatz „(2 Wandlagen nötig)“.
2. **„An Wand setzen“** (`primaer`) → Platziermodus: Hilfetext „Klicken Sie auf eine Wand. Esc bricht ab.“; Wände unter dem Zeiger zeigen eine Geister-Öffnung (`vorschauSetzen`) mittig am Zeiger, im 10-cm-Raster, an die Modulgrenzen geklemmt (Tor bleibt in **einem** Wandmodul, F16). Wo sie nicht passt (Modul zu kurz, Überlappung mit anderer Öffnung/Innenwand-Anschluss, Gerät davor): rot (`abgewiesen`), Klick setzt nicht (M20). Klick auf gültige Stelle → Öffnung sofort da, **ausgewählt**, Modus aus. Touch: Tippen auf eine Wand im **Grundriss** (in 3D nur Tippen auf Wand ist ebenfalls erlaubt – Tippen ist kein Ziehen).
3. **Ausweichweg Tastatur:** nach „An Wand setzen“ erscheint statt/zusätzlich zum Klick ein Auswahlfeld „Wand“ („Außenwand vorne, Modul 2“, „Innenwand 1“ …) und Knopf „Hier setzen“ → Öffnung mittig im Modul bzw. in der Innenwand.
4. **Gewählte Öffnung – Werkzeuge:** zwei Pfeilknöpfe „Entlang der Wand“ (← →, 10 cm, Umschalt 1 m; aria-labels „Nach links schieben“/„Nach rechts schieben“ aus Sicht von innen), Feld „Abstand vom Modulrand {m}“; bei Lüftung zusätzlich Feld „Unterkante {m}“ (Vorgabe: Zuluft unten 0,30 m, Abluft oben unter der Decke); bei Tür Knöpfe „Aufschlag nach außen/innen“ und „Anschlag links/rechts“ (Umschalter, `aria-pressed`). „Entfernen“ wie §21.5. Kein Maus-Ziehen von Öffnungen (Schnellbau).
5. **Darstellung 3D:** Öffnung schneidet die Wand (Laibung in `szene3d.wandKante`). Rolltor: Fläche `innenausbau3d.tor` mit waagerechten Lamellenlinien alle `rolltorLamelle_m`, innen oben Wickelkasten (Quader `rolltorKasten_m`); Sektionaltor: gleiche Fläche, Paneelfugen alle `sektionalPaneel_m`. Tür: Blatt `tuerBlatt` mit Zarge `tuerZarge`, Griff `korpusKante`. Zuluft/Abluft: Gitter `lueftungGitter` mit Lamellen alle `lueftungLamelle_m`; kleines Billboard „ZL“/„AL“ nur bei Auswahl.
6. **Darstellung Grundriss:** Wandlinie unterbrochen; Tor: gestrichelte Linie über die Lücke (`grundriss.torStrich_px`), Text „RT 3,50“ bzw. „ST 3,50“; Tür: Türblatt als Linie + **Aufschlag als Viertelkreis** (Radius = Flügelbreite, 1 px, `grundriss.aufschlag`) auf der Aufschlagseite; Lüftung: kleines Rechteck mit Kreuzschraffur, „ZL“/„AL“.
7. Liste „Öffnungen“ (wie Innenwände, ×-Spalte `oeffnung-entfernen-<i>`): „Rolltor 3,50 × 3,00 m“, darunter „Außenwand vorne, Modul 2 · Abstand 1,20 m“.

### 22.4 Rauchrohr und Kamin (A26, A27, F9, F11, F12)
**Automatisch:** Mit jedem Heizkessel entsteht sein Rauchrohr – waagerecht aus dem Gebläse-Ende auf Achshöhe (F9), mit Bögen zum Eintritt des zugeordneten Multizyklons, vom Zyklon-Austritt senkrecht als Kamin durchs Dach (ohne Zyklon unter 150 kW direkt vom Kessel). Erscheint **sofort** mit dem Kessel (schwebt nicht mit ein; nach dem Einschweben eingeblendet ohne Bewegung). Wird der Kessel verschoben/gedreht oder der Zyklon versetzt, wird das Rohr sofort neu geführt (eigene Anpassungen bleiben, solange sie gültig sind; sonst Meldung M21).
- **3D:** Rohr `rauchrohr3d.rohr` (Edelstahl hell = `geraete3d.abgasrohr`), Ø maßstäblich, Bögen als Rohrbögen 90° (Segmente nach `geraete3d.teile`). Kamin `rauchrohr3d.kamin` (etwas dunkler, doppelwandig), Ringfugen alle `kaminRing_m`, am Fuß Reinigungsöffnung (kleines Rechteck `ablauf`-Farbe). Dachdurchführung: Kragen `rauchrohr3d.dachkragen` auf der Dachfläche. Ohne Dach endet der Kamin trotzdem auf Sollhöhe (sieht man vorher, wohin er geht).
- **Mündungshöhe-Maß:** senkrechte Maßkette neben dem Kamin von Bezugshöhe (fiktiver First nach F12, Wert aus der Logik) bis Mündung, Text bis 400 kW „0,40 m über fiktivem First (mind. 0,40 m)“, darüber „1,00 m über fiktivem First (Planwert)“; Stil `planzeichen.abstandsmass`, aber in `masslinie`-Graphit; immer sichtbar, wenn Dach drauf; im Export ja. Die Mündung wird immer mit diesem Zuschlag gerechnet: keine Warnfarbe am Maß, P7 entfällt (Grenzfälle melden P17–P19).
- **Grundriss:** Rohr als Doppellinie in Ø-Breite, Kamin als Kreis mit Kreuz (Planzeichen), Ø-Text „Ø 300“.
- **Liste „Rauchrohre“** in Abschnitt 4 unter der Geräteliste (je Kessel eine Zeile, **kein ×** – automatisch): „Rauchrohr {Kesseltyp}“, darunter „Ø {d} mm · {l} m · {b} Bögen · Kamin {h} m“.
- **Bearbeiten:** Rohr in 3D/Grundriss anklicken oder Zeile wählen → Rohr blau konturiert, zwei **Griffe** (`rauchrohr3d.griff`, Scheibe Ø `griff_px` am Bildschirm, `fokus`-Blau): Griff 1 auf der waagerechten Strecke = **Versatzhöhe** (Maus: hoch/runter ziehen, 10 cm), Griff 2 am Kaminfuß = **Kaminposition** (Maus: auf dem Boden ziehen, 10 cm). Touch/Tastatur: Felder in den Werkzeugen – „Rohrhöhe (Achse) {m}“ mit −/+ (10 cm, nicht unter Kesselanschluss), „Kamin“ Steuerkreuz + Text „Abstand links {x} m · vorne {z} m“, „Kamin über Dach {m}“ mit −/+, Knopf „Automatisch führen“ (`sekundaer`, setzt eigene Änderungen zurück, M17-artig mit Rückgängig: „Rauchrohr {Kesseltyp} neu geführt.“). Kein Entfernen.
- **Kollision** (Rohr/Kamin schneidet Gerät, Innenwand, Öffnung, Attika): betroffenes Stück in `warnung` (Kontur + 30 % Fläche), Prüfhinweis P8. Das Rohr bleibt sichtbar (Hinweis, keine Sperre).

### 22.5 Neue Bauteile in „Gerät wählen“ (A28, F15, F17)
Gruppen (`optgroup`) in dieser Reihenfolge: „Heizkessel“ · „Multizyklon“ · „Aschebehälter“ · „Austragung“ (Schubboden, Stoker/Förderschnecke, Zellenradschleuse, Befülltrog, Hydraulikaggregat) · „Hydraulik“ (Puffer, Verteiler, Druckhaltung). Gruppe „Kessel HSK-RA“ entfällt. Einträge „{Name} {Größe}“, z. B. „Puffer 5000 l“, „Schubboden 4 × 6 m“, „Zellenradschleuse 250“.
Modelle: einfache Silhouetten, keine Schrift, Kontur `korpusKante`, **geschätzte Maße gestrichelte Kontur** (`geraete3d.geschaetztKante`, F15/F17 sind fast alle geschätzt):

| Bauteil | Silhouette | Farbe |
|---|---|---|
| Puffer | stehender Zylinder mit flachem Deckel, 4 Stutzen-Stummel | `geraete3d.hydraulik` |
| Verteiler | liegender Zylinder (Balken) auf zwei Konsolen, Stutzen nach oben | `hydraulik` |
| Druckhaltung | kleiner stehender Zylinder auf Füßen + Quader (Pumpe) | `hydraulik`, Pumpe `antrieb` |
| Schubboden | flacher Quader am Boden (Höhe `schubbodenHoehe_m`) mit Längslinien (Schubstangen) | `geraete3d.hackgut`, Linien `korpusKante` |
| Stoker / Förderschnecke | liegender Zylinder (Kanal-Ø) mit Motor-Zylinder am Ende | `stahl`, Motor `antrieb` |
| Zellenradschleuse | Würfel + stehender Motor | `stahl`, Motor `antrieb` |
| Befülltrog | Quader, oben offen (Innenseite dunkler) | `stahl` |
| Hydraulikaggregat | Quader (Tank) + liegender Motor-Zylinder obenauf | `antrieb`, Tank `stahl` |

Einsetzen, Verschieben, Drehen, × wie §12/§21 (Einschweben). Kollision auch mit Innenwänden (M15 „… würde in die Innenwand {n} ragen.“). Höchstzahl je Haus legt der Architekt fest (bisher 8 – reicht für 2 Kessel + Zyklone + Austragung + Puffer kaum; Vorschlag 16, siehe offene Frage).

### 22.6 Texte Auftrag 3 (verbindlich)
**Namen:** RHK-AK heißen überall (Auswahl, Liste, Schriftfeld, Export, Ansagen, Prüfhinweise) **„Heizkessel {kW} kW“**, z. B. „Heizkessel 150 kW“. Zwei gleiche → „Heizkessel 150 kW (2)“. Modellkürzel nur noch in der Vorschau-Maßzeile klein: „Typ RHK-AK 150 P“ (Herkunft nachvollziehbar). Ersetzt §16.1 „Kessel RHK-AK“/„{Typ} · {kW} kW“ für Kessel.
**Beschriftungen:** „5 Innenausbau“ · „Innenwände“ · „Wand ziehen“ · „Wand über Maße einfügen“ · „Start x“, „Start z“, „Länge“, „Richtung“, „nach rechts“, „nach hinten“ · „Wand einfügen“ · „Öffnungen“ · „Öffnung wählen“ · „An Wand setzen“ · „Wand“ · „Hier setzen“ · „Entlang der Wand“ · „Abstand vom Modulrand“ · „Unterkante“ · „Aufschlag nach außen“/„Aufschlag nach innen“ · „Anschlag links“/„Anschlag rechts“ · „Rauchrohre“ · „Rohrhöhe (Achse)“ · „Kamin“ · „Kamin über Dach“ · „Automatisch führen“.
**Leer:** Innenwände: „Noch keine Innenwände. Ziehen Sie eine Wand im Grundriss oder in 3D.“ · Öffnungen: „Noch keine Tore, Türen oder Lüftungsöffnungen.“ · Rauchrohre (keine Kessel): Abschnitt entfällt.
**Feldfehler:** „Bitte eine Zahl in Metern eingeben, z. B. 2,40.“ · „Der Startpunkt liegt außerhalb des Raums (innen {L} × {B} m).“ · „Die Wand würde aus dem Raum ragen – höchstens {max} m.“ · „Mindestens {min} m.“

**Meldungen (Fortsetzung):**
| Nr | Art | Text |
|---|---|---|
| M19 | Warnung (4 s) | „Geht nicht: Die Wand würde {Typ} schneiden.“ / „… eine andere Innenwand überlappen.“ / „… eine Öffnung verdecken.“ |
| M20 | Warnung (4 s) | „Geht nicht: {Öffnung} passt hier nicht – {Grund}.“ Grund: „das Wandmodul ist zu kurz“, „sie überlappt {andere Öffnung}“, „{Typ} steht davor“, „bei 1 Wandlage zu hoch“ |
| M21 | Warnung (6 s) | „Rauchrohr {Kesseltyp} wurde neu geführt, weil die eigene Führung nicht mehr passt.“ |
| M22 | Warnung (6 s) | „Plattengröße geändert. {n} Innenwände/Öffnungen wurden entfernt, weil sie nicht mehr ins Haus passen.“ |
| M23 | Warnung (8 s, beim Öffnen eines alten Links) | „HSK-RA-Kessel gibt es nicht mehr – entfernt.“ (bei mehreren: „HSK-RA-Kessel gibt es nicht mehr – {n} entfernt.“) |

**Prüfhinweise (Abschnitt 4 bzw. 5, `warnung`/„i“ wie §13):**
| Nr | Art | Text | Knopf |
|---|---|---|---|
| P8 | Warnung | „Rauchrohr {Kesseltyp} stößt an {Typ/Innenwand {n}/Attika}.“ | – |
| P9 | Hinweis | „Kamin {Kesseltyp}: Über 200 kW gilt VDI 3781 Blatt 4 – Mündungshöhe vom Schornsteinfeger prüfen lassen.“ | – |
| P10 | Warnung (F13) | „Zuluft fehlt: Der Heizraum braucht eine Öffnung ins Freie unten und eine oben (je mind. {A} cm² bei {kW} kW).“ – fehlt nur eine: „Abluft oben fehlt …“ / „Zuluft unten fehlt …“ | „Zuluft setzen“ (startet Platziermodus mit passender Größe) |
| P11 | Warnung (F13) | „Zuluft zu klein: {ist} cm², nötig sind mind. {A} cm² bei {kW} kW.“ (ebenso „Abluft zu klein …“) | – |
| P12 | Warnung (F14) | „Heizraum zu klein: {v} m³, nötig sind mind. 8 m³ bei Feststoffkesseln ab 50 kW.“ | – |
| P13 | Warnung (F14) | „Tür {n}: Schlägt nicht in Fluchtrichtung auf – Heizraumtüren müssen nach außen öffnen.“ | „Aufschlag nach außen“ |
| P14 | Hinweis (F14) | „Öffnung zwischen Heizraum und Nebenraum: feuerhemmend und selbstschließend ausführen.“ | – |
| P17 | Hinweis | „Kamin {Kesseltyp}: Über 400 kW mit 1,0 m statt 0,4 m über dem fiktiven First gerechnet (VDI 3781 Blatt 4). Nachbargebäude, Hang oder Fenster können mehr verlangen, vom Schornsteinfeger prüfen lassen.“ | – |
| P18 | Warnung | „Kamin {Kesseltyp}: {a} m vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als {b} m an den First rücken, die Mündung höher als {c} m über der Bodenplatte planen oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.“ – ohne {c} entfällt „, die Mündung höher als … planen“ | – |
| P19 | Warnung | „Kamin {Kesseltyp}: Feuerungswärmeleistung geschätzt um 1 MW. Ab 1 MW verlangt VDI 3781 Blatt 4 einen Zuschlag von 3,0 m, und es gilt die 44. BImSchV. Gerechnet ist mit 1,0 m, die Mündung kann zu niedrig sein, Höhe von einem Gutachter festlegen lassen.“ | – |
Unter den Prüfhinweisen Raum klein (`textLeise`): „Nur Hinweise nach Musterverordnung – Landesrecht prüfen.“ Der Prüfgrenzen-Text §20.6 bleibt unverändert.
**Ansagen:** „Innenwand {n}, {l} m, eingefügt.“ · „Wand ziehen beendet.“ · „{Öffnung} gesetzt.“ · „Rauchrohr {Kesseltyp} ausgewählt.“ · „Rohrhöhe {h} m.“ · „Kamin {h} m über First.“
**Schriftfeld/Stückliste (A29):** neue Zeilen nur wenn vorhanden: „Innenwände {l} m“ · „Tore {n}“ · „Türen {n}“ · „Lüftungsöffnungen {n}“ · „Rauchrohr Ø {d} mm {l} m · {b} Bögen“ · „Kamin Ø {d} mm {h} m“; am Bildschirm zusammengefasst als eine Zeile „Innenausbau {k} Wände · {o} Öffnungen“, ausführlich im Export (Block wie Geräteblock, nur auf Anforderung – 7 Grundzeilen bleiben).

### 22.7 Zustände
| Nr | Zustand | 3D / Grundriss | Bedienleiste |
|---|---|---|---|
| I0 | leer (keine Innenwände/Öffnungen) | – | Leertexte, „Wand ziehen“, Auswahl „Öffnung wählen“ |
| I1 | Modus „Wand ziehen“, kein Start | Fadenkreuz + Fangpunkt | Knopf aktiv, Hilfetext „Startpunkt“ |
| I2 | Gummiband | Geister-Wand orange + Längen-Schild | Hilfetext „Endpunkt“ |
| I3 | Gummiband ungültig | Geister-Wand rot | Hilfetext unverändert, beim Klick M19 |
| I4 | Innenwand/Öffnung gewählt | blaue Kontur | Zeile markiert, Werkzeuge |
| I5 | Platziermodus Öffnung | Geister-Öffnung an der Wand unter dem Zeiger | Hilfetext + Feld „Wand“ |
| I6 | Rauchrohr gewählt | blaue Kontur + 2 Griffe + Mündungsmaß | Zeile „Rauchrohr …“ markiert, Felder |
| I7 | Mündung zu niedrig / Kollision | Maß bzw. Rohrstück `warnung` | P7/P8, Warnsymbol in der Rohrzeile |
| I8 | Raum-Prüfhinweise (F13/F14) | – (Tür-Aufschlag im Grundriss bleibt sichtbar) | P10–P14 unter „Öffnungen“ |
| I9 | Feldfehler | – | Fehlertext unter dem Feld, nichts eingefügt |
| I10 | ohne WebGL | Ersatzfläche | alles über Grundriss + Felder bedienbar |
| I11 | Handy 390 px | 3D: Tippen wählt nur aus | Abschnitt 5 unter 4; Felder volle Breite, 48 px; Auswahlleiste unten in der 3D-Fläche „{Innenwand n / Öffnung / Rauchrohr …} ausgewählt · Werkzeuge ↓“ (§17); Steuerkreuz 3 × 48 px, rechts Entfernen; Start x/z nebeneinander, Länge + Richtung darunter |

### 22.8 Übergabe Architekt/Entwickler
- Kennungen: `werkzeug-wand-ziehen`, `innenwand-form` (Felder `innenwand-start-x`, `-start-z`, `-laenge`, `-richtung`), `innenwand-einfuegen`, `innenwand-liste`, `innenwand-entfernen-<i>`, `oeffnung-auswahl`, `oeffnung-setzen`, `oeffnung-wand`, `oeffnung-liste`, `oeffnung-entfernen-<i>`, `rauchrohr-liste`, `rauchrohr-hoehe`, `kamin-ueber-dach`, `rauchrohr-automatisch`; Prüfhinweise `data-nr="P7"` … `"P14"`.
- Tests: Klick-Klick setzt achsparallele Wand im 10-cm-Raster; Esc 1× verwirft Gummiband, 2× beendet Modus mit Fokus am Knopf; Feldweg gleichwertig; × wie §21; Tor > 2,3 m bei 1 Lage gesperrt; Öffnung bleibt im Modul; Rohr folgt dem Kessel; P7/P10/P12/P13 erscheinen und verschwinden; alter Link mit HSK-RA → M23, Kessel fehlt, Rest bleibt; „Heizkessel 150 kW“ statt „RHK-AK 150 P“ in Liste/Schriftfeld (bestehende Tests mit RHK-Namen vorher auflisten – Lektion „Meldetexte gegen Architekturtests prüfen“).
- Keine Animation außer Einschweben neuer Geräte (`bewegung.$auftrag3`). Alle Farben/Maße nur aus `design/tokens.json`.

---

# §23 Profi-Oberfläche (Entwurf 2026-12-21) – geht §3, §12.1, §17, §22.1 und `design/vorgabe.md` §1–§6 vor, wo es abweicht

Anlass: Simon, 21.12.2026 – „die Ansicht, also das UI, finde ich noch nicht schön … baue ein professionelleres“. Ziel: Der Konfigurator wirkt wie ein Planungsprogramm für Fachplaner (Werkzeug), nicht wie ein Formular neben einem 3D-Bild; Heizhaus und Verteiler wirken wie **ein** Programm.
**Soll zum Nachbauen:** `design/referenz/index.html` (statisch; Zustände über die Adresse: ohne Zusatz = gefüllt, `#leer`, `#fehler`, `#dialog`, `#menue`). Fotos: `design/referenz/bilder/ref-{desktop,handy}-{gefuellt,leer,fehler,dialog,menue}.png`, Ist-Stand `ist-*.png`, Vergleich `design/vergleich-1.jpg`, Runden `design/runden.md`, Vorbilder `design/vorbilder.md`. Werte: `design/tokens.json` (Stand 2026-12-21, nur ergänzt bzw. Werte geändert).
**Fachlich unverändert:** Kante klicken = Wand, Grundriss-Schema mit Pfeiltasten, Reihenfolge Platte → Wände → Dach → Heiztechnik → Innenausbau, Hilfe-Dialog, 3D-Bedienung (OrbitControls, Trefferbänder), alle Texte aus §8/§16/§22, Prüfhinweise, Schnellbau-Regel §20 für die 3D-Szene, Export-Layout (PNG/PDF, Schriftfeld 520 × 392).

## 23.0 Befunde am Ist-Stand (Fotos `ist-desktop-voll.png`, `ist-handy-voll.png`, 21.12.2026)
| # | Befund | Schwere (1–4) | Sicherheit |
|---|---|---|---|
| I1 | Handy 390 px: Seite ist **421 px breit** → waagrechtes Scrollen (gemessen `scrollWidth` 421). Kopfleiste bricht „Heizhaus-Konfigurator“ zweizeilig. | 3 | 95 |
| I2 | Desktop: Bedienung ist eine lange Formularspalte aus 5 Karten; „3 Speichern“ steht mitten zwischen Wänden und Heiztechnik, am Ende braucht es den Notbehelf „Zu Speichern ↑“. Bei 900 px Höhe sieht man nur Hinweis + Bodenplatte + halben Grundriss. | 3 | 90 |
| I3 | Schriftfeld schwebt über der 3D-Fläche und nimmt mit 340 px ein Drittel der Bühne; das Modell sitzt klein links unten (Einpassen weicht dem Schriftfeld aus). | 2 | 90 |
| I4 | Optik: Creme-Papier + Terrakotta-Orange (steht auf der KI-Muster-Liste), Abschnittstitel in Versalien, Systemschrift; Verteiler daneben in IBM Plex + Kobalt → zwei verschiedene Programme. | 2 | 90 |
| I5 | Zwei „Primärfarben“: Graphit-Knöpfe und orange Nächster-Schritt-Knöpfe; im Verteiler ist Kobalt primär. | 2 | 85 |
| I6 | Anrede gemischt: Hilfetext Heizhaus-Datei „lädst du“, sonst Sie-Form (§8). | 1 | 95 |

## 23.1 Richtung – vier Kandidaten, eine gewählt
| Richtung | Hintergrund / Akzent / Schrift – Leitbild | Urteil |
|---|---|---|
| A Werkplan warm (Ist) | #F1EFEA / #B8430B / Systemschrift – Ausführungsplan auf Papier | verworfen: Creme + Terrakotta ist ein Standardmuster, passt nicht zum Verteiler |
| **B CAD-Arbeitsplatz mit Schriftfeld (gewählt)** | #ECEFE8 Grund, Panels #FFFFFF / Kobalt #2446E8 / IBM Plex Sans + Mono – Leitbild: **Planungsrechner im Büro, rechts das Eigenschaften-Panel, unten rechts das Schriftfeld des Plans** | gewählt |
| C Schaltwarte | #1A2026 dunkel / Signalgelb #E8B400 / JetBrains Mono – Kesselhaus-Leitstand | verworfen: dunkel taugt schlecht zum Zeigen beim Kunden und für Ausdrucke; „Fast-Schwarz + Neon“ ist Standardmuster |
| D Typenschild | Edelstahl #DADDE0 / Feuerrot #C8102E / Barlow – Typenschild am Kessel | verworfen: Rot kollidiert mit der Fehlerfarbe, neue Schrift ohne Bezug zum Verteiler |

**Begründung B:** 3 interne Fachplaner arbeiten täglich am Desktop mit CAD-Programmen; die bekannte Anordnung (Kopf mit Projekt und Datei-Befehlen, große Arbeitsfläche, Eigenschaften rechts, Statusleiste) verlangt keine Eingewöhnung. Die Grundwerte stammen aus dem Verteiler (gleiche Schrift, gleiche Neutrale, gleiche Bedienfarbe) – so wirken beide Reiter wie ein Programm. **Eigenständig bleibt das Fachliche:** Schriftfeld wie auf dem Plan (jetzt unten rechts im Fenster angedockt), Maßketten in 3D, orange = „offen/frei“ als Planzeichen.
**Farbregel neu:** genau **eine** Bedienfarbe `bedien` (Kobalt) für Primärknopf, aktiven Reiter, Auswahl, Fokus, 3D-Auswahl. `akzent` (Orange) ist nur noch **Planzeichen „offen“**: freie Kanten in 3D und Grundriss, kleine Marke im Hinweisband, Status-Punkt am Reiter „Hülle“. Orange ist **nie** Knopfgrund (ersetzt vorgabe.md §3 „naechsterSchritt = Orange“). Signalfarben (erfolg, warnung, fehler) nur für Bedeutung.
**Schrift:** IBM Plex Sans 400/500/600 + IBM Plex Mono 400, **selbst gehostet** (woff2, Teilmenge latin, SIL OFL 1.1 – Dateien liegen als Muster in `design/referenz/schriften/`), nie von fremden Servern (A8). Das hebt die Projektleiter-Entscheidung „nur Systemschriften“ (2026-12-02) auf → **Eintrag in `docs/ENTSCHEIDUNGEN.md` nötig** (Projektleiter). Ohne Dateien greift der Systemstapel, nichts bricht. Export-Bild erst nach `document.fonts.ready` zeichnen.
**Dichte:** Desktop-Bedienelemente 32 px (`masse.knopfHoeheKompakt_px`, WCAG 2.5.8 ≥ 24 px erfüllt), Text 14/20, Hilfetext 12/16; Handy bleibt bei 48 px Knöpfen, 44 px Klickflächen, 16 px in Feldern.

## 23.2 Programmrahmen Desktop (ab 900 px; Referenz 1440 × 900)
```
+-----------------------------------------------------------------------------------------------------------+
| [▣] [Heizhaus|Verteiler] │ Heizhaus Schulzentrum Nord [B] HH-2026-041 · 21.12.2026 ▾  ● Nicht gespeicherte… |
|                                             [Projekt öffnen] [Projekt speichern] [Ausgabe ▾] │ [?]        |  Programmkopf 48
+------------------------------------------------------------------------+----------------------------------+
| ┌Hinweisband────────────────────────────────────────┐     [⌂][▦]│[▨]  | 1 Hülle  2 Heiztechnik(3) 3 Innen |  Reiter 40
| │■ Nächster Schritt                                  │                 |----------------------------------|
| │  Umfang geschlossen – Flachdach kann …  [Flachdach aufsetzen]        | Heizkessel 150 kW   ausgewählt    |
| └───────────────────────────────────────────────────┘                 | [Steuerkreuz]  Abstand links 1,42 |
|                                                                        | [Drehen 90°][Spiegeln]  Entfernen |
|                         3D-ANSICHT (Bühne, frei)                       | Prüfhinweise (3) …               |
|                                                                        | Im Haus (Liste) …                |
|                                                                        | Gerät einsetzen …   (scrollt)    |
|                                                                        |----------------------------------|
|                                                                        | ┌Schriftfeld (angedockt)────────┐|
| ⊢──┤ Raster 6,058 m                                                    | └───────────────────────────────┘|
+------------------------------------------------------------------------+----------------------------------+
| 2 × 1 12,116 × 6,058 m │ Wände 6/6 │ Dach nein │ Grundfläche 73,40 m² │ Geräte 1 │ ⚠ 3 Prüfhinweise   …Maus… │  Statusleiste 28
+-----------------------------------------------------------------------------------------------------------+
```
Raster: `grid-template-columns: 1fr masse.bedienleisteBreite_px (368)`; Zeilen `kopfleisteHoehe_px (48) / 1fr / statusleisteHoehe_px (28)`; die Seite selbst scrollt nie, nur der Panel-Inhalt. Niedrige Fenster (< `niedrigFensterHoehe_px`) wie bisher nebeneinander, Schriftfeld dann standardmäßig eingeklappt.

### 23.2.1 Programmkopf (48 px, `flaeche`, Linie unten `linie`) – gleich in Heizhaus und Verteiler
Links nach rechts: Marke (24-px-Linien-Symbol Containerreihe mit Kamin, dazu der Text „Heizhaus-Konfigurator“ für Vorleser – als Textknoten, nicht nur `aria-label`; ersetzt den sichtbaren Textitel) · **App-Reiter** als Segmentschalter (Grund `papier`, aktiv `flaeche` + 1 px `linie`, 28 px hoch, Text 14/600 bzw. 500 `textLeise`; Rollen wie bisher `tab`) · Trenner · **Projektknopf** (öffnet den Projektdialog): Projektname 15/600, einzeilig mit „…“, danach Planstand als Planzeichen-Kästchen (`familieZahl` 12, Rahmen 1 px `linieStark`, Radius 2), dann `textKlein` `textLeise` „{Projekt-Nr.} · {Datum}“, Pfeil ▾. Ohne Angaben: „Unbenanntes Projekt“ (`textLeise`) + „Projektangaben ergänzen“. · **Sicherungsstand** 12 px mit 6-px-Punkt: „Nicht gespeicherte Änderungen“ (Punkt `warnung`) bzw. „Gespeichert {hh:mm}“ (Punkt `erfolg`) · rechts: „Projekt öffnen“ (still, Symbol Ordner, Tooltip „Strg+O“), „Projekt speichern“ (still, Symbol Diskette, Tooltip „Strg+S“), **„Ausgabe ▾“** (sekundär, Menü), Trenner, „?“ Hilfe (Symbolknopf 32 px; ersetzt den „?“-Knopf in der 3D-Fläche).
Regel: **höchstens ein Primärknopf (`bedien` gefüllt) je Bildschirm** – das ist der nächste Schritt im Hinweisband bzw. „Angaben übernehmen“ im Dialog. Kopf-Befehle sind still/sekundär.
**Ausgabe-Menü** (`radius.gross`, `schatten.schwebend`, 340 px, Einträge 36 px, Rolle `menu`, Pfeiltasten, Esc schließt, Fokus zurück auf „Ausgabe“): „Plan als PDF speichern“ (rechts `kbd` „A4 quer“), „Ansicht als PNG speichern“ („1600 × 1000“), Trenner, „Heizhaus-Datei für den Verteiler“ („.json“). Bei fehlender 3D-Ansicht sind PDF/PNG `aria-disabled` mit Zusatz „braucht die 3D-Ansicht“. „Verteiler planen“ entfällt als eigener Knopf – der App-Reiter „Verteiler“ macht genau das (reiter.js `merkeHeizhaus`).

### 23.2.2 3D-Fläche
- Grund `szene3d.hintergrund` (neu kühl #DDE2E4). Nichts überdeckt die Mitte: **kein schwebendes Schriftfeld mehr**, kein Bedienhinweis (wandert in die Statusleiste).
- **Hinweisband „Nächster Schritt“** oben links (16 px Rand, max. `hinweisbandBreiteMax_px` 560, `flaeche`, `radius.gross`, `schatten.schwebend`): 10-px-Marke (`akzent` bei offenen Kanten, `erfolg` bei „Fertig“), Zeile 1 „Nächster Schritt“ 12 px `textLeise`, Zeile 2 der Statustext aus §8 unverändert, rechts der passende Knopf: „Alle Wände setzen“ (sekundär, solange Kanten offen), „Flachdach aufsetzen“ (**primär**, sobald der Umfang geschlossen ist), bei „Fertig“ „Plan als PDF speichern“ (primär). `aria-live="polite"` wie bisher. Ersetzt die Statusleiste oben in der Bedienleiste (§3.1).
- **Ansichtsleiste** oben rechts (eine schwebende Gruppe, 4 px Innenabstand, Knöpfe 32 px): Ansicht zurücksetzen · Draufsicht · Trenner · **Wartungsflächen zeigen** (Umschalter, `aria-pressed`, aktiv `bedienHell`/`bedien`; ersetzt die Checkbox in Heiztechnik).
- Unten links: Maßstabsbalken „Raster 6,058 m“ (`familieZahl` 12, `textLeise`).
- **Meldungen** unten mittig in der 3D-Fläche (16 px über der Statusleiste, max. 480 px, `flaeche`, linker Balken 4 px in der Signalfarbe, `schatten.schwebend`). Ersetzt „oben links“ aus vorgabe.md §6 (oben links steht jetzt das Hinweisband).
- **Einpassen neu:** Modell in die ganze 3D-Fläche minus `einpassRand_px` ringsum und minus Hinweisband-Höhe oben (kein Abzug mehr für das Schriftfeld). Ziel: Modell füllt etwa 60–75 % der Flächenbreite (Referenz-Bild). → Test `tests/oberflaeche/anordnung.test.js` (rechts_px = Schriftfeld + 32) muss der Tester anpassen.
- Ersatzfläche (kein WebGL / Kontext verloren) unverändert nach vorgabe.md §6, Text oben links bei 96 px (unter dem Hinweisband).

### 23.2.3 Eigenschaften-Panel (368 px, `flaeche`, Linie links `linie`)
**Reiter** (40 px, Rolle `tablist`, Pfeiltasten links/rechts, aktiv: Text 600 + Unterstrich 2 px `bedien`): **1 Hülle · 2 Heiztechnik · 3 Innenausbau**. Kleine Nummer davor in `familieZahl` 11 px `textLeise`. Status am Reiter: Hülle = oranger 8-px-Punkt, solange Kanten offen sind, Haken `erfolg`, wenn Dach liegt; Heiztechnik = Zähler offener Prüfhinweise (`warnungHell`/`warnung`, 11/600). Reiter wechseln nie von selbst; Ausnahme: Klick auf „⚠ n Prüfhinweise“ in der Statusleiste öffnet „Heiztechnik“ und setzt den Fokus auf die Gruppe Prüfhinweise. Inaktive Reiterinhalte bleiben im DOM (`hidden`), damit Tastatur-/Vorleserwege und bestehende Tests sie finden.
| Reiter | Inhalt (Gruppen von oben nach unten; Gruppentitel 13/600 normal geschrieben, rechts 12 px `textLeise` Kurzstand; Gruppen getrennt durch 24 px + Linie) |
|---|---|
| 1 Hülle | Gruppentitel tragen die bewährten Nummern: **„1 Bodenplatte“** (zwei Stepper nebeneinander als zusammenhängende Felder `[–│2│+]` 32 px, darunter Maß) · Wandlagen (Segmentschalter „1 Lage / 2 Lagen“, rechts „Raumhöhe außen …“) · **„2 Wände“** (Grundriss-Schema wie bisher, Kanten frei = gestrichelt `akzent`, Wand = `szene3d.wand`; Hilfetext; „Alle Wände setzen“ sekundär volle Breite) · Flachdach (Knopf „Flachdach aufsetzen/abnehmen“, gesperrt mit Grund „Noch {n} Kanten ohne Wand.“) · **„3 Speichern“** (PDF speichern / PNG speichern, sekundär nebeneinander, Hilfe „auch über „Ausgabe“ oben“) – damit bleibt die Abschnittsfolge Platte → Wände → Dach → Speichern sichtbar erhalten. Hilfetext unter dem Grundriss bleibt wörtlich „Abschnitt wählen = Wand setzen oder entfernen“. |
| 2 Heiztechnik | **Ist ein Gerät ausgewählt, steht es oben**: Titel = Gerätename 16/600 + „ausgewählt · Esc hebt auf“, Steuerkreuz 3 × 32 px neben der Werteliste (Abstand links/vorne, Aufstellmaß, mit Einschub – rechtsbündig, tabellarisch), Knopfreihe „Drehen 90°“ · „Spiegeln“ (sekundär, mit Symbol) · „Entfernen“ (still, `fehler`, rechts). Darunter **Prüfhinweise** (Zeilen mit Symbol; Warnung auf `warnungHell`, Hinweis auf `flaeche2`; Lösungsknopf sekundär 28 px), dann **Im Haus** (Liste mit Rahmen, Zeilen 44 px, Auswahl = `bedienHell` + 2-px-Balken `bedien`, Warndreieck, ×), zuletzt **Gerät einsetzen** (Auswahlfeld + „Ins Haus setzen“ sekundär in einer Zeile, Maßzeile, Puffer-Empfehlung). Ohne Auswahl entfällt der obere Block, „Gerät einsetzen“ rückt nach oben. Rauchrohr erscheint als Zeile in „Im Haus“ (Klick wählt es, Werkzeuge wie §22.4 im oberen Block). |
| 3 Innenausbau | wie §22.1, aber Auswahl-Block oben (gleiches Muster wie Heiztechnik); „Zu Speichern ↑“ entfällt. |
**Schriftfeld angedockt** unten im Panel (Dock mit Linie oben, Grund `flaeche2`, 12/16 px Innenabstand; immer sichtbar, Panel-Inhalt scrollt darüber). Aufbau wie vorgabe.md §6, aber: Kopf zweizeilig (Projektname 14/600; darunter `familieZahl` 12 „{Projekt-Nr.} · Plan {Planstand} · {Datum}“ links, Kennung „2 × 1“ rechts), Zeilen `schriftfeldZeileBildschirm_px` 24 px, Bezeichnung 12 `textLeise`, Wert 13/600 tabellarisch. Knopf „Schriftfeld einklappen“ (▾, `aria-expanded`) lässt nur den Kopf stehen; Zustand wird in der Sitzung gemerkt. Am Bildschirm entfällt der Fußtext „nicht geprüft …“ (steht im Export und im Hilfe-Dialog). Erkennungsmerkmal bleibt: dasselbe Schriftfeld steht im PNG/PDF.

### 23.2.4 Statusleiste (28 px, `flaeche2`, Linie oben, 12 px `textLeise`, Werte `text` 500 tabellarisch, Trenner 1 px `linie`)
Links: „2 × 1 12,116 × 6,058 m“ · „Wände 6 / 6“ (bei offenen: „Wände 2 / 6 · 4 Kanten offen“) · „Dach ja/nein“ · „Grundfläche 73,40 m²“ · „Geräte n“ · „⚠ n Prüfhinweise“ (nur wenn > 0, Knopf, `warnung`). Rechts: Bedienhinweis Maus „Linke Maustaste drehen · Rechte verschieben · Rad zoomen“ (ersetzt den Bedienhinweis in der Szene) · „Container-Wandmodule 6,058 × 2,591 m (ISO 20′)“ (bisheriger Untertitel der Kopfleiste, Wortlaut unverändert). Bei schmalem Fenster fällt zuerst der Bedienhinweis weg (er steht in der Hilfe).

### 23.2.5 Projektdialog und Projektdatei (neuer Projekt-Bereich)
- **Projektdialog** „Projektangaben“ (Modal 560 px, `radius.gross`, `schatten.dialog`, Hintergrund `abdunkeln`; Rolle `dialog`, `aria-modal`, Fokus beim Öffnen ins erste Feld, Esc = verwerfen, Fokus zurück auf den Projektknopf). Felder (Beschriftung über dem Feld, 32 px, Handy 48): Projekt (ganze Breite, Zähler „26 / 60“, Hilfe „Erscheint im Programmkopf, im Schriftfeld und im Export.“) · Kunde (ganze Breite) · Ort | Projekt-Nr. · Bearbeiter | Planstand · Datum (TT.MM.JJJJ). Fußhinweis: „Die Angaben stehen im Schriftfeld von PNG und PDF und werden mit „Projekt speichern“ in der Projektdatei gesichert.“ Fuß (`flaeche2`): „Änderungen verwerfen“ (still) · **„Angaben übernehmen“** (primär). Längen = `KOPF_FELDER` in `src/logik/projekt.js`. Ersetzt das Feld „Projekt“ in „3 Speichern“ und die Projektangaben-Felder in der Bedienleiste.
- **Projekt speichern** (Kopf, Strg+S): lädt `heizhausprojekt_….json` herunter; danach Sicherungsstand „Gespeichert 14:32“ mit Haken, der sich in `bewegung.gespeichertHaken_ms` zeichnet (Erfolgsmoment, klein). Keine Toast-Meldung zusätzlich.
- **Projekt öffnen** (Kopf, Strg+O): Dateiauswahl. Gibt es ungesicherte Änderungen, zuerst Rückfrage-Dialog „Ungesicherte Änderungen“ – Text „Das geöffnete Projekt ersetzt das aktuelle Heizhaus. Nicht gespeicherte Änderungen gehen verloren.“ – Knöpfe „Zurück zum Projekt“ (still) · „Projekt öffnen und Änderungen verwerfen“ (sekundär, `fehler`-Text). Erfolg: Meldung `erfolg` „Projekt „{Name}“ geöffnet, Planstand {B}.“ Fehler: Meldung `fehler` (bleibt) „**Projekt nicht geöffnet.** {Text aus ProjektDateiFehler} Ihr aktuelles Projekt ist unverändert.“ – bei „keine Projektdatei“ zusätzlich „Wählen Sie eine Datei „heizhausprojekt_….json“.“

## 23.3 Handy (390 px; nur zum Zeigen, voll bedienbar) – ersetzt §3.2 / §17 wo abweichend
Reihenfolge: Programmkopf 48 (Marke, App-Reiter 40 px hoch, rechts „⋯“ 44 px = Menü mit Projekt öffnen, Projekt speichern, Projektangaben, PDF, PNG, Heizhaus-Datei, Hilfe) · **Projektzeile** 48 px (Projektname, Planstand, ▾ → Projektdialog als Vollbild-Blatt mit klebendem Fuß) · 3D-Fläche wie bisher (`--szene-hoehe-handy`, sticky unter dem Kopf; Ansichtsleiste 44-px-Knöpfe) · Hinweisband volle Breite ohne Schatten, Knopf volle Breite 48 px · **Schriftfeld** (live, wie §3.2) · Reiter 48 px (je 1/3 Breite) · Reiterinhalt. Keine Statusleiste (Werte stehen im Schriftfeld). Klickflächen ≥ 44 px (Grundriss-Kanten 44, Steuerkreuz 44, Listen-Zeilen 56). Kein Querscrollen bei 390 und 320 px (Referenz gemessen: `scrollWidth` 390 bzw. 320).

## 23.4 Zustände (Desktop und Handy; Referenz-Foto in Klammern)
| Zustand | Was man sieht |
|---|---|
| Leer / erster Start (`ref-*-leer`) | Kopf „Unbenanntes Projekt · Projektangaben ergänzen“, kein Sicherungsstand; Platte 2 × 1 mit orangen Kanten; Hinweisband „Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.“ + „Alle Wände setzen“; Reiter „1 Hülle“ aktiv mit orangem Punkt; Schriftfeld „Heizhaus – Konfiguration“; Flachdach-Knopf gesperrt mit Grund. |
| Lädt | Kopf und Panel sofort; in der 3D-Fläche erst nach `bewegung.skeletonAb_ms` (300 ms) der Text „3D-Ansicht wird vorbereitet …“ (vorher nichts – kein Flackern). Projektdatei öffnen: Knopf „Projekt öffnen“ `aria-busy`, ab 300 ms Text „Wird geöffnet …“. |
| Gefüllt (`ref-*-gefuellt`) | Haus 2 × 1, 6/6 Wände, Kessel 150 kW ausgewählt, 3 Prüfhinweise; Hinweisband mit primärem „Flachdach aufsetzen“. |
| Viel Inhalt | Panel-Inhalt scrollt (eigener Bereich), Schriftfeld bleibt sichtbar; Listen > 8 Einträge scrollen im Panel, nicht in eigener Box. Schriftfeld am Bildschirm max. 4 Geräte + „und {n} weitere“ (wie bisher). Langer Projektname: „…“ + Tooltip. |
| Fehler (`ref-*-fehler`) | Meldung unten mittig mit Ursache und Ausweg (Projektdatei); WebGL fehlt: Ersatzfläche wie bisher, Ausgabe-Menü PDF/PNG gesperrt mit Grund. |
| Dialog (`ref-*-dialog`) | Projektdialog über abgedunkeltem Programm. |
| Menü (`ref-desktop-menue`) | Ausgabe-Menü unter dem Knopf. |
| Keine Berechtigung | gibt es nicht (Einzelplatz, keine Anmeldung). |

## 23.5 Bewegung (nur `opacity`/`transform`; `prefers-reduced-motion` → alles 0)
| Was | Dauer / Kurve | Zweck |
|---|---|---|
| Knopf gedrückt | 1 px nach unten, `kurz_ms` 120 | Rückmeldung |
| Reiterwechsel | Inhalt blendet ein + 4 px von unten, `panelWechsel_ms` 160, `kurve` | Orientierung |
| Menü / Dialog auf | Überblenden + Skalierung 0,98 → 1, `menueEin_ms` 140 / `dialogEin_ms` 200; zu `dialogAus_ms` 140 | Orientierung |
| Projekt gespeichert | Haken zeichnet sich, `gespeichertHaken_ms` 600 | **Erfolgsmoment 1** |
| Umfang geschlossen | Hinweisband-Marke wechselt orange → Knopf „Flachdach aufsetzen“ wird primär (Farbübergang `mittel_ms`) | **Erfolgsmoment 2** |
| Gerät einsetzen | Einschweben wie bisher (`geraete3d.einschweben_ms`) | Rückmeldung (bestehend) |
| Wert im Schriftfeld ändert sich | Zeile kurz `akzentHell` → `bedienHell` (Farbe neu, Dauer wie bisher `hervorhebung_ms`) | Rückmeldung |
Sonst nichts animiert; §20 (Schnellbau) gilt für die 3D-Szene weiter.

## 23.6 Texte (Sie-Form; neu bzw. geändert)
Reiter „1 Hülle“, „2 Heiztechnik“, „3 Innenausbau“ · Kopf „Projekt öffnen“, „Projekt speichern“, „Ausgabe“, „Nicht gespeicherte Änderungen“, „Gespeichert {hh:mm}“, „Unbenanntes Projekt“, „Projektangaben ergänzen“ · Menü „Plan als PDF speichern“, „Ansicht als PNG speichern“, „Heizhaus-Datei für den Verteiler“ · Dialog siehe 23.2.5 · Statusleiste siehe 23.2.4 · Hilfetext Heizhaus-Datei neu in Sie-Form: „Die Heizhaus-Datei laden Sie im Verteiler-Konfigurator unter „Kundenplan“ hoch, wenn er auf einem anderen Rechner oder unter einer anderen Adresse läuft.“ (behebt I6). Auswahl-Kopf „ausgewählt · Esc hebt auf“. Alle übrigen Texte unverändert aus §8/§16/§22.

## 23.7 Sperrliste (nach dieser Runde)
Keine Versalien-Etiketten · keine Karten um Panel-Gruppen (nur Linie) · kein zweiter Primärknopf im selben Bild · Orange nie als Knopf · keine Pillen-Knöpfe · keine schwebenden Kästen über der Modellmitte · keine Symbolschrift/Emojis (nur Linien-Symbole 1,5 px, ein Stil – Lucide-Formen als Inline-SVG) · kein kursives oder farbiges Hervorhebungswort.

## 23.8 Pflichtboden
Tab-Reihenfolge: Kopf (App-Reiter → Projektknopf → Öffnen → Speichern → Ausgabe → Hilfe) → Hinweisband-Knopf → Ansichtsleiste → 3D (wie bisher) → Panel-Reiter → Panel-Inhalt → Schriftfeld-Knopf → Statusleiste. Fokus `fokus` 2 px + 2 px Abstand, nie von Kopf/Statusleiste verdeckt (Panel scrollt Fokus mit `scroll-margin` 16 px in Sicht). Kontraste in `tokens.json → farbe.$hinweis` gerechnet (Text ≥ 4,5:1, Rahmen/Symbole ≥ 3:1: `linieStark` 3,6:1). Strg+S/Strg+O nur, wenn der Fokus nicht in einem Eingabefeld eines Dialogs liegt; Browser-Standard wird dabei abgefangen. 200 % Zoom: unter 900 px CSS-Breite greift die Handy-Anordnung.

## 23.9 Übergabe und Umsetzungsreihenfolge (Projektleiter/Entwickler)
1. **Grundwerte** (klein, sofort sichtbar): neue Tokens einlesen (laufen über `tokens-css.js` schon mit), Plex-Schriftdateien nach `public/schriften/` + `@font-face` (Entscheidung eintragen), Versalien weg, Knöpfe 32 px Desktop, Orange-Knopf → `bedien`. Tests liefen mit den neuen Token-Werten grün (1322/1322, 21.12.2026, mit dem damaligen Arbeitsstand).
2. **Rahmen**: Programmkopf (App-Reiter, Projektknopf, Öffnen/Speichern/Ausgabe-Menü, Hilfe) + Statusleiste + Grid; Handy-Querscrollen (I1) dabei beheben.
3. **3D-Fläche**: Hinweisband oben links mit Knopf, Ansichtsleiste inkl. Wartungsflächen, Meldungen unten mittig, Schriftfeld raus aus der Szene, Einpassen ohne Schriftfeld-Abzug (Tester: `anordnung.test.js`).
4. **Panel**: Reiter 1 Hülle / 2 Heiztechnik / 3 Innenausbau, Auswahl-Block oben, Schriftfeld angedockt und einklappbar; „3 Speichern“ auflösen (Inhalte → Kopf, Menü, Projektdialog).
5. **Projektdialog + Feinschliff**: Dialog, Rückfrage beim Öffnen, Sicherungsstand mit Haken, Bewegung nach 23.5; danach Treue-Prüfung gegen `design/referenz/`.
**Versiegelte Abnahmetests beachten:** `tests/abnahme/oberflaeche_bedienung.test.js` (test_a13_kopfleiste_abschnitte…) verlangt im Seitentext „Heizhaus-Konfigurator“, „Container-Wandmodule 6,058 × 2,591 m (ISO 20′)“, „1 Bodenplatte“, „2 Wände“, „3 Speichern“ und „Abschnitt wählen = Wand setzen oder entfernen“ – §23 ist darauf abgestimmt (Marke-Text, Statusleiste, Gruppentitel im Reiter Hülle). Vor dem Bau alle Tests unter `tests/abnahme/` gegen §23 lesen; wo ein versiegelter Test eine Anordnung festschreibt, gilt der Test, und §23 wird angepasst (bitte an den Designer melden).
**Verteiler angleichen** (eigener Auftrag, Werte in `verteiler/`): Kopfzeile 56 → 48 px und derselbe Programmkopf (Marke, App-Reiter links, Projekt rechts daneben). Sonst passt der Verteiler schon (gleiche Schrift, Farben, Kurven).
