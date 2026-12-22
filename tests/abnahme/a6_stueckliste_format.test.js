// Verdeckte Abnahmetests (Tester) – A6 Stückliste mit Maßen, Zahlenformat (DESIGN §8, U+202F).
// Werte von Hand: L, B = Raster × 6,058; Grundfläche = L·B;
// umbauter Raum = L·B·(0,25 + 2,591) + Dachvolumen über der Wand (DIN 277, nur über der Grundfläche; geneigtes Dach 5°,
// Umbau 2026-12-21: Paneel 0,12 m senkrecht + Keil tan 5°, Pult bei einem Modul quer, sonst Sattel);
// Innenraum = (L − 0,30)·(B − 0,30)·2,30 (B2, lichte Höhe 1 Lage; Freigabe auftrag2-raumwerte).
// Dachfläche = Dachgrundriss mit Überständen / cos 5°: längs +0,30 (Ortgang je 0,15), quer +0,45 (Pult) bzw. +0,60 (Sattel).
// Zielort nach dem Aufdecken: tests/abnahme/a6_stueckliste_format.test.js
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, schalteWand, setzeDach, setzeAlleWaende,
} from '../../src/logik/konfiguration.js';
import {
  formatiereZahl, formatiereLaenge, formatiereFlaeche, formatiereRaum, formatiereMassPaar,
  formatiereKennung, wandMassText,
} from '../../src/logik/format.js';
import { berechneStueckliste, stuecklistenZeilen } from '../../src/logik/stueckliste.js';

const S = ' '; // schmales geschütztes Leerzeichen
const MAL = `${S}×${S}`;
const STRICH = '–';

function zufall(startwert) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEITEN = ['hinten', 'rechts', 'vorne', 'links'];
function erwarteteIds(x, z) {
  const ids = [];
  for (const s of SEITEN) {
    const n = s === 'hinten' || s === 'vorne' ? x : z;
    for (let i = 0; i < n; i++) ids.push(`${s}-${i}`);
  }
  return ids;
}
function mitWaenden(x, z, ids) {
  return ids.reduce((k, id) => schalteWand(k, id), erzeugeKonfiguration(x, z));
}
function vollMitDach(x, z) {
  return setzeDach(setzeAlleWaende(erzeugeKonfiguration(x, z)), true);
}
// Dachvolumen über der Wand je Plattengröße (rasterX x rasterZ), von Hand:
// quer = kürzere Richtung · 6,058 (bei Gleichstand z), entlang = längere Richtung · 6,058; Paneel senkrecht 0,12 / cos 5° = 0,1204584.
// Pult (quer 1 Modul), s = quer:      entlang·s·0,1204584 + ½·s·(s·tan 5°)·entlang
// Sattel (quer ≥ 2 Module), s = quer/2: dasselbe zweimal. Z. B. 3×2: s = 6,058, entlang 18,174:
//   2 · (18,174·6,058·0,1204584 + ½·6,058·(6,058·0,0874887)·18,174) = 2 · (13,262 + 29,177) = 84,877
const DACH_M3 = {
  '1x1': 14.146193450, '1x2': 28.292386900, '1x3': 42.438580349, '1x4': 56.584773799,
  '2x1': 28.292386900, '2x2': 56.584773799, '2x3': 84.877160699, '2x4': 113.169547598,
  '3x1': 42.438580349, '3x2': 84.877160699, '3x3': 171.080254784, '3x4': 228.107006378,
  '4x1': 56.584773799, '4x2': 113.169547598, '4x3': 228.107006378, '4x4': 381.946255145,
};
/** '1.361,25' → 1361.25 (unabhängiger Rückleser für deutsche Zahlen) */
function liesDeutsch(text) {
  return Number(text.replace(/\./g, '').replace(',', '.'));
}

describe('A6 Zahlenformat', () => {
  it('test_a6_formatiere_zahl_tausenderpunkt_und_komma', () => {
    expect(formatiereZahl(1234567.891, 3)).toBe('1.234.567,891');
    expect(formatiereZahl(0, 2)).toBe('0,00');
    expect(formatiereZahl(12.3, 3)).toBe('12,300');
    expect(formatiereZahl(999.4, 2)).toBe('999,40');
    expect(formatiereZahl(1000, 2)).toBe('1.000,00');
  });

  it('test_a6_einheiten_mit_schmalem_leerzeichen', () => {
    expect(formatiereLaenge(18.174)).toBe(`18,174${S}m`);
    expect(formatiereLaenge(24.232)).toBe(`24,232${S}m`);
    expect(formatiereFlaeche(220.196184)).toBe(`220,20${S}m²`);
    expect(formatiereFlaeche(146.797456)).toBe(`146,80${S}m²`);
    expect(formatiereRaum(1361.252809488)).toBe(`1.361,25${S}m³`);
    expect(formatiereRaum(340.313202372)).toBe(`340,31${S}m³`);
  });

  it('test_a6_masspaar_und_kennung_mit_schmalem_leerzeichen_um_das_malzeichen', () => {
    expect(formatiereMassPaar(24.232, 6.058)).toBe(`24,232${MAL}6,058${S}m`);
    expect(formatiereMassPaar(6.058, 18.174)).toBe(`6,058${MAL}18,174${S}m`);
    expect(formatiereKennung(3, 4)).toBe(`3${MAL}4`);
    expect(formatiereKennung(1, 3)).toBe(`1${MAL}3`);
    expect(wandMassText()).toBe(`6,058${MAL}2,591${S}m`);
  });

  it('test_a6_keine_normalen_leerzeichen_vor_einheit_oder_um_malzeichen', () => {
    const texte = [formatiereLaenge(6.058), formatiereFlaeche(36.7), formatiereRaum(85.9),
      formatiereMassPaar(18.174, 12.116), formatiereKennung(4, 4), wandMassText()];
    for (const t of texte) {
      expect(t, t).not.toMatch(/ (m|m²|m³)$/);
      expect(t, t).not.toMatch(/ ×|× /);
      expect(t, t).not.toMatch(/ /);
    }
  });
});

describe('A6 Stückliste (Zahlen)', () => {
  it('test_a6_stueckliste_3x2_drei_waende_ohne_dach', () => {
    const s = berechneStueckliste(mitWaenden(3, 2, ['rechts-1', 'hinten-0', 'hinten-1']));
    expect(s.rasterX).toBe(3);
    expect(s.rasterZ).toBe(2);
    expect(s.plattenLaenge_m).toBeCloseTo(18.174, 6);
    expect(s.plattenBreite_m).toBeCloseTo(12.116, 6);
    expect(s.plattenDicke_m).toBeCloseTo(0.25, 9);
    expect(s.anzahlWaende).toBe(3);
    expect(s.anzahlAbschnitte).toBe(10);
    expect(s.grundflaeche_m2).toBeCloseTo(220.196184, 6);
    expect(s.dachflaeche_m2).toBeNull();
    expect(s.umbauterRaum_m3).toBeNull();
    expect(s.innenraum_m3).toBeNull();
    expect(s.dach).toBe(false);
  });

  it('test_a6_stueckliste_mit_dach_3x2_4x1_1x3_3x4', () => {
    const faelle = [
      // Umbauter Raum = Fläche · 2,841 + Dachvolumen (Tabelle DACH_M3), z. B. 3×2: 220,196184 · 2,841 = 625,577359 + 84,877161 = 710,454519
      // Dachfläche z. B. 3×2 (Sattel): 18,474 · 12,716 / cos 5° = 235,812723; 4×1 (Pult): 24,532 · 6,508 / cos 5°.
      [3, 2, 220.196184, 235.812723, 710.454519443, 485.758123200, 10],
      [4, 1, 146.797456, 160.264109, 473.636346295, 316.941048800, 10],
      [1, 3, 110.098092, 120.688046, 355.227259721, 236.712531600, 8],
      [3, 4, 440.392368, 462.323047, 1479.261723866, 983.849306400, 14],
    ];
    for (const [x, z, a, d, v, i, n] of faelle) {
      const s = berechneStueckliste(vollMitDach(x, z));
      expect(s.grundflaeche_m2, `${x}x${z}`).toBeCloseTo(a, 6);
      expect(s.dachflaeche_m2, `${x}x${z}`).toBeCloseTo(d, 6);
      expect(s.umbauterRaum_m3, `${x}x${z}`).toBeCloseTo(v, 6);
      expect(s.innenraum_m3, `${x}x${z}`).toBeCloseTo(i, 6);
      expect(s.anzahlWaende).toBe(n);
      expect(s.anzahlAbschnitte).toBe(n);
      expect(s.dach).toBe(true);
    }
  });

  it('test_a6_stueckliste_live_nach_jeder_aenderung', () => {
    let k = erzeugeKonfiguration(1, 3);
    expect(berechneStueckliste(k).anzahlWaende).toBe(0);
    k = schalteWand(k, 'links-2');
    expect(berechneStueckliste(k).anzahlWaende).toBe(1);
    k = setzeAlleWaende(k);
    expect(berechneStueckliste(k).anzahlWaende).toBe(8);
    expect(berechneStueckliste(k).umbauterRaum_m3).toBeNull();
    k = setzeDach(k, true);
    expect(berechneStueckliste(k).umbauterRaum_m3).toBeCloseTo(355.227259721, 6);
    k = schalteWand(k, 'vorne-0');
    expect(berechneStueckliste(k).umbauterRaum_m3).toBeNull();
    expect(berechneStueckliste(k).innenraum_m3).toBeNull();
    expect(berechneStueckliste(k).dachflaeche_m2).toBeNull();
  });
});

describe('A6 Stücklisten-Zeilen (Texte)', () => {
  const BEZ = ['Plattenmaß', 'Wände', 'Grundfläche', 'Dachfläche', 'Umbauter Raum (brutto)',
    'Innenraum (lichte Maße)', 'Flachdach'];
  const SCHL = ['plattenmass', 'waende', 'grundflaeche', 'dachflaeche', 'umbauterRaum', 'innenraum',
    'flachdach'];

  it('test_a6_zeilen_1x3_voll_mit_dach_wortlaut', () => {
    const z = stuecklistenZeilen(berechneStueckliste(vollMitDach(1, 3)));
    expect(z.map((r) => r.schluessel)).toEqual(SCHL);
    expect(z.map((r) => r.bezeichnung)).toEqual(BEZ);
    const nach = Object.fromEntries(z.map((r) => [r.schluessel, r]));
    expect(nach.plattenmass.zahl).toBe(`6,058${MAL}18,174`);
    expect(nach.plattenmass.einheit).toBe('m');
    expect(nach.plattenmass.wert).toBe(`6,058${MAL}18,174${S}m`);
    expect(nach.waende.wert).toBe('8 / 8');
    expect(nach.grundflaeche.wert).toBe(`110,10${S}m²`);
    expect(nach.dachflaeche.wert).toBe(`120,69${S}m²`);
    expect(nach.umbauterRaum.wert).toBe(`355,23${S}m³`);
    expect(nach.innenraum.wert).toBe(`236,71${S}m³`);
    expect(nach.flachdach.wert).toBe('ja');
  });

  it('test_a6_zeilen_4x1_sieben_waende_ohne_dach_striche', () => {
    const k = mitWaenden(4, 1, erwarteteIds(4, 1).filter((id) => !['vorne-1', 'vorne-2', 'links-0'].includes(id)));
    const z = stuecklistenZeilen(berechneStueckliste(k));
    const nach = Object.fromEntries(z.map((r) => [r.schluessel, r]));
    expect(z).toHaveLength(7);
    expect(nach.plattenmass.wert).toBe(`24,232${MAL}6,058${S}m`);
    expect(nach.waende.wert).toBe('7 / 10');
    expect(nach.grundflaeche.wert).toBe(`146,80${S}m²`);
    for (const s of ['dachflaeche', 'umbauterRaum', 'innenraum']) {
      expect(nach[s].zahl, s).toBe(STRICH);
      expect(nach[s].einheit, s).toBe('');
      expect(nach[s].wert, s).toBe(STRICH);
    }
    expect(nach.flachdach.wert).toBe('nein');
  });

  it('test_a6_zeilen_3x4_tausenderpunkt', () => {
    const nach = Object.fromEntries(stuecklistenZeilen(berechneStueckliste(vollMitDach(3, 4)))
      .map((r) => [r.schluessel, r]));
    expect(nach.umbauterRaum.wert).toBe(`1.479,26${S}m³`);
    expect(nach.innenraum.wert).toBe(`983,85${S}m³`);
    expect(nach.grundflaeche.wert).toBe(`440,39${S}m²`);
  });

  it('test_a6_eigenschaft_stueckliste_folgt_formeln_fuer_400_zufallsfaelle', () => {
    const rnd = zufall(42);
    for (let n = 0; n < 400; n++) {
      const x = 1 + Math.floor(rnd() * 4);
      const z = 1 + Math.floor(rnd() * 4);
      const alle = erwarteteIds(x, z);
      let k = mitWaenden(x, z, alle.filter(() => rnd() < 0.7));
      const istVoll = k.waende.length === alle.length;
      if (istVoll && rnd() < 0.6) k = setzeDach(k, true);
      const s = berechneStueckliste(k);
      const L = x * 6.058;
      const B = z * 6.058;
      expect(s.plattenLaenge_m).toBeCloseTo(L, 9);
      expect(s.plattenBreite_m).toBeCloseTo(B, 9);
      expect(s.grundflaeche_m2).toBeCloseTo(L * B, 9);
      expect(s.anzahlAbschnitte).toBe(2 * (x + z));
      expect(s.anzahlWaende).toBe(k.waende.length);
      const zeilen = Object.fromEntries(stuecklistenZeilen(s).map((r) => [r.schluessel, r]));
      expect(zeilen.waende.wert).toBe(`${k.waende.length} / ${2 * (x + z)}`);
      expect(Math.abs(liesDeutsch(zeilen.grundflaeche.zahl) - L * B)).toBeLessThanOrEqual(0.005 + 1e-9);
      if (k.dach) {
        const V = L * B * (0.25 + 2.591) + DACH_M3[`${x}x${z}`];
        const I = (L - 0.3) * (B - 0.3) * 2.3;
        const quer = Math.min(L, B);
        const D = ((Math.max(L, B) + 0.3) * (quer + (Math.min(x, z) === 1 ? 0.45 : 0.6))) / Math.cos((5 * Math.PI) / 180);
        expect(s.dachflaeche_m2).toBeCloseTo(D, 9);
        expect(s.umbauterRaum_m3).toBeCloseTo(V, 9);
        expect(s.innenraum_m3).toBeCloseTo(I, 9);
        expect(s.innenraum_m3).toBeLessThan(s.umbauterRaum_m3); // Plausibilität: licht < brutto
        expect(Math.abs(liesDeutsch(zeilen.umbauterRaum.zahl) - V)).toBeLessThanOrEqual(0.005 + 1e-9);
        expect(Math.abs(liesDeutsch(zeilen.innenraum.zahl) - I)).toBeLessThanOrEqual(0.005 + 1e-9);
        expect(zeilen.flachdach.wert).toBe('ja');
      } else {
        expect(s.dachflaeche_m2).toBeNull();
        expect(s.umbauterRaum_m3).toBeNull();
        expect(s.innenraum_m3).toBeNull();
        expect(zeilen.umbauterRaum.wert).toBe(STRICH);
        expect(zeilen.flachdach.wert).toBe('nein');
      }
    }
  });
});
