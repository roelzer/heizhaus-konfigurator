# Status – Heizhaus-Konfigurator

**Phase:** Auftrag 2 fertig (Schnellbau S1–S6), 956 Tests grün, `main` = `dev-team/konfigurator` = ae9018f (Simon, 2026-12-07: „alles nach main“) · Nächster Schritt: öffentliches GitHub-Repo `roelzer/heizhaus-konfigurator` anlegen, Stand als EIN Commit mit noreply-Adresse hochladen (Simon: „Ein Commit, ohne Mail“, öffentlich). gh per `winget --scope user` installiert, wartet auf Simons Geräte-Anmeldung.

## Auftrag 3 (läuft, 2026-12-07)
Innenwände, Rolltore, Rauchrohre/Kamin, alle Heizomat-Komponenten; HSK raus. Plan: docs/plan-auftrag3.md. Schritt: Recherche läuft (rechercheur), danach Gegenprüfung und Simons Bestätigung der Fachregeln. GitHub: github.com/roelzer/heizhaus-konfigurator (ein Commit, noreply-Adresse; Updates genauso).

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
