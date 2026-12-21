# Review PR 16 – echtes Flachdach + PV (2026-12-21, reviewer Modus paket, sonnet)

**Urteil: 🔴** (Code rechnet richtig; Lücken bei Tests und Freigaben)

Geprüft: Gefällevolumen unabhängig numerisch nachgerechnet (3×3: 35,778 = 35,778), Modulzahlen 2×1 von Hand (16 Ost-West, 12 Süd), Neigungsrichtung der Module und Fallrohr-Seite korrekt, drei Fehlerproben erkannt, pv-daten.js nutzt mit() sauber.

| Nr | Schwere | Befund | Erledigt |
|---|---|---|---|
| 1 | wichtig | Keine Tests für pv-modell.js, pv-dom.js, Szenen-Einbindung, Stücklistentext, pvHilfeText | behoben: tests/ansicht3d/pv-modell.test.js, tests/logik/pv-texte.test.js, tests/oberflaeche/pv-auswahl.test.js |
| 2 | wichtig | Vier Abnahmetests geändert ohne Freigabe-Zeile / Prüfsummen | offen: Eintrag vom Auto-Modus gesperrt, braucht Simons Freigabe |
| 3 | wichtig | ARCHITEKTUR.md (AE-19, AE-33, §6.2) beschreibt alte Kehle/Planzeichen | offen für den Architekten (STATUS.md) |
| 4 | klein | Darstellungsmaße in pv-modell.js nicht zentral; Gully-Lagen bei ungerader Modulzahl asymmetrisch; ungenutzte gefaellePfeil-Tokens | Schienenhöhe/Windblech nach tokens.json; Asymmetrie bewusst (Gullys an Containerstößen); Tokens bleiben bis Architekt-Durchgang |
| – | unsicher | Fallrohr außen kann mit Tür/Öffnung in derselben Wand kollidieren | offen, nächster Schritt (Bauhinweis) |
