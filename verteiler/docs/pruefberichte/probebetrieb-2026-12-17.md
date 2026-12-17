# Probebetrieb wie auf dem Firmenserver – 17.12.2026

Ampel: 🟢 nach Behebung der Befunde (vorher 🟡)

## Was geprüft wurde
- **Sicherheits-Scanner:** detect-secrets über alle 108 versionierten Dateien (0 Funde), pip-audit für
  `requirements.txt` und `requirements-cad.txt` (keine bekannten Lücken), `npm audit --omit=dev` (0), bandit über
  `server/app` (2 × niedrig: Aufruf des DWG-Konverters ohne Shell mit festen Argumenten – beabsichtigt).
  semgrep konnte seine Regeln nicht laden (Netz gesperrt) → **nicht geprüft**; gitleaks/osv-scanner/ZAP nicht verfügbar.
- **Frische Installation nach Anleitung:** neuer Klon, `npm ci --legacy-peer-deps`, `npm run build`,
  `server/start.sh` legt `.venv` an und installiert alle Pakete; Start im Modus `produktion` mit leerem Datenordner,
  Erst-Admin aus den Umgebungsvariablen. Neustart mit vorhandenen Daten und ohne Admin-Variablen geht.
- **Nutzer und Rollen:** Admin ändert Start-Passwort, legt Konstruktion und Vertrieb an; beide müssen ihr erstes
  Passwort ändern. Konstruktion sieht keine Benutzerverwaltung; Vertrieb kann nichts anlegen, keine Pläne hochladen,
  aber Datenblatt exportieren.
- **Durchlauf als Konstrukteurin** mit erfundenen Plänen eines Heizraums (8,0 × 6,0 m, 3,5 m hoch) in allen Formaten:
  DXF, PDF, PNG, JPG, IFC, STEP, OBJ, GLTF, GLB, LAS (Punktwolke in UTM-Koordinaten). Alle laden ohne Fehler.
- **Alle Exporte** (PDF-Plan, Datenblatt, PNG, DXF, STEP, IFC, Stückliste CSV) erzeugt und wieder eingelesen:
  DXF mit ezdxf (Audit 0 Fehler, Einheit mm, Maße stimmen), IFC mit IfcOpenShell (Validierung 0 Fehler, 131 Bauteile,
  Geometrie 2,59 × 0,87 × 1,8 m), STEP mit OpenCascade (113 Körper, 2600 × 865 × 1800 mm), PDFs als Bild angesehen.

## Befunde und Behebung (jeweils mit Test)
| Befund | Behebung |
|---|---|
| IFC: GlobalIds wiederholten sich in der Datei und waren in jedem Export gleich (Problem beim Zusammenführen im BIM-Modell) | echte Zufalls-GlobalIds (128 Bit); Test: eindeutig in der Datei und über zwei Exporte |
| IFC: Namen „Grundstück“/„Gebäude“ doppelt in Anführungszeichen (ungültig, IfcOpenShell las leere Namen) | Anführungszeichen korrigiert; Test prüft die Zeilen |
| DXF/PDF: Abgangs-Beschriftungen überlappten sich in der Vorderansicht | Beschriftungen werden auf so viele Zeilen verteilt wie nötig; Test mit engen Abständen und langen Namen |
| OBJ in Millimetern wurde als Meter gelesen (8 km großer Raum, Ansicht leer) | Einheit aus der Größe geraten (mm ab 1000 Einheiten) mit Hinweis; Kamera-Fernebene wächst mit |
| OBJ mit Z-Achse oben lag auf der Seite | Hochachse aus der Form geraten, Schalter „Z-Achse zeigt nach oben“ |
| Kundenplan: „Alles anzeigen“ legte den Plan teils unter das Bedienfeld | Einpassen in die freie Fläche rechts vom Bedienfeld |
| Dateinamen: „Stückliste“ wurde zu „Stuckliste“ | Umlaute ausgeschrieben (ue, oe, ae, ss); Test |
| Exportbild in PDF/Datenblatt zeigte die aktuelle Auswahl orange hervorgehoben | Bild wird ohne Auswahl gezeichnet |
| Produktion ohne HSTS-Kopfzeile | `Strict-Transport-Security` in Produktion; Test |
| Anleitung: Admin muss Start-Passwort ändern, `npm ci --legacy-peer-deps` fehlte im Produktionsteil | README ergänzt |

## Nicht geprüft
- DWG mit dem echten ODA File Converter (nicht installiert).
- HTTPS-Vorschaltserver (Caddy/IIS) selbst; geprüft wurde der Server direkt auf 127.0.0.1.
- semgrep, gitleaks, osv-scanner, ZAP (Werkzeuge bzw. Regeln im Netz gesperrt).
