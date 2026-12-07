// @vitest-environment jsdom
// Liste „Rauchrohre“ und Rohr-Werkzeuge in Abschnitt 4 (DESIGN §22.4, §22.6, §22.8; Bauplan A3-T3 „Regeln“),
// Auswahl über zustand().ausbau (ARCHITEKTUR §6.3; Projektleiter: index = Kessel-Nummer in der Geräteliste).
// Werte von Hand aus Bauplan A3-T1: 2×1, ak150 (x −30) + mc202 (x 20) → Rohr 3,2985 m gerade, Kamin 2,653466 m,
// Rohrachse 2,10 m; Kamin über First = 4,593466 − 4,193466 = 0,40 m. ak30 (x −30): Kamin lokal x 1,62 m.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { geraeteListe, setzeRauchrohr } from '../../src/logik/konfiguration.js';
import {
  $, ansage, haus, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = ' ';
const kesselMitZyklon = () => haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }, { modell: 'mc202', x_dm: 20, z_dm: 0 }]);
const kesselAllein = () => haus(2, 1, [{ modell: 'ak30', x_dm: -30, z_dm: 0 }]);
const titel = (zeile) => zeile.querySelector('.rauchrohr-titel').textContent;
const masse = (zeile) => zeile.querySelector('.rauchrohr-masse').textContent;

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

describe('Liste „Rauchrohre“ (§22.4)', () => {
  it('test_a26_rauchrohrliste: je Kessel eine Zeile mit Typ und Maßen, kein ×', () => {
    starte(kesselMitZyklon());
    const liste = $('rauchrohr-liste');
    expect(liste.hidden).toBe(false);
    const zeilen = [...liste.querySelectorAll('li')];
    expect(zeilen).toHaveLength(1);
    expect(titel(zeilen[0])).toBe('Rauchrohr Heizkessel 150 kW');
    expect(masse(zeilen[0])).toBe(`Ø 300${S}mm · 3,30${S}m · 0 Bögen · Kamin 2,65${S}m`);
    expect(liste.querySelector('button')).toBeNull();
  });

  it('ohne Kessel entfällt der Abschnitt; ohne Rohr steht „kein Rohr“', () => {
    starte(haus(2, 1, [{ modell: 'mc202', x_dm: 20, z_dm: 0 }]));
    expect($('rauchrohr-liste').hidden).toBe(true);
    expect($('rauchrohr-liste').querySelectorAll('li')).toHaveLength(0);
    document.body.replaceChildren();
    starte(setzeRauchrohr(kesselAllein(), 0, { kamin: { lx_dm: 0, lz_dm: 20 } }));
    expect(masse($('rauchrohr-liste').querySelector('li'))).toMatch(new RegExp(` · kein Rohr · Kamin 4,59${S}m$`));
  });
});

describe('Rauchrohr wählen (I6) und zustand().ausbau', () => {
  it('test_a26_auswahl: Zeile wählen → ausbau { rauchrohr, Kessel-Nummer }, Ansage; Gerät wählen hebt es auf', () => {
    // Zyklon zuerst: der Kessel hat die Nummer 1 in der Geräteliste, das Rohr ist die erste Zeile.
    const { aufstellung } = starte(haus(2, 1, [{ modell: 'mc202', x_dm: 20, z_dm: 0 }, { modell: 'ak150', x_dm: -30, z_dm: 0 }]));
    expect(aufstellung.zustand().ausbau).toBeNull();
    expect($('rauchrohr-hoehe')).toBeNull();
    $('rauchrohr-liste').querySelector('li').click();
    expect(aufstellung.zustand()).toMatchObject({ ausgewaehlt: null, ausbau: { art: 'rauchrohr', index: 1 } });
    expect(ansage()).toBe('Rauchrohr Heizkessel 150 kW ausgewählt.');
    expect($('rauchrohr-liste').querySelector('li').getAttribute('aria-selected')).toBe('true');
    $('geraetezeile-0').click();
    expect(aufstellung.zustand()).toMatchObject({ ausgewaehlt: 0, ausbau: null });
    expect($('rauchrohr-hoehe')).toBeNull();
  });

  it('Auswahl fällt weg, wenn der Kessel entfernt wird', () => {
    const { aufstellung } = starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    $('geraetezeile-0').click();
    $('rauchrohr-liste').querySelector('li').click();
    expect(aufstellung.zustand().ausbau).toEqual({ art: 'rauchrohr', index: 0 });
    $('geraetezeile-0').click();
    $('geraet-entfernen').click();
    expect(aufstellung.zustand().ausbau).toBeNull();
    expect($('rauchrohr-liste').hidden).toBe(true);
  });
});

describe('Rohr-Werkzeuge (§22.4, Bauplan A3-T3 „Regeln“)', () => {
  it('test_a26_hoehe: Rohrhöhe −/+ in 10 cm, unten an der Achse gesperrt', () => {
    const { app } = starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    expect($('rauchrohr-hoehe').textContent).toBe(`2,10${S}m`);
    expect($('rauchrohr-tiefer').disabled).toBe(true);
    $('rauchrohr-hoeher').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ hoehe_dm: 22 });
    expect($('rauchrohr-hoehe').textContent).toBe(`2,20${S}m`);
    expect(ansage()).toBe(`Rohrhöhe 2,20${S}m.`);
    expect($('rauchrohr-tiefer').disabled).toBe(false);
    $('rauchrohr-tiefer').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ hoehe_dm: 21 });
    expect($('rauchrohr-tiefer').disabled).toBe(true);
  });

  it('Rohrhöhe oben gesperrt an der Grenze der Logik (6,00 m)', () => {
    starte(setzeRauchrohr(kesselMitZyklon(), 0, { hoehe_dm: 59 }));
    $('rauchrohr-liste').querySelector('li').click();
    expect($('rauchrohr-hoeher').disabled).toBe(false);
    $('rauchrohr-hoeher').click();
    expect($('rauchrohr-hoehe').textContent).toBe(`6,00${S}m`);
    expect($('rauchrohr-hoeher').disabled).toBe(true);
  });

  it('test_a26_kamin_ueber_dach: nur Anzeige, Mündung minus First', () => {
    starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    expect($('kamin-ueber-dach').textContent).toBe(`0,40${S}m`);
    expect($('kamin-ueber-dach').tagName).toBe('OUTPUT');
  });

  it('test_a26_kamin_kreuz: nur ohne Zyklon; rechts und vorne je 10 cm', () => {
    starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    expect($('kamin-rechts')).toBeNull();
    document.body.replaceChildren();
    const { app } = starte(kesselAllein());
    $('rauchrohr-liste').querySelector('li').click();
    $('kamin-rechts').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ kamin: { lx_dm: 17, lz_dm: 0 } });
    $('kamin-vorne').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ kamin: { lx_dm: 17, lz_dm: 1 } });
    $('kamin-links').click();
    $('kamin-hinten').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ kamin: { lx_dm: 16, lz_dm: 0 } });
    // Höhe ändern behält den eigenen Kaminort; Kamin schieben behält die eigene Höhe.
    $('rauchrohr-hoeher').click();
    const mitHoehe = geraeteListe(app.holeKonfiguration())[0].rauchrohr;
    expect(mitHoehe.kamin).toEqual({ lx_dm: 16, lz_dm: 0 });
    expect(Number.isInteger(mitHoehe.hoehe_dm)).toBe(true);
    $('kamin-rechts').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ hoehe_dm: mitHoehe.hoehe_dm, kamin: { lx_dm: 17, lz_dm: 0 } });
  });

  it('test_a26_automatisch: setzt eigene Führung zurück, Meldung mit Rückgängig', () => {
    const { app } = starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    $('rauchrohr-hoeher').click();
    $('rauchrohr-automatisch').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toBeUndefined();
    expect($('meldung').textContent).toContain('Rauchrohr Heizkessel 150 kW neu geführt.');
    $('meldung-rueckgaengig').click();
    expect(geraeteListe(app.holeKonfiguration())[0].rauchrohr).toEqual({ hoehe_dm: 22 });
  });
});
