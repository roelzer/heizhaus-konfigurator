# Status – Heizhaus-Konfigurator

**Phase:** Auftrag 3 fertig gebaut (Schnellbau, Pakete A3-T1, A3-T2, A3-T3 gemergt), 1184 Tests grün, Merge-Schranke grün (Stand 95565df). Browser-Stichprobe ok (Rauchrohr, Kamin „0,40 m über First“, Bauhinweise, Abschnitt 5, kein Querscrollen). Auf GitHub exportiert (964786b, noreply, Simon 2026-12-07 „Jetzt hochladen“), Cloudflare-Build gestartet.
n**Nachbesserung 2026-12-08:** W1 Tastaturfokus behoben und gemergt (30cf5d7, Review 🟢). Innenwände bündig/„Bis zur Wand“/„90° drehen“ (A3-W) in Fix-Runde nach Review; danach GitHub-Export.

**App:** https://heizhaus-konfigurator.simon-roelz.workers.dev (Cloudflare Access, 3 freigegebene Adressen; jeder Push auf GitHub-main geht automatisch online)

## Auftrag 3 – zurückgestellt
- W1 (Review, wichtig): Tastaturfokus geht beim Rauchrohr (+/−/Kamin/Automatisch) und nach dem letzten × verloren; Maus geht.
- Review T3 klein: Kamin-Abstandstext fehlt, Abstandsfeld zeigt Eingabe statt gerundeten Wert, M23-App-Test, stiller Doppelklick beim Wandziehen.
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
