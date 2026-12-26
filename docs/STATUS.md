# Status – Heizhaus-Konfigurator

**Phase:** Auftrag 3 fertig gebaut (Schnellbau, Pakete A3-T1, A3-T2, A3-T3 gemergt), 1184 Tests grün, Merge-Schranke grün (Stand 95565df). Browser-Stichprobe ok (Rauchrohr, Kamin „0,40 m über First“, Bauhinweise, Abschnitt 5, kein Querscrollen). Auf GitHub exportiert (964786b, noreply, Simon 2026-12-07 „Jetzt hochladen“), Cloudflare-Build gestartet.
**Nachbesserung 2026-12-08:** W1 Tastaturfokus behoben und gemergt (30cf5d7, Review 🟢). Innenwände bündig/„Bis zur Wand“/„90° drehen“ (A3-W) in Fix-Runde nach Review; danach GitHub-Export.
**Restpunkte 2026-12-08 (A3-R, gemergt 5d8b143, Review 🟡 ohne wichtige Befunde):** parallele Innenwände überlappen nicht mehr (AE-51, alte Links mit Doppelwand ungültig), Kamin-Abstandstext + Ansage, Abstandsfeld zeigt gerundeten Wert, Kamin-Steuerkreuz als Kreuz. 1262 Tests grün.

**Echtes Flachdach + PV (2026-12-21, Zweig claude/project-thread-liolwp):** Dach mit Gefälle zur Traufe, Attikagully, Fallrohr außen, Bahnnähte; PV Ost-West/Süd mit Stückliste. Offen für den Architekten: ARCHITEKTUR §6.2 Teilnamen (gefaellepfeil/kehllinie entfallen; bahnnaht, gully, rinnenkessel, fallrohr, pvModul, pvGestell neu), neue Dateien logik/pv.js, logik/pv-daten.js, ansicht3d/pv-modell.js, oberflaeche/pv-dom.js.

**Handy-Anzeige (2026-12-26, Zweig claude/festive-archimedes-2jwfih):** Verteiler am Handy bedienbar: Kopf zweizeilig, Bauteile und Eigenschaften als eigene Reiter (Umschaltung in verteiler/src/oberflaeche/bildschirm.ts). Heizhaus im Querformat: Kopf läuft nicht mehr über den Rand. Geprüft im Browser bei 320 bis 1440 px, nicht auf einem echten Gerät.

**Handy wie PC (2026-12-26, Zweig claude/verteiler-mobil, baut auf der Verteiler-Auslegung auf):** 2D-Zeichnung mit Fingern, Mausrad und Knöpfen vergrößern; Bedienfeld im Kundenplan räumt beim Messen und Platzieren die Fläche frei; Rückfragen als eigenes Fenster; Dateiauswahl am Handy ohne Endungsfilter; größere Tippflächen. Nicht auf einem echten Gerät geprüft.

**Als Nächstes (eigenes Thema):** weitere Bauteile in mehreren Größen: Rückschlagventil, Mischer, Pufferspeicher, Absperrschieber, Druckaufnehmer, Temperaturfühler, Wärmemengenzähler; vorher Fachrecherche.

**Verteiler-Auslegung (2026-12-26, Zweig claude/verteiler-hydraulik, baut auf der Handy-Anzeige auf):** Mischventil, Druckverlust mit Pumpenvergleich, hydraulische Weiche; Sammler jetzt 1,0 statt 0,5 m/s. Annahmen AN10 im Pflichtenheft des Verteilers sind fachlich noch zu bestätigen.

**App:** https://heizhaus-konfigurator.simon-roelz.workers.dev (Cloudflare Access, 3 freigegebene Adressen; jeder Push auf GitHub-main geht automatisch online)

## Auftrag 3 – zurückgestellt
- Review T3 klein: M23-App-Test, stiller Doppelklick beim Wandziehen.
- Review A3-R klein: Formatierzeile doppelt (ausbau-dom.js:220/275), ARCHITEKTUR §6.3 Z. 324 an AE-51 angleichen (Architekt); Frage: soll „1.000“ im Meterfeld 1 m bedeuten oder abgelehnt werden?; Wandlängen-Feld evtl. gleiches Neuabgleich-Problem.
- Review T1 klein: setzeRauchrohr ohne Änderung neues Objekt, liegtIn dreifach, Rauchrohr-Grenzen nicht in masse.js.
- Typ-Zusatz „RHK-AK …“ in der Vorschau entfällt vorerst; Token vorWand_m fehlt; Linter-Frage (OFFENE_FRAGEN Q1).
- fehlerprobe.py unter Windows unbrauchbar (Plugin-Pflege).

## Auftrag 2 – offen (klein)
- Rückgängig nach ×-Löschen wählt das wiederhergestellte Gerät aus statt der vorherigen Auswahl.
- start.bat: halb gefüllter node_modules nach abgebrochener Erstinstallation wird übersprungen (Abhilfe: Ordner löschen).
- fehlerprobe.py findet unter Windows `vitest` nicht und meldet trotzdem „ERKANNT“ (Plugin-Pflege).

## Auftrag 1 (alt)
**Phase damals:** 9 – Bericht an Simon (Stopp 3), Meilenstein-Schranke grün (630 Tests, Stand 01ecfda) · **Arbeitsbranch:** `dev-team/konfigurator` · **Meilenstein-Basis:** `3bc30eb`

## Ergebnis
- Alle Pakete P1–P6 und die Befundrunde gemergt; 609 Tests grün (196 verdeckte Abnahmetests, 15 Architekturtests).
- Produktprüfer: A1–A12 erfüllt, A13 teilweise (3 Darstellungsfehler: Draufsicht-Einpassung, Plattenmaß ragt im niedrigen/quer Layout aus dem Schriftfeld, Maßzahl/Seitenbuchstabe überdecken sich).
- Sicherheitsprüfer 🟢, Reviewer gesamt nach Befundrunde 🟢, Designer-Treue nach Befundrunde nicht erneut geprüft (Produktprüfer hat Aussehen geprüft).

## Offen / zurückgestellt
- 3 Darstellungsfehler behoben (Runde 3); Rest: Schild-Innenabstand oben/unten ~1 px, Haus bei 4×4 in der Startansicht eher klein.
- Zoomfaktoren 0,5/4,0, Hell-Puls am Dach-Knopf, Umbruch „von“ (T12) – zurückgestellt.
- ansicht.js (~770 Zeilen) und app.js (~520 Zeilen) aufteilen – zurückgestellt.
- Hosting: Hoster, öffentlich/Passwort, Impressum/Datenschutz (docs/OFFENE_FRAGEN.md); Hochladen nur nach Simons Ja.
- Merge nach main nur nach Simons Freigabe.

## Hinweise ans Plugin
- fehlerprobe.py kopiert ohne node_modules und meldet fälschlich „ERKANNT“.
- Abhängigkeits-Schranke wertet .npmrc-Freigaben nicht aus.
- Schranke: Muster `test\s*=` trifft `[data-test="…"]`.
- Python-Skripte brauchen unter Windows `-X utf8`.
- Write-Werkzeug wandelt `\uXXXX` in echte Zeichen um.
- Tester-Wegwerf-Worktrees im Scratchpad (tmp-vitest-probe 1–3) und alter Branch worktree-agent-a02596719b9837d9f noch vorhanden.
