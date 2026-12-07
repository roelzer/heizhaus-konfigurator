# Baupläne je Paket (vom Architekten, zusammengeführt vom Projektleiter)

Stand: 2026-12-02, nach Simons Freigabe (Stopp 2: A6 neu, A9–A13). Schnittstellen und Festlegungen AE-1…AE-16: `docs/ARCHITEKTUR.md` (dort auch die **einzige** Liste der `data-test`-Kennungen, §5). Gestaltung und Texte: `docs/DESIGN.md` (Texte §8 wörtlich), `design/vorgabe.md`, `design/tokens.json` (Token-Namen wie dort angelegt).
Allgemein für alle Pakete:
- U+202F steht zwischen Zahl und Einheit und beidseits von „ד und wird in Tests immer als ` ` geschrieben.
- `masse.js` liest nur `src/logik/`.
- `waende` erscheint außerhalb von `src/logik/` nicht im Code.
- Keine eigenen Farb-, Pixel- oder Meterwerte im Code.
- `npm test` und `npm run build` grün, Architekturtests (`tests/architektur/`, 13 Tests) grün.

## Meilensteine und Reihenfolge
- **M1 (Kern und Grundbausteine):** P1 (allein, unter 30 min) → **P2 ∥ P3** → **P4a ∥ P5a**. P3 darf auch neben P4a/P5a laufen.
- **M2 (Oberfläche, Bild, Zusammenschluss):** **P4b ∥ P5b** → **P6**.
- Für den Tester vor der Paketvergabe: nichts – die Testkonfiguration entsteht in P1. DOM-Tests setzen `// @vitest-environment jsdom` und legen eine `matchMedia`-Attrappe an.

| Nr. | MS | Was | Dateien | Abhängig von | Parallel möglich mit | Schwierigkeit | Anforderungen |
|---|---|---|---|---|---|---|---|
| P1 | M1 | Gerüst und Maße | `package.json`, `package-lock.json`, `.nvmrc`, `vite.config.js`, `public/.htaccess`, `index.html`, `src/main.js`, `src/masse.js`, Platzhalter `src/ansicht3d/ansicht.js` + `src/oberflaeche/app.js`, `tests/geruest/` | – | – | einfach | A2, A8 |
| P2 | M1 | Konfigurationslogik, Format, Stückliste, Adresszeile | `src/logik/**`, `tests/logik/**` | P1 | P3 | schwer | A1, A2, A3, A4, A6, A9, A10, A11, A12 |
| P3 | M1 | Export (Exportbild, PNG, PDF, Vorladen) | `src/export/**`, `tests/export/**` | P1 | P2, P4a, P5a | mittel | A7, A12 |
| P4a | M1 | 3D-Szene, Kamera, Treffer | `src/ansicht3d/ansicht.js` (ersetzt Platzhalter), `szene.js`, `treffer.js`, `kamera.js`, `tests/ansicht3d/szene.test.js`, `treffer.test.js` | P2 | P3, P5a | schwer | A1, A2, A3, A4, A5 |
| P5a | M1 | Reine Funktionen Texte und Schema | `src/oberflaeche/texte.js`, `schema.js`, `tests/oberflaeche/texte.test.js`, `schema.test.js` | P2 | P3, P4a | mittel | A3, A4, A9, A10, A11, A12 |
| P4b | M2 | Bildaufnahme, Maßketten, Seitenbuchstaben, Animationen | `src/ansicht3d/bildaufnahme.js`, `beschriftung.js`, `animation.js`; ändert `ansicht.js` (Bereich `bildAufnehmen`, Animations-/Beschriftungs-Aufrufe) und `szene.js` (Bereich Beschriftung); `tests/ansicht3d/bildaufnahme.test.js`, `beschriftung.test.js`, `animation.test.js` | P4a | P5b | mittel | A5, A7, A13 |
| P5b | M2 | Oberfläche: DOM, CSS, Zustände, Adresszeile, Projekt-Feld, Dialog | `src/oberflaeche/app.js` (ersetzt Platzhalter), weitere DOM-Dateien in `src/oberflaeche/` außer `texte.js`/`schema.js`, `stil.css`, `index.html` (nur `<head>`), `tests/oberflaeche/app.test.js` | P2, P3, P5a | P4b | mittel | A1, A3, A4, A6, A7, A8, A9, A10, A11, A12, A13 |
| P6 | M2 | Zusammenschluss und Browser-Prüfliste | `tests/zusammenspiel/**`, `docs/pruefliste-browser.md`; `src/main.js` nur falls nötig | P4b, P5b | – | mittel | A1–A13 (Zusammenspiel) |

Gemeinsame Ressourcen: keine (Tests ohne Port und Datei; `npm run dev` weicht bei belegtem Port selbst aus). P4a/P4b und P5a/P5b teilen Module, laufen aber in verschiedenen Meilensteinen nacheinander.

---

## Bauplan P1 – Gerüst und Maße (einfach: nur Konfiguration und Konstanten, unter 30 min)
**Dateien anlegen**
- `package.json`:
  - `"type": "module"`, `"private": true`, `"engines": { "node": "^24.15.0" }`
  - Skripte `dev: "vite"`, `build: "vite build"`, `preview: "vite preview"`, `test: "vitest run"`
  - Abhängigkeiten **exakt ohne `^`/`~`**: die Versionen, die `npm install --before=2026-11-25` auflöst. Laut Registry: `three 0.187.0`, `jspdf 4.2.1`; Entwicklung `vite 8.3.8`, `vitest 5.1.1`, `jsdom 31.0.1`. Keine weiteren.
- `package-lock.json` mit `npm install --before=2026-11-25 --ignore-scripts` erzeugen. **Keine `.npmrc`** (Architekturtest R8); Installationsskripte bleiben über das Setup `npm ci --ignore-scripts` aus.
- `.nvmrc`: `24`.
- `public/.htaccess` (Vite kopiert `public/` nach `dist/`; Sicherheitsprüfer B4): HTTP → HTTPS weiterleiten, `Strict-Transport-Security: max-age=31536000`, dieselben Kopfzeilen wie `preview.headers` (CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`) per `mod_headers`, `Options -Indexes`. Test in `tests/geruest/`: Datei existiert und enthält jede Kopfzeile aus ARCHITEKTUR.md §8 wörtlich.
- `vite.config.js`:
  - `base: './'`, `build.chunkSizeWarningLimit: 1000`, `build.modulePreload: { polyfill: false }`
  - `preview.headers` mit CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` (Wortlaut ARCHITEKTUR.md §8)
  - kein `host`
- `vitest.config.js`: `include: ['tests/**/*.test.js']`, `exclude: ['**/node_modules/**', '.claude/worktrees/**', '.dev-team/**']`, `testTimeout: 30000`, `environment: 'node'`.
- `index.html`:
  - `lang="de"`, utf-8, `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<title>Heizhaus-Konfigurator</title>`
  - `<div id="app"></div>`
  - `<noscript>` mit M10 (DESIGN.md §8)
  - `<script type="module" src="/src/main.js">`
  - keine CSP als `<meta>`
- `src/masse.js`: genau `wandLaenge_m = 6.058`, `wandHoehe_m = 2.591`, `wandDicke_m = 0.15`, `plattenDicke_m = 0.25`, `dachDicke_m = 0.25`, `rasterMin = 1`, `rasterMax = 4`, `startRasterX = 2`, `startRasterZ = 1` (je `export const`, JSDoc mit Quelle ISO 668 / Lastenheft / Projektleiter).
- `src/main.js` (endgültig): `starteApp(document.querySelector('#app'), erzeugeAnsicht)` mit Importen aus `./oberflaeche/app.js` und `./ansicht3d/ansicht.js`.
- Platzhalter `src/ansicht3d/ansicht.js`: `erzeugeAnsicht(container) → Ansicht` mit allen Mitgliedern aus ARCHITEKTUR.md §6 (`bereit: Promise.resolve()`, übrige Methoden leer). `bildAufnehmen` wirft `Error('3D-Ansicht ist noch nicht gebaut.')`. Keine Importe.
- Platzhalter `src/oberflaeche/app.js`: `starteApp(wurzel, erzeugeAnsicht)` setzt `wurzel.textContent = 'Heizhaus-Konfigurator – im Aufbau'` und gibt `{ holeKonfiguration() { throw new Error('Oberfläche ist noch nicht gebaut.') }, holeProjektname() { return ''; } }` zurück. Keine Importe.

**Tests** (`tests/geruest/masse.test.js`): `test_a2_wand_hat_iso20_masse` (6.058 / 2.591), `test_a2_dicken` (0.15 / 0.25 / 0.25), `test_a1_rastergrenzen` (1 / 4 / Start 2 × 1). Alle 13 Architekturtests müssen grün sein (heute 5 rot). `npm ci --ignore-scripts`, `npm test`, `npm run build` laufen fehlerfrei unter Node 24. `vitest.config.js` hat der Tester bereits angelegt (nicht ändern).
**Eskalation:** In diesen Fällen stoppen und melden, keine Ersatzbibliothek wählen und das Lockfile nicht hochziehen:
- `npm audit --audit-level=high` meldet etwas.
- Eine Version ist mit `--before=2026-11-25` nicht auflösbar.
- Der Build braucht Installationsskripte.

---

## Bauplan P2 – Konfigurationslogik, Format, Stückliste, Adresszeile (schwer: Fachregeln und strenge Prüfung fremder Eingaben aus der Adresszeile)
**Dateien anlegen:** `src/logik/konfiguration.js` (einziger Ort des Datenmodells), `geometrie.js`, `format.js`, `stueckliste.js`, `adresse.js`; Tests `tests/logik/konfiguration.test.js`, `geometrie.test.js`, `format.test.js`, `stueckliste.test.js`, `adresse.test.js`.
**Nutzt:** alle Konstanten aus `src/masse.js` (nur `logik/` darf das).
**Liefert** (exakt ARCHITEKTUR.md §4/§6, alle Rückgaben eingefroren):
- `konfiguration.js`: `erzeugeKonfiguration`, `startKonfiguration`, `kantenAbschnitte`, `istWand`, `alleWaendeGesetzt`, `anzahlWaende`, `schalteWand`, `setzeAlleWaende`, `aendereRaster`, `dachMoeglich`, `setzeDach`
- `geometrie.js`: `plattenQuader`, `dachQuader`, `abschnittLinie`, `wandGrundriss`, `wandKoerper`, `rasterAbstand_m`
- `format.js`: `formatiereZahl`, `formatiereLaenge`, `formatiereFlaeche`, `formatiereRaum`, `formatiereMassPaar`, `formatiereKennung`, `wandMassText`
- `stueckliste.js`: `berechneStueckliste`, `stuecklistenZeilen`, `schriftfeldKopf`
- `adresse.js`: `schreibeKonfiguration`, `liesKonfiguration`

**Regeln:**
- Raster gültig nur bei `Number.isInteger(r) && r >= rasterMin && r <= rasterMax`, sonst `RangeError` mit deutscher Meldung.
- Eckregel AE-3, Größenwechsel AE-4, Stückliste AE-5: Dachfläche, umbauter Raum und Innenraum ohne Dach `null`, Anzeige „–“.
- `setzeAlleWaende` lässt das Dach unverändert; ist schon alles belegt, kommt dasselbe Objekt zurück.
- `setzeDach(…, false)` nimmt nur das Dach ab (A9).
- Format: `Intl.NumberFormat('de-DE')` mit Tausenderpunkt, U+202F laut ARCHITEKTUR.md §5.
- `schriftfeldKopf(konfig, datum, projektname = '')`: `projekt = projektname.trim()`, leer → `'Heizhaus – Konfiguration'`. Ist **einzige** Quelle für Standardtitel und Fußzeile (`'Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand ' + wandMassText()`).
- **Adresse (AE-16):** Format und Prüfregeln genau wie ARCHITEKTUR.md §6 `adresse.js`. Ergebnis immer über die Logik-Funktionen aufbauen, damit es kanonisch und eingefroren ist. `liesKonfiguration` wirft nie.
- **Prüfreihenfolge in `liesKonfiguration` (Sicherheitsprüfer B2), fest:** (1) Typ `string`, sonst `ungueltig`; (2) Länge ≤ 400 **vor** jeder weiteren Verarbeitung; (3) nur erlaubte Zeichen; erst dann zerlegen. Jeder Schlüssel wird gegen die Liste `['v','r','w','d']` geprüft, **bevor** er gespeichert wird; Speicherung in `Map` oder `Object.create(null)`, kein `URLSearchParams`, kein `{}` mit `obj[key]`/`key in obj`.

**Tests** (Werte = Formeln aus den Lastenheft-Maßen; `toBeCloseTo(x, 6)`):
- `test_a1_raster_grenzen`: `(1,1)`, `(4,4)` gültig; `(0,1)`, `(5,1)`, `(1.5,1)`, `('2',1)`, `(NaN,1)`, `(Infinity,1)` → `RangeError`. `startKonfiguration()` = 2 × 1, leer, ohne Dach.
- `test_a1_plattenquader_3x2`: x ±9.087, z ±6.058, y −0.25…0.
- `test_a3_abschnitte_2x1`: `hinten-0, hinten-1, rechts-0, vorne-0, vorne-1, links-0`.
- `test_a3_schalten`:
  - zweimal schalten → `[]`; die Eingabe bleibt unverändert
  - `links-0` dann `hinten-0` → `['hinten-0','links-0']`
  - `vorne-1` bei 1×1 und `oben-0` → `Error`
- `test_a4_dach_freigabe`: 2×1 mit 5 Wänden → `dachMoeglich` false, `setzeDach(…, true)` wirft; mit 6 → true, danach `dach === true`.
- `test_a9_dach_abnehmen`: voll + Dach → `setzeDach(…, false)` → `dach false`, 6 Wände bleiben.
- `test_a4_wand_weg_dach_weg`: voll mit Dach, eine Wand entfernen → `dach false`, 5 Wände.
- `test_a10_alle_waende`:
  - 2×1 mit `vorne-1` → `setzeAlleWaende` → alle 6 Wände, `dach false`, `dachMoeglich` true
  - 4×4 leer → 16 Wände
  - schon voll (mit oder ohne Dach) → dasselbe Objekt (`toBe`)
- `test_a4_dach_buendig`: 2×1 voll + Dach → `dachQuader` x/z = Platte, y 2.591…2.841; ohne Dach `null`.
- `test_ae4_rasterwechsel`:
  - 2×2 voll + Dach → `aendereRaster(…,1,2)` → `['hinten-0','rechts-0','rechts-1','vorne-0','links-0','links-1']`, `dach false`
  - 1×1 voll → `(2,1)` → 4 Wände
  - gleiche Größe → dasselbe Objekt
- `test_a2_wand_aussenlaenge`: für jede Wand gilt außenStart–außenEnde = 6.058 und Abstand Außen- zu Innenkante = 0.15. `wandKoerper` hat y 0…2.591.
- `test_ae3_ecken`:
  - 1×1 voll, `hinten-0` = (−3.029|−3.029), (3.029|−3.029), (2.879|−2.879), (−2.879|−2.879)
  - nur `hinten-0`: (−3.029|−3.029), (3.029|−3.029), (3.029|−2.879), (−3.029|−2.879)
  - 2×1 mit `hinten-0`, `hinten-1`, `links-0`: `hinten-0` = (−6.058|−3.029), (0|−3.029), (0|−2.879), (−5.908|−2.879)
  - Flächensumme aller Grundrisse: 1×1 voll = 3.5448, 2×1 voll = 5.3622
  - `rasterAbstand_m()` = 6.058
- `test_a6_format`:
  - `formatiereLaenge(12.116)` = `'12,116 m'`
  - `formatiereFlaeche(73.398728)` = `'73,40 m²'`
  - `formatiereRaum(1815.003746)` = `'1.815,00 m³'`
  - `formatiereMassPaar(12.116, 6.058)` = `'12,116 × 6,058 m'`
  - `formatiereKennung(2, 1)` = `'2 × 1'`
  - `wandMassText()` = `'6,058 × 2,591 m'`
- `test_a6_stueckliste`:

  | Konfiguration | Grundfläche | Dachfläche | umbauter Raum | Innenraum | Wände |
  |---|---|---|---|---|---|
  | 1×1 leer | 36.699364 | `null` | `null` | `null` | 0 von 4 |
  | 1×1 voll + Dach | 36.699364 | 36.699364 | 113.437734 | 85.903475 | 4 von 4 |
  | 2×1 voll + Dach (12.116 × 6.058) | 73.398728 | 73.398728 | 226.875468 | 176.282644 | 6 von 6 |
  | 4×4 voll + Dach | 587.189824 | 587.189824 | 1815.003746 | 1483.970957 | 16 von 16 |

  Formel Innenraum: (L − 0.30) × (B − 0.30) × 2.591.
- `test_a6_zeilen` (genau 7 in dieser Reihenfolge: Plattenmaß, Wände, Grundfläche, Dachfläche, Umbauter Raum (brutto), Innenraum (lichte Maße), Flachdach):
  - 2×1 voll + Dach: `plattenmass` zahl `'12,116 × 6,058'` einheit `'m'`; `waende` `'6 / 6'` einheit leer; `grundflaeche`/`dachflaeche` `'73,40'` `'m²'`; `umbauterRaum` `'226,88'` `'m³'`; `innenraum` `'176,28'` `'m³'`; `flachdach` `'ja'`
  - 2×1 mit 4 Wänden ohne Dach: `waende` `'4 / 6'`; `dachflaeche`, `umbauterRaum`, `innenraum` je `'–'` mit leerer Einheit; `flachdach` `'nein'`
  - 1×1 voll + Dach: `innenraum` `'85,90'`; 4×4 voll + Dach: `innenraum` `'1.483,97'`, `umbauterRaum` `'1.815,00'`
  - `wert` = zahl + `' '` + einheit (ohne Einheit nur zahl)
- `test_a12_schriftfeldkopf`:
  - `(2×1, new Date(2026, 11, 2))` → `{ projekt: 'Heizhaus – Konfiguration', datum: '02.12.2026', kennung: '2 × 1', fusszeile: 'Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058 × 2,591 m' }`
  - Projektname `'   '` → Standardtitel
  - `'  Heizhaus Nahwärme Nord '` → `'Heizhaus Nahwärme Nord'`
  - `'<b>&"'` bleibt unverändert
- `test_a11_adresse_schreiben`:
  - 2×1 mit `hinten-0`, `vorne-1` → `'v=1&r=2x1&w=hinten-0,vorne-1&d=0'`
  - Startkonfiguration → `'v=1&r=2x1&w=&d=0'`
  - 2×1 voll + Dach → `'v=1&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=1'`
- `test_a11_adresse_rundreise`: für alle 16 Plattengrößen leer, voll ohne Dach, voll mit Dach und mit jeder zweiten Wand gilt `liesKonfiguration(schreibeKonfiguration(k))` → `status 'ok'` und `konfig` gleich `k` (`toEqual`).
- `test_a11_adresse_lesen`:
  - `''` und `'#'` → `status 'leer'`, Startkonfiguration
  - `'#v=1&r=2x1&w=hinten-0,vorne-1&d=0'` → ok
  - Reihenfolge `'d=0&w=vorne-1,hinten-0&r=2x1&v=1'` → ok mit `['hinten-0','vorne-1']`
- `test_a11_adresse_manipuliert` – alle folgenden ergeben `status 'ungueltig'` und die Startkonfiguration, keiner wirft:
  - `v=2&r=2x1&w=&d=0`
  - `v=1&r=5x1&w=&d=0`
  - `v=1&r=1.5x1&w=&d=0`
  - `v=1&r=02x1&w=&d=0`
  - fehlendes `v`
  - doppelter Schlüssel `v=1&v=1&r=2x1&w=&d=0`
  - fremder Schlüssel `…&d=0&p=Kunde`
  - `w=vorne-2` bei 2×1
  - `w=vorne-0,vorne-0` (doppelte Id)
  - `w=Vorne-0`
  - `w=,`
  - abschließendes `&`
  - `d=1` mit 5 Wänden
  - `d=1` mit `w=`
  - `d=2`
  - `'<script>alert(1)</script>'`
  - `'%3Cb%3E'`
  - `'v=1&r=2x1&w=' + 'hinten-0,'.repeat(50) + '&d=0'` (über 400 Zeichen)
  - `'x'.repeat(10000)`
  - `'constructor=1&v=1&r=2x1&w=&d=0'`
  - `'v=1&r=2x1&w=&d=0&constructor='`
  - `'v=1&r=2x1&w=&d=0&toString=1'`
- `test_a11_adresse_robust`: `liesKonfiguration(undefined)`, `liesKonfiguration(null)`, `liesKonfiguration(42)`, `liesKonfiguration(new String('v=1&r=2x1&w=&d=0'))` → `status 'ungueltig'` (Typprüfung `typeof === 'string'`), wirft nicht; `'#' + 'v'.repeat(2_000_000)` → `ungueltig` in unter 50 ms.

**Randfälle:** Fließkomma; 1×1 (eine Wand an zwei Ecken); 4×4; eingefrorene Eingaben; Adresse mit Unicode oder Leerzeichen.
**Eskalation:** Eine Regel in ARCHITEKTUR.md wirkt widersprüchlich → stoppen und melden.

---

## Bauplan P3 – Export: Exportbild, PNG, PDF, Vorladen (mittel: Canvas-Layout und Nachladen, keine Fachregeln)
**Dateien anlegen:** `src/export/export.js`, `layout.js`, `schriftfeld.js`, `pdf.js`, `download.js`, `leer.js`; Tests `tests/export/layout.test.js`, `schriftfeld.test.js`, `pdf.test.js`, `download.test.js`, `leer.test.js`, `export.test.js`.
**Nutzt:**
- Datenformen `Zeile` (7), `Kopf` (`projekt`, `datum`, `kennung`, `fusszeile`) und die Aufnahme `{ dataUrl, breite_px, hoehe_px }` aus ARCHITEKTUR.md §6. Kein Import aus `logik/` nötig; die Tests nehmen feste Beispielzeilen.
- `design/tokens.json`:
  - aus `export`: `bildBreite_px`, `bildHoehe_px`, `hintergrund`, `rand_px`, `rahmen_px`, `rahmenFarbe`, `schriftfeldBreite_px`, `schriftfeldAbstand_px`, `schriftfeldProjekt_px`, `schriftfeldMeta_px`, `schriftfeldZeile_px`, `schriftfeldFuss_px`, `schriftfeldInnen_px`, `schriftfeldLinieAussen_px`, `schriftfeldLinieInnen_px`, `schriftProjekt_px`, `schriftMeta_px`, `schriftBezeichnung_px`, `schriftWert_px`, `schriftFuss_px`, `pdfRand_mm`
  - außerdem `farbe` und `schrift`
- DESIGN.md §7 und `design/skizze-export.svg`.

**Liefert:**
- `exportiere(art, aufnahme, kopf, zeilen, dateiname, hilfen = browserHilfen) → Promise<void>`
- `pdfTitel(kopf) → string`
- `exportLayout()`
- `zeichneSchriftfeld(ctx, kopf, zeilen, flaeche)`
- `kuerzeAufBreite(text, breite_px, misst) → string`
- `ladePdfModul()`, `ladePdfModulVor()`
- `erzeugePdf(pngDataUrl, breite_px, hoehe_px, titel, lader = ladePdfModul) → Promise<Blob>`
- `exportDateiname(art, rasterX, rasterZ, datum)`
- `dateiHerunterladen(blob, dateiname)`
- `istBildLeer(pixel)`

Signaturen und `Hilfen`: ARCHITEKTUR.md §6.

**Entscheidungen:**
- **Ablauf `exportiere`:**
  1. `bild = await hilfen.ladeBild(aufnahme.dataUrl)`; Fehler → `code 'BILD_FEHLER'`.
  2. `canvas = hilfen.erzeugeCanvas(…)` in der Größe von `exportLayout().bild`, Aufnahme bildfüllend zeichnen.
  3. `istBildLeer(ctx.getImageData(…).data)` **vor** Rahmen und Schriftfeld; leer → `code 'BILD_LEER'`, kein Download.
  4. Rahmen und Schriftfeld zeichnen.
  5. PNG: `toBlob`; `null` oder Fehler → `code 'BILD_FEHLER'`. PDF: `erzeugePdf(canvas.toDataURL('image/png'), 1600, 1000, pdfTitel(kopf), hilfen.ladePdfModul)`; jeder Fehler → `code 'PDF_FEHLER'`.
  6. `hilfen.herunterladen(blob, dateiname)`.
- **Schriftfeld** (DESIGN.md §7):
  - Projektzeile mit `kuerzeAufBreite(kopf.projekt, schriftfeldBreite_px − 2·schriftfeldInnen_px, t => ctx.measureText(t).width)` auf 488 px gekürzt. Zuvor die Projektschrift setzen.
  - Metazeile: Datum links, Kennung rechts.
  - 7 Zeilen, dann die Fußzeile aus `kopf.fusszeile`.
  - Text nur über `fillText`.
- `kuerzeAufBreite`: Passt der Text, bleibt er unverändert. Sonst wird am Ende Zeichen für Zeichen gekürzt (nach Codepunkten), Leerzeichen am Schnitt entfernt und „…“ (U+2026) angehängt, bis es passt.
- `pdfTitel(kopf)` = `` `${kopf.projekt} – ${kopf.kennung}` `` (ungekürzt).
- `ladePdfModul`: speichert die Promise von `import('jspdf')` zwischen; bei Ablehnung wird der Speicher geleert, damit der nächste Versuch neu lädt.
- `ladePdfModulVor`: ruft `ladePdfModul`, fängt Fehler mit `console.warn` ab und wird nie abgelehnt.
- `browserHilfen.ladePdfModul = ladePdfModul`.
- `erzeugePdf`: A4 quer in mm; Bildbreite = 297 − 2·`pdfRand_mm`, Höhe proportional, Bild mittig. Von jsPDF nur `addImage`, `setProperties({ title })`, `output('blob')`.
- Dateiname `heizhaus_<X>x<Z>_JJJJ-MM-TT-HHMM.<art>` in Ortszeit, ohne Projektname. Download über Objekt-URL und `<a download>`, URL nach 10 s freigeben.
- Systemschriften aus `tokens.schrift`.

**Tests:**
- `test_a7_dateiname`:
  - `('pdf', 2, 1, new Date(2026,11,2,14,30))` → `heizhaus_2x1_2026-12-02-1430.pdf`
  - `('png', 4, 4, new Date(2026,0,5,9,7))` → `heizhaus_4x4_2026-01-05-0907.png`
- `test_a7_layout`: `bild` = 0 | 0 | 1600 × 1000; `rahmen` = 24 | 24 | 1552 × 952; `schriftfeld` = 1040 | 568 | 520 × 392.
- `test_a12_kuerzen` (`misst = t => [...t].length * 10`):
  - `('Kurz', 488)` → `'Kurz'`
  - `('A'.repeat(60), 488)` → `'A'.repeat(47) + '…'`
  - `('abc def', 50)` → `'abc…'`
- `test_a12_pdf_titel`:
  - Kopf mit `projekt 'Heizhaus Nahwärme Nord'`, `kennung '2 × 1'` → `'Heizhaus Nahwärme Nord – 2 × 1'`
  - Standardtitel → `'Heizhaus – Konfiguration – 2 × 1'`
- `test_a7_pdf`:
  - Eingabe: 1×1-px-PNG als Data-URL, 1600 × 1000.
  - Ergebnis: Blob `application/pdf`, beginnt mit `%PDF-`, endet mit `%%EOF`, genau eine Seite, MediaBox 841.89 × 595.28.
  - `addImage` (Spion auf `jsPDF.prototype`) mit x 10, y 18.4375, Breite 277, Höhe 173.125 mm.
  - Mit Titel `'Projekt (A) \\ <b> & ü'` entsteht ebenfalls ein gültiges PDF.
  - Titel aus dem fertigen PDF zurücklesen: `'Heizhaus – Konfiguration – 2 × 1'` kommt unverändert zurück (Gedankenstrich und U+202F). Klappt das mit jsPDF nicht, stoppen und melden (nicht still ersetzen).
  - Titel `') /Author (x'` → im PDF genau ein `/Title`-Eintrag und kein `/Author`-Eintrag (Maskierung belegt).
- `test_a7_vorladen`:
  - `ladePdfModulVor` mit ablehnendem Lader (Modul-Attrappe) → wird erfüllt, `console.warn` einmal.
  - Danach ruft der nächste `ladePdfModul`-Aufruf den Import erneut auf.
  - Erfolgreicher Lader wird nur einmal aufgerufen.
- `test_a7_exportiere_leer`:
  - Attrappen-Hilfen; Canvas-Attrappe mit `getContext('2d')` → Fake-ctx, `getImageData` liefert gleichförmige Pixel.
  - Ergebnis: abgelehnt mit `code 'BILD_LEER'`; `istBildLeer` aufgerufen (`vi.mock('…/src/export/leer.js', { spy: true })`); `herunterladen` nicht aufgerufen.
- `test_a7_exportiere_toblob_fehler`: `toBlob` ruft mit `null` zurück → `code 'BILD_FEHLER'`.
- `test_a7_exportiere_pdf_ladefehler`: `ladePdfModul` der Hilfen lehnt ab → `code 'PDF_FEHLER'`.
- `test_a7_exportiere_ok`: PNG mit uneinheitlichen Pixeln → `herunterladen` genau einmal mit Blob und `dateiname`.
- `test_a7_schriftfeld_vollstaendig`:
  - Fake-`ctx`: zeichnet `fillText` auf, `measureText` liefert eine Breite.
  - Gezeichnet werden: Projektzeile, `datum`, `kennung`, alle 7 Bezeichnungen, alle 7 `zahl`, `fusszeile`; alles innerhalb `flaeche` (520 × 392).
  - Auch mit 4×4-Werten (`'24,232 × 24,232'`, `'1.815,00'`, `'1.483,97'`).
  - Mit einem Projektnamen aus 60 Zeichen ist die gezeichnete Projektzeile höchstens 488 px breit und endet auf „…“.
  - `'<script>'` wird als Text gezeichnet.
- `test_a7_schriftfeld_farben`: Jede `fillStyle`/`strokeStyle` stammt aus `tokens.farbe` oder `tokens.export`.
- `test_a7_leerbild`: alle Pixel gleich → `true`; ein Pixel anders → `false`.

**Randfälle:** Export ohne Wände oder Dach ist erlaubt. Jeder Fehler hat einen `code`, nie still abbrechen. Einzige Ausnahme: `ladePdfModulVor`.
**Eskalation:** jsPDF verarbeitet in Node kein PNG, oder es gibt eine Sicherheitsmeldung zu jsPDF → stoppen und melden.

---

## Bauplan P4a – 3D-Szene, Kamera, Treffer (schwer: Finger/Maus-Treffer, Kamera, Ressourcen)
**Dateien:** `src/ansicht3d/ansicht.js` (ersetzt Platzhalter), `szene.js`, `treffer.js`, `kamera.js`; Tests `tests/ansicht3d/szene.test.js`, `treffer.test.js`.
**Nutzt:**
- aus P2: `kantenAbschnitte`, `istWand`, `plattenQuader`, `dachQuader`, `abschnittLinie`, `wandGrundriss`, `wandKoerper`, `rasterAbstand_m`. **Kein Import von `masse.js`, kein `konfig.waende`.**
- aus `design/tokens.json`:
  - `szene3d`: Farben, `markierungBreite_m`, `markierungHoehe_m`, `markierungLuecke_m`, `trefferbandHoehe_m`, `licht`
  - `masse`: `trefferBandKante_m`, `trefferToleranzFinger_px`, `trefferToleranzMaus_px`, `trefferMehrdeutig_px`, `tippBewegungMax_px`, `tippDauerMax_ms`
- DESIGN.md §4, §5, §6.

**Liefert:**
- `erzeugeAnsicht(container) → Ansicht` (alle Mitglieder aus ARCHITEKTUR.md §6; `bildAufnehmen` wirft bis P4b `Error('Bildaufnahme folgt mit P4b.')`)
- `baueSzenenInhalt(konfig, { beschriftung = true } = {})` (Beschriftung bis P4b ohne Wirkung)
- `istTipp`, `waehleStrahlTreffer`, `entscheideTreffer`

**Entscheidungen:**
- **Bauteile:**
  - Wand = `ExtrudeGeometry` aus `wandKoerper(…).grundriss` bis `maxY_m`. Achsen: Punkt (x_m | z_m) → Shape (x, −z), dann `rotateX(−π/2)`.
  - Platte und Dach = `BoxGeometry` aus den Quadern.
  - Konturen und Fugen per `EdgesGeometry`. Bodenraster im Abstand `rasterAbstand_m()`.
- **Je freiem Abschnitt:**
  - `markierung`: unbeleuchtet, nicht treffbar.
  - `trefferband`: flach, `trefferBandKante_m` breit (halb außen, halb innen), Unterseite `trefferbandHoehe_m` über der Platte, `trefferArt 'band'`.
  - Geister-Körper aus `wandKoerper`, Objektname `geist` (nie `wand`), `trefferArt 'geist'`. Nur gesetzte Wände heißen `wand`.
  - Beide unsichtbar, aber treffbar (`colorWrite = false`, `depthWrite = false`), mit `userData.kantenId`.
  - Gesetzte Wand: `trefferArt 'wand'`. Platte `'platte'`, Dach `'dach'`.
- **Ablauf beim Tippen:**
  1. Zeigerdaten → `istTipp`.
  2. Raycast liefert **alle** Treffer → `waehleStrahlTreffer` (AE-11).
  3. Bildschirmabstände zu den Abschnitts-Mittellinien bestimmen.
  4. `entscheideTreffer` (Toleranz Finger bei `'touch'`, Maus bei `'mouse'` und `'pen'`) → `beiKantenKlick` oder `beiMehrdeutig`.
  5. Zwei Finger setzen nie etwas.
- **Vorschau:** Hover bei der Maus, Druck-Zustand beim Finger, Darstellung laut Tokens. `zeigeFokus` = Kontur `fokus3d`.
- **Kamera (`kamera.js`):**
  - Start schräg von vorne rechts, etwa 30° von oben, Modell ganz sichtbar.
  - Bei Wechsel der Plattengröße neu einpassen, beim Wandsetzen nicht.
  - Neigung höchstens 85°, Zoomgrenzen laut DESIGN.md §4 A5.
  - `kameraZuruecksetzen`/`draufsicht` springen (Animation folgt in P4b).
  - `beiKameraBewegung` = OrbitControls-Ereignis `start`.
- Rendern bei Bedarf (AE-10), `ResizeObserver`, Pixeldichte höchstens 2, keine Schatten. `bereit` erfüllt sich nach dem ersten Rendern.
- WebGL fehlt → `throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.', { cause })`. Bei `webglcontextlost`: `preventDefault`, `console.error`, `beiVerloren`.
- `entsorge` gibt alles frei; `zeige` entsorgt die alte Gruppe.

**Tests:**
- `treffer.test.js` (Grenzen aus Tokens):
  - `test_a3_tipp`: `(8 px, 450 ms, 1 Finger)` → true; `(9, 100, 1)`, `(0, 451, 1)`, `(0, 100, 2)` → false.
  - `test_a3_strahl_alle_treffer` (unsortiert übergeben):
    - `[geist rechts-0 @5, band hinten-1 @9, platte @9.1]` → `hinten-1`
    - `[dach @3, band vorne-0 @5]` → `'blockiert'`
    - `[wand hinten-0 @4, band vorne-0 @7]` → `hinten-0`
    - `[band vorne-0 @6, wand hinten-0 @8]` → `vorne-0`
    - `[geist vorne-0 @4, wand hinten-0 @8]` → `vorne-0`
    - `[platte @10]` → `'blockiert'`
    - `[]` → `null`
  - `test_a3_treffer_direkt`: `'vorne-0'` → kante; `'blockiert'` → nichts.
  - `test_a3_treffer_toleranz` (`direkt: null`):
    - Touch `[{a,20},{b,40}]` → `a`
    - Touch `[{a,20},{b,25}]` → mehrdeutig
    - Touch `[{a,30}]` → nichts
    - Maus `[{a,7}]` → `a`
    - Maus `[{a,9}]` → nichts
    - Maus `[{a,3},{b,8}]` → mehrdeutig
    - Stift `[{a,9}]` → nichts
- `szene.test.js` (Node, `beschriftung: false`, `Box3`, `toBeCloseTo(x, 6)`):
  - `test_a1_platte_3x2`: `platte` 18.174 × 0.25 × 12.116, Oberkante y = 0.
  - `test_a2_wand_mesh`: 1×1 nur `vorne-0` → genau eine `wand`, x −3.029…3.029, y 0…2.591, z 2.879…3.029.
  - `test_a3_markierung_frei`: 2×1 mit `hinten-0`, `links-0` → `markierung`-Ids = Ids der Bänder = {hinten-1, rechts-0, vorne-0, vorne-1}; `wand`-Ids = {hinten-0, links-0}.
  - `test_a3_markierung_masse`: 1×1 leer → `markierung` `vorne-0` Länge 5.558, Breite 0.30, Unterseite y 0.02; Band-Unterseite y 0.01 (Werte aus den Tokens gelesen).
  - `test_a4_dach_mesh`: 1×1 voll + Dach → ein `dach`, y 2.591…2.841; ohne Dach keins.
  - `test_a10_alle_waende_szene`: `setzeAlleWaende(2×1)` → 6 `wand`, keine `markierung`.

**Im Browser (Produktprüfer):**
- A5: drehen, zoomen, verschieben mit Maus und Finger.
- Tippen setzt genau eine Wand, Ziehen setzt keine, ein mehrdeutiger Tipp löst `beiMehrdeutig` aus.

**Eskalation:** DESIGN.md verlangt etwas, wofür die Ansicht-Schnittstelle nicht reicht → stoppen und melden.

---

## Bauplan P5a – Reine Funktionen Texte und Schema (mittel: viele Zustände und Texte, keine DOM-Arbeit)
**Dateien:** `src/oberflaeche/texte.js`, `src/oberflaeche/schema.js`; Tests `tests/oberflaeche/texte.test.js`, `schema.test.js` (Node, ohne DOM).
**Nutzt:**
- aus P2: `kantenAbschnitte`, `istWand`, `alleWaendeGesetzt`, `anzahlWaende`, `dachMoeglich`, `formatiereKennung`, `berechneStueckliste`. **Kein `masse.js`, kein `konfig.waende`.**
- `design/tokens.json` (`masse.projektMaxZeichen`, `masse.schemaSegmentDicke_px`, `masse.schemaSegmentLaengeMin_px`).
- DESIGN.md §5, §8.

**Liefert** (Signaturen ARCHITEKTUR.md §6):
- `texte.js`: `statusAnzeige`, `meldungNachRasterwechsel`, `meldungNachWandwechsel`, `meldungNachExport`, `meldungNachLogikFehler`, `meldungNachAdresse`, `normiereProjektname`, `kantenName`, `kantenNameLang`, `ansichtBeschreibung`
- `schema.js`: `schemaReihenfolge`, `naechsteKante`, `schemaGeometrie`

**Entscheidungen:**
- Alle Texte wörtlich aus DESIGN.md §8, eine Fassung für alle Geräte.
- `statusAnzeige(konfig, { ohne3d })`:
  - Z3 → „Flachdach abnehmen“, `sekundaer`, aktiv (A9).
  - `alleWaende`: aktiv, solange ein Abschnitt frei ist; sonst gesperrt mit Hinweis „Alle Kanten haben eine Wand.“
- `meldungNachExport`: ok → M5; `BILD_LEER` → M7; sonst, auch ohne `code` → M6 der jeweiligen Art.
- `meldungNachAdresse('ungueltig')` → M14; sonst `null`.
- `normiereProjektname`, Reihenfolge fest: (1) Zeichen ersetzen, (2) trimmen, (3) auf `projektMaxZeichen` Codepunkte kürzen, (4) erneut trimmen. Steuer- und unsichtbare Formatzeichen → Leerzeichen: U+0000–U+001F, U+007F–U+009F, U+200B–U+200F, U+2028–U+202E, U+2060–U+2069, U+FEFF (Sicherheitsprüfer B1: Schreibrichtungs-Umkehr); höchstens `projektMaxZeichen` Codepunkte (`Array.from`); außen trimmen.

**Tests** (Texterwartungen wörtlich DESIGN.md §8, U+202F als ` `):
- `test_a4_status_z0_z1`:
  - 2×1 mit 0 Wänden → Z0, `akzent`, „Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.“; Dach-Knopf gesperrt mit Hinweis „Noch 6 Kanten ohne Wand.“; `alleWaende.aktiv` true, Hinweis `null`.
  - Mit 5 Wänden → Z1, „Noch 1 Kante ohne Wand.“
  - Mit `ohne3d: true` derselbe Text.
- `test_a4_status_z2_z3`:
  - voll → Z2, `erfolg`, Knopf aktiv „Flachdach aufsetzen“ `naechsterSchritt`, Dach-Hinweis `null`; `alleWaende.aktiv` false, Hinweis „Alle Kanten haben eine Wand.“
  - Mit Dach → Z3, Knopf „Flachdach abnehmen“ `sekundaer` aktiv; Text mit 3D „Fertig. Speichern Sie die Ansicht als PNG oder PDF.“, mit `ohne3d: true` „Fertig. Bild-Export braucht die 3D-Ansicht.“
- `test_ae4_meldung_raster`:
  - 2×2 voll + Dach → 1×2: M4b mit 2 Wänden
  - 2×1 voll + Dach → 3×1: M3
  - 2×1 nur `vorne-1`, ohne Dach → 1×1: M4a mit 1 Wand
  - 2×1 mit `vorne-1` und `hinten-1`, ohne Dach → 1×1: M4a mit 2 Wänden
  - 2×1 voll + Dach → 1×1: M4b mit 2 Wänden
  - nichts entfallen → `null`
- `test_a4_meldung_m2`: voll + Dach, `vorne-1` entfernen → M2 mit „Vorne 2“; ohne Dach → `null`.
- `test_a7_meldung_export`:
  - ok PDF `heizhaus_2x1_2026-12-02-1430.pdf` → M5 mit diesem Namen
  - `PDF_FEHLER` → M6 PDF-Text
  - `BILD_FEHLER` bei PNG → M6 PNG-Text
  - PNG ohne `code` → M6 PNG-Text
  - PDF ohne `code` → M6 PDF-Text
  - `BILD_LEER` → M7
- `test_a3_meldung_logikfehler`:
  - `new Error('Unbekannter Kantenabschnitt: vorne-7')` → M13 „Das hat nicht geklappt: Unbekannter Kantenabschnitt: vorne-7. Ihre bisherige Konfiguration ist unverändert.“
  - Text mit Punkt am Ende → kein doppelter Punkt.
- `test_a11_meldung_adresse`: `'ungueltig'` → M14 (Warnung, Text §8 mit `2 × 1`); `'leer'` und `'ok'` → `null`.
- `test_a12_projektname`:
  - `'  Nord  '` → `'Nord'`
  - `'a\nb\tc'` → `'a b c'`
  - 70 Zeichen → 60
  - `'😀'.repeat(61)` → 60 Emojis
  - `'<b>&'` unverändert
  - `''` → `''`
  - `'Nord‮abc'` → `'Nord abc'`
  - `'a⁦b⁩c'` → kein Zeichen aus U+2060–U+2069 mehr im Ergebnis
  - `'﻿Nord​'` → `'Nord'`
- `test_a3_kantennamen`:
  - `kantenName(2×1,'vorne-1')` = „Vorne 2“, `kantenNameLang` = „Vorne, Abschnitt 2 von 2“
  - `ansichtBeschreibung` 2×1 mit 4 Wänden ohne Dach = `'Heizhaus 2 × 1, 4 von 6 Wänden, ohne Dach'`
- `schema.test.js`:
  - `test_a3_reihenfolge`:
    - 2×1 → `vorne-0, links-0, hinten-0, hinten-1, rechts-0, vorne-1`
    - 2×2 → `vorne-0, links-1, links-0, hinten-0, hinten-1, rechts-0, rechts-1, vorne-1`
    - `naechsteKante` läuft am Ende um, Richtung −1 rückwärts
  - `test_a3_schema_44px`: für alle 16 Plattengrößen bei 358 px Breite ist jeder Abschnitt in Längsrichtung ≥ 44 px, Dicke = 44 px, alles innerhalb der Breite, keine Überlappung.

**Eskalation:** Ein Text aus §8 fehlt für einen Zustand → stoppen und melden.

---

## Bauplan P4b – Bildaufnahme, Maßketten, Seitenbuchstaben, Animationen (mittel: Rendern ohne preserveDrawingBuffer, Sprites, Zeitsteuerung)
**Dateien:**
- anlegen: `src/ansicht3d/bildaufnahme.js`, `beschriftung.js`, `animation.js`
- ändern: `ansicht.js` (nur `bildAufnehmen`, Animations-Aufrufe für Wand, Dach und Kamera, Einhängen der Beschriftung) und `szene.js` (nur der Zweig `beschriftung: true`)
- Tests: `tests/ansicht3d/bildaufnahme.test.js`, `beschriftung.test.js`, `animation.test.js`

**Nutzt:**
- aus P2: `plattenQuader`, `abschnittLinie`, `kantenAbschnitte`, `formatiereLaenge`
- aus P4a: Szene, Kamera, `zeige`
- aus `design/tokens.json`: `szene3d.masskettenAbstand_m`, `masslinie`, `seitenLabel`, `bewegung`; aus `export`: `bildBreite_px`, `bildHoehe_px`, `hintergrund`, `rand_px`, `schriftfeldAbstand_px`, `schriftfeldBreite_px`, `schriftfeldProjekt_px`, `schriftfeldMeta_px`, `schriftfeldZeile_px`, `schriftfeldFuss_px` (Schriftfeld-Rechteck für 7 Zeilen)
- DESIGN.md §4, §6, §7.

**Liefert:**
- `masskettenLage(konfig, abstand_m)`, `seitenLabelLage(konfig, abstand_m)`
- `fortschritt(vergangen_ms, dauer_ms, reduziert)`
- `schneidetSchriftfeld(ecken_px, rechteck)`
- funktionierendes `bildAufnehmen()`

Signaturen: ARCHITEKTUR.md §6.

**Entscheidungen:**
- Maßketten (vorne und links, Abstand `masskettenAbstand_m`) und Seitenbuchstaben V/R/H/L als Sprite mit `CanvasTexture` (`sizeAttenuation: false`, 12 px), Systemschrift. Text über `formatiereLaenge`.
- Animationen laut DESIGN.md: Wand wächst 200 ms, Dach senkt sich 300 ms, Kamerafahrt `bewegung.kamera_ms`. `prefers-reduced-motion` → `fortschritt` liefert 1 (springt). Während Animationen wird gerendert, danach nicht mehr (AE-10).
- **`bildAufnehmen` nach AE-6:**
  1. Markierung, Band, Geist, Vorschau und Fokus ausblenden.
  2. Hintergrund `export.hintergrund`, 1600 × 1000, Pixeldichte 1.
  3. Aktuelle Blickrichtung beibehalten, Abstand bzw. `setViewOffset` so lange anpassen, bis `schneidetSchriftfeld(projizierte Ecken des Hüllquaders, Rechteck 1040 | 568, 520 × 392)` false ist.
  4. Rendern und `toDataURL('image/png')` ohne `await` dazwischen.
  5. Alles zurücksetzen und neu rendern.

**Tests:**
- `test_a5_masskette`: 2×1 → genau zwei Ketten. Vorne Länge 12.116, Text `'12,116 m'`, z = 3.029 + 1.0. Links Länge 6.058, Text `'6,058 m'`, x = −6.058 − 1.0.
- `test_a13_seitenbuchstaben`: 2×1 → 4 Einträge V/R/H/L, je außerhalb der Platte vor der Mitte der jeweiligen Seite.
- `test_a13_animation`:
  - `fortschritt(0, 0, false)` = 1 (Dauer 0 → sofort fertig, keine Division durch 0)
  - `fortschritt(0, 200, false)` = 0
  - `fortschritt(200, 200, false)` = 1
  - `fortschritt(300, 200, false)` = 1
  - `fortschritt(0, 200, true)` = 1
  - Werte dazwischen steigen monoton
- `test_a7_schriftfeld_frei`:
  - Ecken innerhalb des Rechtecks → true
  - alle links von x 1040 oder oberhalb y 568 → false
  - eine Ecke bei (1100 | 600) → true

**Im Browser (Produktprüfer):**
- Exportbild nicht leer, weißer Hintergrund, ohne Markierungen, mit Maßketten, Modell nicht unter dem Schriftfeld.
- Auf dem Handy kein Absturz beim Export.

**Ergänzung Mauszeiger-Schild (Architekt, Commit 11f6fd4):**
- Liefert zusätzlich: `beiVorschau(rueckruf)` in `ansicht.js` (Signatur ARCHITEKTUR.md §6): Rückruf erhält `{ kantenId, art: 'setzen'|'entfernen', x_px, y_px }` oder `null`.
- `art` = `'entfernen'`, wenn `istWand(konfig, kantenId)`, sonst `'setzen'`. Kante über dieselbe Treffer-Kette wie beim Klick (`waehleStrahlTreffer`, `entscheideTreffer` mit Maus-Toleranz); mehrdeutig oder nichts → `null`.
- Nur bei `pointerType 'mouse'`, höchstens einmal je Bild (`requestAnimationFrame`). `null` bei `pointerleave`, OrbitControls-`start`, Touch-Eingabe und wenn nach `zeige()` unter dem Zeiger keine Kante mehr liegt. Kein Text in der Ansicht.
- Test `test_a3_vorschau_rein`: reine Hilfsfunktion in `treffer.js`, z. B. `vorschauArt(istWandGesetzt) → 'entfernen'|'setzen'`, sowie mehrdeutig → `null`. (`treffer.js` darf dafür ergänzt werden.)
- Im Browser (Produktprüfer): Schild folgt der Maus, wechselt nach Klick auf „Wand entfernen“, verschwindet beim Drehen und bei Touch.

**Eskalation:** Die Bildaufnahme gelingt ohne `preserveDrawingBuffer` nicht zuverlässig → stoppen und melden.

---

## Bauplan P5b – Oberfläche: DOM, CSS, Zustände, Adresszeile, Projekt-Feld, Dialog (mittel: viele Zustände und Barrierefreiheit; Regeln liegen in P2/P5a)
**Dateien:**
- `src/oberflaeche/app.js` (ersetzt Platzhalter)
- weitere DOM-Dateien im Modul (Vorschlag: `bedienleiste.js`, `schema-dom.js`, `schriftfeld.js`, `meldung.js`, `hilfe.js`, `adresszeile.js`, `tokens-css.js`), `stil.css`
- `index.html` nur `<head>`
- Test `tests/oberflaeche/app.test.js` (jsdom)
- `texte.js` und `schema.js` nicht ändern (P5a)

**Nutzt:**
- aus P2: alle Funktionen aus `konfiguration.js`, `berechneStueckliste`, `stuecklistenZeilen`, `schriftfeldKopf`, `formatiereLaenge`, `wandMassText`, `schreibeKonfiguration`, `liesKonfiguration`
- aus P3: `exportiere`, `exportDateiname`, `ladePdfModulVor`
- alle Funktionen aus P5a
- die übergebene Fabrik `erzeugeAnsicht` (**nicht importieren**)
- `design/tokens.json`
- DESIGN.md §3, §4, §5, §8, `design/vorgabe.md`, Skizzen
- **Kein `masse.js`, kein `konfig.waende`.**

**Liefert:** `starteApp(wurzel, erzeugeAnsicht) → { holeKonfiguration(): Konfiguration, holeProjektname(): string }`.

**Entscheidungen:**
- **Zustand (AE-2):** `konfig` und `projektname`.
- **Start:**
  - `liesKonfiguration(location.hash)`.
  - Bei `ungueltig`: Meldung M14 und die Adresse bereinigen mit `history.replaceState(null, '', '#' + schreibeKonfiguration(konfig))`.
  - Bei `leer`: keine Meldung.
  - `hashchange` wird wie ein Start gelesen.
- **Jede Änderung der Konfiguration:**
  1. nur über Logik-Funktionen
  2. Adresse per `history.replaceState` aktualisieren (nie `pushState`, nie `location.hash =`)
  3. alles neu anzeigen: `ansicht.zeige`, Schema, Schriftfeld (geänderte Zeilen kurz hervorgehoben), Hinweisleiste, Dach- und Alle-Wände-Knopf samt Hinweisen aus `statusAnzeige`, `aria-label` der Ansicht, `aria-live`-Ansagen
- Logik wirft → `meldungNachLogikFehler` (M13), der alte Zustand bleibt.
- **Projekt-Feld:**
  - `maxlength` = `projektMaxZeichen` (zählt UTF-16-Einheiten; die verbindliche Kürzung macht `normiereProjektname` nach Codepunkten – bei Emojis passen ins Feld weniger, das ist hingenommen).
  - Datenschutz (Sicherheitsprüfer): `spellcheck="false"`, `autocomplete="off"`, kein `name`-Attribut, `data-gramm="false"` – damit Rechtschreib-Dienste den Kundennamen nicht nach außen schicken.
  - `schriftfeld-projekt` mit `dir="auto"`, CSS `unicode-bidi: isolate`.
  - Eingabe → `normiereProjektname` → Schriftfeld-Kopf über `schriftfeldKopf(konfig, datum, projektname)`.
  - `schriftfeld-projekt` per `textContent`, voller Name als `title`. Am Bildschirm per CSS-Überlauf mit „…“.
  - Zähler ab 50 Zeichen. Enter löst nichts aus.
  - Der Projektname kommt nie in die Adresse, nie in Logs.
- **Knöpfe:**
  - „Alle Wände setzen“ → `setzeAlleWaende`.
  - Dach-Knopf: Z2 → `setzeDach(konfig, true)`, Z3 → `setzeDach(konfig, false)` (A9).
- **Ansicht:**
  - Z-Laden (M12) bis `ansicht.bereit`, so lange Export gesperrt. Danach `ladePdfModulVor()` aufrufen (ohne `await`).
  - `erzeugeAnsicht` wirft → Z-kein-WebGL (M8, Handy-/Desktop-Fassung nach Fensterbreite unter `umbruchHandy_px`).
  - `beiVerloren` → Ersatzfläche `verloren` (M9) mit `ansicht-neustart`: `entsorge`, neu `erzeugeAnsicht`, `zeige(konfig)`.
  - `beiMehrdeutig` → M11.
- **Export:**
  - Beide Knöpfe während des Laufs gesperrt, der betroffene mit Lauftext und `aria-busy`.
  - `datum = new Date()`.
  - `await exportiere(art, ansicht.bildAufnehmen(), schriftfeldKopf(konfig, datum, projektname), stuecklistenZeilen(berechneStueckliste(konfig)), exportDateiname(art, konfig.rasterX, konfig.rasterZ, datum))`.
  - Jeder Fehler (auch von `bildAufnehmen`) → `meldungNachExport` + `console.error`.
- Kopfleisten-Untertitel mit `wandMassText()`.
- Schema: Roving Tabindex, Pfeiltasten über `naechsteKante`, Enter/Leertaste schaltet. Hilfe-Dialog als Element mit `role="dialog"` und `aria-modal="true"`, **ohne** `showModal` (jsdom kennt es nicht); Esc über einen eigenen `keydown`-Handler, Fokus-Rückgabe an den auslösenden Knopf.
- **AE-13:** Tokens → CSS-Variablen nur über `document.documentElement.style.setProperty`. `stil.css` per `import`, nur `var(--…)`. DOM-Text nur `textContent`, kein `innerHTML` mit Daten.
- `data-test` exakt nach ARCHITEKTUR.md §5 (inklusive `data-art`/`data-nr`).

**Tests:**
- Aufbau: jsdom, `matchMedia`-Attrappe.
- Fake-Ansicht:
  - zeichnet `zeige` auf und merkt sich die Rückrufe
  - `bereit` ist erfüllt
  - `bildAufnehmen` liefert `{ dataUrl: 'data:image/png;base64,AAAA', breite_px: 1, hoehe_px: 1 }`
- `vi.mock` für `src/export/export.js` und `src/export/pdf.js`.
- Vor jedem Test `history.replaceState(null, '', '/')`.
- Testfälle:
  - `test_a1_stepper`: bei 1 `raster-x-minus` gesperrt, bei 4 `raster-x-plus`; Plus → `rasterX` +1, `zeile-plattenmass` aktualisiert.
  - `test_a3_schema_klick`: `kante-vorne-0` → `aria-pressed="true"`, `zeile-waende` „1 / 6“, letzte `zeige`-Konfiguration hat dort eine Wand (`istWand`).
  - `test_a3_klick_aus_3d`: Rückruf `('hinten-0')` → gleiche Wirkung.
  - `test_a10_alle_waende_knopf`: Klick → alle `kante-*` mit `aria-pressed="true"`, `alle-waende-knopf` `disabled`, `alle-waende-hinweis` „Alle Kanten haben eine Wand.“ sichtbar, `dach-knopf` aktiv.
  - `test_a4_a9_dach_knopf`:
    - gesperrt, `dach-hinweis` „Noch 6 Kanten ohne Wand.“
    - nach „Alle Wände setzen“ aktiv; Klick → `zeile-flachdach` „ja“, `zeile-innenraum` `176,28 m³`
    - erneuter Klick („Flachdach abnehmen“) → „nein“, 6 Wände bleiben
    - Wand im Schema entfernen bei Dach → Meldung `data-nr="M2"`
  - `test_a6_schriftfeld_live`: 7 Zeilen `zeile-<schluessel>` in der Reihenfolge aus ARCHITEKTUR.md §6.
  - `test_a11_adresse_schreiben`:
    - Schema-Klick `vorne-0` → `location.hash` = `'#v=1&r=2x1&w=vorne-0&d=0'`
    - `history.length` bleibt gleich
    - Projektname tippen ändert die Adresse nicht
  - `test_a11_adresse_lesen`:
    - Start mit `#v=1&r=3x2&w=hinten-0&d=0` → Stepper 3 und 2, `kante-hinten-0` gedrückt, keine Meldung
    - Start mit `#v=1&r=2x1&w=&d=1` → Startkonfiguration, Meldung `data-nr="M14"`, Adresse bereinigt auf `#v=1&r=2x1&w=&d=0`
    - Start ohne Hash → keine Meldung
  - `test_a12_projekt`:
    - `'Heizhaus <b>Nord</b> & Co'` tippen → `schriftfeld-projekt` `textContent` genau dieser Text, kein `<b>`-Element im DOM
    - leeres oder nur aus Leerzeichen bestehendes Feld → „Heizhaus – Konfiguration“
    - `projekt-eingabe` hat `maxlength` 60, `spellcheck="false"`, `autocomplete="off"`, `data-gramm="false"`, kein `name`
    - `schriftfeld-projekt` hat `dir="auto"`
    - Export-Aufruf erhält Kopf mit `projekt`
  - `test_a7_export_nur_einmal`:
    - zwei schnelle Klicks auf `png-knopf` → `exportiere` genau einmal, `pdf-knopf` gesperrt
    - abgelehnt mit `BILD_LEER` → `meldung` `data-nr="M7"`
    - `bildAufnehmen` wirft → `data-nr="M6"`
  - `test_a7_vorladen`: nach erfüllter `bereit` ist `ladePdfModulVor` genau einmal aufgerufen.
  - `test_ae9_ohne_webgl`: Fabrik wirft → `ersatzflaeche` `data-art="keinWebgl"` mit M8; Schema und „Alle Wände setzen“ wirken; Export gesperrt.
  - `test_ae9_webgl_verloren`: `beiVerloren` → `data-art="verloren"` M9; `ansicht-neustart` → Fabrik erneut aufgerufen, Konfiguration bleibt.
  - `test_a3_mehrdeutig`: `beiMehrdeutig` → `data-nr="M11"`, keine Wand geändert.
  - `test_ae4_warnung_verkleinern`: 2×1 voll + Dach, `raster-x-minus` → 1×1, Meldung `data-nr="M4b"` (2 Wände), 4 Wände, Flachdach „nein“.
  - `test_a3_logikfehler`: Fake-Ansicht ruft `beiKantenKlick('vorne-7')` → `data-nr="M13"`, Konfiguration unverändert.

**Ergänzung Mauszeiger-Schild und M11 (Architekt, Commit 11f6fd4):**
- Dateien: Ausnahme – `src/oberflaeche/texte.js` darf um **genau** die Funktion `schildText(konfig, kantenId, art)` ergänzt werden, plus deren Tests in `tests/oberflaeche/texte.test.js`. Nichts anderes in `texte.js` ändern.
- Nutzt: `ansicht.beiVorschau`, `schildText`, `meldungMehrdeutig` (in P5a gebaut).
- `ansicht.beiVorschau(v => …)`: `v` ≠ `null` → `zeiger-schild` per `textContent` = `schildText(konfig, v.kantenId, v.art)`, positioniert an `v.x_px`/`v.y_px` (Abstand und Lage laut DESIGN.md), `aria-hidden="true"`, `hidden = false`; `v` = `null` → `hidden = true`.
- `beiMehrdeutig` → `meldungMehrdeutig()` (nicht als Literal).
- Merge-Reihenfolge: P5b erst nach P4b mergen; kein `typeof`-Notbehelf.
- Tests: `test_a3_zeiger_schild` (Fake-Ansicht merkt sich den `beiVorschau`-Rückruf): `({ kantenId: 'vorne-1', art: 'setzen', x_px: 100, y_px: 50 })` → `zeiger-schild` sichtbar, Text `'Vorne 2 – Wand setzen'`, `aria-hidden="true"`; `art 'entfernen'` → `'Vorne 2 – Wand entfernen'`; `null` → `hidden`; kein HTML. `test_a3_schildtext`: `schildText(2×1, 'vorne-1', 'setzen')` = `'Vorne 2 – Wand setzen'`; `(2×1, 'links-0', 'entfernen')` = `'Links 1 – Wand entfernen'`.

**Ergänzung Schema-Breite (Reviewer P5a):** `schemaGeometrie` wirft einen `RangeError`, wenn die Breite unter 88 px + 44 px je Abschnitt liegt (bei 4 Abschnitten 264 px). P5b ruft sie deshalb mit einer Mindestbreite auf (`Math.max(gemessen, Mindestbreite)`, Mindestbreite aus Tokens bzw. für 4 Abschnitte berechnet), lässt das Schema bei schmaleren Geräten waagrecht scrollen und funktioniert in jsdom (gemessene Breite 0). Test `test_a3_schema_schmal`: Container mit Breite 0 → Schema mit allen Knöpfen, kein Fehler.

**Randfälle:** Tastatur-Durchlauf durch die ganze Bedienleiste, `prefers-reduced-motion`, Handy-Anordnung unter 900 px und niedrige Fenster (DESIGN.md §3.3), sehr langer Projektname (Bildschirm-Kürzung), Adresse während der Bedienung von Hand geändert (`hashchange`).
**Eskalation:** DESIGN.md braucht eine neue Logik-Funktion oder Ansicht-Methode → stoppen und melden.

---

## Bauplan P6 – Zusammenschluss und Browser-Prüfliste (mittel: alles muss echt zusammenspielen)
**Dateien:**
- anlegen: `tests/zusammenspiel/main.test.js`, `tests/zusammenspiel/ablauf.test.js`, `tests/zusammenspiel/export.test.js`, `docs/pruefliste-browser.md`
- ändern: `src/main.js` nur, falls das Zusammenspiel es erfordert
- Fehler in einem Modul nicht selbst reparieren, sondern melden (Eskalation)

**Nutzt:** echtes `src/main.js`, `starteApp`, `erzeugeAnsicht`, `baueSzenenInhalt`, die Logik und den Export (Schnittstellen ARCHITEKTUR.md §6).
**Liefert:** Nachweis des Zusammenspiels und eine Prüfliste für Produktprüfer und Simon.

**Tests:**
- `main.test.js` (jsdom, `matchMedia`-Attrappe, `<div id="app">`):
  - `import('../../src/main.js')`: Die echte 3D-Ansicht findet in jsdom kein WebGL.
  - Erwartet: `ersatzflaeche` `data-art="keinWebgl"`, Schema bedienbar, Export gesperrt, keine unbehandelte Ausnahme.
  - Belegt die Verdrahtung und AE-9.
- `ablauf.test.js` (jsdom):
  - echtes `starteApp` mit einer Fabrik, deren `zeige(konfig)` die echte `baueSzenenInhalt(konfig, { beschriftung: false })` aufruft und die Gruppe merkt
  - Ablauf:
    1. Start 2 × 1 → 6 `markierung`
    2. Schema-Klick `vorne-0` → Gruppe hat `wand` `vorne-0`, 5 `markierung`
    3. „Alle Wände setzen“ → 6 `wand`
    4. Dach → ein `dach`
    5. „Flachdach abnehmen“ → kein `dach`
    6. Länge + → 3 × 1, `zeile-plattenmass` `'18,174 × 6,058 m'`, Adresse `#v=1&r=3x1&w=…&d=0`
  - Danach Neustart mit dieser Adresse ergibt denselben Stand.
- `export.test.js` (Node):
  - Kopf und Zeilen aus der echten Logik: 2×1 voll + Dach, Projekt „Heizhaus Nahwärme Nord“.
  - Dann `exportiere('pdf', …, hilfen)` mit Test-Attrappen und echtem `zeichneSchriftfeld`.
  - Erwartet: Fake-ctx zeichnet Projektzeile, alle 7 Bezeichnungen und `'176,28'`; das PDF entsteht mit Titel `'Heizhaus Nahwärme Nord – 2 × 1'`; Dateiname `heizhaus_2x1_…pdf` ohne Projektname.

**Prüfliste** `docs/pruefliste-browser.md`, je Punkt mit erwartetem Ergebnis:
- `npm run build` + `npm run preview` (mit CSP-Kopfzeilen): Konsole ohne CSP-Verstöße.
- A1–A5 mit Maus und auf dem Handy (390 × 844), A5 mit Finger.
- A7: PNG nicht leer, PDF öffnet, Modell nicht unter dem Schriftfeld, Projektname „<script>alert(1)</script>“ erscheint als Text.
- Netzwerk-Tab: jsPDF-Teil wird nach dem Laden der Szene geholt; danach PDF auch ohne Netz.
- A9, A10.
- A11: Neuladen behält den Stand, Zurück-Taste springt nicht durch Klicks, manipulierte Adresse → M14.
- A12: langer Name mit „…“.
- A13: Animationen, Hilfe-Dialog, Tastatur im Grundriss, reduzierte Bewegung.
- Ohne WebGL (Browser-Einstellung): Ersatzfläche.
- Screenshots 1280 × 800 und 390 × 844 für Z0–Z3, Z-Viel, Z-kein-WebGL.
- Nach dem Hochladen (erst nach Simons Ja): `curl -sI https://<ziel>/` zeigt CSP, nosniff, Referrer-Policy und HSTS; `http://` leitet auf `https://` um; Ordnerauflistung aus; Browser-Konsole auf der echten Adresse ohne CSP-Verstöße.

**Eskalation:** Ein Zusammenspiel-Test scheitert an einem Modul (nicht an `main.js`) → stoppen, Befund mit Modul und Schnittstelle melden; den Fix macht das zuständige Paket.

---

## Prüf-Schwerpunkt
1. **Verkleinern mit Wänden und Dach** → richtige Wände weg, Dach weg, M3/M4a/M4b mit Anzahl, Stückliste stimmt. P2 `test_ae4_rasterwechsel`, P5a `test_ae4_meldung_raster`, P5b `test_ae4_warnung_verkleinern`.
2. **Manipulierte oder alte Adresszeile** (zu lang, Sonderzeichen, doppelte Ids, Dach ohne Wände, fremde Schlüssel) → Startkonfiguration, M14, bereinigte Adresse, nie ein Fehler; Projektname nie in der Adresse. P2 `test_a11_adresse_manipuliert`, P5b `test_a11_adresse_lesen`.
3. **Projektname mit Sonderzeichen oder Überlänge** → erscheint als reiner Text am Bildschirm, im PNG und im PDF, gekürzt mit „…“, Titel ungekürzt. P3 `test_a12_kuerzen`, `test_a7_schriftfeld_vollstaendig`, P5b `test_a12_projekt`.
4. **Drehen/Wischen endet über einer Kante, Tipp aufs Dach, Tipp durch einen Geister-Körper auf ein Band, Tipp an einer Ecke von weit weg** → nichts gesetzt bzw. die richtige Kante bzw. M11. P4a `treffer.test.js`, P5b `test_a3_mehrdeutig`, P6-Prüfliste.
5. **Export direkt nach Änderung, am Handy, doppelt geklickt, ohne Netz** → Bild nicht leer (sonst M7), aktueller Stand, genau ein Download, PDF dank Vorladen auch offline. P3 `test_a7_exportiere_*`, `test_a7_vorladen`, P4b, P5b `test_a7_export_nur_einmal`, P6-Prüfliste.
