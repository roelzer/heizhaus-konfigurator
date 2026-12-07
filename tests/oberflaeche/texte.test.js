// Texte der Oberfläche als reine Funktionen (docs/DESIGN.md §8, ARCHITEKTUR.md §6, AE-12).
// Erwartete Texte stehen wörtlich hier; U+202F ist überall als \u202F geschrieben.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, schalteWand, setzeAlleWaende, setzeDach, aendereRaster, kantenAbschnitte,
} from '../../src/logik/konfiguration.js';
import {
  statusAnzeige, meldungNachRasterwechsel, meldungNachWandwechsel, meldungNachExport,
  meldungNachLogikFehler, meldungMehrdeutig, meldungNachAdresse, normiereProjektname, kantenName, kantenNameLang,
  ansichtBeschreibung,
} from '../../src/oberflaeche/texte.js';

const S = '\u202F';
const MAL = `${S}×${S}`;

/** Platte der Größe rasterX × rasterZ mit den ersten `anzahl` Wänden in kanonischer Reihenfolge. */
function mitWaenden(rasterX, rasterZ, anzahl) {
  let k = erzeugeKonfiguration(rasterX, rasterZ);
  for (const a of kantenAbschnitte(k).slice(0, anzahl)) k = schalteWand(k, a.id);
  return k;
}

/** Voll belegt, mit Dach. */
function mitDach(rasterX, rasterZ) {
  return setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true);
}

describe('statusAnzeige', () => {
  it('test_a4_status_z0_z1: Kanten frei – Z0 bei 0 Wänden, Z1 bei 5 von 6', () => {
    const z0 = statusAnzeige(mitWaenden(2, 1, 0), { ohne3d: false });
    expect(z0.zustand).toBe('Z0');
    expect(z0.art).toBe('akzent');
    expect(z0.text).toBe('Setzen Sie Wände an die orangen Kanten. 0 von 6 Wänden.');
    expect(z0.dachKnopf).toEqual({
      aktiv: false, beschriftung: 'Flachdach aufsetzen', variante: 'gesperrt', hinweis: 'Noch 6 Kanten ohne Wand.',
    });
    expect(z0.alleWaende).toEqual({ aktiv: true, hinweis: null });

    const z1 = statusAnzeige(mitWaenden(2, 1, 5), { ohne3d: false });
    expect(z1.zustand).toBe('Z1');
    expect(z1.art).toBe('akzent');
    expect(z1.text).toBe('Setzen Sie Wände an die orangen Kanten. 5 von 6 Wänden.');
    expect(z1.dachKnopf.hinweis).toBe('Noch 1 Kante ohne Wand.');
    expect(z1.dachKnopf.aktiv).toBe(false);
    expect(z1.alleWaende).toEqual({ aktiv: true, hinweis: null });
  });

  it('test_a4_status_z1_ohne3d: ohne 3D derselbe Text', () => {
    const mit = statusAnzeige(mitWaenden(2, 1, 5), { ohne3d: false });
    const ohne = statusAnzeige(mitWaenden(2, 1, 5), { ohne3d: true });
    expect(ohne.text).toBe('Setzen Sie Wände an die orangen Kanten. 5 von 6 Wänden.');
    expect(ohne).toEqual(mit);
  });

  it('test_a4_status_gesamtzahl: die Gesamtzahl folgt der Plattengröße (4 × 4 → 16)', () => {
    const z = statusAnzeige(mitWaenden(4, 4, 3), { ohne3d: false });
    expect(z.text).toBe('Setzen Sie Wände an die orangen Kanten. 3 von 16 Wänden.');
    expect(z.dachKnopf.hinweis).toBe('Noch 13 Kanten ohne Wand.');
  });

  it('test_a4_status_z2_z3: Umfang geschlossen, dann Dach drauf', () => {
    const z2 = statusAnzeige(mitWaenden(2, 1, 6), { ohne3d: false });
    expect(z2.zustand).toBe('Z2');
    expect(z2.art).toBe('erfolg');
    expect(z2.text).toBe('Umfang geschlossen – Flachdach kann aufgesetzt werden.');
    expect(z2.dachKnopf).toEqual({
      aktiv: true, beschriftung: 'Flachdach aufsetzen', variante: 'naechsterSchritt', hinweis: null,
    });
    expect(z2.alleWaende).toEqual({ aktiv: false, hinweis: 'Alle Kanten haben eine Wand.' });

    const z3 = statusAnzeige(mitDach(2, 1), { ohne3d: false });
    expect(z3.zustand).toBe('Z3');
    expect(z3.art).toBe('erfolg');
    expect(z3.text).toBe('Fertig. Speichern Sie die Ansicht als PNG oder PDF.');
    expect(z3.dachKnopf).toEqual({
      aktiv: true, beschriftung: 'Flachdach abnehmen', variante: 'sekundaer', hinweis: null,
    });
    expect(z3.alleWaende).toEqual({ aktiv: false, hinweis: 'Alle Kanten haben eine Wand.' });

    const z3Ohne3d = statusAnzeige(mitDach(2, 1), { ohne3d: true });
    expect(z3Ohne3d.zustand).toBe('Z3');
    expect(z3Ohne3d.text).toBe('Fertig. Bild-Export braucht die 3D-Ansicht.');
  });

  it('test_a4_status_z2_ohne3d: Umfang geschlossen ohne 3D hat denselben Text', () => {
    const z2 = statusAnzeige(mitWaenden(2, 1, 6), { ohne3d: true });
    expect(z2.text).toBe('Umfang geschlossen – Flachdach kann aufgesetzt werden.');
  });

  it('test_a9_dach_abgenommen: Dach ab → wieder Z2 mit aktivem Aufsetzen-Knopf', () => {
    const z = statusAnzeige(setzeDach(mitDach(2, 1), false), { ohne3d: false });
    expect(z.zustand).toBe('Z2');
    expect(z.dachKnopf.beschriftung).toBe('Flachdach aufsetzen');
    expect(z.dachKnopf.aktiv).toBe(true);
  });
});

describe('meldungNachRasterwechsel', () => {
  it('test_ae4_meldung_raster: M4b – 2×2 voll+Dach → 1×2: 2 Wände und Dach', () => {
    const vorher = mitDach(2, 2);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 1, 2))).toEqual({
      nr: 'M4b', art: 'warnung',
      text: 'Plattengröße geändert. 2 Wände und das Flachdach wurden entfernt.',
    });
  });

  it('test_ae4_meldung_raster: M3 – 2×1 voll+Dach → 3×1: nur das Dach', () => {
    const vorher = mitDach(2, 1);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 3, 1))).toEqual({
      nr: 'M3', art: 'warnung', text: 'Plattengröße geändert. Das Flachdach wurde entfernt.',
    });
  });

  it('test_ae4_meldung_raster: M4a – nur vorne-1, ohne Dach → 1×1: 1 Wand (Einzahl)', () => {
    const vorher = schalteWand(erzeugeKonfiguration(2, 1), 'vorne-1');
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 1, 1))).toEqual({
      nr: 'M4a', art: 'warnung',
      text: 'Plattengröße geändert. 1 Wand wurde entfernt, weil es ihren Abschnitt nicht mehr gibt.',
    });
  });

  it('test_ae4_meldung_raster: M4a – vorne-1 und hinten-1, ohne Dach → 1×1: 2 Wände (Mehrzahl)', () => {
    const vorher = schalteWand(schalteWand(erzeugeKonfiguration(2, 1), 'vorne-1'), 'hinten-1');
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 1, 1))).toEqual({
      nr: 'M4a', art: 'warnung',
      text: 'Plattengröße geändert. 2 Wände wurden entfernt, weil es ihre Abschnitte nicht mehr gibt.',
    });
  });

  it('test_ae4_meldung_raster: M4b – 2×1 voll+Dach → 1×1: 2 Wände und Dach', () => {
    const vorher = mitDach(2, 1);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 1, 1))).toEqual({
      nr: 'M4b', art: 'warnung',
      text: 'Plattengröße geändert. 2 Wände und das Flachdach wurden entfernt.',
    });
  });

  // M4b in der Einzahl („1 Wand und das Flachdach“): Einzahl nicht erreichbar, Text laut §8 vorhanden.
  // Ein Dach braucht den vollen Umfang, und Verkleinern entfernt dann immer mindestens zwei Wände.

  it('test_ae4_meldung_raster: nichts entfallen → null', () => {
    const vorher = mitWaenden(2, 1, 3);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 3, 1))).toBeNull();
    expect(meldungNachRasterwechsel(vorher, vorher)).toBeNull();
  });

  it('test_ae4_meldung_raster: gleiche Größe mit Dach behält das Dach → null', () => {
    const vorher = mitDach(2, 1);
    expect(meldungNachRasterwechsel(vorher, aendereRaster(vorher, 2, 1))).toBeNull();
  });
});

describe('meldungNachWandwechsel', () => {
  it('test_a4_meldung_m2: voll + Dach, vorne-1 entfernen → M2 mit „Vorne 2“', () => {
    const vorher = mitDach(2, 1);
    const nachher = schalteWand(vorher, 'vorne-1');
    expect(meldungNachWandwechsel(vorher, nachher, 'vorne-1')).toEqual({
      nr: 'M2', art: 'warnung', text: 'Flachdach entfernt – an Vorne 2 fehlt jetzt eine Wand.',
    });
  });

  it('test_a4_meldung_m2: ohne Dach → null (Entfernen und Setzen)', () => {
    const voll = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    expect(meldungNachWandwechsel(voll, schalteWand(voll, 'vorne-1'), 'vorne-1')).toBeNull();
    const leer = erzeugeKonfiguration(2, 1);
    expect(meldungNachWandwechsel(leer, schalteWand(leer, 'vorne-1'), 'vorne-1')).toBeNull();
  });
});

describe('meldungNachExport', () => {
  it('test_a7_meldung_export: ok PDF → M5 mit Dateiname', () => {
    expect(meldungNachExport({ ok: true, art: 'pdf', dateiname: 'heizhaus_2x1_2026-12-02-1430.pdf' })).toEqual({
      nr: 'M5', art: 'erfolg',
      text: 'PDF gespeichert: heizhaus_2x1_2026-12-02-1430.pdf (Ordner ‚Downloads‘).',
    });
  });

  it('test_a7_meldung_export: ok PNG → M5 mit PNG', () => {
    expect(meldungNachExport({ ok: true, art: 'png', dateiname: 'heizhaus_2x1_2026-12-02-1430.png' })).toEqual({
      nr: 'M5', art: 'erfolg',
      text: 'PNG gespeichert: heizhaus_2x1_2026-12-02-1430.png (Ordner ‚Downloads‘).',
    });
  });

  it('test_a7_meldung_export: PDF_FEHLER → M6 PDF-Text', () => {
    expect(meldungNachExport({ ok: false, art: 'pdf', code: 'PDF_FEHLER' })).toEqual({
      nr: 'M6', art: 'fehler',
      text: 'Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.',
    });
  });

  it('test_a7_meldung_export: BILD_FEHLER bei PNG → M6 PNG-Text', () => {
    expect(meldungNachExport({ ok: false, art: 'png', code: 'BILD_FEHLER' })).toEqual({
      nr: 'M6', art: 'fehler',
      text: 'Das PNG konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.',
    });
  });

  it('test_a7_meldung_export: ohne code → M6 der jeweiligen Art', () => {
    expect(meldungNachExport({ ok: false, art: 'png' })).toEqual({
      nr: 'M6', art: 'fehler',
      text: 'Das PNG konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.',
    });
    expect(meldungNachExport({ ok: false, art: 'pdf' })).toEqual({
      nr: 'M6', art: 'fehler',
      text: 'Das PDF konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.',
    });
  });

  it('test_a7_meldung_export: BILD_LEER → M7 (für beide Arten gleich)', () => {
    const erwartet = {
      nr: 'M7', art: 'fehler', text: 'Das Bild war leer und wurde nicht gespeichert. Bitte noch einmal versuchen.',
    };
    expect(meldungNachExport({ ok: false, art: 'pdf', code: 'BILD_LEER' })).toEqual(erwartet);
    expect(meldungNachExport({ ok: false, art: 'png', code: 'BILD_LEER' })).toEqual(erwartet);
  });

  it('test_a7_meldung_export: ok ohne Dateiname ist ein Aufruffehler, kein stiller Ersatztext', () => {
    expect(() => meldungNachExport({ ok: true, art: 'pdf' })).toThrow(TypeError);
  });
});

describe('meldungNachLogikFehler', () => {
  it('test_a3_meldung_logikfehler: M13 mit Fehlertext, Punkt wird ergänzt', () => {
    expect(meldungNachLogikFehler(new Error('Unbekannter Kantenabschnitt: vorne-7'))).toEqual({
      nr: 'M13', art: 'fehler',
      text: 'Das hat nicht geklappt: Unbekannter Kantenabschnitt: vorne-7. Ihre bisherige Konfiguration ist unverändert.',
    });
  });

  it('test_a3_meldung_logikfehler: Text mit Punkt am Ende → kein doppelter Punkt', () => {
    expect(meldungNachLogikFehler(new Error('Zu groß.')).text).toBe(
      'Das hat nicht geklappt: Zu groß. Ihre bisherige Konfiguration ist unverändert.',
    );
  });

  it('test_a3_meldung_logikfehler: Fehler ohne Text → sichtbarer Hinweis statt leerem Fehlertext', () => {
    expect(meldungNachLogikFehler(new Error('')).text).toBe(
      'Das hat nicht geklappt: Unbekannter Fehler. Ihre bisherige Konfiguration ist unverändert.',
    );
  });
});

describe('meldungMehrdeutig', () => {
  it('test_a3_meldung_mehrdeutig: M11 als Warnung mit dem Text aus DESIGN.md §8', () => {
    expect(meldungMehrdeutig()).toEqual({
      nr: 'M11', art: 'warnung',
      text: 'Nicht eindeutig getroffen. Bitte näher heranzoomen oder den Abschnitt im Grundriss wählen.',
    });
  });
});

describe('meldungNachAdresse', () => {
  it('test_a11_meldung_adresse: ungueltig → M14 mit 2 × 1 (schmale Leerzeichen)', () => {
    expect(meldungNachAdresse('ungueltig')).toEqual({
      nr: 'M14', art: 'warnung',
      text: `Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit 2${MAL}1 ohne Wände.`,
    });
  });

  it('test_a11_meldung_adresse: leer und ok → null', () => {
    expect(meldungNachAdresse('leer')).toBeNull();
    expect(meldungNachAdresse('ok')).toBeNull();
  });
});

describe('normiereProjektname', () => {
  it('test_a12_projektname: außen trimmen', () => {
    expect(normiereProjektname('  Nord  ')).toBe('Nord');
  });

  it('test_a12_projektname: Steuerzeichen werden Leerzeichen', () => {
    expect(normiereProjektname('a\nb\tc')).toBe('a b c');
    expect(normiereProjektname('a\u0000b\u001Fc\u007Fd\u009Fe')).toBe('a b c d e');
  });

  it('test_a12_projektname: 70 Zeichen → 60', () => {
    expect(normiereProjektname('x'.repeat(70))).toBe('x'.repeat(60));
  });

  it('test_a12_projektname: Emojis zählen als ein Zeichen, nie mittendrin abgeschnitten', () => {
    expect(normiereProjektname('😀'.repeat(61))).toBe('😀'.repeat(60));
  });

  it('test_a12_projektname: Sonderzeichen für HTML bleiben unverändert', () => {
    expect(normiereProjektname('<b>&')).toBe('<b>&');
  });

  it('test_a12_projektname: leer → leer', () => {
    expect(normiereProjektname('')).toBe('');
  });

  it('test_a12_projektname: Schreibrichtungs-Umkehr U+202E wird Leerzeichen', () => {
    expect(normiereProjektname('Nord\u202Eabc')).toBe('Nord abc');
  });

  it('test_a12_projektname: Isolate U+2066–U+2069 und U+2060 sind danach nicht mehr enthalten', () => {
    const ergebnis = normiereProjektname('a\u2066b\u2069c\u2060d');
    expect(ergebnis).toBe('a b c d');
    expect(ergebnis).not.toMatch(/[\u2060-\u2069]/);
  });

  it('test_a12_projektname: BOM und Zero-Width-Space am Rand fallen weg', () => {
    expect(normiereProjektname('\uFEFFNord\u200B')).toBe('Nord');
  });

  it('test_a12_projektname: jedes Zeichen der drei Bereiche U+200B–U+200F, U+2028–U+202E, U+2060–U+2069 wird Leerzeichen', () => {
    for (const [von, bis] of [[0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x2069]]) {
      for (let c = von; c <= bis; c += 1) {
        expect(normiereProjektname(`a${String.fromCodePoint(c)}b`), `U+${c.toString(16)}`).toBe('a b');
      }
    }
  });

  it('test_a12_projektname: U+202F bleibt erlaubt, ebenso die Nachbarn U+2027, U+2070 und U+00A0', () => {
    expect(normiereProjektname('a\u202Fb')).toBe('a\u202Fb');
    expect(normiereProjektname('a\u2027b')).toBe('a\u2027b');
    expect(normiereProjektname('a\u2070b')).toBe('a\u2070b');
    expect(normiereProjektname('a\u00A0b')).toBe('a\u00A0b');
  });

  it('test_a12_projektname_reihenfolge: erst ersetzen und trimmen, dann kürzen – Randleerzeichen kosten keine Zeichen', () => {
    expect(normiereProjektname(`  ${'a'.repeat(60)}`)).toBe('a'.repeat(60));
    expect(normiereProjektname(`\n\t${'a'.repeat(60)}`)).toBe('a'.repeat(60));
  });

  it('test_a12_projektname_reihenfolge: nach dem Kürzen erneut trimmen – kein Leerzeichen am Ende', () => {
    // 59 × a, Zeilenumbruch (wird Leerzeichen), b: der Schnitt nach 60 Zeichen endet auf dem Leerzeichen.
    expect(normiereProjektname(`${'a'.repeat(59)}\nb`)).toBe('a'.repeat(59));
  });
});

describe('Kantennamen und Beschreibung', () => {
  const konfig = erzeugeKonfiguration(2, 1);

  it('test_a3_kantennamen: kantenName und kantenNameLang für Vorne 2', () => {
    expect(kantenName(konfig, 'vorne-1')).toBe('Vorne 2');
    expect(kantenNameLang(konfig, 'vorne-1')).toBe('Vorne, Abschnitt 2 von 2');
  });

  it('test_a3_kantennamen: alle vier Seiten, Abschnittszahl je Seite', () => {
    expect(kantenName(konfig, 'hinten-0')).toBe('Hinten 1');
    expect(kantenName(konfig, 'rechts-0')).toBe('Rechts 1');
    expect(kantenName(konfig, 'links-0')).toBe('Links 1');
    const gross = erzeugeKonfiguration(3, 4);
    expect(kantenNameLang(gross, 'links-3')).toBe('Links, Abschnitt 4 von 4');
    expect(kantenNameLang(gross, 'hinten-2')).toBe('Hinten, Abschnitt 3 von 3');
  });

  it('test_a3_kantennamen: unbekannte Kante → Fehler, nie ein erfundener Name', () => {
    expect(() => kantenName(konfig, 'vorne-7')).toThrow('Unbekannter Kantenabschnitt: vorne-7');
    expect(() => kantenNameLang(konfig, 'oben-0')).toThrow('Unbekannter Kantenabschnitt: oben-0');
  });

  it('test_a3_ansichtBeschreibung: 2×1 mit 4 Wänden ohne Dach', () => {
    expect(ansichtBeschreibung(mitWaenden(2, 1, 4))).toBe(`Heizhaus 2${MAL}1, 4 von 6 Wänden, ohne Dach`);
  });

  it('test_a3_ansichtBeschreibung: mit Dach', () => {
    expect(ansichtBeschreibung(mitDach(2, 1))).toBe(`Heizhaus 2${MAL}1, 6 von 6 Wänden, mit Dach`);
  });
});
