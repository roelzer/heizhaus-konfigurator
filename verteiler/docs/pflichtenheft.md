# Pflichtenheft Verteiler-Konfigurator

Stand 16.12.2026. Grundlage: Auftrag von Simon (Konstruktion Heizhäuser) vom 16.12.2026. Jede Anforderung hat eine Nummer (V…), einen prüfbaren Satz und den Stand.
Zeichen: ✅ fertig und getestet · 🟡 fertig mit Einschränkung (siehe Spalte) · ⏳ vorbereitet, braucht etwas von außen.

## Annahmen (vom Team entschieden, änderbar)
| Nr | Annahme | Warum |
|---|---|---|
| AN1 | „Programme für Philip und Andy“ = ENERPIPE-CRM (Andi) und ENERPLAN/SiRo. Gestaltung (Farben, Schrift IBM Plex, Mantine-Bausteine) und Server-Aufbau (FastAPI, Anmeldung per Cookie, Rollen) sind vom CRM übernommen. | Gleiche Technik wie die vorhandenen Apps, ein Pflegeweg |
| AN2 | Die App läuft auch **ohne Server** („Einzelplatz“, Daten nur im Browser). Mit Server: zentrale Projekte, Anmeldung, Rollen. | Sofort nutzbar, Server kann später kommen |
| AN3 | Hydraulik-Grenzwerte: Abgang höchstens 1,0 m/s, Sammler höchstens 1,0 m/s (bis 26.12.2026: 0,5 m/s); Druckgefälle als Richtwert (Stahlrohr 0,045 mm, Wasser 70 °C). | Übliche Planungswerte; Simon 17.12.2026: vorerst so lassen (änderbar in `src/kern/masse.ts`). Sammler auf 1,0 m/s geändert von Andreas am 26.12.2026 nach dem Briefing „Heizkreisverteiler für Heizhaus“ |
| AN10 | Auslegung (V33–V35): Ventil mindestens 3 kPa, Warnung über 30 kPa, kvs-Reihe in Stufen von etwa 1,6; Widerstandsbeiwerte der Armaturen geschätzt; Weiche höchstens 0,2 m/s. | Autorität ≥ 0,3 aus dem Briefing (Belimo: 0,3 bis 0,7), 0,2 m/s aus SBZ Monteur; der Rest sind Annahmen, vom Fachmann zu bestätigen |
| AN4 | Rohrmaße nach EN 10220, Flansche PN 16 nach EN 1092-1. Pumpen sind Platzhalter (Grundfos MAGNA3 / TP) mit typischen Baulängen. | Echte Daten kommen über die Bauteilbibliothek |
| AN5 | Preise: keine echten Preise im Code. Preise und Artikelnummern pflegt die Konstruktion in der Bauteilbibliothek (Hand oder CSV aus Excel). | Keine erfundenen Zahlen |
| AN6 | Kundenpläne als PDF: Seite 1, Maßstab 1:100 angenommen, danach mit „Maßstab kalibrieren“ korrigieren. Bild: 1 Pixel = 1 cm angenommen. | Ohne Kalibrierung gibt es keinen sicheren Maßstab |
| AN7 | DWG wird über den Server mit dem ODA File Converter (kostenlos, eigene Installation) in DXF umgewandelt; ohne Konverter klare Meldung „als DXF speichern“. | DWG ist ein geschlossenes Format |
| AN8 | STEP- und IFC-Export entstehen im Browser (facettierte Körper). Exakte Zylinderflächen liefert der Server mit OpenCascade, wenn installiert. | Funktioniert auch ohne Server |
| AN9 | Keine Kundendaten im öffentlichen Repository; Beispiel-Grundriss und Vorlagen sind erfunden. | Datenschutz, Repo ist öffentlich |

## Anforderungen

### Kundenpläne (Phase 2)
| Nr | Anforderung | Stand |
|---|---|---|
| V1 | Kundenpläne lassen sich hochladen: DXF, DWG (Server), PDF, PNG/JPG, IFC, STEP/STP, OBJ, GLTF/GLB, LAS (Punktwolke). | ✅ (DWG ⏳ Konverter) |
| V2 | Maßstab kalibrieren: zwei Punkte anklicken, echtes Maß eingeben; Faktor und Drehung einstellbar. | ✅ |
| V3 | Plan als Hintergrund mit Zoomen, Verschieben, Drehen (3D-Orbit); Ebenen (Layer) ein- und ausschalten. | ✅ |
| V4 | Messen (Strecke), Durchbrüche/Öffnungen markieren, Raumhöhe angeben oder aus dem 3D-Modell abgreifen. | ✅ |
| V5 | Verteiler im Plan per Klick platzieren, verschieben und drehen. | ✅ |
| V6 | Kollisionsprüfung Verteiler gegen 3D-Gebäudemodell (IFC/STEP/OBJ/GLTF). | ✅ |

### Parametrischer Verteiler (Phase 1)
| Nr | Anforderung | Stand |
|---|---|---|
| V7 | Sammler VL/RL: Profil (Rohr/Kasten), DN (automatisch oder fest), Werkstoff, Achsabstand, Achshöhe, Überstand. | ✅ |
| V8 | Beliebig viele Abgänge (bis 40): Art, Leistung, Spreizung, DN, Seite oben/unten, Stutzenhöhe, Abstand. | ✅ |
| V9 | Armaturen je Abgang: Absperrung (Klappe/Kugelhahn), Wärmemengenzähler, Thermometer, Manometer, Schmutzfänger, Entleerung. | ✅ |
| V10 | Pumpengruppe je Abgang: Bauart, Hersteller, Modell, Baulänge, Anschluss-DN, Förderhöhe, Leistung, Doppelpumpe, 3-/4-Wege-Mischer, Rücklaufanhebung. | ✅ |
| V11 | Zubehör: Entlüfter, Entleerung, Thermometer, Manometer, hydraulische Weiche; Dämmung mit Dicke. | ✅ |
| V12 | Befestigung: Stützen mit Fußplatten, Grundrahmen oder Wandkonsolen. | ✅ |
| V13 | Eine Maßänderung passt den ganzen Verteiler an (Abstände, Länge, Gestell, Stückliste, Ansichten). | ✅ |
| V14 | Startvorlagen: Beispiel-Heizhaus 400 kW, Beispiel nach HiCAD-Vorlage, leer; eigene Vorlagen speichern. | ✅ |

### Technische Logik (Phase 3)
| Nr | Anforderung | Stand |
|---|---|---|
| V15 | Volumenstrom je Abgang und Sammler, DN-Vorschlag nach Geschwindigkeit, Druckgefälle als Richtwert. | ✅ Grenzwerte vorerst bestätigt (AN3) |
| V16 | Automatische Anordnung: Mindestabstände aus Flanschen, Pumpen, Mischern; Gestell nach Länge. | ✅ |
| V17 | Prüfung mit Fehlern und Warnungen: Raumhöhe, Deckenabstand, Wandlänge, Bodenfreiheit, Geschwindigkeit, Abstände, DN-Sprünge, Pumpen-DN. | ✅ |
| V18 | Pumpenauswahl: Vorschlag nach DN; Förderhöhe gegen Netzdruckverlust | ✅ Vergleich, sobald der Netzdruckverlust eingetragen ist; fehlt er, sagt die Prüfung das. Pumpentyp nur Vorschlag |
| V33 | Mischventil: nötiger kv, kvs-Vorschlag, Ventilautorität mit Warnung unter 0,3. | ✅ Richtwert (AN10) |
| V34 | Druckverlust je Abgang aus Rohr, Armaturen, Ventil, Zähler und Netz. | ✅ Richtwert, Zähler und Netz als Eingabe (AN10) |
| V35 | Hydraulische Weiche: Nennweite nach Volumenstrom, Warnung bei zu kleiner Weiche und wenn die Verbraucher mehr ziehen als die Erzeuger liefern. | ✅ Richtwert (AN10) |

### Bauteilbibliothek (Phase 3)
| Nr | Anforderung | Stand |
|---|---|---|
| V19 | Zentrale Bibliothek: Kategorie, Hersteller, Bezeichnung, Artikelnummer, DN, Gewicht, Preis, aktiv. | ✅ |
| V20 | Import aus Excel/CSV (Semikolon, UTF-8 oder Windows-1252, deutsche Zahlen), Export als CSV, Fehler je Zeile. | ✅ |
| V21 | Fehlende Stücklistenpositionen mit einem Klick in der Bibliothek anlegen. | ✅ |
| V22 | 3D-Modell je Bauteil hochladen (GLB/GLTF/STEP). | 🟡 nur mit Server; Anzeige im Verteiler noch als Ersatzkörper |

### Ansichten und Ausgabe (Phase 4)
| Nr | Anforderung | Stand |
|---|---|---|
| V23 | 3D-Ansicht mit Auswahl, Standardblicken (Iso, vorne, oben, Seite) und Beschriftung. | ✅ |
| V24 | 2D-Ableitung: Vorder-, Seiten- und Draufsicht mit Bemaßung. | ✅ |
| V25 | PDF-Plan A3 mit Schriftfeld, drei Ansichten, 3D-Bild und Stückliste. | ✅ |
| V26 | DXF-Zeichnung mit Ebenen, Bemaßung und Schriftfeld (mm). | ✅ |
| V27 | STEP- und IFC-Modell. | ✅ (facettiert, AN8) |
| V28 | PNG-Bild, Stückliste als CSV (Excel), Datenblatt mit Angebot und Firmenlogo (PDF). | ✅ |

### Bedienung und Betrieb
| Nr | Anforderung | Stand |
|---|---|---|
| V29 | Oberfläche deutsch: Werkzeugleiste, Eigenschaften, Bauteilbaum, Rückgängig/Wiederholen, automatisches Speichern, Versionen je Projekt. | ✅ |
| V30 | Anmeldung mit Rollen Konstruktion, Vertrieb, Admin; zentrale Projektablage; mehrere Nutzer (Änderungskonflikt wird erkannt). | ✅ mit Server |
| V31 | Datenschutz: keine Daten an fremde Dienste, Passwörter argon2, Sitzung per sicherem Cookie, Kundendaten nur im eigenen Netz. | ✅ |
| V32 | Betrieb wie die vorhandenen Apps (eigener Server im Firmennetz oder Hosting). | ✅ Entschieden 17.12.2026: Firmenserver (Anleitung `server/README.md`, Abschnitt Produktion) |
