// Verdeckte Abnahmetests (Tester) – reine Funktionen der 3D-Ansicht:
// A3/A5 Treffer-Entscheidung (AE-11, Toleranzen aus tokens.json), Tipp vs. Drehen;
// A13 Animationsfortschritt (reduzierte Bewegung), Maßketten, Seitenbuchstaben; A7 Schriftfeld-Schnitt.
// Zielort nach dem Aufdecken: tests/abnahme/a3_a5_a13_ansicht_rein.test.js
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { istTipp, waehleStrahlTreffer, entscheideTreffer } from '../../src/ansicht3d/treffer.js';
import { fortschritt } from '../../src/ansicht3d/animation.js';
import { masskettenLage, seitenLabelLage } from '../../src/ansicht3d/beschriftung.js';
import { schneidetSchriftfeld } from '../../src/ansicht3d/bildaufnahme.js';

const S = ' ';

describe('A5 Tipp oder Drehen', () => {
  it('test_a5_tipp_nur_bei_kleiner_bewegung_kurzer_dauer_und_einem_finger', () => {
    expect(istTipp({ bewegung_px: 5, dauer_ms: 300, fingerAnzahl: 1 })).toBe(true);
    expect(istTipp({ bewegung_px: 8, dauer_ms: 450, fingerAnzahl: 1 })).toBe(true); // Grenze eingeschlossen
    expect(istTipp({ bewegung_px: 8.5, dauer_ms: 100, fingerAnzahl: 1 })).toBe(false); // Wischen endet über Kante
    expect(istTipp({ bewegung_px: 0, dauer_ms: 451, fingerAnzahl: 1 })).toBe(false);
    expect(istTipp({ bewegung_px: 0, dauer_ms: 100, fingerAnzahl: 2 })).toBe(false); // zwei Finger setzen nie
    expect(istTipp({ bewegung_px: 40, dauer_ms: 1200, fingerAnzahl: 1 })).toBe(false);
  });
});

describe('A3 Strahltreffer (AE-11)', () => {
  it('test_a3_nichts_getroffen_null', () => {
    expect(waehleStrahlTreffer([])).toBeNull();
  });

  it('test_a3_tipp_aufs_dach_oder_die_platte_ist_blockiert', () => {
    expect(waehleStrahlTreffer([{ art: 'dach', abstand_m: 3 }])).toBe('blockiert');
    expect(waehleStrahlTreffer([{ art: 'platte', abstand_m: 5 }])).toBe('blockiert');
    // Band liegt hinter dem Dach → zählt nicht
    expect(waehleStrahlTreffer([
      { art: 'band', kantenId: 'rechts-1', abstand_m: 7 },
      { art: 'dach', abstand_m: 3 },
    ])).toBe('blockiert');
  });

  it('test_a3_tipp_durch_geist_auf_band_waehlt_band', () => {
    const treffer = [
      { art: 'geist', kantenId: 'vorne-2', abstand_m: 2 },
      { art: 'band', kantenId: 'hinten-1', abstand_m: 4 },
      { art: 'platte', abstand_m: 4.5 },
    ];
    expect(waehleStrahlTreffer(treffer)).toBe('hinten-1');
    expect(waehleStrahlTreffer([treffer[2], treffer[1], treffer[0]])).toBe('hinten-1'); // Eingabe unsortiert
  });

  it('test_a3_naechstes_band_gewinnt', () => {
    expect(waehleStrahlTreffer([
      { art: 'band', kantenId: 'links-0', abstand_m: 9 },
      { art: 'band', kantenId: 'links-1', abstand_m: 6 },
      { art: 'platte', abstand_m: 9.5 },
    ])).toBe('links-1');
  });

  it('test_a3_geist_vor_wand_waehlt_geist_wand_allein_waehlt_wand', () => {
    expect(waehleStrahlTreffer([
      { art: 'wand', kantenId: 'links-0', abstand_m: 6 },
      { art: 'geist', kantenId: 'vorne-1', abstand_m: 3 },
    ])).toBe('vorne-1');
    expect(waehleStrahlTreffer([
      { art: 'wand', kantenId: 'links-1', abstand_m: 2 },
      { art: 'band', kantenId: 'vorne-0', abstand_m: 5 },
    ])).toBe('links-1');
  });

  it('test_a3_band_ohne_koerper_zaehlt', () => {
    expect(waehleStrahlTreffer([{ art: 'band', kantenId: 'rechts-0', abstand_m: 9 }])).toBe('rechts-0');
    expect(waehleStrahlTreffer([{ art: 'geist', kantenId: 'hinten-3', abstand_m: 12 }])).toBe('hinten-3');
  });

  it('test_a3_eingabe_wird_nicht_veraendert', () => {
    const t = [{ art: 'platte', abstand_m: 4 }, { art: 'band', kantenId: 'vorne-0', abstand_m: 1 }];
    const kopie = JSON.stringify(t);
    waehleStrahlTreffer(t);
    expect(JSON.stringify(t)).toBe(kopie);
  });
});

describe('A3/A5 Bildschirm-Toleranz und Mehrdeutigkeit', () => {
  it('test_a3_direkter_treffer_gewinnt', () => {
    expect(entscheideTreffer({ direkt: 'vorne-1', abstaende: [{ kantenId: 'hinten-0', abstand_px: 1 }], zeiger: 'mouse' }))
      .toEqual({ art: 'kante', kantenId: 'vorne-1' });
  });

  it('test_a3_finger_toleranz_28_px_maus_8_px_stift_wie_maus', () => {
    const zwei = [{ kantenId: 'links-1', abstand_px: 20 }, { kantenId: 'vorne-0', abstand_px: 40 }];
    expect(entscheideTreffer({ direkt: null, abstaende: zwei, zeiger: 'touch' })).toEqual({ art: 'kante', kantenId: 'links-1' });
    expect(entscheideTreffer({ direkt: null, abstaende: zwei, zeiger: 'mouse' })).toEqual({ art: 'nichts' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'rechts-0', abstand_px: 28 }], zeiger: 'touch' }))
      .toEqual({ art: 'kante', kantenId: 'rechts-0' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'rechts-0', abstand_px: 29 }], zeiger: 'touch' }))
      .toEqual({ art: 'nichts' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'hinten-2', abstand_px: 8 }], zeiger: 'mouse' }))
      .toEqual({ art: 'kante', kantenId: 'hinten-2' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'hinten-2', abstand_px: 8.5 }], zeiger: 'mouse' }))
      .toEqual({ art: 'nichts' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'hinten-2', abstand_px: 7 }], zeiger: 'pen' }))
      .toEqual({ art: 'kante', kantenId: 'hinten-2' });
    expect(entscheideTreffer({ direkt: null, abstaende: [{ kantenId: 'hinten-2', abstand_px: 12 }], zeiger: 'pen' }))
      .toEqual({ art: 'nichts' });
  });

  it('test_a3_ecke_von_weit_weg_mehrdeutig_bis_6_px_unterschied', () => {
    const fall = (a, b) => entscheideTreffer({
      direkt: null,
      abstaende: [{ kantenId: 'vorne-0', abstand_px: a }, { kantenId: 'links-1', abstand_px: b }],
      zeiger: 'touch',
    });
    expect(fall(10, 15)).toEqual({ art: 'mehrdeutig' });
    expect(fall(10, 16)).toEqual({ art: 'mehrdeutig' }); // genau 6 px
    expect(fall(10, 17)).toEqual({ art: 'kante', kantenId: 'vorne-0' });
    expect(fall(21, 18)).toEqual({ art: 'mehrdeutig' }); // Reihenfolge egal
  });

  it('test_a3_mehrdeutigkeit_zaehlt_nur_kandidaten_innerhalb_der_toleranz', () => {
    // Entscheidung PL: Finger 25 px und 30 px → 30 liegt außerhalb von 28 px → eindeutig der erste
    expect(entscheideTreffer({
      direkt: null,
      abstaende: [{ kantenId: 'rechts-1', abstand_px: 25 }, { kantenId: 'vorne-2', abstand_px: 30 }],
      zeiger: 'touch',
    })).toEqual({ art: 'kante', kantenId: 'rechts-1' });
    // Maus: 6 px und 10 px → nur 6 innerhalb von 8 px → eindeutig
    expect(entscheideTreffer({
      direkt: null,
      abstaende: [{ kantenId: 'hinten-0', abstand_px: 10 }, { kantenId: 'links-0', abstand_px: 6 }],
      zeiger: 'mouse',
    })).toEqual({ art: 'kante', kantenId: 'links-0' });
  });

  it('test_a3_tipp_aufs_dach_blockiert_auch_wenn_eine_kante_nah_ist', () => {
    expect(entscheideTreffer({ direkt: 'blockiert', abstaende: [{ kantenId: 'vorne-0', abstand_px: 3 }], zeiger: 'touch' }))
      .toEqual({ art: 'nichts' });
  });

  it('test_a3_keine_abstaende_nichts', () => {
    expect(entscheideTreffer({ direkt: null, abstaende: [], zeiger: 'touch' })).toEqual({ art: 'nichts' });
  });
});

describe('A13 Animationen und reduzierte Bewegung', () => {
  it('test_a13_fortschritt_grenzen_und_reduziert', () => {
    expect(fortschritt(0, 200, false)).toBeCloseTo(0, 9);
    expect(fortschritt(200, 200, false)).toBeCloseTo(1, 9);
    expect(fortschritt(900, 300, false)).toBe(1);
    expect(fortschritt(0, 450, true)).toBe(1);
    expect(fortschritt(100, 200, true)).toBe(1);
  });

  it('test_a13_fortschritt_monoton_zwischen_0_und_1', () => {
    let vorher = -1;
    for (let t = 0; t <= 450; t += 5) {
      const f = fortschritt(t, 450, false);
      expect(Number.isFinite(f)).toBe(true);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
      expect(f).toBeGreaterThanOrEqual(vorher - 1e-12);
      vorher = f;
    }
    const mitte = fortschritt(225, 450, false);
    expect(mitte).toBeGreaterThan(0);
    expect(mitte).toBeLessThan(1);
  });

  it('test_a13_fortschritt_dauer_null_ist_fertig_nicht_nan', () => {
    expect(fortschritt(0, 0, false)).toBe(1);
  });
});

describe('A1/A13 Maßketten und Seitenbuchstaben', () => {
  const menge = (a, b) => [a, b].map((p) => `${p.x_m.toFixed(3)}|${p.z_m.toFixed(3)}`).sort();

  it('test_a1_massketten_3x2_vorne_und_links_mit_laenge', () => {
    const m = masskettenLage(erzeugeKonfiguration(3, 2), 1.0);
    expect(m).toHaveLength(2);
    const texte = m.map((e) => e.text).sort();
    expect(texte).toEqual([`12,116${S}m`, `18,174${S}m`].sort());
    const vorne = m.find((e) => e.text === `18,174${S}m`);
    const links = m.find((e) => e.text === `12,116${S}m`);
    expect(menge(vorne.start, vorne.ende)).toEqual(['-9.087|7.058', '9.087|7.058']);
    expect(menge(links.start, links.ende)).toEqual(['-10.087|-6.058', '-10.087|6.058']);
  });

  it('test_a1_massketten_1x4', () => {
    const m = masskettenLage(erzeugeKonfiguration(1, 4), 1.0);
    expect(m.map((e) => e.text).sort()).toEqual([`24,232${S}m`, `6,058${S}m`].sort());
  });

  it('test_a13_seitenbuchstaben_vor_jeder_seite', () => {
    const l = seitenLabelLage(erzeugeKonfiguration(3, 2), 1.0);
    expect(l).toHaveLength(4);
    const nach = Object.fromEntries(l.map((e) => [e.buchstabe, e]));
    expect(nach.V.seite).toBe('vorne');
    expect(nach.R.seite).toBe('rechts');
    expect(nach.H.seite).toBe('hinten');
    expect(nach.L.seite).toBe('links');
    expect(nach.V.punkt.z_m).toBeGreaterThan(6.058);
    expect(Math.abs(nach.V.punkt.x_m)).toBeLessThan(9.087);
    expect(nach.H.punkt.z_m).toBeLessThan(-6.058);
    expect(nach.R.punkt.x_m).toBeGreaterThan(9.087);
    expect(Math.abs(nach.R.punkt.z_m)).toBeLessThan(6.058);
    expect(nach.L.punkt.x_m).toBeLessThan(-9.087);
  });
});

describe('A7 Modell schneidet Schriftfeld nicht', () => {
  const feld = { links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 };

  it('test_a7_alle_ecken_links_oben_schneidet_nicht', () => {
    const ecken = [{ x: 100, y: 100 }, { x: 900, y: 120 }, { x: 950, y: 500 }, { x: 80, y: 540 }];
    expect(schneidetSchriftfeld(ecken, feld)).toBe(false);
  });

  it('test_a7_eine_ecke_im_schriftfeld_schneidet', () => {
    const ecken = [{ x: 100, y: 100 }, { x: 900, y: 120 }, { x: 1100, y: 700 }, { x: 80, y: 540 }];
    expect(schneidetSchriftfeld(ecken, feld)).toBe(true);
  });

  it('test_a7_modell_ueberdeckt_schriftfeld_ganz_schneidet', () => {
    const ecken = [{ x: 0, y: 0 }, { x: 1600, y: 0 }, { x: 1600, y: 1000 }, { x: 0, y: 1000 }];
    expect(schneidetSchriftfeld(ecken, feld)).toBe(true);
  });
});
