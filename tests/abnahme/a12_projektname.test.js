// Verdeckte Abnahmetests (Tester) – A12 Projektname: Normierung, Standardtitel, Kürzen mit „…", PDF-Titel.
// Zielort nach dem Aufdecken: tests/abnahme/a12_projektname.test.js
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { schriftfeldKopf } from '../../src/logik/stueckliste.js';
import { normiereProjektname } from '../../src/oberflaeche/texte.js';
import { kuerzeAufBreite } from '../../src/export/schriftfeld.js';
import { pdfTitel } from '../../src/export/export.js';

const S = ' ';
const MAL = `${S}×${S}`;
const STANDARD = 'Heizhaus – Konfiguration';
const FUSS = `Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058${MAL}2,591${S}m`;
const PUNKTE = '…';

describe('A12 normiereProjektname', () => {
  it('test_a12_schreibrichtungs_umkehr_und_bidi_steuerzeichen_werden_leerzeichen', () => {
    expect(normiereProjektname('Abc‮def')).toBe('Abc def');
    expect(normiereProjektname('Abc‫def‬')).toBe('Abc def');
    expect(normiereProjektname('⁦Kessel⁩')).toBe('Kessel');
    expect(normiereProjektname('A‏b‎c')).toBe('A b c');
    expect(normiereProjektname('Nord⁧Ost')).toBe('Nord Ost');
  });

  it('test_a12_steuerzeichen_unsichtbare_zeichen_und_zeilenumbrueche_werden_leerzeichen', () => {
    expect(normiereProjektname('a\u0000b\u001Fc\u007Fd\u009Fe')).toBe('a b c d e');
    expect(normiereProjektname('Zeile1\nZeile2')).toBe('Zeile1 Zeile2');
    expect(normiereProjektname('Tab\tTab')).toBe('Tab Tab');
    expect(normiereProjektname('​x​')).toBe('x');
    expect(normiereProjektname('﻿Name')).toBe('Name');
    expect(normiereProjektname('A B C')).toBe('A B C');
    expect(normiereProjektname('W⁠X')).toBe('W X');
  });

  it('test_a12_schmales_leerzeichen_und_sonderzeichen_bleiben_erhalten', () => {
    expect(normiereProjektname(`Halle${S}7`)).toBe(`Halle${S}7`);
    expect(normiereProjektname('<script>alert("x")</script> & Co')).toBe('<script>alert("x")</script> & Co');
    expect(normiereProjektname('Fernwärme Süd – Bauteil Ö')).toBe('Fernwärme Süd – Bauteil Ö');
  });

  it('test_a12_aussen_getrimmt_und_leer_bleibt_leer', () => {
    expect(normiereProjektname('   Ölkessel  West   ')).toBe('Ölkessel  West');
    expect(normiereProjektname('')).toBe('');
    expect(normiereProjektname('   ')).toBe('');
  });

  it('test_a12_laenge_auf_60_codepunkte_begrenzt_auch_bei_emojis', () => {
    expect(normiereProjektname('b'.repeat(75))).toBe('b'.repeat(60));
    expect(normiereProjektname('c'.repeat(60))).toBe('c'.repeat(60));
    expect(normiereProjektname('d'.repeat(59))).toBe('d'.repeat(59));
    expect(Array.from(normiereProjektname('d'.repeat(59)))).toHaveLength(59);
    const emoji = '\u{1F525}';
    const e = normiereProjektname(emoji.repeat(61));
    expect(Array.from(e)).toHaveLength(60);
    expect(e).toBe(emoji.repeat(60)); // kein halbes Ersatzzeichenpaar
  });
});

describe('A12 Reihenfolge der Normierung (Entscheidung PL: ersetzen, trimmen, auf 60 kürzen, erneut trimmen)', () => {
  it('test_a12_schnitt_bei_60_hinterlaesst_kein_leerzeichen_am_ende', () => {
    // 59 Zeichen + Leerzeichen + Zeichen → nach dem Kürzen auf 60 steht ein Leerzeichen am Ende → wird getrimmt
    expect(normiereProjektname('a'.repeat(59) + ' z')).toBe('a'.repeat(59));
  });

  it('test_a12_steuerzeichen_an_der_schnittstelle_wird_erst_ersetzt_dann_getrimmt', () => {
    expect(normiereProjektname('k'.repeat(59) + '‮z')).toBe('k'.repeat(59));
  });

  it('test_a12_fuehrende_leerzeichen_werden_vor_dem_kuerzen_entfernt', () => {
    // erst trimmen, dann kürzen: 60 volle Zeichen bleiben (nicht 57)
    expect(normiereProjektname('   ' + 'c'.repeat(65))).toBe('c'.repeat(60));
    expect(normiereProjektname('​​' + 'e'.repeat(62))).toBe('e'.repeat(60));
  });
});

describe('A12 Schriftfeld-Kopf und Standardtitel', () => {
  it('test_a12_kopf_3x2_mit_projektname_datum_kennung_fusszeile', () => {
    const kopf = schriftfeldKopf(erzeugeKonfiguration(3, 2), new Date(2027, 2, 9, 8, 5), '  Ölkessel <Nord> & Süd ');
    expect(kopf).toEqual({
      projekt: 'Ölkessel <Nord> & Süd',
      datum: '09.03.2027',
      kennung: `3${MAL}2`,
      fusszeile: FUSS,
    });
  });

  it('test_a12_leerer_oder_fehlender_name_ergibt_standardtitel', () => {
    const k = erzeugeKonfiguration(1, 4);
    const d = new Date(2026, 0, 31);
    expect(schriftfeldKopf(k, d).projekt).toBe(STANDARD);
    expect(schriftfeldKopf(k, d, '').projekt).toBe(STANDARD);
    expect(schriftfeldKopf(k, d, ' \t ').projekt).toBe(STANDARD);
    expect(schriftfeldKopf(k, d).datum).toBe('31.01.2026');
    expect(schriftfeldKopf(k, d).kennung).toBe(`1${MAL}4`);
  });
});

describe('A12 Kürzen auf Breite (Schriftfeld 488 px)', () => {
  const zehn = (t) => [...t].length * 10;
  const neun = (t) => [...t].length * 9;

  it('test_a12_kuerzen_passt_bleibt_unveraendert_auch_genau_auf_kante', () => {
    expect(kuerzeAufBreite('Heizhaus', 80, zehn)).toBe('Heizhaus');
    expect(kuerzeAufBreite('Heizhaus', 200, zehn)).toBe('Heizhaus');
  });

  it('test_a12_kuerzen_60_zeichen_auf_488_px_maximal_lang', () => {
    const r = kuerzeAufBreite('A'.repeat(60), 488, neun);
    expect(r).toBe('A'.repeat(53) + PUNKTE);
    expect(neun(r)).toBeLessThanOrEqual(488);
  });

  it('test_a12_kuerzen_entfernt_leerzeichen_am_schnitt', () => {
    expect(kuerzeAufBreite('Heizhaus Ost Erweiterung', 100, zehn)).toBe('Heizhaus' + PUNKTE);
  });

  it('test_a12_kuerzen_zerschneidet_keine_emojis', () => {
    const f = '\u{1F525}';
    expect(kuerzeAufBreite(f.repeat(8), 50, zehn)).toBe(f.repeat(4) + PUNKTE);
    expect(kuerzeAufBreite('Wärme' + f.repeat(4), 60, zehn)).toBe('Wärme' + PUNKTE);
  });

  it('test_a12_kuerzen_eigenschaft_ergebnis_passt_und_ist_praefix', () => {
    let startwert = 42;
    const rnd = () => {
      startwert = (startwert * 1103515245 + 12345) % 2147483648;
      return startwert / 2147483648;
    };
    const vorrat = 'abcdefghijklmnop ÄÖÜäöüß<>&"\'/-–_0123456789';
    for (let n = 0; n < 300; n++) {
      const laenge = 1 + Math.floor(rnd() * 60);
      const text = Array.from({ length: laenge }, () => vorrat[Math.floor(rnd() * vorrat.length)]).join('');
      const breite = 20 + Math.floor(rnd() * 600);
      const r = kuerzeAufBreite(text, breite, zehn);
      expect(zehn(r) <= breite || r === PUNKTE, `${text} @${breite}`).toBe(true);
      if (zehn(text) <= breite) {
        expect(r).toBe(text);
      } else {
        expect(r.endsWith(PUNKTE)).toBe(true);
        const kern = r.slice(0, -1);
        expect(text.startsWith(kern)).toBe(true);
        expect(kern).toBe(kern.trimEnd());
      }
    }
  });
});

describe('A12 PDF-Titel (ungekürzt)', () => {
  it('test_a12_pdf_titel_projekt_strich_kennung', () => {
    const kopf = schriftfeldKopf(erzeugeKonfiguration(1, 3), new Date(2027, 2, 9), 'Ölkessel <Nord> & Süd');
    expect(pdfTitel(kopf)).toBe(`Ölkessel <Nord> & Süd – 1${MAL}3`);
  });

  it('test_a12_pdf_titel_standard_und_langer_name_ungekuerzt', () => {
    const k = erzeugeKonfiguration(4, 1);
    expect(pdfTitel(schriftfeldKopf(k, new Date(2027, 0, 1)))).toBe(`${STANDARD} – 4${MAL}1`);
    const lang = 'Q'.repeat(60);
    expect(pdfTitel(schriftfeldKopf(k, new Date(2027, 0, 1), lang))).toBe(`${lang} – 4${MAL}1`);
  });
});
