// @vitest-environment jsdom
// Verdeckte Abnahmetests (Tester) – Oberfläche ↔ Logik ↔ 3D-Ansicht (Fake-Fabrik) über starteApp und data-test-Kennungen.
// A1 Stepper, A3 Wände per Schema und per 3D-Klick, A4 Dach, A9 Dach abnehmen, A10 Alle Wände, A5 Ansichts-Knöpfe,
// A13 Texte/Tastatur/Hilfe-Dialog, A8 ohne WebGL.
// Zielort nach dem Aufdecken: tests/abnahme/oberflaeche_bedienung.test.js
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/export/export.js', async (importOriginal) => {
  const echt = await importOriginal();
  return { ...echt, exportiere: vi.fn(async () => {}) };
});
vi.mock('../../src/export/pdf.js', async (importOriginal) => {
  const echt = await importOriginal();
  return { ...echt, ladePdfModulVor: vi.fn(async () => {}) };
});

import { exportiere } from '../../src/export/export.js';
import { ladePdfModulVor } from '../../src/export/pdf.js';
import { istWand, anzahlWaende } from '../../src/logik/konfiguration.js';
import {
  S, MAL, STRICH, STANDARD, setzeMatchMedia, setzeFensterbreite, starte, klick, taste, gesperrt,
  versteckt, aktiveMeldung, text, kantenIds, gedrueckt, warte, fangeKonsole, zaehleKonsole, laufenderTestname,
} from './abnahme-app-hilfen.js';

// Konsolenmeldungen, die einzelne Tests absichtlich auslösen (je Fehlerfall genau eine).
const ERWARTETE_KONSOLE = {
  test_a3_logikfehler_aus_3d_zeigt_m13_und_laesst_zustand: { error: 1 },
  test_a8_ohne_webgl_ersatzflaeche_desktop_grundriss_bleibt_bedienbar: { error: 1 },
  test_a8_ohne_webgl_handy_fassung_unter_900_px: { error: 1 },
};
let konsole;

beforeEach(() => {
  document.body.innerHTML = '';
  setzeMatchMedia();
  setzeFensterbreite(1280);
  exportiere.mockReset();
  exportiere.mockImplementation(async () => {});
  ladePdfModulVor.mockReset();
  ladePdfModulVor.mockImplementation(async () => {});
  konsole = fangeKonsole();
});
afterEach(() => {
  // Nur die Fehlermeldungen, die ein Test absichtlich auslöst, sind erlaubt; sonst keine Konsolenausgabe.
  const name = laufenderTestname(expect.getState().currentTestName);
  expect({ name, meldungen: zaehleKonsole(konsole) }).toEqual({ name, meldungen: ERWARTETE_KONSOLE[name] || {} });
  vi.restoreAllMocks();
});

async function auf3x2(a) {
  klick(a.q('raster-x-plus'));
  klick(a.q('raster-z-plus'));
  await warte(2);
}

describe('A8/A13 Start', () => {
  it('test_a8_a13_start_z0_mit_texten_aus_design', async () => {
    const a = await starte();
    expect(text(a.q('naechster-schritt'))).toBe('Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.');
    expect(a.q('naechster-schritt').getAttribute('data-art')).toBe('akzent');
    expect(gesperrt(a.q('dach-knopf'))).toBe(true);
    expect(text(a.q('dach-knopf'))).toContain('Flachdach aufsetzen');
    expect(text(a.q('dach-hinweis'))).toBe('Noch 6 Kanten ohne Wand.');
    expect(gesperrt(a.q('alle-waende-knopf'))).toBe(false);
    expect(text(a.q('alle-waende-hinweis'))).toBe('');
    expect(versteckt(a.q('alle-waende-hinweis'))).toBe(true);
    expect(text(a.q('raster-x-wert'))).toBe('2');
    expect(text(a.q('raster-z-wert'))).toBe('1');
    expect(a.q('raster-x-wert').getAttribute('role')).toBe('spinbutton');
    expect(kantenIds(a.qa).sort()).toEqual(['hinten-0', 'hinten-1', 'links-0', 'rechts-0', 'vorne-0', 'vorne-1']);
    expect(gedrueckt(a.qa)).toEqual([]);
    expect(aktiveMeldung(a.q)).toBeNull();
    const k = a.app.holeKonfiguration();
    expect([k.rasterX, k.rasterZ, anzahlWaende(k), k.dach]).toEqual([2, 1, 0, false]);
  });

  it('test_a6_a13_schriftfeld_genau_eins_mit_7_zeilen_in_reihenfolge', async () => {
    const a = await starte();
    expect([...a.wurzel.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === 'schriftfeld')).toHaveLength(1);
    const sf = a.q('schriftfeld');
    const zeilen = [...sf.querySelectorAll('[data-test^="zeile-"]')].map((e) => e.getAttribute('data-test'));
    expect(zeilen).toEqual(['zeile-plattenmass', 'zeile-waende', 'zeile-grundflaeche', 'zeile-dachflaeche',
      'zeile-umbauterRaum', 'zeile-innenraum', 'zeile-flachdach']);
    expect(text(a.q('schriftfeld-projekt'))).toBe(STANDARD);
    expect(text(a.q('zeile-plattenmass'))).toContain(`12,116${MAL}6,058${S}m`);
    expect(text(a.q('zeile-waende'))).toContain('0 / 6');
    expect(text(a.q('zeile-dachflaeche'))).toContain(STRICH);
    expect(text(a.q('zeile-umbauterRaum'))).toContain(STRICH);
    expect(text(a.q('zeile-innenraum'))).toContain(STRICH);
    expect(text(a.q('zeile-flachdach'))).toContain('nein');
    expect(text(a.q('zeile-innenraum'))).toContain('Innenraum (lichte Maße)');
    expect(text(a.q('zeile-umbauterRaum'))).toContain('Umbauter Raum (brutto)');
  });

  it('test_a13_kopfleiste_abschnitte_und_schema_hilfe_wortlaut', async () => {
    await starte();
    const t = document.body.textContent;
    expect(t).toContain('Heizhaus-Konfigurator');
    expect(t).toContain(`Container-Wandmodule 6,058${MAL}2,591${S}m (ISO 20′)`);
    expect(t).toContain('1 Bodenplatte');
    expect(t).toContain('2 Wände');
    expect(t).toContain('3 Speichern');
    expect(t).toContain('Abschnitt wählen = Wand setzen oder entfernen');
  });

  it('test_a5_ansicht_bekommt_container_und_startkonfiguration', async () => {
    const a = await starte();
    expect(a.fabrik).toHaveBeenCalledTimes(1);
    const container = a.protokoll.container[0];
    expect(container).toBeInstanceOf(HTMLElement);
    const ansichtEl = a.q('ansicht');
    expect(ansichtEl === container || ansichtEl.contains(container)).toBe(true);
    const k = a.letzteKonfig();
    expect([k.rasterX, k.rasterZ, anzahlWaende(k)]).toEqual([2, 1, 0]);
    expect((ansichtEl.getAttribute('aria-label') || '').trim().length).toBeGreaterThan(0);
  });
});

describe('A1 Stepper', () => {
  it('test_a1_stepper_laenge_bis_4_und_zurueck_bis_1_mit_sperren', async () => {
    const a = await starte();
    expect(gesperrt(a.q('raster-z-minus'))).toBe(true);
    klick(a.q('raster-x-plus'));
    klick(a.q('raster-x-plus'));
    await warte(2);
    expect(text(a.q('raster-x-wert'))).toBe('4');
    expect(gesperrt(a.q('raster-x-plus'))).toBe(true);
    expect(a.app.holeKonfiguration().rasterX).toBe(4);
    expect(text(a.q('zeile-plattenmass'))).toContain(`24,232${MAL}6,058${S}m`);
    expect(kantenIds(a.qa)).toHaveLength(10);
    expect(text(a.q('naechster-schritt'))).toBe('Setzen Sie Wände an die orangen Kanten. 0 von 10 Wänden.');
    expect(a.letzteKonfig().rasterX).toBe(4);
    for (let i = 0; i < 3; i++) klick(a.q('raster-x-minus'));
    await warte(2);
    expect(text(a.q('raster-x-wert'))).toBe('1');
    expect(gesperrt(a.q('raster-x-minus'))).toBe(true);
    expect(gesperrt(a.q('raster-x-plus'))).toBe(false);
    expect(kantenIds(a.qa)).toHaveLength(4);
  });

  it('test_a1_stepper_breite_bis_4_platte_4x4_hat_16_abschnitte', async () => {
    const a = await starte();
    for (let i = 0; i < 3; i++) klick(a.q('raster-z-plus'));
    klick(a.q('raster-x-plus'));
    klick(a.q('raster-x-plus'));
    await warte(2);
    expect(text(a.q('raster-z-wert'))).toBe('4');
    expect(gesperrt(a.q('raster-z-plus'))).toBe(true);
    expect(kantenIds(a.qa)).toHaveLength(16);
    expect(text(a.q('zeile-grundflaeche'))).toContain(`587,19${S}m²`);
  });

  it('test_a13_stepper_pfeiltaste_hoch_im_feld_erhoeht', async () => {
    const a = await starte();
    taste(a.q('raster-z-wert'), 'ArrowUp');
    await warte(2);
    expect(text(a.q('raster-z-wert'))).toBe('2');
    expect(a.app.holeKonfiguration().rasterZ).toBe(2);
  });
});

describe('A3 Wände setzen und entfernen', () => {
  it('test_a3_schema_klick_setzt_und_entfernt_genau_eine_wand', async () => {
    const a = await starte();
    await auf3x2(a);
    klick(a.q('kante-rechts-1'));
    await warte(2);
    expect(gedrueckt(a.qa)).toEqual(['rechts-1']);
    expect(text(a.q('zeile-waende'))).toContain('1 / 10');
    expect(text(a.q('naechster-schritt'))).toBe('Setzen Sie Wände an die orangen Kanten. 1 von 10 Wänden.');
    expect(text(a.q('dach-hinweis'))).toBe('Noch 9 Kanten ohne Wand.');
    expect(istWand(a.letzteKonfig(), 'rechts-1')).toBe(true);
    expect(anzahlWaende(a.letzteKonfig())).toBe(1);
    klick(a.q('kante-rechts-1'));
    await warte(2);
    expect(gedrueckt(a.qa)).toEqual([]);
    expect(text(a.q('zeile-waende'))).toContain('0 / 10');
    expect(istWand(a.letzteKonfig(), 'rechts-1')).toBe(false);
  });

  it('test_a3_klick_aus_der_3d_ansicht_wirkt_wie_schema_klick', async () => {
    const a = await starte();
    a.ansicht().rueckrufe.klick('links-0');
    await warte(2);
    expect(gedrueckt(a.qa)).toEqual(['links-0']);
    expect(istWand(a.letzteKonfig(), 'links-0')).toBe(true);
    expect(text(a.q('zeile-waende'))).toContain('1 / 6');
    a.ansicht().rueckrufe.klick('links-0');
    await warte(2);
    expect(gedrueckt(a.qa)).toEqual([]);
  });

  it('test_a3_logikfehler_aus_3d_zeigt_m13_und_laesst_zustand', async () => {
    const a = await starte();
    a.ansicht().rueckrufe.klick('hinten-0');
    await warte(2);
    const vorher = a.app.holeKonfiguration();
    a.ansicht().rueckrufe.klick('vorne-7');
    await warte(2);
    const m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M13');
    expect(m.getAttribute('data-art')).toBe('fehler');
    expect(text(m)).toMatch(/^Das hat nicht geklappt: .+\. Ihre bisherige Konfiguration ist unverändert\.$/);
    expect(a.app.holeKonfiguration()).toEqual(vorher);
    expect(gedrueckt(a.qa)).toEqual(['hinten-0']);
    expect(console.error).toHaveBeenCalled();
  });

  it('test_a3_mehrdeutiger_treffer_zeigt_m11', async () => {
    const a = await starte();
    a.ansicht().rueckrufe.mehrdeutig();
    await warte(2);
    const m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M11');
    expect(m.getAttribute('data-art')).toBe('warnung');
    expect(text(m)).toContain('Nicht eindeutig getroffen. Bitte näher heranzoomen oder den Abschnitt im Grundriss wählen.');
    expect(anzahlWaende(a.app.holeKonfiguration())).toBe(0);
  });
});

describe('A10 / A4 / A9 Alle Wände, Dach aufsetzen und abnehmen', () => {
  it('test_a10_alle_waende_setzen_fuellt_alles_sperrt_knopf_fokus_auf_dach', async () => {
    const a = await starte();
    await auf3x2(a);
    klick(a.q('kante-hinten-1'));
    klick(a.q('alle-waende-knopf'));
    await warte(2);
    expect(gedrueckt(a.qa)).toHaveLength(10);
    expect(gesperrt(a.q('alle-waende-knopf'))).toBe(true);
    expect(text(a.q('alle-waende-hinweis'))).toBe('Alle Kanten haben eine Wand.');
    expect(versteckt(a.q('alle-waende-hinweis'))).toBe(false);
    expect(gesperrt(a.q('dach-knopf'))).toBe(false);
    expect(text(a.q('naechster-schritt'))).toBe(`Umfang geschlossen ${STRICH} Flachdach kann aufgesetzt werden.`);
    expect(a.q('naechster-schritt').getAttribute('data-art')).toBe('erfolg');
    expect(document.activeElement).toBe(a.q('dach-knopf'));
    expect(aktiveMeldung(a.q)).toBeNull();
    expect(text(a.q('dach-hinweis'))).toBe('');
    expect(versteckt(a.q('dach-hinweis'))).toBe(true);
  });

  it('test_a4_a9_dach_aufsetzen_dann_abnehmen_waende_bleiben', async () => {
    const a = await starte();
    await auf3x2(a);
    klick(a.q('alle-waende-knopf'));
    await warte(2);
    const dk = a.q('dach-knopf');
    klick(dk);
    await warte(2);
    expect(text(a.q('dach-knopf'))).toContain('Flachdach abnehmen');
    expect(gesperrt(a.q('dach-knopf'))).toBe(false);
    expect(text(a.q('zeile-flachdach'))).toContain('ja');
    expect(text(a.q('zeile-dachflaeche'))).toContain(`220,20${S}m²`);
    expect(text(a.q('zeile-umbauterRaum'))).toContain(`690,02${S}m³`);
    expect(text(a.q('zeile-innenraum'))).toContain(`485,76${S}m³`);
    expect(text(a.q('naechster-schritt'))).toBe('Fertig. Speichern Sie die Ansicht als PNG oder PDF.');
    expect(a.letzteKonfig().dach).toBe(true);
    expect(gesperrt(a.q('alle-waende-knopf'))).toBe(true);
    // A9
    a.q('dach-knopf').focus();
    klick(a.q('dach-knopf'));
    await warte(2);
    expect(gedrueckt(a.qa)).toHaveLength(10);
    expect(text(a.q('dach-knopf'))).toContain('Flachdach aufsetzen');
    expect(gesperrt(a.q('dach-knopf'))).toBe(false);
    expect(text(a.q('zeile-umbauterRaum'))).toContain(STRICH);
    expect(text(a.q('zeile-innenraum'))).toContain(STRICH);
    expect(text(a.q('zeile-flachdach'))).toContain('nein');
    expect(text(a.q('naechster-schritt'))).toBe(`Umfang geschlossen ${STRICH} Flachdach kann aufgesetzt werden.`);
    expect(aktiveMeldung(a.q)).toBeNull();
    expect(document.activeElement).toBe(a.q('dach-knopf'));
    expect(a.letzteKonfig().dach).toBe(false);
    expect(anzahlWaende(a.letzteKonfig())).toBe(10);
  });

  it('test_a4_wand_entfernen_bei_dach_nimmt_dach_und_zeigt_m2', async () => {
    const a = await starte();
    await auf3x2(a);
    klick(a.q('alle-waende-knopf'));
    klick(a.q('dach-knopf'));
    await warte(2);
    klick(a.q('kante-vorne-2'));
    await warte(2);
    const m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M2');
    expect(text(m)).toContain(`Flachdach entfernt ${STRICH} an Vorne 3 fehlt jetzt eine Wand.`);
    expect(gesperrt(a.q('dach-knopf'))).toBe(true);
    expect(text(a.q('dach-knopf'))).toContain('Flachdach aufsetzen');
    expect(text(a.q('dach-hinweis'))).toBe('Noch 1 Kante ohne Wand.');
    expect(text(a.q('zeile-flachdach'))).toContain('nein');
    expect(a.letzteKonfig().dach).toBe(false);
  });

  it('test_a1_verkleinern_mit_waenden_m4a_und_mit_dach_m4b', async () => {
    const a = await starte();
    await auf3x2(a);
    klick(a.q('kante-hinten-2'));
    klick(a.q('kante-rechts-1'));
    klick(a.q('raster-x-minus'));
    await warte(2);
    let m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M4a');
    expect(text(m)).toContain('Plattengröße geändert. 1 Wand wurde entfernt, weil es ihren Abschnitt nicht mehr gibt.');
    expect(a.q('kante-hinten-2')).toBeNull();
    expect(gedrueckt(a.qa)).toEqual(['rechts-1']);
    klick(a.q('alle-waende-knopf'));
    klick(a.q('dach-knopf'));
    klick(a.q('raster-z-minus'));
    await warte(2);
    m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M4b');
    expect(text(m)).toContain('Plattengröße geändert. 2 Wände und das Flachdach wurden entfernt.');
    expect(a.app.holeKonfiguration().dach).toBe(false);
    expect(gedrueckt(a.qa)).toHaveLength(6);
  });
});

describe('A5 Ansichts-Knöpfe', () => {
  it('test_a5_ansicht_zuruecksetzen_und_draufsicht_rufen_die_ansicht', async () => {
    const a = await starte();
    const zurueck = a.wurzel.querySelector('[aria-label="Ansicht zurücksetzen"]');
    const drauf = a.wurzel.querySelector('[aria-label="Draufsicht"]');
    klick(zurueck);
    klick(drauf);
    expect(a.ansicht().kameraZuruecksetzen).toHaveBeenCalledTimes(1);
    expect(a.ansicht().draufsicht).toHaveBeenCalledTimes(1);
  });
});

describe('A13 Bedienhinweis, Tastatur, Hilfe', () => {
  it('test_a13_bedienhinweis_maus_fassung', async () => {
    await starte();
    expect(document.body.textContent).toContain('Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen');
  });

  it('test_a13_bedienhinweis_touch_fassung', async () => {
    setzeMatchMedia({ grob: true });
    await starte();
    expect(document.body.textContent).toContain('1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand');
  });

  it('test_a13_grundriss_ein_tab_halt_pfeiltasten_im_uhrzeigersinn_pos1_ende', async () => {
    const a = await starte();
    await auf3x2(a);
    const tabNull = a.qa('kante-').filter((e) => e.getAttribute('tabindex') === '0');
    expect(tabNull.map((e) => e.getAttribute('data-test'))).toEqual(['kante-vorne-0']);
    expect(a.qa('kante-').filter((e) => e.getAttribute('tabindex') === '-1')).toHaveLength(9);
    a.q('kante-vorne-0').focus();
    taste(a.q('kante-vorne-0'), 'ArrowRight');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-links-1'));
    expect(a.q('kante-links-1').getAttribute('tabindex')).toBe('0');
    expect(a.q('kante-vorne-0').getAttribute('tabindex')).toBe('-1');
    taste(document.activeElement, 'ArrowDown');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-links-0'));
    taste(document.activeElement, 'ArrowLeft');
    taste(document.activeElement, 'ArrowUp');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-vorne-0'));
    taste(document.activeElement, 'ArrowLeft');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-vorne-1'));
    taste(document.activeElement, 'Home');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-vorne-0'));
    taste(document.activeElement, 'End');
    await warte(1);
    expect(document.activeElement).toBe(a.q('kante-vorne-1'));
    expect(gedrueckt(a.qa)).toEqual([]); // Pfeiltasten setzen nichts
    const fokusIds = a.ansicht().zeigeFokus.mock.calls.map((c) => c[0]);
    expect(fokusIds).toContain('links-1'); // blaue Kontur in 3D folgt dem Fokus
  });

  it('test_a13_hilfe_dialog_oeffnet_esc_schliesst_fokus_zurueck', async () => {
    const a = await starte();
    const knopf = a.wurzel.querySelector('[aria-label="Hilfe zur Bedienung"]');
    expect(knopf).not.toBeNull();
    knopf.focus();
    klick(knopf);
    await warte(2);
    const offen = () => [...a.wurzel.querySelectorAll('dialog, [role="dialog"]')]
      .filter((d) => (d.tagName === 'DIALOG' ? d.open : !versteckt(d)));
    expect(offen()).toHaveLength(1);
    expect(text(offen()[0])).toContain('Ihr Stand steht in der Adresszeile: Lesezeichen setzen oder Link kopieren, um ihn wiederzufinden. Der Projektname wird nicht gemerkt.');
    expect(text(offen()[0])).toContain('Wände: orange Kante anklicken oder antippen oder im Grundriss wählen. Nochmals wählen entfernt die Wand.');
    taste(document.activeElement || offen()[0], 'Escape');
    await warte(2);
    expect(offen()).toHaveLength(0);
    expect(document.activeElement).toBe(knopf);
  });
});

describe('A8 ohne WebGL / A5 WebGL verloren', () => {
  it('test_a8_ohne_webgl_ersatzflaeche_desktop_grundriss_bleibt_bedienbar', async () => {
    const a = await starte({ wirft: true });
    const ers = a.q('ersatzflaeche');
    expect(ers?.getAttribute('data-art')).toBe('keinWebgl');
    expect(text(ers)).toContain('Wände im Grundriss rechts setzen');
    expect(text(ers)).toContain('3D-Ansicht nicht verfügbar.');
    expect(gesperrt(a.q('png-knopf'))).toBe(true);
    expect(gesperrt(a.q('pdf-knopf'))).toBe(true);
    expect(document.body.textContent).toContain('Bild-Export braucht die 3D-Ansicht.');
    klick(a.q('kante-vorne-1'));
    await warte(2);
    expect(gedrueckt(a.qa)).toEqual(['vorne-1']);
    klick(a.q('alle-waende-knopf'));
    klick(a.q('dach-knopf'));
    await warte(2);
    expect(text(a.q('naechster-schritt'))).toBe('Fertig. Bild-Export braucht die 3D-Ansicht.');
    expect(text(a.q('zeile-flachdach'))).toContain('ja');
  });

  it('test_a8_ohne_webgl_handy_fassung_unter_900_px', async () => {
    setzeFensterbreite(390);
    const a = await starte({ wirft: true });
    expect(text(a.q('ersatzflaeche'))).toContain('Wände im Grundriss unten setzen');
  });

  it('test_a5_webgl_verloren_m9_neustart_behaelt_konfiguration', async () => {
    const a = await starte();
    klick(a.q('kante-hinten-0'));
    klick(a.q('kante-vorne-1'));
    await warte(2);
    const erste = a.ansicht();
    erste.rueckrufe.verloren();
    await warte(2);
    expect(a.q('ersatzflaeche')?.getAttribute('data-art')).toBe('verloren');
    expect(text(a.q('ersatzflaeche'))).toContain('Die 3D-Ansicht wurde vom Browser beendet (zu wenig Grafikspeicher). Ihre Konfiguration ist erhalten.');
    expect(gesperrt(a.q('png-knopf'))).toBe(true);
    klick(a.q('ansicht-neustart'));
    await warte(4);
    expect(erste.entsorge).toHaveBeenCalledTimes(1);
    expect(a.fabrik).toHaveBeenCalledTimes(2);
    const k = a.letzteKonfig();
    expect(istWand(k, 'hinten-0') && istWand(k, 'vorne-1')).toBe(true);
    expect(a.q('ersatzflaeche')).toBeNull();
    expect(gesperrt(a.q('png-knopf'))).toBe(false);
    expect(gedrueckt(a.qa)).toEqual(['hinten-0', 'vorne-1']);
  });
});
