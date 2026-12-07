# Plan Auftrag 3: Innenwände, Rolltore, Rauchrohre/Kamin, Heizomat-Komponenten

**Stand:** 2026-12-07 · **Stufe:** Schnellbau (Simon) · **Status:** Entwurf, Recherche läuft

## 1. Ziel (Simon, 2026-12-07)
„Im Haus Wände ziehen, Rolltore installieren, Kamine ziehen. Alle Komponenten von Heizomat mit Maßen rein. HSK raus, RHK-AK einfach ‚Heizkessel‘ nennen. Kamine gleich mit Anfang am Kaminausgang der Heizkessel, auf der Höhe zum Zyklon führen, vom Zyklon nach oben aus dem Dach raus.“ Vorlage: Heizomat-Aufstellplan (2 Kessel mit Multizyklon, Rauchrohren, Kamin, Schubboden) und ein Bauplan mit Toren und Puffer (beide nur lokal, nicht ins öffentliche Repo).

## 2. Entscheidungen (Simon, 2026-12-07)
- Haus bleibt **Container-Raster** (kein frei bemaßtes Haus).
- Rauchrohr **automatisch + anpassbar**: beim Kessel automatisch zum zugeordneten Multizyklon (unter 150 kW ohne Zyklon direkt), dann senkrecht durchs Dach; Höhe und Knickpunkte verschiebbar.
- Katalog: **alle** Bauteilgruppen – Rauchrohr/Kamin, Schubboden/Stoker/Zellenradschleuse/Befülltrog, Puffer/Verteiler/Druckhaltung, Öffnungen (Zu-/Abluft, Türen, Rolltor/Falttor).
- **Schnellbau** wie Auftrag 2: Recherche mit Gegenprüfung, wenige Pakete mit Review, keine verdeckten Abnahmetests.
- HSK-RA entfällt; RHK-AK heißen in der Oberfläche „Heizkessel {kW} kW“.

## 3. Anforderungen (Entwurf, A24–A30)
- A24 Innenwände: im Haus Wände im 10-cm-Raster ziehen (Start-/Endpunkt), Dicke wie Containerwand, Höhe = Raumhöhe; verschieben, löschen; Kollision mit Geräten verhindern.
- A25 Rolltore/Tore/Türen/Öffnungen: in Außen- oder Innenwand setzen (Breite/Höhe aus Katalog, passt in Wandmodul 6,058 × 2,591 m), verschiebbar entlang der Wand.
- A26 Rauchrohr: automatisch ab Abgasstutzen des Kessels (Höhe aus Katalog) zum Zyklon-Eintritt bzw. Kamin, Steigung, Bögen; Höhe/Knickpunkt verschiebbar; Kollisionen gemeldet.
- A27 Kamin: senkrecht vom Zyklon-Austritt durchs Dach, Mindesthöhe über Dach nach Fachregel; Dachdurchführung im 3D sichtbar.
- A28 Katalog-Erweiterung: alle Bauteile mit Maßen und Quellen, geschätzte Werte gekennzeichnet; HSK-RA entfernt, alte Adressen mit RA lesbar mit Hinweis.
- A29 Stückliste/Export: neue Bauteile (Innenwände lfm, Tore, Rauchrohr lfm + Bögen, Kamin m, Komponenten).
- A30 Adresszeile v=3 (rückwärts lesbar v=1/v=2).

## 4. Ablauf
Recherche + Gegenprüfung → Simon bestätigt Fachregeln F9 ff. → Architekt (Datenmodell, v=3, Pakete) + Designer (Bedienung Wände/Tore/Rohre) → Entwickler-Pakete mit Review → Browser-Prüfung → main → GitHub (ein Commit, noreply).

## 5. Harte Stopps
Hochladen nur nach Simons Ja (GitHub: „ein Commit, ohne Mail“ gilt für dieses Repo). Fremde Pläne nie ins Repo.
