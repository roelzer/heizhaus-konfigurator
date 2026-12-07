// Katalog Auftrag 3 (AE-41, AE-42, AE-47): Kesselnamen, ausgemusterte HSK-RA, neue Bauteile, Öffnungen.
// Erwartete Werte von Hand aus dem Bauplan A3-T1 (Abschnitt „Katalog“) übernommen.
import { describe, it, expect } from 'vitest';
import {
  modelle, eintrag, quelle, angeboteneModelle, oeffnungsModelle, oeffnungEintrag,
} from '../../src/katalog/katalog.js';
import { geraeteMax, innenwaendeMax, oeffnungenMax } from '../../src/masse.js';

const RA = ['ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100'];
// Kessel → Name, Herstellertyp, Rauchrohr-Achse (F9, geschätzt)
const KESSEL = {
  ak30: ['Heizkessel 30 kW', 'RHK-AK 30 P', 1850],
  ak50: ['Heizkessel 50 kW', 'RHK-AK 50 P', 1850],
  ak60: ['Heizkessel 60 kW', 'RHK-AK 60 P', 1850],
  ak75: ['Heizkessel 75 kW', 'RHK-AK 75 P', 1850],
  ak100: ['Heizkessel 100 kW', 'RHK-AK 100 P', 1850],
  ak150: ['Heizkessel 150 kW', 'RHK-AK 150 P', 2100],
  ak200: ['Heizkessel 200 kW', 'RHK-AK 200 P', 2100],
  ak300: ['Heizkessel 300 kW', 'RHK-AK 300 P', 2300],
  ak400: ['Heizkessel 400 kW', 'RHK-AK 400 P', 2300],
  ak500: ['Heizkessel 500 kW', 'RHK-AK 500 P', 2300],
  ak600: ['Heizkessel 600 kW', 'RHK-AK 600 P', 2350],
  ak800: ['Heizkessel 800 kW', 'RHK-AK 800 P', 2350],
  ak1000: ['Heizkessel 910 kW', 'RHK-AK 1000 P', 3150],
};
// Modell → Typ, Bezeichnung, B, L, H (mm)
const NEUE_GERAETE = {
  pu2000: ['puffer', 'Puffer 2000 l', 1200, 1200, 2490],
  pu5000: ['puffer', 'Puffer 5000 l', 1600, 1600, 2800],
  pu10000: ['puffer', 'Puffer 10000 l', 1600, 1600, 5300],
  vt2000: ['verteiler', 'Verteiler 2,0 m', 400, 2000, 800],
  dh400: ['druckhaltung', 'Druckhaltung 400 l', 800, 1200, 1650],
  sb2660: ['schubboden', 'Schubboden 2,6 × 6 m', 2600, 6000, 300],
  sb4060: ['schubboden', 'Schubboden 4 × 6 m', 4000, 6000, 300],
  sn200: ['schnecke', 'Förderschnecke 200, 3 m', 400, 3000, 400],
  sn250: ['schnecke', 'Förderschnecke 250, 6 m', 450, 6000, 450],
  zr200: ['zellenradschleuse', 'Zellenradschleuse 200', 500, 500, 700],
  zr250: ['zellenradschleuse', 'Zellenradschleuse 250', 600, 600, 800],
  bt3000: ['befuelltrog', 'Befülltrog 3 m', 1500, 3000, 800],
  ha3: ['hydraulikaggregat', 'Hydraulikaggregat 3 kW', 600, 1000, 900],
};
// Modell → Typ, Bezeichnung, B, H (mm)
const OEFFNUNGEN = {
  rt3022: ['rolltor', 'Rolltor 3,00 × 2,20 m', 3000, 2200],
  rt3522: ['rolltor', 'Rolltor 3,50 × 2,20 m', 3500, 2200],
  rt4522: ['rolltor', 'Rolltor 4,50 × 2,20 m', 4500, 2200],
  rt3530: ['rolltor', 'Rolltor 3,50 × 3,00 m', 3500, 3000],
  rt4540: ['rolltor', 'Rolltor 4,50 × 4,00 m', 4500, 4000],
  st3022: ['sektionaltor', 'Sektionaltor 3,00 × 2,20 m', 3000, 2200],
  st3530: ['sektionaltor', 'Sektionaltor 3,50 × 3,00 m', 3500, 3000],
  tu1021: ['tuer', 'Tür 1,00 × 2,10 m', 1000, 2100],
  tu2021: ['tuer', 'Tür zweiflügelig 2,00 × 2,10 m', 2000, 2100],
  zl3030: ['zuluft', 'Zuluft 30 × 30 cm', 300, 300],
  zl5050: ['zuluft', 'Zuluft 50 × 50 cm', 500, 500],
  al3030: ['abluft', 'Abluft 30 × 30 cm', 300, 300],
  al5050: ['abluft', 'Abluft 50 × 50 cm', 500, 500],
};

describe('Katalog Auftrag 3', () => {
  it('test_a28_katalog: alle ak* heißen „Heizkessel {kW} kW“, Herstellertyp und Rauchrohr-Achse (geschätzt, Quelle wie abgasrohr)', () => {
    for (const [modell, [name, typ, achse]] of Object.entries(KESSEL)) {
      const e = eintrag(modell);
      expect([e.bezeichnung, e.herstellerTyp, e.rauchrohrAchse_mm.wert], modell).toEqual([name, typ, achse]);
      expect(e.rauchrohrAchse_mm.geschaetzt, modell).toBe(true);
      expect(e.rauchrohrAchse_mm.herleitung, modell).toBe('Achshöhe = Anschlusshöhe am Kamin, F9');
      expect(e.rauchrohrAchse_mm.quelle, modell).toBe(e.abgasrohr_mm.quelle);
    }
  });

  it('test_a28_katalog: HSK-RA ausgemustert, sonst unverändert; angeboteneModelle ohne ra* in Dateireihenfolge', () => {
    for (const modell of RA) {
      expect(eintrag(modell).ausgemustert, modell).toBe(true);
      expect(eintrag(modell).bezeichnung).toMatch(/^HSK-RA \d+ P$/);
    }
    expect(eintrag('ak150').ausgemustert).toBeUndefined();
    const angeboten = angeboteneModelle();
    expect(angeboten.length).toBe(modelle().length - 6);
    expect(angeboten).toEqual(modelle().filter((m) => !RA.includes(m)));
    expect(Object.isFrozen(angeboten)).toBe(true);
  });

  it('test_a28_katalog: neue Geräte nach at900 in Bauplan-Reihenfolge, Maße geschätzt mit Quelle SCHAETZUNG-A3', () => {
    const ab = modelle().indexOf('at900') + 1;
    expect(modelle().slice(ab)).toEqual(Object.keys(NEUE_GERAETE));
    for (const [modell, [typ, name, b, l, h]] of Object.entries(NEUE_GERAETE)) {
      const e = eintrag(modell);
      expect([e.typ, e.bezeichnung, e.breite_mm.wert, e.laenge_mm.wert, e.hoehe_mm.wert], modell).toEqual([typ, name, b, l, h]);
      for (const feld of [e.breite_mm, e.laenge_mm, e.hoehe_mm]) {
        expect(feld.quelle, modell).toBe('SCHAETZUNG-A3');
        expect(feld.geschaetzt, modell).toBe(true);
        expect(feld.herleitung.trim(), modell).not.toBe('');
      }
    }
    expect([eintrag('pu2000').volumen_l.wert, eintrag('pu5000').volumen_l.wert, eintrag('pu10000').volumen_l.wert]).toEqual([2000, 5000, 10000]);
    expect(eintrag('pu5000').volumen_l).toMatchObject({ geschaetzt: false, stelle: 'Nenngröße' });
  });

  it('test_a28_katalog: Grundfläche jeder neuen Gerätegröße passt in eine Wandlänge (außer Schubböden und Schnecke 6 m mit 6000 mm)', () => {
    for (const modell of Object.keys(NEUE_GERAETE)) {
      const e = eintrag(modell);
      const groesster_mm = Math.max(e.breite_mm.wert, e.laenge_mm.wert);
      // 6000 mm passen nur in Häuser ab 2 Wandlängen in dieser Richtung (Innenlänge 1 Modul 5758 mm).
      if (e.typ === 'schubboden' || modell === 'sn250') expect(groesster_mm, modell).toBe(6000);
      else expect(groesster_mm, modell).toBeLessThanOrEqual(5758);
    }
  });

  it('test_a28_katalog: oeffnungsModelle 13 Einträge, Felder laut Bauplan, geschätzt mit Herleitung', () => {
    expect(oeffnungsModelle()).toEqual(Object.keys(OEFFNUNGEN));
    for (const [modell, [typ, name, b, h]] of Object.entries(OEFFNUNGEN)) {
      const o = oeffnungEintrag(modell);
      expect([o.typ, o.bezeichnung, o.breite_mm.wert, o.hoehe_mm.wert], modell).toEqual([typ, name, b, h]);
      for (const feld of [o.breite_mm, o.hoehe_mm]) {
        expect(feld).toMatchObject({ quelle: 'SCHAETZUNG-A3', geschaetzt: true });
        expect(feld.herleitung.trim()).not.toBe('');
      }
    }
    expect(Object.isFrozen(oeffnungEintrag('rt3522'))).toBe(true);
    expect(Object.isFrozen(oeffnungEintrag('rt3522').breite_mm)).toBe(true);
    expect(Object.isFrozen(oeffnungsModelle())).toBe(true);
  });

  it('test_a28_katalog: oeffnungEintrag nimmt nur eigene Schlüssel; Geräte und Öffnungen bleiben getrennt', () => {
    for (const fremd of ['constructor', '__proto__', 'toString', 'ak150', '', 42, undefined, null]) {
      expect(() => oeffnungEintrag(fremd), String(fremd)).toThrow(/^Unbekannte Öffnung: /);
    }
    expect(() => eintrag('rt3522')).toThrow(/^Unbekanntes Gerät: /);
    expect(modelle()).not.toContain('rt3522');
  });

  it('test_a28_katalog: neue Quellen SCHAETZUNG-A3 und H-AUSTRAG', () => {
    expect(quelle('SCHAETZUNG-A3')).toEqual({
      titel: 'Schätzung Auftrag 3 (F15–F17, Recherche 2026-12-07), von Simon mit Lücken bestätigt',
      url: '',
      stand: '2026-12-07',
    });
    expect(quelle('H-AUSTRAG')).toEqual({
      titel: 'Heizomat Austragungstechnik',
      url: 'https://www.heizomat.de/heizomat/austragungstechnik',
      stand: '2026-12-07',
    });
  });

  it('test_a24_masse: Höchstzahlen 16 für Geräte, Innenwände und Öffnungen', () => {
    expect([geraeteMax, innenwaendeMax, oeffnungenMax]).toEqual([16, 16, 16]);
  });
});
