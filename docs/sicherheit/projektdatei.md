# Sicherheitsprüfung Projektdatei (21.12.2026)

Prüfer: `sicherheitspruefer`, Stand 5bc0df5. Urteil: 🟡 (ein niedriger Fund, behoben). Bericht vom Projektleiter aus der Rückmeldung des Prüfers übernommen, weil dessen Schreibsperre die Datei abgelehnt hat.

## Funde
- **S-001 niedrig (WSTG-BUSL-09):** Projektdatei mit Verteiler-Teil in fremdem Format und ~4,9 MB Füllstoff landete im Browser-Speicher; der Verteiler-Konfigurator legt solche Einträge als „unlesbar“ beiseite (nicht sichtbar, nicht löschbar) und der Speicher war fast voll. **Behoben** in d615bb1 (Verteiler muss `version: 1` haben wie bei `liesVerteiler`) und im Folge-Commit (Verteiler höchstens 1 MB). Test: `tests/logik/projekt.test.js` „Verteiler mit Füllstoff“.
- **S-002 info:** Verteiler wird roh statt in geprüfter Form abgelegt. Offen als Härtung: Der Verteiler-Konfigurator prüft beim Lesen ohnehin mit `liesVerteiler`; der Heizhaus-Teil kann den TypeScript-Leser nicht einbinden, ohne beide Apps zu verflechten.

## Ohne Fund
XSS (nur textContent/value, Schriftfeld nur fillText, Verteiler React ohne dangerouslySetInnerHTML), PDF-Titel-Einschleusung, Prototype-Pollution über Ids/Schlüssel, Überschreiben fremder Projekte, große und tief verschachtelte Dateien.

## Nicht geprüft
gitleaks, osv-scanner, semgrep (nicht installiert); kein echter Browser.
