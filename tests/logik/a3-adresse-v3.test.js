// Adresszeile v=3 (A28, A30; docs/ARCHITEKTUR.md §6.3, AE-41, AE-46).
// Der Text kommt von außen: jede Abweichung ergibt 'ungueltig' mit Startkonfiguration, nie eine Ausnahme.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, startKonfiguration, kantenAbschnitte, schalteWand, setzeAlleWaende, setzeDach, setzeLagen,
  fuegeGeraetEin, fuegeGeraetHinzu, geraeteListe, fuegeInnenwandHinzu, fuegeOeffnungHinzu, setzeRauchrohr,
  innenwaendeListe, oeffnungenListe,
} from '../../src/logik/konfiguration.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';
import { angeboteneModelle, oeffnungsModelle, eintrag } from '../../src/katalog/katalog.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

const START = startKonfiguration();
const G = (modell, x_dm, z_dm, drehung = 0, gespiegelt = false) => ({ modell, x_dm, z_dm, drehung, gespiegelt });
const KOPF3 = 'v=3&r=2x1&w=&d=0&l=1&';

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function mitGeraeten(konfig, ...geraete) {
  return geraete.reduce((k, g) => ok(fuegeGeraetEin(k, g, geraeteListe(k).length)), konfig);
}
function erwarteUngueltig(text) {
  let ergebnis;
  expect(() => { ergebnis = liesKonfiguration(text); }, String(text).slice(0, 80)).not.toThrow();
  expect(ergebnis.status, String(text).slice(0, 80)).toBe('ungueltig');
  expect(ergebnis.konfig).toEqual(START);
  expect('entfallen' in ergebnis).toBe(false);
}

describe('Adresszeile v=3 schreiben und lesen', () => {
  it('schreibt v=3 mit allen acht Schlüsseln, Rauchrohr mit „a“ für automatisch', () => {
    let k = mitGeraeten(schalteWand(erzeugeKonfiguration(2, 1), 'vorne-0'), G('ak150', -30, 0), G('mc202', 20, 0));
    k = setzeRauchrohr(k, 0, { hoehe_dm: 25 });
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: 20, x2_dm: 0, z2_dm: -20 }));
    k = ok(fuegeOeffnungHinzu(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }));
    const text = 'v=3&r=2x1&w=vorne-0&d=0&l=1&g=ak150.-30.0.0.0.25.a.a,mc202.20.0.0.0&i=0.-20.0.20&o=rt3522.vorne-0.30';
    expect(schreibeKonfiguration(k)).toBe(text);
    expect(liesKonfiguration(text)).toEqual({ status: 'ok', konfig: k });
    expect(Object.isFrozen(liesKonfiguration(text))).toBe(true);
    const kamin = setzeRauchrohr(mitGeraeten(erzeugeKonfiguration(2, 1), G('ak30', -30, 0)), 0, { kamin: { lx_dm: 15, lz_dm: -10 } });
    expect(schreibeKonfiguration(kamin)).toBe(`${KOPF3}g=ak30.-30.0.0.0.a.15.-10&i=&o=`);
    expect(liesKonfiguration(`${KOPF3}g=ak30.-30.0.0.0.a.15.-10&i=&o=`)).toEqual({ status: 'ok', konfig: kamin });
  });

  it('Schlüssel-Reihenfolge beliebig, führendes # erlaubt', () => {
    const k = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }));
    expect(liesKonfiguration('#o=&i=0.-20.0.20&g=&l=1&d=0&w=&r=2x1&v=3')).toEqual({ status: 'ok', konfig: k });
  });

  it('test_a30_kleinste_version: 9 Geräte → v=3; 8 ohne Ausbau → v=2; eine Innenwand oder Rauchrohr-Anpassung → v=3', () => {
    const neun = mitGeraeten(erzeugeKonfiguration(2, 1), ...Array.from({ length: 9 }, (_, i) => G('at40', -50 + i * 10, 0)));
    expect(schreibeKonfiguration(neun)).toMatch(/^v=3&/);
    expect(liesKonfiguration(schreibeKonfiguration(neun))).toEqual({ status: 'ok', konfig: neun });
    const acht = mitGeraeten(erzeugeKonfiguration(2, 1), ...Array.from({ length: 8 }, (_, i) => G('at40', -50 + i * 10, 0)));
    expect(schreibeKonfiguration(acht)).toMatch(/^v=2&/);
    const wand = ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }));
    expect(schreibeKonfiguration(wand)).toBe('v=3&r=2x1&w=&d=0&l=1&g=&i=0.-20.0.20&o=');
    const rohr = setzeRauchrohr(mitGeraeten(erzeugeKonfiguration(2, 1), G('ak30', 0, 0)), 0, { hoehe_dm: 19 });
    expect(schreibeKonfiguration(rohr)).toBe(`${KOPF3}g=ak30.0.0.0.0.19.a.a&i=&o=`);
    expect(schreibeKonfiguration(setzeRauchrohr(rohr, 0, null))).toBe('v=2&r=2x1&w=&d=0&l=1&g=ak30.0.0.0.0');
    const oeffnung = ok(fuegeOeffnungHinzu(setzeAlleWaende(erzeugeKonfiguration(1, 1)), { modell: 'zl3030', wand: 'links-0', pos_dm: 5 }));
    expect(schreibeKonfiguration(oeffnung)).toBe('v=3&r=1x1&w=hinten-0,rechts-0,vorne-0,links-0&d=0&l=1&g=&i=&o=zl3030.links-0.5');
  });

  it('test_a30_v3_rundreise: 300 Zufallskonfigurationen mit Ausbau, Länge höchstens 2000', () => {
    const zufall = erzeugeZufall(3030);
    const waehle = (n) => Math.floor(zufall() * n);
    const modelle = angeboteneModelle();
    const oeffnungen = oeffnungsModelle();
    const zaehler = { v3: 0, wand: 0, oeffnung: 0, rohr: 0 };
    for (let fall = 0; fall < 300; fall += 1) {
      let k = erzeugeKonfiguration(1 + waehle(4), 1 + waehle(4));
      const ids = kantenAbschnitte(k).map((a) => a.id);
      const alle = waehle(2) === 0;
      k = alle ? setzeAlleWaende(k) : ids.filter(() => zufall() < 0.6).reduce(schalteWand, k);
      if (alle && waehle(2) === 0) k = setzeDach(k, true);
      k = setzeLagen(k, 1 + waehle(2));
      for (let i = waehle(12); i > 0; i -= 1) {
        const modell = modelle[waehle(modelle.length)];
        const r = waehle(2) === 0
          ? fuegeGeraetHinzu(k, modell)
          : fuegeGeraetEin(k, G(modell, waehle(201) - 100, waehle(201) - 100, 90 * waehle(4), waehle(2) === 1), geraeteListe(k).length);
        if (r.ok) k = r.konfig;
      }
      geraeteListe(k).forEach((g, i) => {
        if (eintrag(g.modell).typ !== 'kessel' || waehle(2) === 0) return;
        const achse_dm = Math.ceil(eintrag(g.modell).rauchrohrAchse_mm.wert / 100);
        const rauchrohr = {};
        if (waehle(2) === 0) rauchrohr.hoehe_dm = achse_dm + waehle(60 - achse_dm + 1);
        if (waehle(2) === 0) rauchrohr.kamin = { lx_dm: waehle(1999) - 999, lz_dm: waehle(1999) - 999 };
        k = setzeRauchrohr(k, i, rauchrohr);
      });
      for (let i = waehle(6); i > 0; i -= 1) {
        const x_dm = waehle(201) - 100;
        const z_dm = waehle(201) - 100;
        const laenge_dm = 1 + waehle(60);
        const wand = waehle(2) === 0
          ? { x1_dm: x_dm, z1_dm: z_dm, x2_dm: x_dm + laenge_dm, z2_dm: z_dm }
          : { x1_dm: x_dm, z1_dm: z_dm, x2_dm: x_dm, z2_dm: z_dm - laenge_dm };
        const r = fuegeInnenwandHinzu(k, wand);
        if (r.ok) k = r.konfig;
      }
      const waende = [...k.waende, ...innenwaendeListe(k).map((_, i) => `innen-${i}`)];
      for (let i = waehle(6); i > 0 && waende.length > 0; i -= 1) {
        const o = { modell: oeffnungen[waehle(oeffnungen.length)], wand: waende[waehle(waende.length)], pos_dm: waehle(61) };
        const r = fuegeOeffnungHinzu(k, o);
        if (r.ok) k = r.konfig;
      }
      const text = schreibeKonfiguration(k);
      if (text.startsWith('v=3&')) zaehler.v3 += 1;
      if (innenwaendeListe(k).length > 0) zaehler.wand += 1;
      if (oeffnungenListe(k).length > 0) zaehler.oeffnung += 1;
      if (geraeteListe(k).some((g) => 'rauchrohr' in g)) zaehler.rohr += 1;
      expect(text.length, text).toBeLessThanOrEqual(/^v=[12]&/.test(text) ? 400 : 2000);
      expect(liesKonfiguration(text), text).toEqual({ status: 'ok', konfig: k });
    }
    // Die Stichprobe muss die neuen Teile wirklich enthalten, sonst prüft die Rundreise nichts.
    expect(zaehler.v3).toBeGreaterThan(100);
    expect(zaehler.wand).toBeGreaterThan(50);
    expect(zaehler.oeffnung).toBeGreaterThan(50);
    expect(zaehler.rohr).toBeGreaterThan(30);
  });

  it('Höchstfall 16 Geräte mit Rauchrohr, 16 Innenwände, 16 Öffnungen bleibt unter 2000 Zeichen', () => {
    let k = setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(4, 4)), true), 2);
    for (let i = 0; i < 16; i += 1) {
      k = mitGeraeten(k, G('ak30', -100 + 25 * (i % 8), i < 8 ? -100 : -60, 0, true));
      k = setzeRauchrohr(k, i, { hoehe_dm: 60, kamin: { lx_dm: -999, lz_dm: -999 } });
    }
    for (let j = 0; j < 16; j += 1) {
      k = ok(fuegeInnenwandHinzu(k, { x1_dm: -105 + 14 * j, z1_dm: 0, x2_dm: -105 + 14 * j, z2_dm: 110 }));
    }
    for (let j = 0; j < 16; j += 1) k = ok(fuegeOeffnungHinzu(k, { modell: 'tu2021', wand: `innen-${j}`, pos_dm: 50 }));
    const text = schreibeKonfiguration(k);
    expect(text).toMatch(/^v=3&/);
    expect(text.length).toBeLessThanOrEqual(2000);
    expect(liesKonfiguration(text)).toEqual({ status: 'ok', konfig: k });
  });
});

describe('Ausgemusterte Kessel in alten Links (AE-41)', () => {
  it('test_a28_ra_v2_entfaellt: v=2 mit ra30 → ok, ra30 entfällt, Rest bleibt', () => {
    const r = liesKonfiguration('v=2&r=2x1&w=&d=0&l=1&g=ra30.-30.0.0.0,at40.20.0.0.0');
    expect(r.status).toBe('ok');
    expect(geraeteListe(r.konfig).map((g) => g.modell)).toEqual(['at40']);
    expect(r.konfig).toEqual(mitGeraeten(erzeugeKonfiguration(2, 1), G('at40', 20, 0)));
    expect(r.entfallen).toEqual(['ra30']);
    expect(Object.isFrozen(r.entfallen)).toBe(true);
    const zwei = liesKonfiguration('v=2&r=2x1&w=&d=0&l=1&g=ra30.-30.0.0.0,ra60.30.0.0.0');
    expect(zwei.status).toBe('ok');
    expect(geraeteListe(zwei.konfig)).toEqual([]);
    expect(zwei.entfallen).toEqual(['ra30', 'ra60']);
  });

  it('ohne ra* kein Feld entfallen; v=3 mit ra30 ungültig; ra* muss trotzdem richtig geschrieben sein', () => {
    expect('entfallen' in liesKonfiguration('v=2&r=2x1&w=&d=0&l=1&g=at40.20.0.0.0')).toBe(false);
    erwarteUngueltig(`${KOPF3}g=ra30.-30.0.0.0&i=&o=`);
    erwarteUngueltig('v=2&r=2x1&w=&d=0&l=1&g=ra30.-30.0.0');
    erwarteUngueltig('v=2&r=2x1&w=&d=0&l=1&g=ra30.-0.0.0.0');
    // Auch mit entfallenden ra* gilt die 8-Geräte-Grenze von v=2.
    erwarteUngueltig(`v=2&r=2x1&w=&d=0&l=1&g=${Array.from({ length: 9 }, (_, i) => `ra30.${i * 5}.0.0.0`).join(',')}`);
  });
});

describe('Ungültige v=3-Adressen', () => {
  it('Grenzen: Anzahl je Liste, Länge, Version', () => {
    const siebzehnGeraete = Array.from({ length: 17 }, (_, i) => `at40.${-80 + i * 10}.0.0.0`).join(',');
    erwarteUngueltig(`v=3&r=4x1&w=&d=0&l=1&g=${siebzehnGeraete}&i=&o=`);
    const siebzehnWaende = Array.from({ length: 17 }, (_, i) => `${-80 + i * 10}.-10.${-80 + i * 10}.10`).join(',');
    erwarteUngueltig(`v=3&r=4x1&w=&d=0&l=1&g=&i=${siebzehnWaende}&o=`);
    const sechzehnWaende = Array.from({ length: 16 }, (_, i) => `${-80 + i * 10}.-10.${-80 + i * 10}.10`).join(',');
    expect(liesKonfiguration(`v=3&r=4x1&w=&d=0&l=1&g=&i=${sechzehnWaende}&o=`).status).toBe('ok');
    const siebzehnOeffnungen = Array.from({ length: 17 }, () => 'zl3030.vorne-0.5').join(',');
    erwarteUngueltig(`v=3&r=4x1&w=vorne-0&d=0&l=1&g=&i=&o=${siebzehnOeffnungen}`);
    const lang = `${KOPF3}g=&i=&o=`;
    erwarteUngueltig(lang + '&'.repeat(2001 - lang.length));
    erwarteUngueltig(`v=1&r=2x1&w=&d=0${'0'.repeat(401 - 'v=1&r=2x1&w=&d=0'.length)}`);
    erwarteUngueltig(`v=2&r=2x1&w=&d=0&l=1&g=${'at40.0.0.0.0,'.repeat(40).slice(0, 401 - 23)}`);
    erwarteUngueltig('v=4&r=2x1&w=&d=0&l=1&g=&i=&o=');
    erwarteUngueltig('v=3&r=2x1&w=&d=0&l=1&g=');
    erwarteUngueltig('v=3&r=2x1&w=&d=0&l=1&g=&i=');
    erwarteUngueltig('v=3&r=2x1&w=&d=0&l=1&g=&o=');
    erwarteUngueltig('v=2&r=2x1&w=&d=0&l=1&g=&i=&o=');
    erwarteUngueltig('v=3&r=2x1&w=&d=0&l=1&g=&i=&o=&i=');
    erwarteUngueltig('v=3&r=2x1&w=&d=0&l=1&g=&i=&o=&x=1');
  });

  it('Rauchrohr: kx ohne kz, an Nicht-Kessel, unter der Achse, über 60 dm, nicht kanonisch', () => {
    for (const g of [
      'ak30.0.0.0.0.a.5.a', 'ak30.0.0.0.0.a.a.5', 'at40.0.0.0.0.25.a.a', 'at40.0.0.0.0.a.a.a',
      'ak30.0.0.0.0.18.a.a', 'ak30.0.0.0.0.61.a.a', 'ak30.0.0.0.0.a.a.a', 'ak30.0.0.0.0.019.a.a',
      'ak30.0.0.0.0.-20.a.a', 'ak30.0.0.0.0.a.-0.5', 'ak30.0.0.0.0.a.1000.5', 'ak30.0.0.0.0.20.a',
      'ak30.0.0.0.0.20.a.a.a', 'ak30.0.0.0.0.b.a.a', 'ak30.0.0.0.0..a.a', 'ak30.0.0.0.0.20x.a.a',
    ]) {
      erwarteUngueltig(`${KOPF3}g=${g}&i=&o=`);
    }
    expect(liesKonfiguration(`${KOPF3}g=ak30.0.0.0.0.19.a.a&i=&o=`).status).toBe('ok');
    expect(liesKonfiguration(`${KOPF3}g=ak30.0.0.0.0.60.-999.999&i=&o=`).status).toBe('ok');
  });

  it('Innenwände: schräg, Länge 0, nicht normiert, außerhalb, auf einem Gerät, kaputtes Format', () => {
    for (const i of [
      '0.0.10.10', '0.0.0.0', '0.20.0.-20', '20.0.-20.0', '0.-31.0.31', '0.-20.0', '0.-20.0.20.0', '0.-20.0.-0',
      '0.-20.0.020', 'a.-20.0.20', '0.-20.0.20,', ',0.-20.0.20', '0.-20.0.20,,0.-20.0.20',
    ]) {
      erwarteUngueltig(`${KOPF3}g=&i=${i}&o=`);
    }
    erwarteUngueltig(`${KOPF3}g=ak150.-30.0.0.0&i=-30.-20.-30.20&o=`);
  });

  it('Öffnungen: ohne Wand, auf fehlender Innenwand, unbekanntes Modell, falsche Lage, kaputtes Format', () => {
    const kopf = 'v=3&r=2x1&w=vorne-0&d=0&l=1&g=&i=0.-20.0.20&o=';
    expect(liesKonfiguration(`${kopf}rt3522.vorne-0.30,tu1021.innen-0.20`).status).toBe('ok');
    for (const o of [
      'rt3522.vorne-1.30', 'tu1021.innen-5.20', 'tu1021.innen-1.20', 'tu1021.innen-01.20', 'tu1021.innen-.20',
      'rt3522.oben-0.30', 'rt3522.vorne-0.18', 'rt3522.vorne-0.30,rt3522.vorne-0.40', 'constructor.vorne-0.30',
      '__proto__.vorne-0.30', 'ak30.vorne-0.30', 'rt3522.vorne-0.-30', 'rt3522.vorne-0.-0', 'rt3522.vorne-0.030',
      'rt3522.vorne-0', 'rt3522.vorne-0.30.1', 'rt3522..30', 'rt3522.vorne-0.30,',
    ]) {
      erwarteUngueltig(`${kopf}${o}`);
    }
  });
});
