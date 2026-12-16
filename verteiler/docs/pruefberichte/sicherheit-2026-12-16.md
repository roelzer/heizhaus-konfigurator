# Sicherheitsprüfung Verteiler-Konfigurator – 16.12.2026

Prüfer: sicherheitspruefer (unabhängig). Urteil: 🟡 – keine kritische oder schwere Lücke; Code gelesen und einfache Angriffe gegen eine lokale Testinstanz. Kein Penetrationstest durch Fachleute. Fundliste: `docs/sicherheit/funde.json`.

| Fund | Schwere | Inhalt | Stand |
|---|---|---|---|
| S-001 | mittel | Über 256 Ebenen verschachteltes JSON (Maße, Verteiler, Kalibrierung) wurde gespeichert und legte danach Listen lahm (500) | behoben: Tiefe höchstens 32, sonst 422; Test `test_zu_tief_verschachteltes_json_wird_abgelehnt_und_nichts_gespeichert` |
| S-002 | mittel | Alte Entwicklungs-Datenbank mit früherem, öffentlich bekanntem Demo-Passwort startete in Produktion | behoben: Produktion startet nicht, solange Demo-Konten `@verteiler.local` existieren; Test `test_produktion_verweigert_demo_konten_auch_nach_passwortwechsel` |
| S-003 | mittel | Kein beschriebener sicherer Weg ins Firmennetz (HTTPS, Sicherung) | behoben in der Doku: `server/README.md` Abschnitt „Betrieb im Firmennetz“; Einrichtung selbst offen (Hosting-Entscheidung V32) |
| S-004 | mittel | Python-Pakete nur mit Mindestversion | teilweise: feste Versionen in `requirements*.txt`; Prüfsummen (Hashes) noch offen |
| S-005 | niedrig | Anmeldebremse kann ein bekanntes Konto 15 Minuten aussperren | bewusst so gelassen, in der Doku als Grenze beschrieben |
| Beobachtung | – | Stücklisten-CSV setzte Felder mit Wagenrücklauf nicht in Anführungszeichen | behoben mit Test |

Ohne Befund geprüft: Rechte je Rolle, 401 ohne Anmeldung, CSRF, Sitzungsende nach Abmelden/Sperren, Uploads (fremde Projekt-ID, Pfad-Tricks, SVG, nosniff), Größengrenzen, Pfade beim Ausliefern, DWG-Konverter ohne Shell, kein innerHTML, CSV-Formelschutz Bibliothek, CSP, Cookie-Flags, npm audit 0.

Nicht geprüft (Werkzeug fehlte): gitleaks, semgrep, osv-scanner/pip-audit (Python-Pakete nicht auf bekannte Lücken geprüft), ZAP, nuclei, echter ODA-Konverter, XSS im laufenden Browser.
