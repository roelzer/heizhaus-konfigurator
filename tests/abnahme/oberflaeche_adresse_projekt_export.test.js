// @vitest-environment jsdom
// Verdeckte Abnahmetests (Tester) – Oberfläche ↔ Logik ↔ Adresszeile, Projekt-Feld, Export-Bedienung, Datenschutz.
// A11 Adresszeile, A12 Projektname, A7 Speichern (exportiere als Attrappe: Argumente und Anzahl), A8 keine Daten nach außen.
// Zielort nach dem Aufdecken: tests/abnahme/oberflaeche_adresse_projekt_export.test.js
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
import { liesKonfiguration } from '../../src/logik/adresse.js';
import { anzahlWaende } from '../../src/logik/konfiguration.js';
import {
  S, MAL, STANDARD, setzeMatchMedia, setzeFensterbreite, starte, klick, taste, eingabe, gesperrt,
  aktiveMeldung, text, gedrueckt, warte, fangeKonsole, zaehleKonsole, laufenderTestname,
} from './abnahme-app-hilfen.js';

// Konsolenmeldungen, die einzelne Tests absichtlich auslösen (je Fehlerfall genau eine).
const ERWARTETE_KONSOLE = {
  test_a12_projektname_nie_in_adresse_und_nie_in_logs: { error: 1 },
  test_a7_exportfehler_zeigen_m7_bzw_m6_konfiguration_bleibt: { error: 2 },
  test_a7_bildaufnahme_wirft_m6_png: { error: 1 },
};
let konsole;

const FUSS = `Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058${MAL}2,591${S}m`;
const M14 = 'Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit 2 × 1 ohne Wände.';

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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('A11 Adresszeile', () => {
  it('test_a11_jede_aenderung_still_in_die_adresse_ohne_verlaufseintrag', async () => {
    const push = vi.spyOn(history, 'pushState');
    const a = await starte();
    const laenge = history.length;
    const schritte = [
      [() => klick(a.q('raster-x-plus')), '#v=1&r=3x1&w=&d=0'],
      [() => klick(a.q('kante-links-0')), '#v=1&r=3x1&w=links-0&d=0'],
      [() => klick(a.q('kante-hinten-2')), '#v=1&r=3x1&w=hinten-2,links-0&d=0'],
      [() => klick(a.q('alle-waende-knopf')), '#v=1&r=3x1&w=hinten-0,hinten-1,hinten-2,rechts-0,vorne-0,vorne-1,vorne-2,links-0&d=0'],
      [() => klick(a.q('dach-knopf')), '#v=1&r=3x1&w=hinten-0,hinten-1,hinten-2,rechts-0,vorne-0,vorne-1,vorne-2,links-0&d=1'],
    ];
    for (const [tu, soll] of schritte) {
      tu();
      await warte(2);
      expect(location.hash).toBe(soll);
      // Zusammenspiel: Adresse, Oberflächen-Zustand und 3D-Ansicht zeigen denselben Stand
      expect(liesKonfiguration(location.hash).konfig).toEqual(a.app.holeKonfiguration());
      expect(a.letzteKonfig()).toEqual(a.app.holeKonfiguration());
    }
    expect(push).not.toHaveBeenCalled();
    expect(history.length).toBe(laenge);
    expect(aktiveMeldung(a.q)).toBeNull();
  });

  it('test_a11_neuladen_stellt_platte_waende_und_dach_wieder_her', async () => {
    const hash = 'v=1&r=1x3&w=hinten-0,rechts-0,rechts-1,rechts-2,vorne-0,links-0,links-1,links-2&d=1';
    const a = await starte({ hash });
    expect(text(a.q('raster-x-wert'))).toBe('1');
    expect(text(a.q('raster-z-wert'))).toBe('3');
    expect(gedrueckt(a.qa)).toHaveLength(8);
    expect(text(a.q('dach-knopf'))).toContain('Flachdach abnehmen');
    expect(text(a.q('zeile-flachdach'))).toContain('ja');
    expect(text(a.q('zeile-umbauterRaum'))).toContain(`344,86${S}m³`);
    expect(aktiveMeldung(a.q)).toBeNull();
    const k = a.app.holeKonfiguration();
    expect([k.rasterX, k.rasterZ, anzahlWaende(k), k.dach]).toEqual([1, 3, 8, true]);
    expect(a.ansicht().zeige.mock.calls[0][0].dach).toBe(true); // erstes Bild schon mit Dach
  });

  it('test_a11_zweiter_start_aus_der_adresse_des_ersten_ergibt_gleichen_stand', async () => {
    const a = await starte();
    klick(a.q('raster-z-plus'));
    klick(a.q('kante-rechts-1'));
    klick(a.q('kante-hinten-0'));
    await warte(2);
    const gemerkt = location.hash;
    const k1 = a.app.holeKonfiguration();
    document.body.innerHTML = '';
    const b = await starte({ hash: gemerkt });
    expect(b.app.holeKonfiguration()).toEqual(k1);
    expect(gedrueckt(b.qa)).toEqual(['hinten-0', 'rechts-1']);
  });

  it('test_a11_manipulierte_adresse_startet_2x1_mit_m14_und_bereinigt_adresse', async () => {
    const faelle = ['v=1&r=3x2&w=hinten-0,hinten-0&d=0', 'v=1&r=9x9&w=&d=0', 'v=1&r=2x1&w=&d=1',
      '%3Cscript%3Ealert(1)%3C/script%3E', 'v=1&r=2x1&w=&d=0&p=kunde', 'v=2&r=3x3&w=&d=0'];
    for (const hash of faelle) {
      document.body.innerHTML = '';
      const push = vi.spyOn(history, 'pushState');
      const a = await starte({ hash });
      const m = aktiveMeldung(a.q);
      expect(m?.getAttribute('data-nr'), hash).toBe('M14');
      expect(m.getAttribute('data-art')).toBe('warnung');
      expect(text(m)).toContain(M14);
      expect(text(a.q('raster-x-wert'))).toBe('2');
      expect(text(a.q('raster-z-wert'))).toBe('1');
      expect(gedrueckt(a.qa)).toEqual([]);
      expect(location.hash, hash).toBe('#v=1&r=2x1&w=&d=0');
      expect(push).not.toHaveBeenCalled();
      push.mockRestore();
    }
  });

  it('test_a11_leere_adresse_ohne_meldung', async () => {
    const a = await starte({ hash: '#' });
    expect(aktiveMeldung(a.q)).toBeNull();
    expect(text(a.q('raster-x-wert'))).toBe('2');
  });

  it('test_a11_adresse_von_hand_geaendert_wird_wie_neustart_gelesen', async () => {
    const a = await starte();
    history.replaceState(null, '', '/#v=1&r=1x2&w=links-0&d=0');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await warte(2);
    expect(text(a.q('raster-x-wert'))).toBe('1');
    expect(text(a.q('raster-z-wert'))).toBe('2');
    expect(gedrueckt(a.qa)).toEqual(['links-0']);
    expect(a.letzteKonfig().rasterZ).toBe(2);
    history.replaceState(null, '', '/#v=1&r=1x2&w=links-5&d=0');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await warte(2);
    expect(aktiveMeldung(a.q)?.getAttribute('data-nr')).toBe('M14');
    expect(location.hash).toBe('#v=1&r=2x1&w=&d=0');
    expect(gedrueckt(a.qa)).toEqual([]);
  });
});

describe('A12 Projekt-Feld', () => {
  it('test_a12_projekt_eingabe_attribute_datenschutz_und_texte', async () => {
    const a = await starte();
    const f = a.q('projekt-eingabe');
    expect(f.getAttribute('maxlength')).toBe('60');
    expect(f.getAttribute('spellcheck')).toBe('false');
    expect(f.getAttribute('autocomplete')).toBe('off');
    expect(f.getAttribute('data-gramm')).toBe('false');
    expect(f.hasAttribute('name')).toBe(false);
    expect(f.getAttribute('placeholder')).toBe('z. B. Heizhaus Nahwärme Nord');
    expect(document.body.textContent).toContain('Erscheint im Schriftfeld und im Export. Wird beim Neuladen nicht gemerkt.');
    const label = f.labels?.[0]?.textContent?.trim() || f.getAttribute('aria-label');
    expect(label).toBe('Projekt');
  });

  it('test_a12_projektname_erscheint_als_reiner_text_im_schriftfeld', async () => {
    const a = await starte();
    const name = 'Ölkessel <b>Nord</b> & "Süd" <img src=x onerror=alert(1)>';
    eingabe(a.q('projekt-eingabe'), `  ${name}  `);
    await warte(2);
    const z = a.q('schriftfeld-projekt');
    expect(z.textContent).toBe(name);
    expect(z.children).toHaveLength(0);
    expect(z.querySelector('img, b')).toBeNull();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(z.getAttribute('title')).toBe(name);
    expect(z.getAttribute('dir')).toBe('auto');
    expect(a.app.holeProjektname()).toBe(name);
  });

  it('test_a12_leer_oder_nur_leerzeichen_ergibt_standardtitel', async () => {
    const a = await starte();
    eingabe(a.q('projekt-eingabe'), 'Heizhaus Ost');
    await warte(1);
    expect(a.q('schriftfeld-projekt').textContent).toBe('Heizhaus Ost');
    eingabe(a.q('projekt-eingabe'), '    ');
    await warte(1);
    expect(a.q('schriftfeld-projekt').textContent).toBe(STANDARD);
  });

  it('test_a12_bidi_umkehr_und_ueberlaenge_werden_entschaerft', async () => {
    const a = await starte();
    eingabe(a.q('projekt-eingabe'), 'Kessel‮haus');
    await warte(1);
    expect(a.q('schriftfeld-projekt').textContent).toBe('Kessel haus');
    eingabe(a.q('projekt-eingabe'), 'Y'.repeat(75));
    await warte(1);
    expect(a.q('schriftfeld-projekt').textContent).toBe('Y'.repeat(60));
    expect(a.app.holeProjektname()).toBe('Y'.repeat(60));
  });

  it('test_a12_zaehler_ab_50_zeichen', async () => {
    const a = await starte();
    eingabe(a.q('projekt-eingabe'), 'x'.repeat(49));
    await warte(1);
    expect(document.body.textContent).not.toContain('49 / 60');
    eingabe(a.q('projekt-eingabe'), 'x'.repeat(53));
    await warte(1);
    expect(document.body.textContent).toContain('53 / 60');
  });

  it('test_a12_projektname_nie_in_adresse_und_nie_in_logs', async () => {
    fangeKonsole(['log', 'info'], konsole);
    const log = console.log;
    const info = console.info;
    const a = await starte();
    eingabe(a.q('projekt-eingabe'), 'Kunde Geheimhaltung GmbH');
    klick(a.q('kante-vorne-0'));
    klick(a.q('raster-x-plus'));
    exportiere.mockImplementationOnce(async () => { throw Object.assign(new Error('kaputt'), { code: 'PDF_FEHLER' }); });
    klick(a.q('pdf-knopf'));
    await warte(4);
    expect(decodeURIComponent(location.href).toLowerCase()).not.toContain('geheim');
    for (const spion of [console.error, console.warn, log, info]) {
      for (const aufruf of spion.mock.calls) {
        const t = aufruf.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : String(x))).join(' ');
        expect(t.toLowerCase()).not.toContain('geheim');
      }
    }
  });

  it('test_a12_enter_im_projektfeld_loest_nichts_aus', async () => {
    const a = await starte();
    const vorher = a.app.holeKonfiguration();
    eingabe(a.q('projekt-eingabe'), 'Heizhaus West');
    taste(a.q('projekt-eingabe'), 'Enter');
    await warte(2);
    expect(exportiere).not.toHaveBeenCalled();
    expect(a.app.holeKonfiguration()).toBe(vorher);
  });
});

describe('A7 Speichern über die Oberfläche', () => {
  async function fertig3x2MitDach(a) {
    klick(a.q('raster-x-plus'));
    klick(a.q('raster-z-plus'));
    klick(a.q('alle-waende-knopf'));
    klick(a.q('dach-knopf'));
    await warte(2);
  }

  it('test_a7_pdf_knopf_ruft_exportiere_einmal_mit_aktuellem_stand_und_zeigt_m5', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 2, 9, 8, 5));
    const a = await starte();
    await fertig3x2MitDach(a);
    eingabe(a.q('projekt-eingabe'), 'Ölkessel Süd');
    await warte(1);
    klick(a.q('pdf-knopf'));
    await warte(4);
    expect(exportiere).toHaveBeenCalledTimes(1);
    const [art, aufnahme, kopf, zeilen, dateiname] = exportiere.mock.calls[0];
    expect(art).toBe('pdf');
    expect(aufnahme).toEqual({ dataUrl: 'data:image/png;base64,iVBORw0KGgo=', breite_px: 1600, hoehe_px: 1000 });
    expect(a.ansicht().bildAufnehmen).toHaveBeenCalledTimes(1);
    expect(kopf).toEqual({ projekt: 'Ölkessel Süd', datum: '09.03.2027', kennung: `3${MAL}2`, fusszeile: FUSS });
    expect(zeilen.map((z) => z.schluessel)).toEqual(['plattenmass', 'waende', 'grundflaeche', 'dachflaeche',
      'umbauterRaum', 'innenraum', 'flachdach']);
    expect(zeilen.find((z) => z.schluessel === 'umbauterRaum').wert).toBe(`690,02${S}m³`);
    expect(zeilen.find((z) => z.schluessel === 'waende').wert).toBe('10 / 10');
    expect(dateiname).toBe('heizhaus_3x2_2027-03-09-0805.pdf');
    const m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M5');
    expect(m.getAttribute('data-art')).toBe('erfolg');
    expect(text(m)).toContain('PDF gespeichert: heizhaus_3x2_2027-03-09-0805.pdf (Ordner ‚Downloads‘).');
  });

  it('test_a7_export_direkt_nach_aenderung_nimmt_den_neuen_stand', async () => {
    const a = await starte();
    klick(a.q('kante-rechts-0'));
    klick(a.q('png-knopf'));
    await warte(4);
    const zeilen = exportiere.mock.calls[0][3];
    expect(zeilen.find((z) => z.schluessel === 'waende').wert).toBe('1 / 6');
    expect(exportiere.mock.calls[0][0]).toBe('png');
    expect(exportiere.mock.calls[0][4]).toMatch(/^heizhaus_2x1_\d{4}-\d{2}-\d{2}-\d{4}\.png$/);
    expect(exportiere.mock.calls[0][2].projekt).toBe(STANDARD);
  });

  it('test_a7_waehrend_export_beide_knoepfe_gesperrt_doppelklick_nur_ein_export', async () => {
    let fertig;
    exportiere.mockImplementation(() => new Promise((r) => { fertig = r; }));
    const a = await starte();
    klick(a.q('png-knopf'));
    await warte(2);
    expect(a.q('png-knopf').getAttribute('aria-busy')).toBe('true');
    expect(gesperrt(a.q('png-knopf'))).toBe(true);
    expect(gesperrt(a.q('pdf-knopf'))).toBe(true);
    expect(text(a.q('png-knopf'))).toContain('PNG wird erstellt …');
    klick(a.q('png-knopf'));
    klick(a.q('pdf-knopf'));
    await warte(2);
    expect(exportiere).toHaveBeenCalledTimes(1);
    fertig();
    await warte(4);
    expect(a.q('png-knopf').getAttribute('aria-busy')).not.toBe('true');
    expect(gesperrt(a.q('png-knopf'))).toBe(false);
    expect(gesperrt(a.q('pdf-knopf'))).toBe(false);
    expect(aktiveMeldung(a.q)?.getAttribute('data-nr')).toBe('M5');
  });

  it('test_a7_exportfehler_zeigen_m7_bzw_m6_konfiguration_bleibt', async () => {
    const a = await starte();
    klick(a.q('kante-hinten-1'));
    await warte(1);
    const vorher = a.app.holeKonfiguration();
    exportiere.mockImplementationOnce(async () => { throw Object.assign(new Error('leer'), { code: 'BILD_LEER' }); });
    klick(a.q('png-knopf'));
    await warte(4);
    let m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M7');
    expect(m.getAttribute('data-art')).toBe('fehler');
    expect(text(m)).toContain('Das Bild war leer und wurde nicht gespeichert. Bitte noch einmal versuchen.');
    expect(a.app.holeKonfiguration()).toBe(vorher);
    expect(gesperrt(a.q('png-knopf'))).toBe(false);
    expect(console.error).toHaveBeenCalled();
    exportiere.mockImplementationOnce(async () => { throw new Error('ohne Code'); });
    klick(a.q('pdf-knopf'));
    await warte(4);
    m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M6');
    expect(text(m)).toContain('Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.');
    expect(a.app.holeKonfiguration()).toBe(vorher);
  });

  it('test_a7_bildaufnahme_wirft_m6_png', async () => {
    const a = await starte();
    a.ansicht().bildAufnehmen.mockImplementation(() => { throw new Error('Kontext weg'); });
    klick(a.q('png-knopf'));
    await warte(4);
    const m = aktiveMeldung(a.q);
    expect(m?.getAttribute('data-nr')).toBe('M6');
    expect(text(m)).toContain('Das PNG konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.');
    expect(exportiere).not.toHaveBeenCalled();
    expect(gesperrt(a.q('png-knopf'))).toBe(false);
  });

  it('test_a7_export_gesperrt_bis_ansicht_bereit_dann_pdf_vorladen', async () => {
    const a = await starte({ bereitManuell: true });
    expect(gesperrt(a.q('png-knopf'))).toBe(true);
    expect(gesperrt(a.q('pdf-knopf'))).toBe(true);
    expect(a.q('ersatzflaeche')?.getAttribute('data-art')).toBe('laden');
    expect(text(a.q('ersatzflaeche'))).toContain('3D-Ansicht wird vorbereitet …');
    expect(document.body.textContent).toContain('Erst wenn die 3D-Ansicht bereit ist.');
    expect(ladePdfModulVor).not.toHaveBeenCalled();
    // Grundriss ist schon bedienbar
    klick(a.q('kante-vorne-0'));
    await warte(1);
    expect(gedrueckt(a.qa)).toEqual(['vorne-0']);
    a.ansicht().erfuelleBereit();
    await warte(4);
    expect(gesperrt(a.q('png-knopf'))).toBe(false);
    expect(a.q('ersatzflaeche')).toBeNull();
    expect(ladePdfModulVor).toHaveBeenCalledTimes(1);
  });
});

describe('A8 keine Daten verlassen den Rechner', () => {
  it('test_a8_keine_netzaufrufe_kein_browserspeicher_nur_adresszeile', async () => {
    const holen = vi.fn(async () => { throw new Error('kein Netz erlaubt'); });
    const altFetch = globalThis.fetch;
    globalThis.fetch = holen;
    const xhr = vi.spyOn(XMLHttpRequest.prototype, 'open');
    const beacon = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    localStorage.clear();
    sessionStorage.clear();
    try {
      const a = await starte();
      klick(a.q('raster-x-plus'));
      klick(a.q('kante-hinten-2'));
      klick(a.q('alle-waende-knopf'));
      klick(a.q('dach-knopf'));
      eingabe(a.q('projekt-eingabe'), 'Heizhaus Süd');
      klick(a.q('pdf-knopf'));
      await warte(4);
      expect(holen).not.toHaveBeenCalled();
      expect(xhr).not.toHaveBeenCalled();
      expect(beacon).not.toHaveBeenCalled();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
      expect(document.cookie).toBe('');
    } finally {
      globalThis.fetch = altFetch;
    }
  });
});
