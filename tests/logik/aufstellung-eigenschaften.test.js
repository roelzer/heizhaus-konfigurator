import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  setzeLagen,
  aendereRaster,
  geraeteListe,
  fuegeGeraetEin,
  fuegeGeraetHinzu,
  verschiebeGeraet,
  dreheGeraet,
  spiegleGeraet,
  entferneGeraet,
  geraeteMaxAnzahl,
} from '../../src/logik/konfiguration.js';
import { modelle, eintrag } from '../../src/katalog/katalog.js';
import { geraetGrundflaeche, innenflaeche, pruefhinweise, hoehenPruefung, zuordnung, wartungsflaechen } from '../../src/logik/aufstellung.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const TOLERANZ_M = 1e-9;

/** Alle Invarianten aus ARCHITEKTUR §4: in der Innenfläche, keine Überlappung, höchstens 8 Geräte. */
function pruefeInvarianten(konfig, text) {
  const liste = geraeteListe(konfig);
  expect(liste.length, text).toBeLessThanOrEqual(geraeteMaxAnzahl());
  const innen = innenflaeche(konfig);
  const flaechen = liste.map(geraetGrundflaeche);
  for (const [i, f] of flaechen.entries()) {
    expect(f.minX_m, `${text} #${i}`).toBeGreaterThanOrEqual(innen.minX_m - TOLERANZ_M);
    expect(f.maxX_m, `${text} #${i}`).toBeLessThanOrEqual(innen.maxX_m + TOLERANZ_M);
    expect(f.minZ_m, `${text} #${i}`).toBeGreaterThanOrEqual(innen.minZ_m - TOLERANZ_M);
    expect(f.maxZ_m, `${text} #${i}`).toBeLessThanOrEqual(innen.maxZ_m + TOLERANZ_M);
    for (let j = i + 1; j < flaechen.length; j += 1) {
      const g = flaechen[j];
      const ueberlappt = Math.min(f.maxX_m, g.maxX_m) - Math.max(f.minX_m, g.minX_m) > TOLERANZ_M
        && Math.min(f.maxZ_m, g.maxZ_m) - Math.max(f.minZ_m, g.minZ_m) > TOLERANZ_M;
      expect(ueberlappt, `${text}: ${i} überlappt ${j}`).toBe(false);
    }
  }
}

describe('Aufstellung: Eigenschaften über zufällige Aktionsfolgen', () => {
  it('test_a23_eigenschaften: 4 Folgen mit je 50 Aktionen halten alle Invarianten', () => {
    // Übergang Auftrag 3: nur angebotene Modelle (ohne ausgemusterte ra*, AE-41), neue Bauteile ab A3-T1 eingeschlossen.
    const alle = modelle().filter((m) => !eintrag(m).ausgemustert);
    let angenommen = 0;
    let abgewiesen = 0;
    let meisteGeraete = 0;
    for (const start of [11, 22, 33, 44]) {
      const zufall = erzeugeZufall(start);
      const waehle = (n) => Math.floor(zufall() * n);
      let konfig = erzeugeKonfiguration(1 + waehle(4), 1 + waehle(4));
      for (let schritt = 0; schritt < 50; schritt += 1) {
        const liste = geraeteListe(konfig);
        const index = liste.length === 0 ? 0 : waehle(liste.length);
        const art = waehle(8);
        const vorher = konfig;
        let ergebnis = null;
        let beschreibung = `Folge ${start}, Schritt ${schritt}, Art ${art}`;
        if (art === 0) {
          const modell = alle[waehle(alle.length)];
          beschreibung += ` hinzu ${modell}`;
          ergebnis = fuegeGeraetHinzu(konfig, modell);
        } else if (art === 1) {
          const modell = alle[waehle(alle.length)];
          const geraet = { modell, x_dm: waehle(121) - 60, z_dm: waehle(121) - 60, drehung: 90 * waehle(4), gespiegelt: waehle(2) === 1 };
          beschreibung += ` ein ${JSON.stringify(geraet)}`;
          ergebnis = fuegeGeraetEin(konfig, geraet, waehle(liste.length + 1));
        } else if (liste.length > 0 && art === 2) {
          const x_dm = waehle(121) - 60;
          const z_dm = waehle(121) - 60;
          ergebnis = verschiebeGeraet(konfig, index, x_dm, z_dm);
          if (ergebnis.ok && !(liste[index].x_dm === x_dm && liste[index].z_dm === z_dm)) {
            const zurueck = verschiebeGeraet(ergebnis.konfig, index, liste[index].x_dm, liste[index].z_dm);
            expect(zurueck.ok, `${beschreibung}: zurückschieben`).toBe(true);
            expect(zurueck.konfig, `${beschreibung}: zurückschieben`).toEqual(vorher);
          }
        } else if (liste.length > 0 && art === 3) {
          ergebnis = dreheGeraet(konfig, index);
        } else if (liste.length > 0 && art === 4) {
          ergebnis = { ok: true, konfig: entferneGeraet(konfig, index) };
        } else if (liste.length > 0 && art === 5) {
          ergebnis = spiegleGeraet(konfig, index);
        } else if (art === 6) {
          ergebnis = { ok: true, konfig: aendereRaster(konfig, 1 + waehle(4), 1 + waehle(4)) };
        } else if (art === 7) {
          ergebnis = { ok: true, konfig: setzeLagen(konfig, 1 + waehle(2)) };
        }
        if (ergebnis === null) continue;
        if (ergebnis.ok) {
          angenommen += 1;
          konfig = ergebnis.konfig;
          meisteGeraete = Math.max(meisteGeraete, geraeteListe(konfig).length);
        } else {
          abgewiesen += 1;
          expect(ergebnis.konfig, `${beschreibung}: abgewiesen → unverändert`).toBe(vorher);
        }
        pruefeInvarianten(konfig, beschreibung);
        // Prüfhinweise rechnen für jeden gültigen Stand, ohne zu werfen.
        const hinweise = pruefhinweise(konfig);
        expect(Array.isArray(hinweise), beschreibung).toBe(true);
        expect(hoehenPruefung(konfig)).toHaveLength(geraeteListe(konfig).length);
        for (const z of zuordnung(konfig)) expect(z.kessel).toBeGreaterThanOrEqual(0);
        wartungsflaechen(konfig);
      }
    }
    // Die Folgen prüfen wirklich etwas: es gibt angenommene und abgewiesene Aktionen und mehrere Geräte im Haus.
    expect(angenommen).toBeGreaterThan(50);
    expect(abgewiesen).toBeGreaterThan(5);
    expect(meisteGeraete).toBeGreaterThanOrEqual(3);
  });
});
