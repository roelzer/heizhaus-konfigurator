import { describe, it, expect } from 'vitest';
import { modelle, eintrag, quelle } from '../../src/katalog/katalog.js';

const KESSEL = [
  'ak30', 'ak50', 'ak60', 'ak75', 'ak100', 'ak150', 'ak200', 'ak300', 'ak400', 'ak500', 'ak600', 'ak800', 'ak1000',
  'ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100',
];
const MULTIZYKLONE = ['mc202', 'mc203', 'mc204', 'mc304'];
const BEHAELTER = ['at40', 'at240', 'at400', 'at900'];

// Einbringmaß B/L/H, Gebläsehöhe, Rauchrohr-Ø, Raumhöhe, Gewicht, kW, Multizyklon, Asche-l, Lage,
// Gebläse-Fläche, Aschetür Länge × Tiefe (Bauplan P7, Recherche 1.2–1.6)
const KESSEL_TABELLE = {
  ak30: [680, 1440, 1610, 1978, 200, 2150, 900, 30, null, 40, 'seitlich', 800, 800, 800],
  ak50: [680, 1640, 1610, 1978, 200, 2150, 1000, 50, null, 40, 'seitlich', 800, 800, 800],
  ak60: [680, 1840, 1610, 1978, 200, 2150, 1150, 60, null, 40, 'seitlich', 800, 800, 800],
  ak75: [890, 1595, 1670, 1982, 200, 2150, 1400, 75, null, 40, 'seitlich', 800, 800, 800],
  ak100: [890, 1845, 1670, 1982, 250, 2150, 1500, 100, null, 40, 'seitlich', 800, 800, 800],
  ak150: [1400, 2180, 1780, 2405, 300, 2550, 2570, 150, 'mc202', 400, 'seitlich', 800, 1500, 1400],
  ak200: [1400, 2680, 1780, 2405, 300, 2550, 3108, 200, 'mc202', 400, 'seitlich', 800, 1500, 1400],
  ak300: [1700, 3030, 1990, 2592, 350, 2800, 5400, 300, 'mc203', 400, 'seitlich', 800, 1500, 1400],
  ak400: [1700, 3530, 1990, 2592, 400, 2800, 6200, 400, 'mc203', 400, 'seitlich', 800, 1500, 1400],
  ak500: [1700, 3830, 1990, 2592, 400, 2800, 6800, 500, 'mc203', 400, 'seitlich', 800, 1500, 1400],
  ak600: [1960, 4000, 2060, 2703, 500, 2900, 8500, 600, 'mc204', 400, 'seitlich', 800, 1500, 1400],
  ak800: [1960, 4700, 2060, 2703, 500, 2900, 9900, 800, 'mc204', 400, 'seitlich', 800, 1500, 1400],
  ak1000: [2500, 4950, 2650, 3643, 600, 3900, 14000, 910, 'mc304', 900, 'seitlich', 1500, 4000, 1600],
  ra30: [775, 1300, 1440, 1795, 200, 2000, 770, 30, null, 40, 'hinten', 800, 1300, 1200],
  ra40: [775, 1500, 1440, 1795, 200, 2000, 860, 40, null, 40, 'hinten', 800, 1500, 1200],
  ra50: [775, 1500, 1440, 1795, 200, 2000, 860, 50, null, 40, 'hinten', 800, 1500, 1200],
  ra60: [775, 1700, 1440, 1795, 200, 2000, 950, 60, null, 40, 'hinten', 800, 1700, 1200],
  ra75: [925, 1750, 1550, 1867, 200, 2000, 1300, 75, null, 40, 'hinten', 800, 1200, 1200],
  ra100: [925, 2050, 1550, 1867, 250, 2000, 1470, 100, null, 40, 'hinten', 800, 1200, 1200],
};

// A · B mit Anbauteilen · Einschubabstand · Wandstreifen · Mindestmaß Ascheseite · Überstand hinten
const AUFSTELLUNG = {
  ak30: [1385, 850, 1150, 300, 890, null],
  ak50: [1585, 850, 1150, 300, 890, null],
  ak60: [1785, 850, 1150, 300, 890, null],
  ak75: [1690, 1084, 1200, 300, 890, null],
  ak100: [1940, 1084, 1200, 300, 890, null],
  ak150: [2380, 1562, 1328, 400, 1400, null],
  ak200: [2880, 1562, 1328, 400, 1400, null],
  ak300: [3330, 1884, 1700, 400, 2000, null],
  ak400: [3830, 1884, 1700, 400, 2000, null],
  ak500: [4130, 1884, 1700, 400, 2000, null],
  ak600: [4241, 2146, 1800, 400, 2000, null],
  ak800: [4941, 2146, 1800, 400, 2000, null],
  ak1000: [4875, 2611, 2300, 400, 2500, null],
  ra30: [1300, 775, 1000, 300, null, 700],
  ra40: [1500, 775, 1000, 300, null, 700],
  ra50: [1500, 775, 1000, 300, null, 700],
  ra60: [1700, 775, 1000, 300, null, 700],
  ra75: [1750, 925, 1000, 300, null, 700],
  ra100: [2050, 925, 1000, 300, null, 700],
};
const GESCHAETZT_AUFSTELLUNG = {
  einschub: ['ak75', 'ak100', 'ra30', 'ra40', 'ra50', 'ra60', 'ra75', 'ra100'],
  aufstellBreite: ['ra75', 'ra100'],
  ueberstand: ['ra75', 'ra100'],
};

// B/L/H · Raumhöhe · kg · von–bis kW
const MULTIZYKLON_TABELLE = {
  mc202: [910, 1023, 1940, 2800, 580, 150, 200],
  mc203: [1025, 1212, 2580, 3200, 700, 250, 500],
  mc204: [1025, 1512, 2580, 3500, 1050, 600, 800],
  mc304: [1400, 1530, 3200, 4200, 1230, 1000, 1000],
};
// Volumen · Form · B/L/H
const BEHAELTER_TABELLE = {
  at40: [40, 'zylinder', 400, 400, 500],
  at240: [240, 'fahrbar', 580, 730, 1070],
  at400: [400, 'fahrbar', 800, 1000, 900],
  at900: [900, 'fahrbar', 1100, 1400, 1100],
};

const wert = (feld) => feld.wert;
// Übergang Auftrag 3 (A3-T1): der Katalog bekommt neue Gerätetypen; diese Tests prüfen nur die drei bisherigen.
const BISHERIGE_TYPEN = ['kessel', 'multizyklon', 'aschebehaelter'];
const bisherige = () => modelle().filter((m) => BISHERIGE_TYPEN.includes(eintrag(m).typ));

describe('Gerätekatalog (src/katalog/katalog.js)', () => {
  it('test_a14_modellliste: die 27 bisherigen Modelle in fester Reihenfolge, vorn in der Liste', () => {
    expect(bisherige()).toEqual([...KESSEL, ...MULTIZYKLONE, ...BEHAELTER]);
    expect(modelle().slice(0, 27)).toEqual([...KESSEL, ...MULTIZYKLONE, ...BEHAELTER]);
  });

  it('test_f1_tabelle_alle_modelle: alle Kesselfelder gegen die Tabelle aus der Recherche', () => {
    for (const modell of KESSEL) {
      const [b, l, h, gebl, rohr, raum, kg, kw, mz, asche, lage, geblFl, tuerL, tuerT] = KESSEL_TABELLE[modell];
      const [a, bAuf, einschub, streifen, mindest, ueberstand] = AUFSTELLUNG[modell];
      const e = eintrag(modell);
      const ist = [
        e.typ, wert(e.breite_mm), wert(e.laenge_mm), wert(e.hoehe_mm), wert(e.hoeheGeblaese_mm), wert(e.abgasrohr_mm),
        wert(e.raumhoeheMin_mm), wert(e.gewicht_kg), wert(e.leistung_kw), e.multizyklon, wert(e.ascheVolumen_l),
        e.aschebehaelterLage, wert(e.wartung.geblaese_mm), wert(e.wartung.aschetuerLaenge_mm), wert(e.wartung.aschetuerTiefe_mm),
        wert(e.aufstellLaenge_mm), wert(e.aufstellBreite_mm), wert(e.wartung.einschubAbstand_mm),
        wert(e.wartung.wandstreifenTiefe_mm),
        e.wartung.mindestmassAscheseite_mm === null ? null : wert(e.wartung.mindestmassAscheseite_mm),
        e.ascheUeberstandHinten_mm === null ? null : wert(e.ascheUeberstandHinten_mm),
      ];
      expect(ist, modell).toEqual([
        'kessel', b, l, h, gebl, rohr, raum, kg, kw, mz, asche, lage, geblFl, tuerL, tuerT,
        a, bAuf, einschub, streifen, mindest, ueberstand,
      ]);
    }
  });

  it('test_f1_bezeichnungen: Anzeigenamen', () => {
    // Übergang Auftrag 3 (AE-42): heute „RHK-AK 150 P“, nach A3-T1 „Heizkessel 150 kW“ mit herstellerTyp „RHK-AK 150 P“.
    expect(['RHK-AK 150 P', 'Heizkessel 150 kW']).toContain(eintrag('ak150').bezeichnung);
    expect(eintrag('ak150').herstellerTyp ?? eintrag('ak150').bezeichnung).toBe('RHK-AK 150 P');
    expect(['RHK-AK 1000 P', 'Heizkessel 910 kW']).toContain(eintrag('ak1000').bezeichnung);
    expect(eintrag('ak1000').herstellerTyp ?? eintrag('ak1000').bezeichnung).toBe('RHK-AK 1000 P');
    expect(eintrag('ra30').bezeichnung).toBe('HSK-RA 30 P');
    expect(eintrag('mc202').bezeichnung).toBe('Multizyklon MC202');
    expect(eintrag('at400').bezeichnung).toBe('Aschebehälter 400 l');
    expect(eintrag('ak150').baureihe).toBe('RHK-AK');
    expect(eintrag('ra100').baureihe).toBe('HSK-RA');
  });

  it('test_f3_multizyklon: Maße, Raumhöhe, Gewicht und Leistungsspanne aller vier Multizyklone', () => {
    for (const modell of MULTIZYKLONE) {
      const [b, l, h, raum, kg, von, bis] = MULTIZYKLON_TABELLE[modell];
      const e = eintrag(modell);
      expect([e.typ, wert(e.breite_mm), wert(e.laenge_mm), wert(e.hoehe_mm), wert(e.raumhoeheMin_mm), wert(e.gewicht_kg),
        wert(e.fuerLeistungVon_kw), wert(e.fuerLeistungBis_kw)], modell)
        .toEqual(['multizyklon', b, l, h, raum, kg, von, bis]);
      // Bei MC203/MC204 ist die Raumhöhe der obere Wert einer Spanne (3100–3200, 3300–3500).
      expect(e.raumhoeheMin_mm.geschaetzt, modell).toBe(modell === 'mc203' || modell === 'mc204');
      if (e.raumhoeheMin_mm.geschaetzt) expect(e.raumhoeheMin_mm.herleitung).toBe('Variante 40-l-Tonne, auf der sicheren Seite');
    }
  });

  it('test_f3_zuordnung_im_katalog: ohne Multizyklon unter 150 kW, sonst Spanne enthält die Typgröße', () => {
    for (const modell of KESSEL) {
      const e = eintrag(modell);
      // Typgröße = Zahl im Namen (ak1000 → 1000), nicht die Nennleistung (ak1000 hat 910 kW).
      const typgroesse_kw = Number(modell.slice(2));
      if (typgroesse_kw < 150) {
        expect(e.multizyklon, modell).toBeNull();
      } else {
        const mz = eintrag(e.multizyklon);
        expect(mz.typ).toBe('multizyklon');
        expect(wert(mz.fuerLeistungVon_kw)).toBeLessThanOrEqual(typgroesse_kw);
        expect(wert(mz.fuerLeistungBis_kw)).toBeGreaterThanOrEqual(typgroesse_kw);
      }
    }
  });

  it('test_f5_aschevolumen: Aschebehälter – Volumen, Form, geschätzte Maße mit Herleitung, kein Gewicht', () => {
    for (const modell of BEHAELTER) {
      const [volumen, form, b, l, h] = BEHAELTER_TABELLE[modell];
      const e = eintrag(modell);
      expect([e.typ, wert(e.volumen_l), e.form, wert(e.breite_mm), wert(e.laenge_mm), wert(e.hoehe_mm)], modell)
        .toEqual(['aschebehaelter', volumen, form, b, l, h]);
      expect(e.volumen_l.geschaetzt).toBe(false);
      for (const feld of [e.breite_mm, e.laenge_mm, e.hoehe_mm]) {
        expect(feld.geschaetzt).toBe(true);
        expect(feld.herleitung.trim()).not.toBe('');
      }
      expect('gewicht_kg' in e).toBe(false);
    }
  });

  it('test_katalog_plausibel: Höhen, Volumen, Gewichte und Wartungsmaße passen zueinander', () => {
    for (const modell of bisherige()) {
      const e = eintrag(modell);
      if (e.typ === 'kessel') {
        expect(wert(e.hoehe_mm)).toBeLessThan(wert(e.raumhoeheMin_mm));
        expect(wert(e.hoeheGeblaese_mm)).toBeLessThan(wert(e.raumhoeheMin_mm));
        expect(wert(e.gewicht_kg)).toBeGreaterThan(0);
        expect(wert(e.aufstellBreite_mm)).toBeGreaterThanOrEqual(wert(e.breite_mm));
        expect(wert(e.wartung.einschubAbstand_mm)).toBeGreaterThan(wert(e.wartung.wandstreifenTiefe_mm));
        if (e.baureihe === 'RHK-AK') {
          expect(wert(e.wartung.mindestmassAscheseite_mm)).toBeGreaterThanOrEqual(wert(e.wartung.aschetuerTiefe_mm));
        }
      } else if (e.typ === 'multizyklon') {
        expect(wert(e.hoehe_mm)).toBeLessThan(wert(e.raumhoeheMin_mm));
        expect(wert(e.gewicht_kg)).toBeGreaterThan(0);
      } else {
        expect(e.typ, modell).toBe('aschebehaelter');
        const b = wert(e.breite_mm);
        const l = wert(e.laenge_mm);
        const h = wert(e.hoehe_mm);
        const aussenvolumen_l = (e.form === 'zylinder' ? (Math.PI / 4) * b * l * h : b * l * h) / 1e6;
        expect(aussenvolumen_l).toBeGreaterThanOrEqual(wert(e.volumen_l));
      }
    }
  });

  it('test_f4_geschaetzte_aufstellwerte: genau die in der Recherche als unsicher genannten Werte sind geschätzt', () => {
    for (const modell of KESSEL) {
      const e = eintrag(modell);
      const w = e.wartung.einschubAbstand_mm;
      expect(w.geschaetzt, `${modell} einschub`).toBe(GESCHAETZT_AUFSTELLUNG.einschub.includes(modell));
      expect(e.aufstellBreite_mm.geschaetzt, `${modell} breite`).toBe(GESCHAETZT_AUFSTELLUNG.aufstellBreite.includes(modell));
      if (w.geschaetzt) expect(w.herleitung.trim()).not.toBe('');
      if (e.ascheUeberstandHinten_mm !== null) {
        expect(e.ascheUeberstandHinten_mm.geschaetzt, `${modell} überstand`).toBe(GESCHAETZT_AUFSTELLUNG.ueberstand.includes(modell));
      }
    }
    expect(eintrag('ak75').wartung.einschubAbstand_mm.herleitung).toBe('aus Maßstab der Zeichnung, Nachtrag R1');
  });

  it('test_a14_quellen: jede genannte Quelle ist nachschlagbar, Schätzung hat den vorgesehenen Titel', () => {
    expect(quelle('H-AK30')).toMatchObject({ titel: expect.any(String), url: expect.stringContaining('rhk-ak-30-60p.pdf'), stand: expect.any(String) });
    expect(quelle('SCHAETZUNG').titel).toBe('Schätzung, Architekt 2026-12-03, vom Fachprüfer zu prüfen');
    for (const kuerzel of ['H-AK30', 'H-AK70', 'H-AK150', 'H-AK250', 'H-AK600', 'H-AK1000', 'H-RA30', 'H-RA70', 'H-WEB', 'SCHAETZUNG']) {
      expect(quelle(kuerzel).titel).not.toBe('');
    }
    expect(() => quelle('constructor')).toThrow(Error);
    expect(() => quelle('gibt-es-nicht')).toThrow(Error);
  });

  it('test_a14_eintrag_unbekannt: fremde Namen werfen, Rückgaben sind eingefroren', () => {
    for (const fremd of ['xx', 'constructor', '__proto__', 'toString', 42, undefined, null]) {
      expect(() => eintrag(fremd), String(fremd)).toThrow(/^Unbekanntes Gerät: /);
    }
    expect(Object.isFrozen(modelle())).toBe(true);
    const e = eintrag('ak150');
    expect(Object.isFrozen(e)).toBe(true);
    expect(Object.isFrozen(e.breite_mm)).toBe(true);
    expect(Object.isFrozen(e.wartung)).toBe(true);
    expect(Object.isFrozen(quelle('H-AK30'))).toBe(true);
  });
});
