# Review Verteiler-3D (Modus leicht)

Urteil: 🟡 keine Befunde Kritisch/Wichtig; 4 kleine Punkte.

Geprüft: Tests 208/208 grün (`cd verteiler && npx vitest run`). Kein bestehender Test geändert (nur tests/darstellung-3d.test.ts neu, +100). Auswahl nach Zusammenfassen: zusammenfassen.ts:30-41 (Binärsuche, start in Dreiecken, nicht indiziert -> faceIndex passt), Test mit Vorher/Nachher-Zuordnung ist keine Spiegelprüfung. Linien/transparente Dämmung werden in ansicht.ts (oben-Handler) per isMesh und !transparent übergangen. Herstellermodelle (geteilt) bleiben unverändert und liefern userData.bauteil. Speicher: leere() gibt Geometrien und Kanten-Material frei; Originalnetze wurden nie gerendert (kein GPU-Leck). Farbschema: Cache-Schlüssel kollidieren nicht (Farben je Schema verschieden). Bild-Export: zeige(null)/zeige(auswahl) im finally ok. siebSchraeg: nachgestellt für beide Vorlagen, Stutzen neigt 45° zur Strömung, Fußpunkt bleibt 88,9 mm von der Rohrachse. Schraubenbild: Schwellen 0,12/0,17/0,25/0,30/0,34/0,42 gegen Tabelle für DN 25-250 geprüft, alle Zeilen stimmen.

Kleine Punkte
1. skalen.ts:14-59 / ansicht.ts entsorge: Zifferblatt-Texturen (Modulcache) werden nie mit dispose() freigegeben; nur 2 Stück, keine Anhäufung (Sicherheit 85, Klein).
2. details.ts:36-40 / Test Zeile 11-18: Test prüft nur DN 50/80/200; Schwellen für DN 65-150, 250 sind ungeschützt (nur gelesen; Fehlerprobe war wegen Pfad/Modulfehler UNGÜLTIG).
3. Kein Test für siebSchraeg und für leere()/Speicherfreigabe.
4. Raycaster prüft Kantenlinien mit Standard-Schwelle 1 m (ansicht.ts oben-Handler) – unnötige Rechenarbeit je Klick; Ergebnis richtig.

Hinweis: DESIGN-3D.md Z.56 (nur Netze >30 mm werfen Schatten) ist nicht umgesetzt (alle Detailnetze castShadow=true, ansicht.ts:267); nicht Teil des Auftrags, nur Abweichung vom Entwurf.
Dev-Hook Ansicht3D.tsx:28 ist mit import.meta.env.DEV geschützt.
