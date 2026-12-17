# Verteiler-Konfigurator – Server

Python-Server (FastAPI, SQLAlchemy 2) nach dem Vertrag `verteiler/docs/api.md`. Alle Endpunkte unter `/api/v1`,
Antworten JSON, Fehler immer `{"detail": "<deutscher Text>"}`.

## Starten

- Linux/macOS: `./start.sh` · Windows: `start.bat`
- legt beim ersten Mal `.venv` an, installiert `requirements.txt` und (optional) `requirements-cad.txt`,
  startet auf **http://127.0.0.1:8090**. Ohne CAD-Pakete: `VERTEILER_OHNE_CAD=1`.
- Erste Anmeldung (Entwicklung): `admin@verteiler.local`, `konstruktion@verteiler.local`, `vertrieb@verteiler.local`,
  Erst-Passwort: wird beim ersten Start zufällig erzeugt und steht in `daten/ERSTES-PASSWORT.txt` (nur auf diesem Rechner,
  nicht im Repo). Es muss beim ersten Anmelden geändert werden; danach die Datei löschen.
- Liegt eine gebaute Oberfläche in `verteiler/dist` (`npm run build`), liefert der Server sie unter `/` aus.

## Tests

```
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/pytest
.venv/bin/ruff check app tests
```

`requirements-dev.txt` bindet die CAD-Pakete ein: Die STEP-/IFC-Tests laufen immer und lesen die erzeugten Dateien
mit der jeweiligen Bibliothek wieder ein (kein Überspringen). Fixtures liegen in `tests/hilfen.py` und werden von
jedem Testmodul importiert (keine `conftest.py`). Der DWG-Konverter wird im Test durch ein kleines Python-Ersatzprogramm
mit derselben Aufrufform vertreten (Linux und Windows).

## Einstellungen (Umgebungsvariablen)

| Variable | Bedeutung |
|---|---|
| `VERTEILER_UMGEBUNG` | `entwicklung` (Standard) oder `produktion` |
| `VERTEILER_GEHEIMNIS` | in Produktion Pflicht, ≥ 32 Zeichen (Schlüssel für die Sitzungs-Hashes) |
| `VERTEILER_DATENBANK_URL` | Standard SQLite `daten/verteiler.db`; PostgreSQL z. B. `postgresql+psycopg://…` (Treiber `psycopg[binary]` zusätzlich installieren; noch nicht freigegeben und nicht getestet) |
| `VERTEILER_DATEN_ORDNER` | Ordner für Datenbank und Dateien (Standard `server/daten`) |
| `VERTEILER_ADMIN_EMAIL`, `VERTEILER_ADMIN_PASSWORT` | nur Erststart in Produktion: legt den ersten Admin an |
| `VERTEILER_ODA_KONVERTER` | Pfad zum ODA File Converter; leer = DWG-Umwandlung aus (501) |

## Entscheidungen, wo der Vertrag schweigt

**Anmeldung und Sitzung**
- Sitzungen liegen in der Datenbank; gespeichert wird nur ein HMAC-SHA-256 des Cookie-Werts (Schlüssel
  `VERTEILER_GEHEIMNIS`). Abmelden, Deaktivieren, Löschen und Passwort-Zurücksetzen beenden Sitzungen sofort.
- Alle drei Entwicklungs-Nutzer müssen das Erstpasswort ändern. Bis dahin sind alle Fachfunktionen gesperrt (403);
  erlaubt bleiben `/auth/ich`, `/auth/abmelden`, `/auth/passwort`.
- Passwort ändern: das neue Passwort darf nicht gleich dem alten sein; andere
  Sitzungen desselben Nutzers werden beendet. Ein falsches altes Passwort zählt für die Anmeldebremse mit.
- Anmeldebremse: 5 Fehlversuche je E-Mail (Groß-/Kleinschreibung egal, auch unbekannte E-Mails) in 15 Minuten →
  429, auch mit richtigem Passwort. Erfolgreiche Anmeldung setzt den Zähler zurück. Im Speicher des Prozesses
  (bei mehreren Prozessen gilt die Grenze je Prozess).
- CSRF: Kopfzeile `X-CSRF-Token` muss gleich dem Cookie `vk_csrf` **und** dem Wert der Sitzung sein.
  Reihenfolge der Prüfungen: 401 (nicht angemeldet) → 403 CSRF → 403 Passwortwechsel → 403 Rolle.
- Produktion startet nicht, wenn `VERTEILER_GEHEIMNIS` fehlt/zu kurz ist, wenn noch ein Nutzer das Erst-Passwort aus der Entwicklung
  hat, oder beim Erststart ohne `VERTEILER_ADMIN_EMAIL`/`VERTEILER_ADMIN_PASSWORT`. Demo-Nutzer gibt es nur in der
  Entwicklung. API-Doku (`/docs`) nur in der Entwicklung.
- Admin kann sich nicht selbst löschen, deaktivieren oder die Admin-Rolle entziehen (400).
- Benutzer-Antworten der Verwaltung enthalten zusätzlich `aktiv`.

**Statuscodes**: Anlegen 201, Löschen 204, unbekannte ID 404, Eingabefehler 422 (Feldfehler) bzw. 400 (fachlich,
z. B. Passwort zu kurz), doppelte E-Mail/Schlüssel 409, zu groß 413, falscher Dateityp/Inhalt 415, nicht eingerichtet 501,
DWG-Konverter fehlgeschlagen 502.

**Projekte**: `version` beginnt bei 1 und steigt bei jedem PUT. Die Prüfung ist ein bedingtes UPDATE (`WHERE version = …`),
also auch bei gleichzeitigen Anfragen sicher. Auch eine *höhere* als die aktuelle Version gibt 409. `verteiler` muss
ein JSON-Objekt sein und wird unverändert gespeichert (nicht zerlegt, nicht geprüft). Suche: Teiltext in Name, Kunde, Ort
(Groß-/Kleinschreibung egal, `%` und `_` gelten als normale Zeichen). Listen neueste zuerst.
`geaendert_von`/`erstellt_von` werden als Verweis gespeichert; nach dem Löschen eines Nutzers steht dort
„(gelöschter Benutzer)“ (DSGVO). Stände sind je Projekt durchnummeriert (1, 2, …).

**Pläne**: Dateien liegen unter zufälligen Namen in `daten/dateien/plaene/<projekt>/`; der Name vom Nutzer wird nur
angezeigt (Pfadanteile, Steuer- und Sonderzeichen `"<>|:*?` entfernt, höchstens 180 Zeichen + Endung). Inhaltsprüfung
am Dateianfang: PDF `%PDF-`, PNG/JPEG Signatur, DWG `AC1xxx`, DXF Text mit `0 / SECTION` (oder Binär-DXF), IFC/STEP
`ISO-10303-21;`, OBJ Klartext, GLTF JSON-Objekt, GLB `glTF`. IFC-XML und IFC-ZIP werden nicht angenommen.
Leere Dateien 400. Kalibrierung/Platzierung: JSON-Objekt oder `null`, je ≤ 64 KB (sonst 413).
Löschen eines Plans oder Projekts löscht die Dateien.

**Bauteile**: `schluessel` ist eindeutig und dient beim CSV-Import zum Abgleich (vorhanden → aktualisiert, sonst neu;
unverändert zählt weder als neu noch als geändert). `masse` ist ein JSON-Objekt (Standard `{}`), Zahlen ≥ 0,
`dn` 1–3000. `GET /bauteile` zeigt auch inaktive Bauteile, `/katalog` nur aktive. 3D-Modell: glb, gltf, step/stp
(≤ 50 MB), ein neues Modell ersetzt das alte; Download als Anhang `bauteil-<id>.<endung>`.

**CSV-Import**: Endung `.csv` (oder `.txt`), ≤ 5 MB. Kopfzeile mit allen 8 Spalten nötig (Reihenfolge und Groß-/Klein-
schreibung egal, sonst 400). Kodierung: erst UTF-8 (mit oder ohne BOM), sonst Windows-1252. Zahlen nur deutsch:
`1.250,50`, `1.000` (= tausend), `0,05`. Ein Punkt ohne Dreiergruppe (`12.5`) ist mehrdeutig und wird als Fehler
gemeldet statt still falsch gelesen. `dn` als `80` oder `DN 80`. Gültige Zeilen werden übernommen, fehlerhafte mit
physischer Zeilennummer (Kopfzeile = 1) gemeldet; doppelte Schlüssel in derselben Datei: die spätere Zeile ist ein Fehler.
Zellen, die mit `=` beginnen, werden als Text gespeichert (die API gibt nur JSON aus, keine Tabellenkalkulation).

**Beispieldaten**: `daten/bauteile_beispiel.csv` wird nur geladen, wenn die Bibliothek leer ist (allererster Start).
Ist die Datei fehlerhaft, startet der Server nicht (nichts wird halb übernommen). Enthalten: alle Stücklisten-Schlüssel
allgemein, dazu `…|DN 25` bis `…|DN 200` für Klappe, Kugelhahn, Schmutzfänger, WMZ, Rohr, Flansch, Mischer, RLA,
Klöpperboden, `kfe|DN 15`, `entluefter|DN 15` und Pumpen Grundfos/Wilo mit Schlüssel `pumpe:<Hersteller> <Modell>`
(wie die Stückliste sie bildet), alle „(Platzhalter)“. Artikelnummern `MUSTER-…`, Preise und Gewichte leer.

**Vorlagen**: `GET /vorlagen` liefert die Vorlagen samt `verteiler`.

**CAD**
- Umrechnung: Verteiler-Koordinaten (mm, y oben) → CAD (mm, z oben) mit (x, y, z) → (x, −z, y).
- STEP: AP214 (`AUTOMOTIVE_DESIGN`), Einheit mm, ein Volumenkörper je Körper, Name „<bauteil> <rolle>“.
- IFC4: Projekt → Grundstück → Gebäude „Heizhaus“ → Geschoss → `IfcElementAssembly` (Name = `verteiler_name`) →
  je `bauteil` ein `IfcDistributionElement` mit allen seinen Körpern als `IfcExtrudedAreaSolid`. Einheit mm.
- Grenzen: 1–5000 Körper, Koordinaten ±1 000 000 mm, Maße > 0 und ≤ 100 000 mm, keine NaN/Unendlich, `rolle` wie in
  `aufbau.ts`. Fehlt die Bibliothek: 501 mit Hinweis auf `requirements-cad.txt`.
- DWG → DXF: Aufruf `<Konverter> <ein> <aus> ACAD2018 DXF 0 1 *.dwg` ohne Shell, höchstens 300 s. Nur mit
  eingerichtetem, ausführbarem `VERTEILER_ODA_KONVERTER`. Mit dem echten ODA File Converter **nicht geprüft**
  (nicht installiert); getestet mit einem Ersatzprogramm gleicher Aufrufform. Unter Linux braucht der ODA-Konverter
  ggf. eine virtuelle Anzeige (xvfb).

**Größen**: JSON-Anfragen ≤ 1 MB (auch ohne Längenangabe, gezählt wird beim Lesen), Uploads: Pläne und DWG 100 MB,
Modelle 50 MB, CSV 5 MB. Jede Liste ≤ 500 Einträge (auch `/katalog`).

**Sonstiges**: Antworten tragen `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
no-referrer`, API-Antworten zusätzlich `Cache-Control: no-store`. Tabellen werden beim Start angelegt
(`create_all`, keine Migrationen). Die Oberfläche wird ausgeliefert, sobald `verteiler/dist/index.html` existiert
(auch in der Entwicklung).

## Betrieb im Firmennetz (Produktion)

Der Server lauscht absichtlich nur auf `127.0.0.1`. Ins Netz kommt er ausschließlich über einen HTTPS-Vorschaltserver
auf demselben Rechner (z. B. Caddy, nginx oder IIS mit dem Firmenzertifikat), nie im Entwicklungsmodus.

1. `npm ci --legacy-peer-deps` und `npm run build` im Ordner `verteiler` (Oberfläche nach `verteiler/dist`).
2. Neue, leere Datenbank verwenden (Entwicklungsdaten nicht übernehmen; der Server verweigert den Start, solange
   Demo-Konten `@verteiler.local` existieren).
3. Umgebungsvariablen setzen: `VERTEILER_UMGEBUNG=produktion`, `VERTEILER_GEHEIMNIS` (mindestens 32 zufällige Zeichen),
   `VERTEILER_ADMIN_EMAIL` und `VERTEILER_ADMIN_PASSWORT` (nur für den Erststart), optional `VERTEILER_DATEN_ORDNER`.
   Der Admin muss dieses Start-Passwort bei der ersten Anmeldung ändern; danach die beiden `VERTEILER_ADMIN_*`-Werte
   wieder entfernen. Weitere Nutzer legt der Admin in der App unter „Benutzer“ an (auch sie ändern ihr erstes Passwort selbst).
4. Vorschaltserver: HTTPS auf Port 443, Weiterleitung an `http://127.0.0.1:8090` (bei Caddy: `reverse_proxy 127.0.0.1:8090`
   mit dem Firmenzertifikat). Ohne HTTPS ist in Produktion keine Anmeldung möglich (Cookies sind `Secure`).
5. Der Server setzt in Produktion `Strict-Transport-Security` (Browser rufen die Seite danach nur noch per HTTPS auf).
6. Datensicherung: den Datenordner (`daten/verteiler.db` und `daten/dateien/`) täglich sichern und das Wiederherstellen
   einmal ausprobieren.

Bekannte Grenze: Die Anmeldebremse sperrt eine E-Mail nach 5 Fehlversuchen für 15 Minuten, auch für den echten Nutzer.
Im Firmennetz bewusst einfach gehalten; ein zweites Admin-Konto hilft, wenn das erste gesperrt ist.
