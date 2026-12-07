# Prüfliste im Browser (P6)

Was die automatischen Tests nicht sehen können: echtes WebGL, echte Mausbedienung und Berührung, echte Kopfzeilen des Servers, Aussehen. Jeder Punkt hat ein erwartetes Ergebnis. Fehlt es, ist das ein Befund mit Punktnummer.

**Vorbereitung (einmal):**
1. `npm ci --ignore-scripts`, dann `npm test` und `npm run build` – beides ohne Fehler und ohne Warnungen.
2. `npm run preview` starten (nie mit `--host`). Die Adresse steht in der Ausgabe, meist `http://localhost:4173/`. Der Vorschau-Server setzt dieselben Sicherheits-Kopfzeilen wie das spätere Hosting (CSP, nosniff, Referrer-Policy).
3. Aktuellen Chrome oder Edge öffnen, Entwicklerwerkzeuge (F12) auf **Konsole** und **Netzwerk**.

**Abkürzungen:** „Desktop“ = Fenster 1280 × 800 mit Maus. „Handy“ = Geräteansicht 390 × 844 mit Touch (F12, Geräte-Symbol) und, wo möglich, ein echtes Handy.

---

## 1. Sicherheits-Kopfzeilen und Konsole
| Nr | Schritt | Erwartet |
|---|---|---|
| 1.1 | Vorschau-Adresse öffnen, Konsole ansehen, danach alle Bedienschritte aus Abschnitt 2–6 durchführen. | Keine roten Meldungen, **kein Hinweis auf „Content Security Policy“ / „Refused to …“** – weder beim Laden noch beim Bedienen, Exportieren oder Öffnen der Hilfe. |
| 1.2 | Netzwerk-Tab, Seite neu laden. | Alle Anfragen gehen an die eigene Adresse; keine fremde Domain. Die Antwort der Seite enthält `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. |

## 2. Bodenplatte, Wände, Dach (A1–A5, A9, A10)
Jeweils auf Desktop mit Maus **und** auf Handy (390 × 844).

| Nr | Schritt | Erwartet |
|---|---|---|
| 2.1 (A1) | Beim Start: Platte 2 × 1. Länge auf 4 erhöhen, auf 1 verringern, Breite auf 4 und 1. | 1 bis 4 je Richtung; am Rand ist „–“ bzw. „+“ gesperrt. Plattenmaß in der Stückliste: 1 → 6,058 m, 2 → 12,116 m, 3 → 18,174 m, 4 → 24,232 m. Die Platte in 3D wächst entsprechend. |
| 2.2 (A2) | Maßketten und Fußzeile des Schriftfelds ansehen. | Jede Wand ist 6,058 m lang, Fußzeile nennt „Wand 6,058 × 2,591 m“. |
| 2.3 (A3) | Mit der Maus über eine orange Kante fahren. | Schild am Mauszeiger „Vorne 1 – Wand setzen“ (Name der Kante). Klick setzt genau diese Wand; das Schild wechselt auf „… – Wand entfernen“. Zweiter Klick entfernt sie wieder. |
| 2.4 (A3) | Dieselben Kanten im Grundriss rechts (Handy: unten) anklicken. | Gleiche Wirkung wie in 3D; der Abschnitt ist als gedrückt markiert, Zähler „x / 6“ stimmt. |
| 2.5 (A3, Rand) | In 3D die Ansicht drehen und die Maustaste **über einer Kante** loslassen. | Dabei wird **keine** Wand gesetzt oder entfernt. |
| 2.6 (A3, Rand) | Aufs Dach klicken/tippen; durch eine Wand hindurch auf die dahinterliegende Kante; an einer Ecke von weit weg (Handy). | Aufs Dach: nichts passiert. Durch die Wand: nichts bzw. die vorne sichtbare Kante. An der Ecke von weit weg: entweder die richtige Kante oder Meldung M11, nie eine falsche Wand. |
| 2.7 (A10) | „Alle Wände setzen“. | Alle Abschnitte sind Wand, der Knopf ist gesperrt mit Hinweis „Alle Kanten haben eine Wand.“, Statusleiste grün „Umfang geschlossen – Flachdach kann aufgesetzt werden.“, „Flachdach aufsetzen“ aktiv. |
| 2.8 (A4) | „Flachdach aufsetzen“. | Dach liegt bündig auf den Wänden; Statusleiste „Fertig. Speichern Sie die Ansicht als PNG oder PDF.“; Stückliste: Dachfläche, Umbauter Raum (brutto), Innenraum (lichte Maße) gefüllt, Flachdach „ja“. |
| 2.9 (A4) | Bei aufgesetztem Dach eine Wand entfernen. | Dach verschwindet, Meldung M2 („Flachdach entfernt – an … fehlt jetzt eine Wand.“), Statusleiste wieder orange. |
| 2.10 (A9) | Dach wieder setzen, dann „Flachdach abnehmen“. | Nur das Dach verschwindet, alle Wände bleiben, Knopf heißt wieder „Flachdach aufsetzen“, Fokus bleibt auf dem Knopf, keine Meldung. |
| 2.11 (A10) | Nur zwei Wände von Hand setzen, dann „Alle Wände setzen“. | Die zwei Wände bleiben, alle übrigen kommen dazu; „Flachdach aufsetzen“ danach aktiv. |
| 2.12 (AE-4) | Bei fertiger Platte mit Dach die Länge um 1 **verringern**. | Dach weg, die Wände der entfallenen Abschnitte weg (2 × 1 → 1 × 1: „2 Wände und das Flachdach wurden entfernt.“, Meldung M4b), übrige Wände bleiben. Beim **Vergrößern** bleiben alle Wände, nur das Dach fällt weg (M3). |
| 2.13 (A5, Maus) | Linke Taste ziehen, rechte Taste ziehen, Mausrad. | Drehen, Verschieben, Zoomen. Die Kamera lässt sich nicht unter die Platte kippen. |
| 2.14 (A5, **Finger**) | Auf dem Handy: 1 Finger ziehen, 2 Finger kneifen und verschieben, kurz antippen. | Drehen, Zoomen/Verschieben; die Seite scrollt dabei nicht mit. **Kurzes Antippen** einer orangen Kante setzt die Wand; ein Wischen, das über einer Kante endet, setzt nichts. Doppeltipp zoomt die Seite nicht. |
| 2.15 | „Ansicht zurücksetzen“ und „Draufsicht“. | Kamera springt zur Startansicht bzw. von oben auf die Platte. |

## 3. Stückliste, Speichern (A6, A7, A12)
| Nr | Schritt | Erwartet |
|---|---|---|
| 3.1 (A6) | 2 × 1 mit allen Wänden und Dach: Stückliste ansehen. | Plattenmaß „12,116 × 6,058 m“, Wände „6 / 6“, Grundfläche „73,40 m²“, Dachfläche „73,40 m²“, Umbauter Raum (brutto) „226,88 m³“, Innenraum (lichte Maße) „176,28 m³“, Flachdach „ja“. Ohne Dach: drei Werte „–“. |
| 3.2 (A7) | „PNG speichern“. | **Genau eine** Datei `heizhaus_2x1_JJJJ-MM-TT-HHMM.png` (ohne Projektname im Namen). Das Bild zeigt das Modell, nicht leer, nicht schwarz; **das Modell liegt nicht unter dem Schriftfeld**; Maßketten und Seitenbuchstaben sind im Bild; keine orangen Markierungen. |
| 3.3 (A7) | Direkt nach einer Änderung (z. B. Wand setzen) „PNG speichern“. | Das Bild zeigt den **aktuellen** Stand. |
| 3.4 (A7) | Den Knopf schnell doppelt klicken. | Nur **ein** Download; während des Erstellens zeigt der Knopf „PNG wird erstellt …“ und ist gesperrt. |
| 3.5 (A7) | „PDF speichern“, Datei öffnen. | Eine Seite A4 quer, Bild mittig, Schriftfeld unten rechts lesbar, Modell nicht unter dem Schriftfeld. In den Dokument-Eigenschaften: Titel „Projekt – 2 × 1“ (leeres Feld: „Heizhaus – Konfiguration – 2 × 1“). |
| 3.6 (A7) | Auf dem Handy dasselbe (PNG und PDF). | Dateien entstehen, Bild nicht leer, aktueller Stand. |
| 3.7 (A12) | Im Feld „Projekt“ „Heizhaus Nahwärme Nord“ eintippen. | Erscheint sofort im Schriftfeld am Bildschirm, im PNG und im PDF (Schriftfeld und Titel). |
| 3.8 (A12) | Stattdessen `<script>alert(1)</script>` eintippen, dann PNG und PDF. | Der Text erscheint **wörtlich als Text** am Bildschirm, im PNG und im PDF; kein Fenster „1“ geht auf; Konsole ohne Meldung. |
| 3.9 (A12) | 60 Zeichen eintippen (ab 50 erscheint der Zähler „n / 60“), danach weiter tippen. | Feld nimmt nicht mehr als 60 Zeichen an; Bildschirm und Bild zeigen den Namen am Ende gekürzt mit „…“; der PDF-Titel ist ungekürzt. |
| 3.10 | Neuladen. | Der Projektname ist weg (gewollt: „Wird beim Neuladen nicht gemerkt“); die Adresszeile enthält ihn nie. |

## 4. PDF-Teil nachladen, ohne Netz (A7, A8)
| Nr | Schritt | Erwartet |
|---|---|---|
| 4.1 | Netzwerk-Tab leeren, Seite neu laden, warten bis die 3D-Szene steht. | Die Datei mit jsPDF (ein eigener `.js`-Teil, `jspdf.es.min-….js`) wird **erst nach** dem Laden der Szene geholt, nicht vor dem ersten Bild. |
| 4.2 | Im Netzwerk-Tab „Offline“ einstellen (oder WLAN trennen), dann „PDF speichern“. | Das PDF entsteht trotzdem (der Teil wurde vorgeladen). |

Neu laden im Offline-Zustand gehört nicht zur Prüfung (kein Service Worker, gewollt).

## 5. Adresszeile und Neuladen (A11)
| Nr | Schritt | Erwartet |
|---|---|---|
| 5.1 | Platte 3 × 2, ein paar Wände, kein Dach. Seite neu laden (F5). | Gleicher Stand: Größe und Wände. |
| 5.2 | Alle Wände und Dach, neu laden. | Dach ist wieder da. |
| 5.3 | Fünfmal Wände klicken, dann die Zurück-Taste des Browsers. | Der Browser geht zur vorigen Seite bzw. bleibt – er springt **nicht** durch die einzelnen Klicks. |
| 5.4 | Adresse von Hand ändern: `#v=1&r=3x1&w=vorne-0&d=0` einfügen und Enter. | Stand wechselt sofort auf 3 × 1 mit einer Wand, ohne Neuladen. |
| 5.5 | Manipulierte Adressen eintragen, jeweils Enter: `#v=9&r=2x1&w=&d=0`, `#r=99x1`, `#v=1&r=2x1&w=vorne-0,vorne-0&d=0`, `#v=1&r=2x1&w=&d=1`, `#<script>`, eine Adresse über 400 Zeichen. | Jedes Mal Startkonfiguration 2 × 1, Meldung M14, die Adresse wird bereinigt (`#v=1&r=2x1&w=&d=0`), **nie** ein Fehler oder eine leere Seite. |
| 5.6 | Adresse ohne `#…`. | Start 2 × 1 ohne Meldung. |

## 6. Gestaltung, Animation, Hilfe, Tastatur (A13)
| Nr | Schritt | Erwartet |
|---|---|---|
| 6.1 | Wand setzen, Dach setzen/abnehmen, „Alle Wände setzen“. | Wände wachsen, das Dach senkt sich bzw. hebt sich ab (kurz, ca. 200–300 ms). |
| 6.2 | „Animationen reduzieren“ im Betriebssystem einstellen (oder in den Entwicklerwerkzeugen `prefers-reduced-motion: reduce` emulieren), neu laden, dasselbe wiederholen. | Alles geschieht sofort, ohne Bewegung. |
| 6.3 | „?“ (Hilfe zur Bedienung) öffnen. | Dialog mit den Zeilen zu Drehen, Verschieben, Zoomen, Wände, Adresszeile. Esc schließt ihn, der Fokus kehrt auf das „?“ zurück; Tab bleibt im Dialog. |
| 6.4 | Tastatur: mit Tab durch die ganze Leiste (Stepper, Grundriss, „Alle Wände setzen“, Projekt, PNG, PDF). | Jedes Element bekommt einen sichtbaren Fokusring; der Grundriss ist **ein** Tab-Halt. |
| 6.5 | Im Grundriss mit Pfeiltasten wandern; Enter/Leertaste. | Reihenfolge im Uhrzeigersinn ab „Vorne 1“ (2 × 1: vorne-0, links-0, hinten-0, hinten-1, rechts-0, vorne-1); die fokussierte Kante bekommt in 3D eine blaue Kontur; Enter/Leertaste setzt bzw. entfernt die Wand; Pos1/Ende springen zum Anfang/Ende. |
| 6.6 | Stepper: Pfeil hoch/runter bei fokussiertem Wert. | Ändert die Größe; an der Grenze passiert nichts. |
| 6.7 | Fenster unter 900 px Breite ziehen; Fenster niedriger als 500 px machen. | Unter 900 px: Handy-Anordnung (Bühne oben, Bedienleiste darunter, Schriftfeld unter der Statusleiste). Niedrig: Schriftfeld zuerst in der Bedienleiste. Nichts überlappt, nichts ist abgeschnitten. |
| 6.8 | Bedienhinweis in der Szene. | Handy: „1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand“; Desktop: „Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen“. Der Hinweis verschwindet nach der ersten Kamerabewegung. |
| 6.9 | Meldungen (z. B. M2, M3, M4) auslösen. | Es steht immer nur eine Meldung da; mit „Meldung schließen“ schließbar; Warnungen verschwinden nach einigen Sekunden, Fehler bleiben bis zum Schließen. |

## 7. Ohne WebGL
| Nr | Schritt | Erwartet |
|---|---|---|
| 7.1 | WebGL ausschalten (Chrome: Start mit `--disable-gpu --disable-3d-apis`; Firefox: `webgl.disabled` = true in `about:config`), Seite neu laden. | Ersatzfläche mit Warndreieck und Text M8 (Desktop-Fassung „… im Grundriss rechts setzen …“; unter 900 px Breite „… unten setzen …“). Die Fassung wechselt beim Ändern der Fensterbreite. |
| 7.2 | Wände im Grundriss setzen, „Alle Wände setzen“, Dach, Größe ändern. | Alles funktioniert; die Stückliste rechnet; die Adresse wird mitgeschrieben. Statusleiste bei Dach: „Fertig. Bild-Export braucht die 3D-Ansicht.“ |
| 7.3 | PNG/PDF-Knöpfe. | Gesperrt, darunter „Bild-Export braucht die 3D-Ansicht.“ |
| 7.4 | „Ansicht zurücksetzen“ und „Draufsicht“. | Gesperrt. |

## 8. Screenshots für Simon (je 1280 × 800 und 390 × 844)
Z0 (Start, leer), Z1 (Wände teilweise), Z2 (Umfang geschlossen), Z3 (Dach drauf), Z-Viel (4 × 4), Z-kein-WebGL (Abschnitt 7). Jeweils prüfen: nichts abgeschnitten, Schrift lesbar, Maßzahlen auch bei 4 × 4 lesbar (12 px), Schema-Abschnitte auf dem Handy groß genug zum Antippen (mindestens 44 px).

## 9. Nach dem Hochladen (erst nach Simons ausdrücklichem Ja)
`<ziel>` = die echte Adresse. Hochgeladen wird nur der Inhalt von `dist/` (jede Auslieferung in einen neuen Ordner, dann umschalten).

| Nr | Schritt | Erwartet |
|---|---|---|
| 9.1 | `curl -sI https://<ziel>/` | Antwort enthält `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` und `Strict-Transport-Security: max-age=31536000`. |
| 9.2 | `curl -sI http://<ziel>/` | Weiterleitung (301/302) auf `https://<ziel>/`. |
| 9.3 | `curl -sI https://<ziel>/assets/` (und andere Ordner) | Keine Ordnerauflistung (403 oder 404). |
| 9.4 | Echte Adresse im Browser öffnen, Konsole beobachten, Schritte aus Abschnitt 2–3 durchspielen. | Konsole ohne CSP-Verstöße; 3D-Ansicht, PNG und PDF funktionieren. |
| 9.5 | Alte Auslieferungsordner im Browser aufrufen. | Nicht erreichbar (liegen außerhalb des öffentlichen Bereichs). |
| 9.6 | Zeigt 9.1 keine Kopfzeilen (Webspace ohne `.htaccess`/`mod_headers`)? | Nicht freigeben; vor der Weitergabe melden. |
