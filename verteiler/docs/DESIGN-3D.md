# DESIGN-3D – Bauteile des Verteilers in der 3D-Ansicht

Stand 21.12.2026, Designer. Auftrag Simon (21.12.2026): „mach wenns geht dass die Komponenten vom Verteiler NOCH besser ausschauen“.
Ziel: Niveau HiCAD-Werkstattplan / Hersteller-Rendering, nicht Spielzeug. Gilt für `src/ansicht3d/` (ansicht.ts, details.ts, farben.ts).
Nur Darstellung: Hüllkörper, Maße, Stückliste, Kollision und Exporte bleiben unverändert (außer V3a, dort ein optionales Anzeige-Feld).

## 1. Befund (Ist, mit Belegen)

Ist-Fotos unter `docs/design-3d/` (Playwright, Chromium mit Software-WebGL, Zeichenfläche 837 × 877 px):

| Datei | Inhalt |
|---|---|
| `ist-01-heizhaus400-oberflaeche.jpg` | Editor mit Vorlage „Heizhaus 400 kW“ |
| `ist-02-heizhaus400-iso.jpg` | 3D-Ansicht, Blick „3D“ |
| `ist-03-hicad-beispiel-iso.jpg`, `ist-04-…-vorne.jpg` | Vorlage „Beispielverteiler (HiCAD)“, für die Fotos zusätzlich mit Bodengruppe, Druckhaltung und Notweiche (nur im Testbrowser eingeschaltet, kein Code geändert) |
| `ist-05-…`, `ist-06-…` | Nahaufnahmen je Bauteilform, andere Abgänge ausgeblendet |
| `ist-07-nah-heizhaus400-pumpen.jpg` | Nahaufnahmen Inline-Pumpen (vordere Rohre verdecken teils) |

Vergleich mit den Werkstattplan-Bildern (Kundendateien, nur angesehen, nicht im Repo):

1. **Keine Kantenlinien.** Der Werkstattplan lebt von dunklen Kanten an jedem Flansch, jeder Mutter, jedem Kasten. In der App verschwimmen dunkelgraue Rohre, Flansche und Sammler zu einer Fläche (ist-02, ist-05 „flansch“).
2. **Licht flach, alles gleich grau.** Rohr, Flansch, Sammler und Gestell haben fast dieselbe Farbe (0x3d4045 / 0x44474c / 0x4a4d52), Rauheit 0,42 überall; Schatten am Boden blass (Deckkraft 0,16). Die Figur löst sich nicht vom hellen Hintergrund.
3. **Flansche sind flache Scheiben**, Rohr steckt stumpf drin; Schrauben ohne Muttern; DN 50 bekommt 8 statt 4 Schrauben (Regel hängt am Durchmesser 160 mm, DN 50 hat 165 mm).
4. **Stehende Pumpe falsch proportioniert:** Motor (petrol) nur 20 % der Höhe, schwarzer Kasten sitzt oben drauf und verdeckt ihn (ist-05 „pumpe-stehend“). Im Plan: hoher grüner Motor vorne, schwarzer Kasten dahinter.
5. **Schmutzfänger ist ein T**, kein Y: Siebstutzen steht senkrecht zum Rohr (ist-05 „schmutzfaenger“). Im Plan schräg 45°.
6. **Inline-Pumpengehäuse ist eine Kugel** („Bauch“), wirkt wie ein Ballon (ist-06 „pumpengehaeuse“, ist-07).
7. **Zifferblätter leer** (weiße Scheibe mit rotem Strich); in der Vorne-Ansicht nur als „~“ erkennbar (ist-04).
8. **Klappe ohne Hals-Aufbau:** Hebel schwebt über dem Flansch, keine Kopfplatte, keine Rastenscheibe (ist-05 „klappe“).

Leistung heute (gemessen, Vorlage Heizhaus 400 kW): **877 Einzelnetze, 89.000 Dreiecke, 1.761 Zeichenaufrufe je Bild** (mit Schattenpass). Die Dreiecke sind unkritisch, die Zeichenaufrufe sind es auf einem Büro-Laptop. Deshalb zuerst V0.

## 2. Reihenfolge (Wirkung pro Aufwand)

| # | Was | Bauteil | Aufwand |
|---|---|---|---|
| V0 | Netze je Bauteil und Werkstoff zusammenfassen, nur bei Bewegung zeichnen | alle | mittel (Voraussetzung) |
| V1 | Plan-Kantenlinien | alle | klein |
| V2 | Licht, Tonwerte, Stahl-Palette, Lack | alle | klein |
| V3 | Vorschweißflansch, Muttern, richtige Lochzahl, dünne Dichtung | Flansche, alle Armaturen | klein–mittel |
| V4 | Proportionen stehende Pumpe | Pumpe am Boden | klein |
| V5 | Zifferblätter als Textur | Thermometer, Manometer, WMZ-Anzeige | klein |
| V6 | Absperrklappe mit Hals, Kopfplatte, Rastenscheibe | Klappen, Notweiche | klein |
| V7 | Schmutzfänger in Y-Form 45° | Schmutzfänger | mittel |
| V8 | Inline-Pumpengehäuse als Drehteil | Inline-Pumpen | mittel |
| V9–V12 | Feinschliff (Schweißnähte, Bögen, MAG, Gestell) | siehe unten | klein |

Maße in den Formeln: `D` = Körperdurchmesser, `L` = Körperlänge (wie in details.ts, in Metern), Werte in Klammern = Beispiel DN 80 (Flansch 200 mm, Rohr 88,9 mm).

## 3. Vorgaben im Einzelnen

### V0 – Voraussetzung Leistung
- Nach `detailForm()` je Gruppe die Netze **nach Material zusammenfassen**: `mergeGeometries` aus `three/addons/utils/BufferGeometryUtils.js` (Bordmittel, kein Netz). Vorher je Netz `applyMatrix4(mesh.matrix)` relativ zur Gruppe. `userData.bauteil` bleibt am zusammengefassten Netz (Klick-Auswahl funktioniert weiter).
- Schrauben und Muttern (V3) als `InstancedMesh` je Bauteil oder ebenfalls zusammengefasst.
- **Nur bei Änderung zeichnen:** `steuerung.addEventListener('change', …)` setzt ein Flag; die Schleife rendert nur, wenn das Flag gesetzt ist, die Dämpfung noch läuft oder sich die Szene ändert (`zeige`, Auswahl, Größe). Spart Akku und Lüfter.
- **Ziel (Abnahme):** Heizhaus 400 kW ≤ 250 Zeichenaufrufe je Bild inkl. Schatten (`renderer.info.render.calls`), ≤ 400.000 Dreiecke; Drehen bleibt flüssig (≥ 50 Bilder/s auf integrierter Grafik, Chrome-Leistungsmessung).
- Schattenpass: nur Netze mit Größe > 30 mm werfen Schatten (`castShadow = false` für Schrauben, Muttern, Zeiger, Kleinteile).

### V1 – Plan-Kantenlinien (größter Schritt zum Werkstattplan)
- Je zusammengefasstem Netz `new THREE.EdgesGeometry(geo, 30)` (Winkel 30°: Zylinder mit 32 Segmenten haben 11,25° zwischen Facetten → keine Längsstreifen, aber alle Ränder an Flanschen, Deckeln, Kästen).
- `LineSegments` mit `LineBasicMaterial({ color: 0x101418, transparent: true, opacity: 0.55, depthWrite: false })`, als Kind des Netzes (erbt Lage und `userData.bauteil`).
- Gegen Flimmern auf den Flächen: alle Flächen-Materialien `polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1`.
- **Keine Kanten** für: Schrauben/Muttern (zu viel Strichrauschen), Dämmung, Glas, Zifferblatt, Beschriftungen, Rohrbögen-Torus (Facettenränder liegen unter 30°, also ohnehin keine – prüfen).
- **Auswahl:** Kanten des gewählten Bauteils `color: 0xF2B134` (AUSWAHL_FARBE), `opacity: 1`; das Selbstleuchten der Auswahl auf `0x221600` senken. Gelb umrissen statt gelb überstrichen – Teil bleibt lesbar.
- Gilt in beiden Farbschemata und im PNG-Export.

### V2 – Licht, Tonwerte, Stahl-Palette, Lack
Licht (`ansicht.ts`, Konstruktor):

| Wert | Ist | Soll |
|---|---|---|
| `toneMapping` | ACESFilmic | `THREE.NeutralToneMapping` (Herstellerfarben grün/gelb/rot bleiben farbtreu, ACES verschiebt sie) |
| `toneMappingExposure` | 1,05 | 1,0 |
| `environmentIntensity` | 0,85 | 0,6 |
| Halbkugel-Licht | 0,55 (0xffffff / 0x8899aa) | 0,35 (0xffffff / 0x6b7580) |
| Sonne (mit Schatten) | 1,5, Versatz (3, 9, 5) | 2,2, Versatz (−3, 8, 6) – von vorne-links, wie die Werkstattplan-Perspektive |
| Gegenlicht (neu, ohne Schatten) | – | `DirectionalLight(0xdfe8ff, 0.7)`, Versatz (4, 5, −7) zum Verteiler-Mittelpunkt → helle Kante an Rohr-Silhouetten, löst die Figur vom Hintergrund |
| Schattenboden Deckkraft | 0,16 | 0,28 |
| Schatten `radius` | 4 | 3 (schärfer am Fuß) |

Stahl-Palette (`ROLLEN_FARBE_STAHL`, `material()`): in Stufen trennen, damit man Bauteilgrenzen auch ohne Kanten sieht.

| Rolle | Farbe | metalness | roughness |
|---|---|---|---|
| vorlauf / ruecklauf / weiche (Rohr) | 0x42474d | 0,30 | 0,55 |
| Sammler (eigene Rolle oder `bauteil` beginnt mit `sammler`) | 0x383c41 | 0,25 | 0,62 |
| flansch | 0x2d3136 | 0,45 | 0,45 |
| armatur | 0x2a2e33 | 0,35 | 0,50 |
| gestell | 0x55595f | 0,20 | 0,65 |
| motor | 0x1b1f23 | 0,20 | 0,50 |

Lack: Für die Werkstoffe `petrol`, `akzent`, `gelb`, `griff`, `lila`, `blau` und die MAG-Farbe `MeshPhysicalMaterial` statt `MeshStandardMaterial` mit `clearcoat: 0.5, clearcoatRoughness: 0.25`, eigene `roughness` 0,45. Gibt den typischen Lackglanz von Pumpen und Behältern, kostet kaum Leistung. `chrom`: roughness 0,12 → 0,18 (wirkt sonst wie Spiegel). `verzinkt`: 0xb9c1c7 / 0,85 / 0,34 → 0xa9b1b8 / 0,9 / 0,4.

### V3 – Flansch (betrifft fast jedes Bauteil, `flanschScheibe()`)
a) **Lochzahl und Schrauben nach DIN EN 1092-1 PN 16** (Werte aus Fachwissen, vor dem Bau einmal gegen das Normblatt prüfen):

| DN | Flansch-Ø D | Lochkreis k | Schrauben |
|---|---|---|---|
| 25 | 115 | 85 | 4 × M12 |
| 32 | 140 | 100 | 4 × M16 |
| 40 | 150 | 110 | 4 × M16 |
| 50 | 165 | 125 | 4 × M16 |
| 65 | 185 | 145 | 8 × M16 |
| 80 | 200 | 160 | 8 × M16 |
| 100 | 220 | 180 | 8 × M16 |
| 125 | 250 | 210 | 8 × M16 |
| 150 | 285 | 240 | 8 × M20 |
| 200 | 340 | 295 | 12 × M20 |
| 250 | 405 | 355 | 12 × M24 |

Regel ohne DN (nur D bekannt): `n = D ≤ 0,170 m ? 4 : D ≤ 0,300 ? 8 : D ≤ 0,420 ? 12 : 16`; `M = D ≤ 0,250 ? 0,016 : D ≤ 0,340 ? 0,020 : 0,024`; Lochkreis-Radius `rk = D/2 − 1,25·M` (DN 80: 0,080 ✓).
b) **Schraube = Schaft + Sechskantmutter je Seite:** Schaft Ø M, 6 Segmente reichen nicht → 10 Segmente, Länge = Flanschpaket + 2·0,8·M + 0,5·M Überstand. Mutter: 6-Kant-Prisma (`CylinderGeometry(SW/√3, SW/√3, 0,8·M, 6)`), Schlüsselweite SW = 1,5·M (M16 → 24 mm), eine Kante 0,5 mm abgerundet nicht nötig. Werkstoff `verzinkt`. Beim einzelnen Anschlussflansch (Form `flansch`) Muttern nur auf der Außenseite.
c) **Vorschweißbund (Typ 11)** per `LatheGeometry` (24 Segmente), Profil (Radius, Höhe) von der Dichtfläche weg:
   `(0,66·D/2, 0) → (D/2, 0) → (D/2, b) → (h1, b) → (h2, b + H) → (h2 − 0,002, b + H)`
   mit Blattdicke `b = max(0,016, 0,10·D)` (20 mm), Bundhöhe `H = 0,25·D` (50 mm), Bundradius am Blatt `h1 = da/2 + 0,4·(rk − M − da/2)` (52 mm, Norm N1/2 = 55 mm), Bundradius am Rohr `h2 = da/2 + 0,002` (46,5 mm). Der Bund zeigt zum Rohr.
   **Anzeige-Hinweis nötig:** `da` (Rohraußendurchmesser) kennt `detailForm` heute nicht. Vorschlag an Architekt: optionales Feld `rohr_mm?: number` am Zylinder-Körper (wie `form` nur ein Darstellungshinweis), von `aufbau.ts` für `flansch`, `klappe`, `kugelhahn`, `pumpengehaeuse`, `schmutzfaenger`, `wmz` gesetzt. Fallback ohne Feld: `da = 0,45·D`.
d) **Dichtleiste und Dichtung:** Dichtleiste 2 mm hoch, Ø 0,66·D (DN 80: 132 mm, in Norm 138 – passt sichtbar). Dichtung als eigener Ring **3 mm dick**, Außen-Ø `2·rk − M` (innerhalb des Lochkreises), Werkstoff `blau`. Heute ist die blaue Scheibe 25 % der Körperlänge dick – zu klotzig.
e) Der Bund ragt aus der Hülle entlang des Rohrs heraus; das liegt über dem Rohr und ist nur Darstellung (Kollision rechnet weiter mit der Hülle).

### V4 – Stehende Pumpe (`pumpe-stehend`), Anteile der Höhe L, Durchmesser D
Von unten nach oben (Summe 100 %):

| Teil | Höhe | Ø / Maß | Werkstoff |
|---|---|---|---|
| Pumpenfuß (Guss, Anschlüsse links/rechts) | 10 % | Kasten 0,62·D × 0,50·D, Radius 4 mm | `guss` |
| Fußring | 3 % | 0,50·D | `guss` |
| Pumpenhülse | 42 % | 0,40·D | `lila` (0x7a80b4 → 0x8088c0, metalness 0,55, roughness 0,28) |
| Zuganker | 42 % | **4 Stück** Ø 0,03·D auf Radius 0,25·D, bei 45°/135°/225°/315° (heute 2) | `verzinkt` |
| Pumpenkopf, achtkantig | 7 % | `CylinderGeometry(0,26·D, 0,26·D, h, 8)` | `lila`, etwas dunkler 0x6c72a6 |
| Laterne / Kupplungsschutz | 6 % | 0,34·D | `guss` |
| Motor | 28 % | 0,40·D | `petrol` (Lack, V2) |
| Motorhaube (Halbkugel, y-Skala 0,35) | 4 % | 0,40·D | `petrol` |

Klemmen-/Umrichterkasten: Kasten 0,62·D breit × 0,34·L hoch × 0,42·D tief, **hinter** dem Motor (lokal z = −0,33·D), Oberkante 2 % unter Motoroberkante, Radius 6 mm, `schwarz`; dazu eine kleine verzinkte Kabelverschraubung (Ø 16 mm, 12 mm lang) unten am Kasten. Ergebnis: Motor vorne frei sichtbar, Kasten dahinter wie im Plan.

### V5 – Zifferblätter (Thermometer, Manometer) und Anzeigen
- Eine `CanvasTexture` je Art, **einmal erzeugen und cachen** (256 × 256 px, `colorSpace = SRGBColorSpace`, `anisotropy = 4`):
  - Hintergrund weiß 0xf4f4f0, Skalenbogen 270° (von −135° bis +135°), 13 Haupt-Striche (2,5 px, 0x14212b), 48 Neben-Striche (1 px), Zahlen IBM Plex Sans 600, 22 px: Thermometer `0 20 40 60 80 100 120`, Einheit „°C“; Manometer `0 1 2 3 4 5 6`, Einheit „bar“.
  - Zeiger nicht in die Textur, sondern bleibt eigenes Teil (rot `griff`), Stellung Thermometer auf 80 (Vorlauftemperatur aus dem Modell, falls verfügbar, sonst 0 – keine erfundene Zahl), Manometer auf 0.
- Fläche: `CircleGeometry(0,43·D, 48)` auf der Skalenscheibe, 0,5 mm davor; Glas: `MeshPhysicalMaterial({ transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0 })` als flache Scheibe 1 mm davor (kein `transmission`, zu teuer).
- Fassung `chrom`, Rand als Torus `TorusGeometry(0,48·D, 0,03·D, 8, 40)` → glänzender Ring statt Zylinderkante.
- Wärmemengenzähler-Rechenwerk: Anzeige-Fläche `glas` mit Textur „– – – – – – – MWh“ in LCD-Grau 0x9fb3a6 auf 0x1c2a22 (keine Fantasiewerte).
- Nassläufer-Elektronikmodul: Anzeige wie oben, Grundfarbe 0x0f1a14, `emissive` 0x1e6f4a, Intensität 0,35.

### V6 – Absperrklappe (`klappe`, `hebel`)
- Klappenkörper: Ø 0,72·D (innerhalb des Lochkreises, Schrauben laufen außen vorbei), Länge wie heute; **2 Zentrieraugen** an ±z: Kasten 0,10·D × 0,64·L × 0,12·D, Abstand Mitte 0,40·D, Werkstoff `guss`.
- Auskleidung blau nur als sichtbarer Rand: 2 Ringe je 3 mm an den Stirnseiten, Ø 0,74·D, `blau`. Körper selbst `guss` (0x3b4248). *Simon kennt aus dem Plan „blaue Klappe“ – falls der ganze blaue Körper gewünscht ist, bleibt `blau`; die Ringe kommen trotzdem drauf.*
- Hals (Wellenrohr): Ø max(0,022, 0,16·D), Länge 0,30·D, `guss` (heute `blau`).
- Kopfplatte ISO 5211: Quadrat 0,28·D × 0,28·D × 0,008, Radius 2 mm, `guss`, am Halsende.
- Rastenscheibe: Viertelkreis-Segment (`CylinderGeometry(0,32·D, 0,32·D, 0,004, 16, 1, false, 0, π/2)`), `verzinkt`, unter dem Hebel; 9 Rasten als Kästchen 4 × 4 × 4 mm auf dem Bogen.
- Hebel: Flachstahl 0,030 × 0,008 m Querschnitt statt 0,5·Y × 0,6·quer; Griffhülse (Kapsel) Länge 0,40 × Hebellänge, Ø 0,026, `schwarz` mit roughness 0,85 (Gummi); Hebel-Lage aus `aufbau.ts` unverändert.

### V7 – Schmutzfänger in Y-Form
- Körper (`schmutzfaenger`): Zylinder Ø 0,55·D über 0,86·L plus Bauch `SphereGeometry(0,34·D)` y-Skala 1,1 – wie heute, aber `guss`-Blau (`blau`).
- **Siebstutzen 45° statt 90°:** In `ansicht.ts`/`netz()` für Form `sieb` den Schmutzfänger-Körper desselben Bauteils (gleiches `bauteil`, Form `schmutzfaenger`) aus `this.aufbau` suchen; Drehachse = Kreuzprodukt(Rohrachse, Stutzenrichtung); den fertigen Sieb-Detailkörper um **45°** um diese Achse drehen, Drehpunkt = Schnittpunkt der Stutzenachse mit der Rohrachse, Neigung zur Abströmseite (Richtung `richtung` des Schmutzfängers). Ohne passenden Körper: unverändert senkrecht.
- Stutzen: Ø 0,75 × Rohr-Ø, Länge wie heute; Deckelflansch Ø 1,05 × Stutzen-Ø, 4 Muttern (V3b); Ablassstopfen Sechskant SW 0,30·d, `messing`.
- Hülle für die Kollision bleibt die senkrechte (Darstellung ragt höchstens 0,3·d daraus – unkritisch).

### V8 – Inline-Pumpengehäuse (`pumpengehaeuse`, `motor-nass`, `motor-trocken`)
- Gehäuse als `LatheGeometry` (32 Segmente) statt Kugel. Profil (r/D, y/L), y von unten nach oben:
  `(0,28; −0,44) (0,33; −0,32) (0,38; −0,16) (0,40; 0) (0,38; 0,16) (0,33; 0,32) (0,28; 0,44)`, Werkstoff `guss`.
- Spiral-Andeutung: zweiter, kürzerer Drehkörper quer zur Motorseite: Zylinder Ø 0,74·D, Länge 0,22·D, mit Fase (Lathe 4 Punkte) – das ist der Pumpendeckel, an dem der Motor sitzt.
- Pumpenfuß: Kasten 0,46·D × 0,05·L × 0,30·D unter dem Gehäuse, `guss`.
- Nassläufer-Kopf: Rotorgehäuse mit **12 senkrechten Kühlrippen** (Kasten 0,02·X × 0,7·Y × 0,08·Z, rundum auf Radius 0,40·min(X,Y)); Modul-Kühlrippen bleiben (7 Stück) aber Abstand 0,045·X und Tiefe Z·0,09; Bedienknopf rot statt grüner Punkt (`griff`, Ø 0,08·X).
- Trockenläufer: Rippenzahl 18 → 24, Rippenhöhe D·0,06 → D·0,045 (feiner), Lüfterhaube mit 8 Lüftungsschlitzen (dunkle Kästchen 0,6·D × 0,012 × 0,01 auf der Stirnfläche).

### V9 – Schweißnähte und Übergänge (klein)
Wo Rohr auf Flanschbund oder Bogen trifft: Torus `TorusGeometry(da/2 + 0,001, 0,003, 6, 40)`, Farbe 0x2b2f33, roughness 0,85. Macht die Verbindung sichtbar und wirkt „gebaut“. Nur ab DN 40.

### V10 – Rohrbögen (klein)
`TorusGeometry(R, r, 24, 32, π/2)` statt `(14, 20)` → gleiche Glätte wie die Rohre (die haben 48 Segmente). Kein Kantenstrich (V1).

### V11 – Druckhaltung / MAG (klein)
- Farbe 0xc4161c (Lack, V2), Kugelböden y-Skala bleibt.
- Statt Standring: **3 Füße** aus Flachstahl 0,004 × 0,04 × 0,10 m (`schwarz`), auf 120° verteilt, Radius 0,38·D.
- Gasfüllventil oben Mitte: Zylinder Ø 0,018, Höhe 0,025, `messing`, schwarze Kappe Ø 0,02 × 0,012.
- Typenschild: Kasten 0,22·D × 0,12·L × 0,001, `verzinkt`, auf der Vorderseite in 60 % Höhe (Fläche ohne Schrift).

### V12 – Gestell (klein)
- Stützen als Quadratrohr: Kanten mit Radius = 1,5 × Wanddicke (RoundedBox, Radius 3 mm, heute 10 % der kleinsten Seite).
- Kopfplatte unter dem Sammler: 1,4 × Stützenkante, 8 mm dick, `gestell`.
- Fußplatte: 4 Dübel als Sechskantmutter M12 (V3b) statt Zylinder Ø 14 mm.

## 4. Nebenbei gesehen (nicht Bauteil, aber im selben Bild)
- **Beschriftungen unscharf:** Sprite-Leinwand 72 px hoch wird stark vergrößert. Leinwand mit Faktor `2 × devicePixelRatio` zeichnen, Schrift 600 22 px × Faktor, Hintergrund `rgba(255,255,255,0.92)` mit 1 px Rand 0xC9D0D6.
- **Vorne / Seite / Oben** mit Perspektive wirken wie schief fotografiert (ist-04). Für diese drei Blicke eine `OrthographicCamera` (Zoom per Box einpassen) – so sehen auch die Werkstattplan-Ansichten aus. Aufwand mittel, eigenes Paket.
- Thermometer an Stutzen stehen in der Vorne-Ansicht auf der Kante (nur „~“ sichtbar) – Lage kommt aus `aufbau.ts`, kein Darstellungsthema.

## 5. Abnahme (für Projektleiter und Treue-Prüfung)
1. Fotos mit denselben Kameras wie die Ist-Fotos: Vorlage „Heizhaus 400 kW“ Blick „3D“; Vorlage „Beispielverteiler (HiCAD)“ Blick „3D“ und „Vorne“; Nahaufnahme je Form mit Kamera = Körpermitte + (0,6·d; 0,4·d; ±1,0·d), d = max(0,35 m; 4 × Körper-Ø), andere Abgänge ausgeblendet.
2. Neben die Ist-Fotos legen: Jede Form aus V1–V8 muss sichtbar anders sein; Flansch DN 50 zeigt 4 Schrauben, DN 80 8, DN 200 12.
3. `renderer.info.render.calls` ≤ 250 bei Heizhaus 400 kW (heute 1.761).
4. Graustufen-Probe: Bild in Graustufen – Flansch, Rohr, Sammler und Gestell bleiben unterscheidbar (heute nicht).
5. Auswahl: gewähltes Bauteil gelb umrandet, Rest unverändert; PNG-Export ohne Auswahl wie bisher.

## 6. Sperrliste (nicht machen)
- Keine Spiegel-Chromoptik auf Stahl, kein „Glas-Look“, keine Bloom-/Glow-Effekte, keine Farbverläufe im Hintergrund.
- Keine Herstellerlogos, Markennamen oder Produktfotos als Textur (Werkstattplan zeigt fremde Produkte – wir übernehmen nur Proportionen).
- Kein Umgebungsbild aus dem Netz (HDRI); `RoomEnvironment` bleibt.
- Keine Nachbearbeitungs-Pässe (SSAO/GTAO) als Standard – zu teuer für Büro-Laptops; höchstens später als Schalter „Hohe Qualität“ für den Bild-Export.
