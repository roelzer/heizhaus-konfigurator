# Review Paket: geneigtes Dach 5° + PV parallel/Ost-West (a9e1caa..72e9de9, Doku bis 37649bd)

Plan-Treue: ✅ (Pultdach ≤1 Modul quer, flaches Satteldach ab 2, Überstände, Ortgangblech, Giebeldreiecke, Rinne+Fallrohre, Attika entfällt, PV parallel Standard / Ost-West).
Umfang: Produktivcode gelesen (dach.js, pv.js, dach-modell.js, pv-modell.js, stueckliste.js, Rest des Diffs). Tests bewusst nicht bewertet (Tester arbeitet parallel).

## Nachgestellt (Probe-Skripte im Scratchpad, Produktivcode unverändert)
- Raster 1x1, 4x4, 1x4, 4x1, 2x1, 3x2, 2x3 mit 1 und 2 Wandlagen: Dachform, Höchstpunkt, Rauminhalt, Stückliste, PV-Anzahl, Begrenzungsboxen.
- 1x1, 1 Lage: Höchster Punkt 3,255 m = 2,591 + tan5°·(6,058+0,15) + 0,12/cos5° (von Hand nachgerechnet, stimmt). Dachvolumen 14,15 m³ = 4,42 (Paneel) + 9,73 (Keil), von Hand stimmt; Umbauter Raum 118,4 m³ stimmt.
- Orientierung: Dachrahmen-Rotation (x: +richtung·θ, z: −richtung·θ) zeigt die Modulnormale zur Traufe; PV-Unterkante am vorderen Feldrand = Dachhöhe + 0,10 m (2,86 m gemessen = gerechnet). Ost-West: Ost-Modul kippt nach +x, West nach −x, Firste mittig, Schiene an der tiefen Kante – für Fallachse z und x geprüft, spiegelsymmetrisch richtig.
- Giebel: Lage, Dicke (0,15 m) und Fläche (Dreieck 0,24 m³·) stimmen für Pult (inkl. hintere Stirnwand 0,53 m hoch) und Sattel, links/rechts bzw. hinten/vorne; Fallrohre an Ecken (0,3 m) und jedem 2. Modulstoß; Rohre reichen bis −0,25 m (Plattenunterkante).
- Architekturtests (tests/architektur): 18 grün. Gesamte Test-Schranke nicht ausgewertet: 71 alte Tests rot, weil sie noch das Attika-Dach/„Süd“ erwarten (Tester arbeitet daran).

## Befunde
### Wichtig (Sicherheit 72 – unter Schwelle, aber Fachregel Kamin, daher gemeldet)
1. `src/logik/rauchrohr.js:45` `return wandLagen(konfig) * wandHoehe_m + attikaHoehe_m + (kurzeSeite_m / 2) * neigung;`
   Die Kaminmündung (1. BImSchV, fiktiver First) rechnet weiter mit 0,50 m Attika, die es nicht mehr gibt (`masse.js:86`, Kommentar „Abdeckblech“). Der fiktive First liegt dadurch 0,5 m zu hoch, Kamin und Maßkette „über First“ sind 0,5 m höher als nötig (auf der sicheren Seite, aber falsch gegenüber dem neuen Dach). Fix: Attika-Summand entfernen (Bezug: Traufe/Wandoberkante) bzw. fachlich mit Simon klären; Konstante `attikaHoehe_m` löschen. Nur gelesen, nicht nachgestellt.

### Klein
2. `src/logik/adresse.js:40` Kommentar „2 mit PV Ost-West, 3 mit PV Süd“ ist falsch; jetzt 2 = parallel, 3 = Ost-West. (Alte Links mit d=2/3 würden anders gedeutet – PV war nie auf main, daher kein Kompatibilitätsproblem.)
3. Veraltete Texte: `src/oberflaeche/pv-dom.js:1` („Ost-West / Süd“), `src/ansicht3d/rauchrohr-modell.js:123` („in der Attika“), `masse.js:82–86` Attika-Doku.
4. `src/logik/stueckliste.js:84` `dachflaeche_m2 = grundflaeche_m2`: die echte Dachfläche ist wegen 5° und Überstand größer (~+0,4 % plus Überstand). Als „Grundfläche unter dem Dach“ benennen oder rechnen.
5. `innenraum_m3` nutzt die lichte Höhe der Wand; unter dem Pult-/Satteldach ist der Raum bis zu 0,53 m höher (Innenraum unterschätzt, sichere Seite).

## Vorbestehend / nicht blockierend
- Alte Tokens `design/tokens.json` dach3d (attika, abdichtung-Rolle „innerhalb der Attika“) teils ungenutzt.

## Pflichtfragen (Kurz)
1 Plan-Treue ok. 2 Schranke: nicht ausgewertet (Tests im Umbau). 3 keine Testdaten-Sonderfälle. 4 keine verschluckten Fehler (`finde` wirft RangeError). 5 keine Duplikate (eine Formel `dachflaecheHoehe_m`). 6 Randfälle 1x1, 4x4, 1x4, 2 Lagen, Kamine (Sperrflächen) geprüft, ok. 8 keine neue Angriffsfläche. 9 keine neuen Abhängigkeiten. 10/11 Architekturtests grün; `ansicht.js` 1144 Zeilen vorbestehend.

**Urteil:** 🟡 freigegeben mit kleinen Punkten (Kamin-Attika vor Merge klären)
