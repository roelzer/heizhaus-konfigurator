# Prüfung Projektdatei und Projektangaben (Commit 5bc0df5), Modus leicht

Urteil: 🟡 freigegeben mit kleinen Punkten

Geprüft: Diff origin/main..5bc0df5, Tests (16 Dateien, 128 grün), eigene Proben mit Hostil-Eingaben. Keine Dateien geändert.

## Befunde (Klein, keiner blockiert)
1. Mehrfaches Öffnen derselben Datei legt jedes Mal eine neue Kopie an (src/oberflaeche/projekt-speicher.js, Zweig `if (vorhanden) { id = ...-d<zeit> }`).
   Probe: dieselbe Datei 3x mit anderem Bestand geöffnet -> Projekte `a1`, `a1-d2`, `a1-d3`. Kein Datenverlust, aber Müll im Verteiler-Projektspeicher. Fix: vor dem Kopieren auch vorhandene "-d…"-Kopien mit gleichem Inhalt suchen.
2. Verteiler-Teil wird nur auf "ist ein Objekt" geprüft (src/logik/projekt.js verteilerAusRoh). Probe: `verteiler:{verteiler:{}}` wird angenommen, Meldung sagt "Der Verteiler liegt bereit", obwohl liesVerteiler (verteiler/src/kern/speicher.ts:22, verlangt version 1) ihn als unlesbar ablegt. Der Verteiler hebt solche Einträge unverändert auf (kein Verlust), der Planer sieht aber nichts. Fix: Meldung ehrlicher oder Mindestprüfung `verteiler.version === 1`.
3. Bei ungültigem Heizhaus-Teil (Probe: `heizhaus:'quatsch'`) wird Startkonfiguration mit Status "ungueltig" geladen, Projektkopf und Verteiler werden trotzdem übernommen und der Text lautet "Projekt geöffnet." (src/oberflaeche/projekt-dom.js, change-Handler). Die Heizhaus-Meldung kommt über uebernimmAdresse; Hinweistext ist dann irreführend.
4. Dateiname: NFKD-Zerlegung macht aus "Müller" -> "Mu-ller" (src/logik/projekt.js projektDateiname). Nur Schönheit.

## Geprüft ohne Befund
- Kaputte/leere/zu große/fremde Dateien: klare Fehlermeldungen; Steuer- und Richtungszeichen werden zu Leerzeichen (Probe), Texte gekürzt, ungültiges Datum (30.02.) verworfen.
- Verteiler-Speicherformat: Schlüssel `verteiler-konfigurator:projekte:v1` und `…:letztes-projekt` stimmen mit verteiler/src/daten/ablage.ts und kopplung.ts überein; Kopfzeilen-Felder passen zu kopfAus; unlesbare Fremdeinträge bleiben erhalten; Id-Regex wie im Verteiler; `Object.hasOwn` schützt vor Proto-Ids. Vorhandenes Projekt wird nie überschrieben.
- Speicher voll/gesperrt: setItem-Fehler führt zu `ok:false` mit Meldung, nichts Halbes geschrieben.
- Schriftfeld: Höhe (layout.js) und Zeichnen (schriftfeld.js) nutzen dieselben Token und dieselbe Zeilenzahl; Text wird mit kuerzeAufBreite gekürzt. Nur gelesen, kein Bildschirmfoto geprüft.
- Datum: gespeichert_am in UTC, Dateiname lokales Datum; Kopfdatum ist reines Datumsfeld ohne Zeitzone. Unkritisch.
- Testqualität: Tests prüfen echtes Verhalten (Speicher, DOM, Zeilen). Fehlerprobe nicht durchgeführt.
- Schranke pruefe-tests.sh nicht ausgeführt (Modus leicht); Tests mit vitest direkt: 128 grün.
