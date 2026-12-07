# Anforderungen – Container-Konfigurator (Heizhaus)

Stand: 2026-12-02 · Stufe: **Normal** (neues Projekt mit Oberfläche, neue fremde Abhängigkeit: 3D-Bibliothek) · Profil: **web** · **Freigegeben von Simon am 2026-12-02 (Stopp 2)**

Simons Worte: „ich will einen konfigurator bauen, in dem ich bodenplatte auswählen kann und dann wände dran, eine wand hat die maße eines 20 fuß containers von höhe und länge. wenn es fertig is kommt ein flachdach drauf und fertig.“

| Nr | Anforderung | Abnahmekriterium |
|---|---|---|
| A1 | Bodenplatte auswählen, Größe im Raster ganzer Wandlängen (z. B. 1×1, 2×1, 2×2, 3×2). | Auswahl von 1 bis 4 Wandlängen je Richtung; Platte erscheint maßstäblich in 3D, Kantenlängen = Vielfache von 6,058 m. |
| A2 | Eine Wand hat Länge und Höhe eines 20-Fuß-Containers. | Jede Wand ist 6,058 m lang und 2,591 m hoch (Außenmaße ISO 20′). |
| A3 | Wände an die Platte setzen durch Anklicken einer freien Kante; erneuter Klick entfernt die Wand. | Freie Kantenabschnitte sind sichtbar markiert; Klick setzt/entfernt genau eine Wand auf genau diesem Abschnitt. |
| A4 | „Wenn es fertig ist, kommt ein Flachdach drauf.“ | Dach-Knopf ist nur aktiv, wenn alle Außenkanten eine Wand haben; dann liegt ein Flachdach bündig auf den Wänden. Entfernt man danach eine Wand, verschwindet das Dach. |
| A5 | 3D-Ansicht zum Anschauen. | Drehen, zoomen, verschieben mit Maus und Finger (Handy). |
| A6 | Stückliste mit Maßen. | Zeigt live: Plattenmaß, Anzahl Wände, Grundfläche, Dachfläche, **umbauter Raum (brutto)** und **Innenraum (lichte Maße)** (Simon, Stopp 2: „beide“), Dach ja/nein. |
| A7 | Bild/PDF speichern. | Knopf lädt die aktuelle Ansicht samt Stückliste herunter (PNG und PDF). |
| A8 | Läuft ohne Installation. | Öffnen im Browser genügt (Desktop und Handy), keine Anmeldung, keine Daten verlassen den Rechner. Bereitstellung über Webspace (Simon, Stopp 2); **Hochladen erst nach Simons ausdrücklichem Ja.** |
| A9 | Flachdach abnehmen (Simon, Stopp 2). | Bei aufgesetztem Dach ist ein Knopf „Flachdach abnehmen“ aktiv; Klick entfernt nur das Dach, alle Wände bleiben. |
| A10 | Alle Wände setzen (Simon, Stopp 2). | Ein Knopf setzt alle freien Kantenabschnitte auf einmal; gesetzte Wände bleiben; danach ist der Dach-Knopf aktiv. |
| A11 | Konfiguration merken (Simon, Stopp 2). | Plattengröße, Wände und Dach überstehen ein Neuladen der Seite; gemerkt wird nur im Browser (Adresszeile), nichts verlässt den Rechner; ungültige oder manipulierte gemerkte Daten führen zur Startkonfiguration statt zu einem Fehler. |
| A12 | Projektname im PDF (Simon, Stopp 2). | Freies Textfeld „Projekt“; der Text erscheint im Schriftfeld am Bildschirm, im PNG und im PDF; leer → Standardtitel; Länge begrenzt; beliebige Zeichen werden als Text dargestellt, nie als Code. |
| A13 | Voller Umfang wie entworfen (Simon, Stopp 2). | Gestaltung nach `docs/DESIGN.md` inkl. Animationen, Hilfe-Dialog, Seitenbuchstaben, Tastaturbedienung im Grundriss, Schriftfeld über der 3D-Ansicht. |

## Auftrag 2 (2026-12-03) – Heizungstechnik und echtes Flachdach — bestätigt von Simon (Stopp 1, 2026-12-03), Stufe Groß
Simons Worte: „recherchier mal wie groß Heizkessel Zyklon und Aschebox von Heizomat sind in den jeweiligen kW großen und animier diese schön als 3D. Diese soll man dann in dem Haus Platzieren können. außerdem: ein flachdach ist nicht einfach eine gerade deckenplatte, wenn du nicht weißt was das ist dann recherchier“

| Nr | Anforderung | Abnahmekriterium |
|---|---|---|
| A14 | Heizkessel, Zyklon und Aschebox von Heizomat in den jeweiligen kW-Größen. | Geräteliste je Typ mit Leistungsgröße (kW) und Außenmaßen aus recherchierten Herstellerangaben (Quelle je Wert); nicht öffentlich verfügbare Werte sind als „geschätzt“ gekennzeichnet. |
| A15 | „schön als 3D“ (Simon: schöne 3D-Modelle). | Detaillierte Gerätemodelle statt Klötzen (z. B. Kessel mit Tür, Einschub/Stoker, Abgasrohr; Zyklon als Kegel; Aschebehälter) in den recherchierten Maßen. |
| A16 | „animier“ (Simon: Bewegung beim Einsetzen). | Gerät schwebt beim Platzieren ein (wie Wände/Dach); bei „Bewegung reduzieren“ sofort. |
| A17 | „Diese soll man dann in dem Haus platzieren können“ (Simon: ziehen, drehen, Raster). | Gerät aus Liste wählen, im Grundriss oder in 3D verschieben, in 90°-Schritten drehen, rastet in 10-cm-Schritten ein; nur innerhalb des Hauses; Entfernen möglich. |
| A18 | Wartungsabstände zeigen (Simon). | Nötige Bedien-/Wartungsabstände laut Hersteller als Fläche am Boden; Warnung, wenn sie durch Wand oder anderes Gerät nicht frei sind. |
| A19 | Höhe unter Dach (Simon). | Warnung, wenn ein Gerät (inkl. Abgasrohr/Zyklon) höher ist als die lichte Raumhöhe. |
| A20 | Geräte in der Stückliste (Simon). | Gewählte Geräte mit Typ, Leistung und Maßen im Schriftfeld/Stückliste und im PNG/PDF-Export. |
| A21 | „ein flachdach ist nicht einfach eine gerade deckenplatte“. | Flachdach mit recherchiertem, glaubhaftem Aufbau: Gefälle, Attika bzw. Dachrand mit Abdeckung, Entwässerung (Ablauf/Speier o. ä.); Maße mit Quelle; Stückliste/umbauter Raum bleiben fachlich stimmig. |

| A22 | „man kann die wände ja auch stapeln nach oben“ (Simon: nur 1 oder 2 Lagen). | Einstellung „Wandlagen“ 1 oder 2 für das ganze Haus; Raumhöhe 2,591 m bzw. 5,182 m außen; Dach liegt auf der obersten Lage; Stückliste (Wände, umbauter Raum, Innenraum) und Adresszeile berücksichtigen die Lagen; Höhenwarnung (A19) nutzt die lichte Höhe. |
| A23 | Geräte überlappen nicht und ragen nicht durch Wände (Simon: verhindern). | Ein Gerät lässt sich nicht in eine Wand oder ein anderes Gerät schieben oder drehen; der Versuch wird abgewiesen und erklärt. |

Geräteliste (Simon): Heizomat RHK-AK 30–500 kW, HSK-RA 30–100 kW und RHK-AK über 500 kW (Datenblätter dafür werden noch ausgewertet).

## Annahmen (Simon kann widersprechen)
- Nur rechteckige Platten, keine L-Form.
- Wände nur auf Außenkanten, keine Innenwände, keine Türen/Fenster (als nächste Ausbaustufe vorgemerkt).
- Wanddicke 0,15 m (nach innen), Plattendicke 0,25 m, Dachdicke 0,25 m ohne Überstand – Platzhalter, keine Produktmaße.
- Kein Speichern als Datei; A11 merkt nur den aktuellen Stand im Browser.
