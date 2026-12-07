# Risiko-Log

Jedes Risiko, das der Kritiker oder Reviewer meldet, wird hier mit Simons Entscheidung festgehalten.

| Datum | Risiko | Wahrscheinlichkeit | Schaden | Entscheidung (beheben / akzeptiert / später) | Begründung |
|---|---|---|---|---|---|
| 2026-12-02 | Falsche Wand durch unsichtbare Geister-Klickflächen (Kritiker K4) | mittel | mittel | beheben | Rangfolge aller Strahltreffer (AE-11), Test in P4 |
| 2026-12-02 | Leeres Exportbild unbemerkt (Kritiker K5) | mittel | mittel | beheben | exportiere injizierbar und getestet |
| 2026-12-02 | Kompromittierte Neu-Version eines npm-Pakets (Sicherheit S1) | gering | hoch | beheben | Lockfile mit --before (≥ 7 Tage), exakte Versionen |
| 2026-12-02 | Installationsskripte von jsPDF-Zusatzpaketen (Sicherheit S2) | gering | mittel | beheben | Setup `npm ci --ignore-scripts` (Freigabe setup-ignore-scripts); keine Projekt-.npmrc (Architekturtest R8); nie `npm install` ohne `--ignore-scripts` |
| 2026-12-02 | Ungenutzte jsPDF-Zusatzdateien (html2canvas, dompurify, canvg) liegen in dist/ | gering | gering | akzeptiert (Projektleiter) | werden nie geladen; CSP blockiert Netzaufrufe |
| 2026-12-02 | Projektordner statt dist/ hochgeladen, Dev-Server mit --host (Sicherheit S4) | gering | mittel | beheben | Betriebsregeln ARCHITEKTUR §8, harter Stopp vor Veröffentlichen |
| 2026-12-02 | Freitext Projektname und gemerkte Daten in der Adresszeile sind neue Eingaben (Injektion, manipulierte Links) | gering | mittel | beheben | Sicherheitsprüfer prüft die Ergänzung; textContent, Längenbegrenzung, strenge Prüfung beim Einlesen |
| 2026-12-02 | Hosting auf öffentlichem Webspace | – | – | Simon: Webspace (Stopp 2) | Hochladen nur nach ausdrücklichem Ja; nur dist/, CSP-Kopfzeilen |
