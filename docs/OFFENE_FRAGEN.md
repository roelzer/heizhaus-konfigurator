# Offene Fragen

Fragen, die beim eigenständigen Bauen aufgekommen sind. Der Projektleiter hat nicht geraten, sondern hier notiert und mit unabhängigen Paketen weitergemacht.

| Nr. | Frage | Betrifft | Meine Empfehlung | Blockiert | Antwort von Simon |
|---|---|---|---|---|---|
| Q1 | Soll ein Linter mit Komplexitätsgrenze (ESLint mit `complexity` ≤ 10, `max-lines`, `eslint-plugin-security`) als neue Entwicklungs-Abhängigkeit dazukommen? Bisher bremst nur der Längentest R13 (AE-49) das Wachstum; Funktionskomplexität prüft niemand. | alle Pakete, AE-49 | Ja, als eigenes kleines Paket nach Auftrag 3 (über die Abhängigkeits-Schranke, Version ≥ 7 Tage alt; bestehende Überschreitungen in eine Ausnahmeliste, die nur schrumpft). | nein | |

## Vor dem Hochladen auf den Webspace (blockiert den Bau nicht)
- 2026-12-02 | Soll die Seite öffentlich für alle sein, oder mit Passwort beim Hoster (Basic-Auth) und von Suchmaschinen ausgeschlossen (noindex)? | Sicherheitsprüfer B3
- 2026-12-02 | Welcher Webspace/Hoster (EU-Sitz, Vertrag zur Auftragsverarbeitung, kurze Speicherung der Zugriffsprotokolle)? Links auf Firmen-Impressum und Datenschutzerklärung – welche Adressen? Datenschutz-Verantwortlichen vorher fragen? | Sicherheitsprüfer B3
