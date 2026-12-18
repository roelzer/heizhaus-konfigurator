# Sicherheitsprüfung: Heizhaus aus PDF-Plan (2026-12-17)

Prüfer: `sicherheitspruefer` (Dev-Team). Der Prüfer durfte wegen der Schreibsperre seiner Rolle keine Datei anlegen; der Projektleiter hat seinen Bericht hier unverändert im Inhalt übertragen.

**Urteil: 🟡** – kein Datenabfluss, kein XSS, keine Geheimnisse. Ein Befund (Rechenzeit-Bombe) vor main beheben.

Art der Prüfung: Code gelesen, eine Messung ausgeführt. Kein Penetrationstest.

## S-001 (mittel): Rechenzeit-Bombe
- Stelle: `src/kern/heizhausErkennung.ts` – `wandPaare` (Text-Suche je Linienpaar über alle Texte), `waendeAuswaehlen` und `findeOeffnungen` (verschachtelte Schleifen über alle Wandstücke). Begrenzt war nur die Punktzahl (`planVektor.ts`, 3 Mio.).
- Angriffsweg: präparierte PDF mit vielen kurzen Linien und Textstücken hochladen, „Heizhaus erkennen“ klicken.
- Messung: 4.000 Linien 0,9 s; 20.000 Linien nach über 120 s nicht fertig. Der Browser-Tab friert ein (nur der eigene Tab).
- Abhilfe: Obergrenzen für Linien, Texte und Wandstücke mit Abbruch und Meldung.
- Abnahmetest: dieselbe künstliche Eingabe endet in unter 5 s mit Meldung.

## Ohne Befund
- **XSS:** kein `innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`. PDF-Texte nur als React-Text angezeigt.
- **Datenabfluss:** kein `fetch`/XHR/WebSocket in den Heizhaus-Dateien. Texterkennung lädt Worker, Kern und Sprachdaten von der eigenen Adresse `./ocr/` aus fester Dateiliste. Nicht geprüft: Netzverhalten von tesseract.js zur Laufzeit.
- **Gespeicherte Daten:** `liesHeizhaus` prüft Typen, Zahlenbereiche, Listen- und Textlängen, Aufzählungen.
- **PDF-Grenzen:** höchstens 6 Seiten, XFA aus, OCR-Bild höchstens 16 Mio. Pixel, Seitennummer geprüft.
- **Geheimnisse:** Mustersuche im Diff ohne Treffer, keine Plan- oder Bilddateien im Diff.
- **Info:** Punktgrenze wird erst nach jedem Pfad geprüft; die pdf.js-Operatorliste wird vorher ganz aufgebaut (nur durch die Dateigröße 100 MB begrenzt). OCR großer Seiten kann den Tab lange beschäftigen (nur Selbstschaden).

## Nicht geprüft
- gitleaks, semgrep, osv-scanner nicht installiert.
- Kein Browser-Lauf mit echter Bomben-PDF.
- Serverseitiger Speicherpfad `/projekte/{id}/plaene`.

## Behebung (Projektleiter, 2026-12-17)
- S-001: Text-Suche in `wandPaare` über ein Gitter mit frühem Abbruch statt über alle Texte; Obergrenzen `ERKENNUNG.max_texte` (30.000), `max_linien` (400.000), `max_wandkandidaten` (6.000), `max_waende` (400) mit Meldung „Plan zu dicht für die Erkennung …“.
- Messung danach: 40.000 + 40.000 Linien mit 20.000 Texten in 1,3 s beendet. Echte Pläne unverändert erkannt (Grundriss 0,4 s, Werkstattplan 0,7 s).
- Tests: `tests/heizhaus-plan.test.ts`, Abschnitt „Schutz vor Rechenzeit-Bomben“ (unter 5 s mit Meldung; Abbruch bei zu vielen Texten).
