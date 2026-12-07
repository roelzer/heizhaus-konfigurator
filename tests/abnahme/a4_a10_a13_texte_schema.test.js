// Verdeckte Abnahmetests (Tester) – Texte als reine Funktionen (DESIGN §8 wörtlich) und Grundriss-Schema:
// A4/A9/A10 Statusleiste, Dach-Knopf, Alle-Wände-Knopf; A1 Meldungen beim Größenwechsel; A3 Kantennamen;
// A7 Export-Meldungen; A11 M14; A13 Tastatur-Reihenfolge im Grundriss und Schema-Geometrie.
// Zielort nach dem Aufdecken: tests/abnahme/a4_a10_a13_texte_schema.test.js
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, schalteWand, setzeAlleWaende, setzeDach, aendereRaster, kantenAbschnitte,
} from '../../src/logik/konfiguration.js';
import {
  statusAnzeige, meldungNachRasterwechsel, meldungNachWandwechsel, meldungNachExport,
  meldungNachLogikFehler, meldungNachAdresse, kantenName, kantenNameLang, ansichtBeschreibung,
} from '../../src/oberflaeche/texte.js';
import { schemaReihenfolge, naechsteKante, schemaGeometrie } from '../../src/oberflaeche/schema.js';

const STRICH = '–';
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
function voll(x, z, dach = false) {
  const k = setzeAlleWaende(erzeugeKonfiguration(x, z));
  return dach ? setzeDach(k, true) : k;
}

describe('A4/A9/A10 Statusleiste, Dach-Knopf, Alle-Wände-Knopf', () => {
  it('test_a4_status_z0_leer_3x2', () => {
    const s = statusAnzeige(erzeugeKonfiguration(3, 2), { ohne3d: false });
    expect(s.zustand).toBe('Z0');
    expect(s.art).toBe('akzent');
    expect(s.text).toBe('Setzen Sie Wände an die orangen Kanten. 0 von 10 Wänden.');
    expect(s.dachKnopf).toEqual({ aktiv: false, beschriftung: 'Flachdach aufsetzen', variante: 'gesperrt', hinweis: 'Noch 10 Kanten ohne Wand.' });
    expect(s.alleWaende).toEqual({ aktiv: true, hinweis: null });
  });

  it('test_a4_status_z1_teilweise_mehrzahl_und_einzahl', () => {
    const drei = statusAnzeige(mitWaenden(3, 2, ['hinten-0', 'links-1', 'vorne-2']), { ohne3d: false });
    expect(drei.zustand).toBe('Z1');
    expect(drei.text).toBe('Setzen Sie Wände an die orangen Kanten. 3 von 10 Wänden.');
    expect(drei.dachKnopf.hinweis).toBe('Noch 7 Kanten ohne Wand.');
    expect(drei.dachKnopf.aktiv).toBe(false);
    const eine = statusAnzeige(mitWaenden(1, 1, ['hinten-0', 'rechts-0', 'links-0']), { ohne3d: false });
    expect(eine.dachKnopf.hinweis).toBe('Noch 1 Kante ohne Wand.');
    expect(eine.text).toBe('Setzen Sie Wände an die orangen Kanten. 3 von 4 Wänden.');
    const einsVon = statusAnzeige(mitWaenden(4, 1, ['vorne-3']), { ohne3d: true });
    expect(einsVon.text).toBe('Setzen Sie Wände an die orangen Kanten. 1 von 10 Wänden.'); // auch ohne 3D gleich
  });

  it('test_a4_status_z2_umfang_geschlossen_dach_knopf_aktiv_alle_waende_gesperrt', () => {
    const s = statusAnzeige(voll(1, 3), { ohne3d: false });
    expect(s.zustand).toBe('Z2');
    expect(s.art).toBe('erfolg');
    expect(s.text).toBe(`Umfang geschlossen ${STRICH} Flachdach kann aufgesetzt werden.`);
    expect(s.dachKnopf).toEqual({ aktiv: true, beschriftung: 'Flachdach aufsetzen', variante: 'naechsterSchritt', hinweis: null });
    expect(s.alleWaende).toEqual({ aktiv: false, hinweis: 'Alle Kanten haben eine Wand.' });
  });

  it('test_a9_status_z3_dach_drauf_knopf_flachdach_abnehmen_aktiv', () => {
    const s = statusAnzeige(voll(4, 2, true), { ohne3d: false });
    expect(s.zustand).toBe('Z3');
    expect(s.art).toBe('erfolg');
    expect(s.text).toBe('Fertig. Speichern Sie die Ansicht als PNG oder PDF.');
    expect(s.dachKnopf).toEqual({ aktiv: true, beschriftung: 'Flachdach abnehmen', variante: 'sekundaer', hinweis: null });
    expect(s.alleWaende).toEqual({ aktiv: false, hinweis: 'Alle Kanten haben eine Wand.' });
  });

  it('test_a4_status_z3_ohne_3d_text_bild_export', () => {
    const s = statusAnzeige(voll(4, 2, true), { ohne3d: true });
    expect(s.text).toBe('Fertig. Bild-Export braucht die 3D-Ansicht.');
    expect(s.zustand).toBe('Z3');
  });

  it('test_a9_status_nach_abnehmen_wieder_z2', () => {
    const s = statusAnzeige(setzeDach(voll(2, 2, true), false), { ohne3d: false });
    expect(s.zustand).toBe('Z2');
    expect(s.dachKnopf.beschriftung).toBe('Flachdach aufsetzen');
    expect(s.dachKnopf.aktiv).toBe(true);
  });
});

describe('A1/A4 Meldungen', () => {
  it('test_a1_m4a_einzahl_eine_wand_weg_kein_dach', () => {
    const vorher = mitWaenden(3, 2, ['hinten-2', 'rechts-1', 'vorne-0']);
    const m = meldungNachRasterwechsel(vorher, aendereRaster(vorher, 2, 2));
    expect(m).toEqual({ nr: 'M4a', art: 'warnung', text: 'Plattengröße geändert. 1 Wand wurde entfernt, weil es ihren Abschnitt nicht mehr gibt.' });
  });

  it('test_a1_m4a_mehrzahl_drei_waende_weg', () => {
    const vorher = mitWaenden(4, 1, ['hinten-2', 'hinten-3', 'vorne-3', 'links-0']);
    const m = meldungNachRasterwechsel(vorher, aendereRaster(vorher, 2, 1));
    expect(m.nr).toBe('M4a');
    expect(m.text).toBe('Plattengröße geändert. 3 Wände wurden entfernt, weil es ihre Abschnitte nicht mehr gibt.');
  });

  it('test_a1_m4b_waende_und_dach_weg_mehrzahl', () => {
    const vorher = voll(4, 3, true);
    const m = meldungNachRasterwechsel(vorher, aendereRaster(vorher, 2, 3));
    expect(m).toEqual({ nr: 'M4b', art: 'warnung', text: 'Plattengröße geändert. 4 Wände und das Flachdach wurden entfernt.' });
    const v2 = voll(1, 2, true);
    const m2 = meldungNachRasterwechsel(v2, aendereRaster(v2, 1, 1));
    // 1×2 → 1×1: rechts-1 und links-1 entfallen
    expect(m2.text).toBe('Plattengröße geändert. 2 Wände und das Flachdach wurden entfernt.');
  });

  it('test_a1_m3_nur_dach_weg_beim_vergroessern', () => {
    const vorher = voll(1, 2, true);
    const m = meldungNachRasterwechsel(vorher, aendereRaster(vorher, 1, 3));
    expect(m).toEqual({ nr: 'M3', art: 'warnung', text: 'Plattengröße geändert. Das Flachdach wurde entfernt.' });
  });

  it('test_a1_keine_meldung_wenn_nichts_entfaellt', () => {
    const vorher = mitWaenden(2, 2, ['links-1']);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 4, 3))).toBeNull();
    const leer = erzeugeKonfiguration(4, 4);
    expect(meldungNachRasterwechsel(leer, aendereRaster(leer, 1, 1))).toBeNull();
  });

  it('test_a4_m2_wand_entfernt_bei_dach_nennt_abschnitt', () => {
    const vorher = voll(3, 2, true);
    const nachher = schalteWand(vorher, 'rechts-1');
    expect(meldungNachWandwechsel(vorher, nachher, 'rechts-1')).toEqual({
      nr: 'M2', art: 'warnung', text: `Flachdach entfernt ${STRICH} an Rechts 2 fehlt jetzt eine Wand.`,
    });
    const v2 = voll(4, 1, true);
    expect(meldungNachWandwechsel(v2, schalteWand(v2, 'hinten-3'), 'hinten-3').text)
      .toBe(`Flachdach entfernt ${STRICH} an Hinten 4 fehlt jetzt eine Wand.`);
  });

  it('test_a3_keine_meldung_beim_setzen_oder_entfernen_ohne_dach', () => {
    const k = mitWaenden(3, 2, ['links-0']);
    expect(meldungNachWandwechsel(k, schalteWand(k, 'vorne-1'), 'vorne-1')).toBeNull();
    expect(meldungNachWandwechsel(k, schalteWand(k, 'links-0'), 'links-0')).toBeNull();
  });

  it('test_a7_export_meldungen_m5_m6_m7', () => {
    expect(meldungNachExport({ ok: true, art: 'pdf', dateiname: 'heizhaus_1x3_2027-03-09-0805.pdf' })).toEqual({
      nr: 'M5', art: 'erfolg', text: 'PDF gespeichert: heizhaus_1x3_2027-03-09-0805.pdf (Ordner ‚Downloads‘).',
    });
    expect(meldungNachExport({ ok: true, art: 'png', dateiname: 'heizhaus_4x4_2026-01-01-0000.png' }).text)
      .toBe('PNG gespeichert: heizhaus_4x4_2026-01-01-0000.png (Ordner ‚Downloads‘).');
    expect(meldungNachExport({ ok: false, art: 'png', code: 'BILD_LEER' })).toEqual({
      nr: 'M7', art: 'fehler', text: 'Das Bild war leer und wurde nicht gespeichert. Bitte noch einmal versuchen.',
    });
    expect(meldungNachExport({ ok: false, art: 'pdf', code: 'PDF_FEHLER' })).toEqual({
      nr: 'M6', art: 'fehler', text: 'Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.',
    });
    expect(meldungNachExport({ ok: false, art: 'png', code: 'BILD_FEHLER' }).text)
      .toBe('Das PNG konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.');
    const ohneCode = meldungNachExport({ ok: false, art: 'pdf' });
    expect(ohneCode.nr).toBe('M6');
    expect(ohneCode.text).toBe('Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.');
  });

  it('test_a3_m13_logikfehler_mit_punkt_ergaenzt_aber_nicht_verdoppelt', () => {
    expect(meldungNachLogikFehler(new Error('Kaputt'))).toEqual({
      nr: 'M13', art: 'fehler', text: 'Das hat nicht geklappt: Kaputt. Ihre bisherige Konfiguration ist unverändert.',
    });
    expect(meldungNachLogikFehler(new RangeError('Raster ungültig.')).text)
      .toBe('Das hat nicht geklappt: Raster ungültig. Ihre bisherige Konfiguration ist unverändert.');
  });

  it('test_a11_m14_nur_bei_ungueltiger_adresse', () => {
    expect(meldungNachAdresse('ungueltig')).toEqual({
      nr: 'M14', art: 'warnung',
      text: `Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit 2 × 1 ohne Wände.`,
    });
    expect(meldungNachAdresse('leer')).toBeNull();
    expect(meldungNachAdresse('ok')).toBeNull();
  });
});

describe('A3 Kantennamen', () => {
  it('test_a3_kantenname_kurz_und_lang', () => {
    const k = erzeugeKonfiguration(3, 2);
    expect(kantenName(k, 'rechts-1')).toBe('Rechts 2');
    expect(kantenName(k, 'hinten-2')).toBe('Hinten 3');
    expect(kantenName(k, 'vorne-0')).toBe('Vorne 1');
    expect(kantenName(k, 'links-0')).toBe('Links 1');
    expect(kantenNameLang(k, 'hinten-2')).toBe('Hinten, Abschnitt 3 von 3');
    expect(kantenNameLang(k, 'rechts-1')).toBe('Rechts, Abschnitt 2 von 2');
    expect(kantenNameLang(erzeugeKonfiguration(4, 1), 'vorne-0')).toBe('Vorne, Abschnitt 1 von 4');
    expect(kantenNameLang(erzeugeKonfiguration(4, 1), 'links-0')).toBe('Links, Abschnitt 1 von 1');
  });

  it('test_a13_ansichtbeschreibung_ist_text', () => {
    const b = ansichtBeschreibung(mitWaenden(2, 3, ['links-2']));
    expect(typeof b).toBe('string');
    expect(b.trim().length).toBeGreaterThan(0);
  });
});

describe('A13 Tastatur im Grundriss (Reihenfolge, Pfeiltasten)', () => {
  it('test_a13_reihenfolge_im_uhrzeigersinn_ab_vorne_1', () => {
    expect(schemaReihenfolge(erzeugeKonfiguration(3, 2))).toEqual(
      ['vorne-0', 'links-1', 'links-0', 'hinten-0', 'hinten-1', 'hinten-2', 'rechts-0', 'rechts-1', 'vorne-2', 'vorne-1']);
    expect(schemaReihenfolge(erzeugeKonfiguration(1, 1))).toEqual(['vorne-0', 'links-0', 'hinten-0', 'rechts-0']);
    expect(schemaReihenfolge(erzeugeKonfiguration(4, 1))).toEqual(
      ['vorne-0', 'links-0', 'hinten-0', 'hinten-1', 'hinten-2', 'hinten-3', 'rechts-0', 'vorne-3', 'vorne-2', 'vorne-1']);
    expect(schemaReihenfolge(erzeugeKonfiguration(1, 3))).toEqual(
      ['vorne-0', 'links-2', 'links-1', 'links-0', 'hinten-0', 'rechts-0', 'rechts-1', 'rechts-2']);
  });

  it('test_a13_reihenfolge_enthaelt_jeden_abschnitt_genau_einmal_fuer_alle_16_groessen', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const r = schemaReihenfolge(erzeugeKonfiguration(x, z));
        expect([...r].sort()).toEqual([...erwarteteIds(x, z)].sort());
        expect(r[0]).toBe('vorne-0');
      }
    }
  });

  it('test_a13_pfeiltasten_wandern_und_springen_am_ende_zurueck', () => {
    const k = erzeugeKonfiguration(3, 2);
    expect(naechsteKante(k, 'vorne-0', 1)).toBe('links-1');
    expect(naechsteKante(k, 'links-0', 1)).toBe('hinten-0');
    expect(naechsteKante(k, 'rechts-1', 1)).toBe('vorne-2');
    expect(naechsteKante(k, 'vorne-1', 1)).toBe('vorne-0');
    expect(naechsteKante(k, 'vorne-0', -1)).toBe('vorne-1');
    expect(naechsteKante(k, 'hinten-0', -1)).toBe('links-0');
  });

  it('test_a13_pfeiltasten_eigenschaft_vorwaerts_dann_rueckwaerts_ist_neutral', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const k = erzeugeKonfiguration(x, z);
        const r = schemaReihenfolge(k);
        let id = r[0];
        for (let i = 0; i < r.length; i++) {
          const weiter = naechsteKante(k, id, 1);
          expect(naechsteKante(k, weiter, -1)).toBe(id);
          expect(weiter).toBe(r[(i + 1) % r.length]);
          id = weiter;
        }
        expect(id).toBe(r[0]);
      }
    }
  });
});

describe('A13 Schema-Geometrie (Handy 358 px)', () => {
  it('test_a13_schema_jeder_abschnitt_mindestens_44_px_ohne_ueberlappung_alle_16_groessen', () => {
    for (let x = 1; x <= 4; x++) {
      for (let z = 1; z <= 4; z++) {
        const k = erzeugeKonfiguration(x, z);
        const g = schemaGeometrie(k, 358);
        expect(g.abschnitte).toHaveLength(2 * (x + z));
        expect(g.abschnitte.map((a) => a.kantenId).sort()).toEqual(kantenAbschnitte(k).map((a) => a.id).sort());
        for (const a of g.abschnitte) {
          expect(a.breite_px, `${x}x${z} ${a.kantenId}`).toBeGreaterThanOrEqual(44);
          expect(a.hoehe_px, `${x}x${z} ${a.kantenId}`).toBeGreaterThanOrEqual(44);
          expect(a.links_px).toBeGreaterThanOrEqual(0);
          expect(a.oben_px).toBeGreaterThanOrEqual(0);
          expect(a.links_px + a.breite_px).toBeLessThanOrEqual(358 + 1e-6);
          expect(a.oben_px + a.hoehe_px).toBeLessThanOrEqual(g.hoehe_px + 1e-6);
        }
        const A = g.abschnitte;
        for (let i = 0; i < A.length; i++) {
          for (let j = i + 1; j < A.length; j++) {
            const a = A[i];
            const b = A[j];
            const ueber = a.links_px < b.links_px + b.breite_px - 1e-6 && b.links_px < a.links_px + a.breite_px - 1e-6
              && a.oben_px < b.oben_px + b.hoehe_px - 1e-6 && b.oben_px < a.oben_px + a.hoehe_px - 1e-6;
            expect(ueber, `${x}x${z}: ${a.kantenId} überlappt ${b.kantenId}`).toBe(false);
          }
        }
      }
    }
  });

  it('test_a13_schema_lage_vorne_unten_hinten_oben_links_links', () => {
    const g = schemaGeometrie(erzeugeKonfiguration(3, 2), 358);
    const nach = Object.fromEntries(g.abschnitte.map((a) => [a.kantenId, a]));
    const mitteY = (a) => a.oben_px + a.hoehe_px / 2;
    const mitteX = (a) => a.links_px + a.breite_px / 2;
    expect(mitteY(nach['vorne-0'])).toBeGreaterThan(mitteY(nach['hinten-0']));
    expect(mitteX(nach['links-0'])).toBeLessThan(mitteX(nach['rechts-0']));
    expect(mitteX(nach['vorne-0'])).toBeLessThan(mitteX(nach['vorne-2'])); // Index wächst nach rechts
    expect(mitteY(nach['links-0'])).toBeLessThan(mitteY(nach['links-1'])); // Index wächst nach vorne (unten)
  });
});
