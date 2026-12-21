# Recherche 2026-12-21: echtes Flachdach und PV auf dem Flachdach

Auftrag Simon: „ein echtes flachdach … recherchier mal wie echte flachdächer ausschauen und lass mich da auch gleich noch pv platten drauf machen … such dir ein programm was all das kann und reverse engineer von da was wir brauchen“.

## Programm als Vorbild
Statt ein Programm zu zerlegen: Die Planungsregeln der ballastierten Flachdachsysteme stehen offen in den Unterlagen der Hersteller (K2 Systems mit Planungssoftware K2 Base, Schletter). Übernommen wurde die Logik von K2 D-Dome 6 (Ost-West, 10°).

## Ergebnisse (mit Quelle)
- Randabstand der Module zum Dachrand mind. 600 mm; zusätzliche Modulneigung 10°; Dachneigung 0–10°; bis 3° rein ballastiert; Modulmaße 1448–2390 × 960–1196 mm; Thermotrennung spätestens nach 16 m; „keine Verschattungsabstände“ (Ost-West). – K2 D-Dome 6.10 xpress, Ausschreibungstext: https://catalogue.k2-systems.com/media/e1/d7/7f/Tender%20specification%20-%20K2%20D-Dome%206.10%20xpress-de.pdf
- Module bis 2390 × 1170 mm (Classic LS). – K2 Dome 6 Infos: https://catalogue.k2-systems.com/media/ac/2f/1a/Dome-6-infos-de.pdf
- Flache Aufständerung 10–15°, Ost-West bringt 20–30 % mehr Leistung auf gleicher Fläche; Zusatzlast meist 20–35 kg/m² (Schnee gesondert); Ballast nach DIN EN 1991-1-4, Rand- und Eckbereiche höher belastet; Attika kann bei tiefer Sonne verschatten. – https://www.photovoltaik.info/installation-flachdach-aufstaenderung-ballastierung/
- Statik, Windlast, Durchdringungen der Abdichtung als Schwachstellen. – https://www.baunetzwissen.de/flachdach/fachwissen/nutzung-flachdach/das-flachdach-zur-energieerzeugung-planungshinweise-1133019
- Attikaentwässerung (Attikagully + Notüberlauf in einem Bauteil) als übliche Lösung kleiner Dächer. – https://www.baunetzwissen.de/flachdach/tipps/news-produkte/attikaentwaesserung-mit-zwei-funktionen-8531065 und https://www.baunetzwissen.de/flachdach/tipps/news-produkte/entwaesserung-kleiner-dachflaechen-8562949

## Annahmen ohne Quelle (in src/masse.js gekennzeichnet)
Modul 1722 × 1134 mm / 440 Wp, Kamin-Freihaltung 1,0 m, Gang zwischen Ost-West-Doppelreihen 0,30 m, Modul-Unterkante 0,10 m, Bahnbreite 1,95 m, Gully 0,50 m von der Ecke, Notüberlauf 0,60 m neben dem Gully. Nicht gegengeprüft (kein zweiter Rechercheur-Lauf).

## Nachtrag 21.12.2026 abends: geneigtes Dach statt Attika-Flachdach

Simon: „ein Flachdach ist doch nicht komplett flach … hat natürlich trotzdem einen Winkel, der halt nicht so spitz ist wie bei klassischen Häusern“. Die Attika-Fassung oben ist damit abgelöst.

- „Flachdach“ heißt im Bauwesen Dachneigung bis etwa 5° (Baunetz Glossar Flachdach, https://www.baunetzwissen.de/glossar/f/flachdach-52709?thema=flachdach). Container- und Modul-Heizhäuser bekommen meist ein Pult- oder flaches Satteldach aus Sandwich-Trapezblech mit 3–10°.
- Sandwich-Trapezblech: Mindestneigung je nach Hersteller 3–5° (ohne Querstoß), Rippen laufen in Fallrichtung; Dicke 80–160 mm üblich, Modell 120 mm.
- Entwässerung: vorgehängte Rinne an der Traufe, Fallrohre außen, typischer Abstand ≤ 10–12 m je Rohr (Modell: Ecken und jeder zweite Containerstoß, also ≤ 12,1 m).
- Überstand: Traufe 200–400 mm (Modell 300 mm, Rinne vor der Wand), Ortgang 100–200 mm mit Ortgangblech (Modell 150 mm).
- PV auf Trapezblech: meist dachparallel auf Kurzschienen/Schienen direkt an den Hochsicken; Ost-West-Zeltform mit ~10° ebenfalls verbreitet. Randabstand wegen Windsog wie bisher 600 mm.
- Unsicher (Annahme): genaue Neigung 5° (Simon kann einen anderen Wert nennen), Fallrohr-Lagen, Überstände. Gefälle-Werte der alten Attika-Fassung (2 %/1 %) gelten nicht mehr.
