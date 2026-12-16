# API-Vertrag Verteiler-Konfigurator (Server, Phase 3/4)

Stand 2026-12-16. Server: Python 3.12+, FastAPI, SQLAlchemy 2, Datenbank SQLite (Standard, Datei `daten/verteiler.db`) oder PostgreSQL über `VERTEILER_DATENBANK_URL`. Vorbild für Anmeldung, Sicherheit und Aufbau: ENERPIPE-CRM (`backend/app/core/security.py`, `api/deps.py`). Alle Texte deutsch. Präfix `/api/v1`. Antworten JSON, Fehler `{ "detail": "<deutscher Text>" }`.

## Betrieb
- `VERTEILER_UMGEBUNG` = `entwicklung` (Standard) | `produktion`. In `produktion` startet der Server nicht ohne `VERTEILER_GEHEIMNIS` (≥ 32 Zeichen).
- Erststart in `entwicklung`: Admin `admin@verteiler.local` sowie Demo-Nutzer `konstruktion@verteiler.local` und `vertrieb@verteiler.local`. Das Erst-Passwort wird zufällig erzeugt und nur in `server/daten/ERSTES-PASSWORT.txt` abgelegt (Rechte 600, nicht im Repo); es muss beim ersten Anmelden geändert werden. In `produktion` startet der Server nicht, solange ein Benutzer dieses Erst-Passwort noch hat.
- Der Server liefert in Produktion auch die gebaute Oberfläche (`verteiler/dist`) unter `/` aus.

## Anmeldung und Rollen
- Rollen: `admin`, `konstruktion`, `vertrieb`.
- Rechte: `admin` alles inkl. Benutzer und Löschen; `konstruktion` Projekte anlegen/ändern, Bibliothek und Vorlagen pflegen, Pläne hochladen; `vertrieb` alles lesen, Stände sichern nein, Exporte und Stückliste ja.
- Sitzung: HttpOnly-Cookie `vk_sitzung` (SameSite=Strict, Secure in Produktion), Laufzeit 12 h. Jede ändernde Anfrage (POST/PUT/PATCH/DELETE außer `/auth/anmelden`) braucht Header `X-CSRF-Token` = Wert des lesbaren Cookies `vk_csrf`.
- Passwörter: argon2id, mindestens 12 Zeichen. Anmeldebremse: 5 Fehlversuche je E-Mail in 15 min → 429.

| Methode | Pfad | Recht | Inhalt |
|---|---|---|---|
| POST | /auth/anmelden | – | `{email, passwort}` → `Benutzer` + Cookies |
| POST | /auth/abmelden | angemeldet | löscht Sitzung |
| GET | /auth/ich | angemeldet | `Benutzer` |
| POST | /auth/passwort | angemeldet | `{alt, neu}` |
| GET/POST | /benutzer | admin | Liste / anlegen `{email, name, rolle, passwort}` |
| PATCH/DELETE | /benutzer/{id} | admin | `{name?, rolle?, aktiv?, passwort?}` |

`Benutzer` = `{id, email, name, rolle, muss_passwort_aendern}`

## Projekte und Versionsstände
`Projekt` = `{id, name, kunde, ort, notiz, verteiler (JSON, Datenmodell siehe src/kern/modell.ts), version (int), geaendert_am, geaendert_von}`

| Methode | Pfad | Recht | Inhalt |
|---|---|---|---|
| GET | /projekte?suche= | alle | Liste ohne `verteiler` |
| POST | /projekte | admin, konstruktion | `{name, kunde?, ort?, notiz?, verteiler}` |
| GET | /projekte/{id} | alle | `Projekt` |
| PUT | /projekte/{id} | admin, konstruktion | `{name, kunde, ort, notiz, verteiler, version}`; `version` ≠ aktuelle → 409 „Inzwischen von <Name> geändert“ (mehrere Nutzer gleichzeitig) |
| DELETE | /projekte/{id} | admin | |
| GET | /projekte/{id}/staende | alle | `[{id, nummer, titel, erstellt_am, erstellt_von}]` |
| POST | /projekte/{id}/staende | admin, konstruktion | `{titel}` → speichert aktuellen `verteiler` als Stand |
| GET | /projekte/{id}/staende/{sid} | alle | mit `verteiler` |
| GET | /projekte/{id}/plaene | alle | `[{id, dateiname, art, groesse_bytes, hochgeladen_am, kalibrierung (JSON|null), platzierung (JSON|null)}]` |
| POST | /projekte/{id}/plaene | admin, konstruktion | multipart `datei`; erlaubt: dxf, dwg, pdf, png, jpg, jpeg, ifc, step, stp, obj, gltf, glb, las; höchstens 100 MB; Dateiinhalt wird nach Endung grob geprüft (Magic Bytes bzw. Textkopf) |
| GET | /projekte/{id}/plaene/{pid}/datei | alle | Datei als Download (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) |
| PATCH | /projekte/{id}/plaene/{pid} | admin, konstruktion | `{kalibrierung?, platzierung?}` (JSON, höchstens 64 KB) |
| DELETE | /projekte/{id}/plaene/{pid} | admin, konstruktion | |

## Bauteilbibliothek und Vorlagen
`Bauteil` = `{id, schluessel, kategorie, hersteller, bezeichnung, artikelnr, dn (int|null), masse (JSON), gewicht_kg, preis_eur, modell_datei (bool), aktiv}`
Kategorien: `pumpe`, `armatur`, `messtechnik`, `rohr`, `flansch`, `sammler`, `gestell`, `zubehoer`, `daemmung`.

| Methode | Pfad | Recht | Inhalt |
|---|---|---|---|
| GET | /bauteile?kategorie=&suche= | alle | Liste |
| POST | /bauteile | admin, konstruktion | anlegen |
| PATCH/DELETE | /bauteile/{id} | admin, konstruktion | |
| POST | /bauteile/import | admin, konstruktion | multipart CSV (Semikolon, UTF-8 oder Windows-1252, deutsche Zahlen `1.250,50`), Spalten `schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur` → `{neu, geaendert, fehler: [{zeile, text}]}` |
| POST | /bauteile/{id}/modell | admin, konstruktion | multipart GLB/GLTF/STEP 3D-Modell (≤ 50 MB) |
| GET | /bauteile/{id}/modell | alle | Datei |
| GET | /katalog | alle | `[{schluessel, artikelnr, bezeichnung, preis_eur, gewicht_kg, hersteller}]` aktive Bauteile (für die Stückliste) |
| GET/POST | /vorlagen | alle / admin, konstruktion | `{id, titel, beschreibung, verteiler}` |
| DELETE | /vorlagen/{id} | admin | |

Beim ersten Start werden die Beispiel-Bauteile aus `server/daten/bauteile_beispiel.csv` geladen (ohne echte Preise, `preis_eur` leer).

## CAD-Dienste (Phase 4)
| Methode | Pfad | Recht | Inhalt |
|---|---|---|---|
| POST | /cad/export/step | alle | `{koerper: [...]}` (Format `Koerper` aus src/kern/aufbau.ts, mm) → STEP AP214-Datei |
| POST | /cad/export/ifc | alle | `{koerper, projekt, verteiler_name}` → IFC4-Datei (IfcDistributionElement je Bauteil) |
| POST | /cad/dwg-zu-dxf | admin, konstruktion | multipart DWG → DXF, nur wenn ein Konverter (ODA File Converter) eingerichtet ist, sonst 501 mit Erklärung |
| GET | /cad/faehigkeiten | alle | `{step_export, ifc_export, dwg_import}` (bool je nach installierten Bibliotheken) |

## Allgemein
- Jede Liste höchstens 500 Einträge; Größenbegrenzung des Anfragekörpers 1 MB außer Uploads.
- Protokoll: Wer hat wann welches Projekt geändert (`geaendert_von`), Stände mit `erstellt_von`.
- DSGVO: Es werden nur Name, E-Mail und Rolle der Nutzer gespeichert; Kundendaten im Projekt (Kunde, Ort) und hochgeladene Pläne; Löschen eines Projekts löscht auch seine Dateien.
