// @vitest-environment jsdom
// Abschnitt „4 Heiztechnik“ für sich (Bauplan P15): Auswahl, Liste, Werkzeuge, Prüfhinweise, Schalter.
// Die Rückrufe sind Attrappen; erwartet werden Aufrufe und Texte aus docs/DESIGN.md §12.2, §12.3, §16, §19.
// U+202F steht als  .
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  erzeugeKonfiguration, setzeLagen, fuegeGeraetEin, geraeteListe, geraeteMaxAnzahl,
} from '../../src/logik/konfiguration.js';
import { erzeugeHeiztechnik } from '../../src/oberflaeche/heiztechnik-dom.js';
import { eintrag } from '../../src/katalog/katalog.js';

// Übergang Auftrag 3 (AE-42): Gerätenamen kommen aus dem Katalog („RHK-AK 150 P“ heute, „Heizkessel 150 kW“ nach A3-T1).
const NAME = (modell) => eintrag(modell).bezeichnung;
/** Name mit Leistung: alter Name „RHK-AK 30 P{trenner}30 kW“; neuer Name „Heizkessel 30 kW“ steht allein (DESIGN §22.6). */
const mitLeistung = (modell, kw, trenner) => (NAME(modell).startsWith('Heizkessel ') ? NAME(modell) : `${NAME(modell)}${trenner}${kw}${S}kW`);

const S = ' ';
const MAL = `${S}×${S}`;
/** Übergang A3-T3 (DESIGN §22.6): die Vorschau-Maßzeile bekommt klein „Typ RHK-AK 150 P“; geprüft wird der Rest wörtlich. */
const ohneTyp = (text) => text.replace(/ · Typ RHK-AK 150 P|Typ RHK-AK 150 P · |Typ RHK-AK 150 P/, '');
/** Gruppentitel nach DESIGN §22.5 in dieser Reihenfolge (Austragung und Hydraulik kommen erst mit A3-T1/T3). */
const GRUPPEN_NEU = ['Heizkessel', 'Multizyklon', 'Aschebehälter', 'Austragung', 'Hydraulik'];

const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
const $ = (name) => mitKennung(name)[0] ?? null;
/** Lösungsknopf innerhalb einer Prüfhinweis-Zeile. */
const aktionIn = (zeile) => [...zeile.querySelectorAll('[data-test]')].find((el) => el.dataset.test === 'pruefhinweis-aktion') ?? null;
const alle = (praefix) => [...document.querySelectorAll(`[data-test^="${praefix}"]`)];

function haus(rasterX, rasterZ, geraete, lagen = 1) {
  let k = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), lagen);
  for (const g of geraete) {
    const e = fuegeGeraetEin(k, { drehung: 0, ...g }, geraeteListe(k).length);
    if (!e.ok) throw new Error(`Testaufbau: ${g.modell} nicht einsetzbar (${e.grund})`);
    k = e.konfig;
  }
  return k;
}

const OHNE = { ausgewaehlt: null, wartungZeigen: true };

function baue() {
  const rueckrufe = {
    beiEinsetzen: vi.fn(),
    beiAuswahl: vi.fn(),
    beiSchieben: vi.fn(),
    beiDrehen: vi.fn(),
    beiSpiegeln: vi.fn(),
    beiEntfernen: vi.fn(),
    beiAktion: vi.fn(),
    beiWartung: vi.fn(),
    beiZuSpeichern: vi.fn(),
  };
  const abschnitt = erzeugeHeiztechnik('test', rueckrufe);
  document.body.append(abschnitt.element);
  return { abschnitt, rueckrufe };
}

const taste = (ziel, key, zusatz = {}) => ziel.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...zusatz }));

beforeEach(() => { document.body.replaceChildren(); });

describe('Auswahl und Vorschau (A14)', () => {
  // Rot, solange es den Abschnitt nicht gibt; danach, wenn Gruppen oder Anzahl vom Katalog abweichen.
  // Übergang Auftrag 3: Gruppe „Kessel HSK-RA“ fällt weg, neue Gruppen kommen dazu (DESIGN §22.5) – geprüft wird,
  // was in beiden Ständen gilt: alle RHK-AK-Kessel in einer Gruppe, Multizyklon und Aschebehälter je eine Gruppe.
  it('test_a14_auswahl: Kessel, Multizyklone und Aschebehälter in eigenen Gruppen, Titel wörtlich, Überschrift „4 Heiztechnik“', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(erzeugeKonfiguration(2, 1), OHNE);
    expect(document.querySelector('h2').textContent).toBe('4 Heiztechnik');
    const auswahl = $('geraet-auswahl');
    expect(auswahl.tagName).toBe('SELECT');
    const gruppen = [...auswahl.querySelectorAll('optgroup')].map((g) => ({ label: g.label, werte: [...g.children].map((o) => o.value) }));
    const gruppeMit = (wert) => gruppen.find((g) => g.werte.includes(wert));
    expect(gruppeMit('ak30').werte).toEqual(['ak30', 'ak50', 'ak60', 'ak75', 'ak100', 'ak150', 'ak200', 'ak300', 'ak400', 'ak500', 'ak600', 'ak800', 'ak1000']);
    expect(gruppeMit('mc202')).toEqual({ label: 'Multizyklon', werte: ['mc202', 'mc203', 'mc204', 'mc304'] });
    expect(gruppeMit('at40')).toEqual({ label: 'Aschebehälter', werte: ['at40', 'at240', 'at400', 'at900'] });
    // Übergang A3-T3: heute „Kessel RHK-AK“ + „Kessel HSK-RA“, danach „Heizkessel“ und zwei neue Gruppen (§22.5).
    // Gleichgesetzt: alter Kesseltitel = „Heizkessel“, HSK-RA-Gruppe fällt raus; Rest muss der Anfang von §22.5 sein.
    expect(gruppen[0]).toBe(gruppeMit('ak30'));
    const titel = gruppen.map((g) => g.label).filter((l) => l !== 'Kessel HSK-RA').map((l) => (l === 'Kessel RHK-AK' ? 'Heizkessel' : l));
    expect(titel).toEqual(GRUPPEN_NEU.slice(0, Math.max(3, titel.length)));
    const alleWerte = [...auswahl.options].map((o) => o.value);
    expect(alleWerte).toEqual(gruppen.flatMap((g) => g.werte));
    expect(new Set(alleWerte).size).toBe(alleWerte.length);
    const ak150 = [...auswahl.options].find((o) => o.value === 'ak150');
    expect(ak150.textContent).toBe(mitLeistung('ak150', 150, ' · '));
    expect([...auswahl.options].find((o) => o.value === 'mc202').textContent).toBe(`MC202 · für 150–200${S}kW`);
  });

  it('test_a14_vorschau: Kessel mit zwei Zeilen, Aschebehälter 400 l „geschätzt“ ohne Aufstellmaß', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(erzeugeKonfiguration(2, 1), OHNE);
    const auswahl = $('geraet-auswahl');
    auswahl.value = 'ak150';
    auswahl.dispatchEvent(new Event('change', { bubbles: true }));
    expect(ohneTyp($('geraet-vorschau').textContent)).toBe(`B × L × H 1400${MAL}2180${MAL}1780${S}mm · Raumhöhe mind. 2550${S}mm`);
    expect(ohneTyp($('geraet-aufstellmass').textContent)).toBe(`Aufstellmaß B × L 1562${MAL}2380${S}mm · Länge mit Einschub und Gebläseseite 4508${S}mm`);
    expect($('geraet-vorschau').textContent).not.toContain('geschätzt');

    auswahl.value = 'at400';
    auswahl.dispatchEvent(new Event('change', { bubbles: true }));
    expect($('geraet-vorschau').textContent).toBe(`B × L × H 800${MAL}1000${MAL}900${S}mm geschätzt`);
    expect($('geraet-vorschau').querySelector('[title]').title).toBe('Maße vom Hersteller nicht veröffentlicht – im Modell geschätzt.');
    expect($('geraet-aufstellmass')).toBeNull();
  });

  it('test_a17_einsetzen_knopf: „Ins Haus setzen“ meldet das gewählte Modell', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(erzeugeKonfiguration(2, 1), OHNE);
    expect($('geraet-einsetzen').textContent).toBe('Ins Haus setzen');
    const auswahl = $('geraet-auswahl');
    auswahl.value = 'at240';
    auswahl.dispatchEvent(new Event('change', { bubbles: true }));
    $('geraet-einsetzen').click();
    expect(rueckrufe.beiEinsetzen).toHaveBeenCalledWith('at240');
  });

  // Übergang Auftrag 3: Höchstzahl 8 → 16; Zahl aus geraeteMaxAnzahl(), Plätze in zwei Reihen (bis 16 at40 im 4×2-Haus).
  it('test_h11_hoechstzahl: bei geraeteMaxAnzahl() Geräten gesperrt mit Hinweis, danach wieder frei', () => {
    const { abschnitt } = baue();
    const platz = (i) => ({ modell: 'at40', x_dm: -110 + 30 * (i % 8), z_dm: i < 8 ? -10 : 10 });
    const voll = haus(4, 2, Array.from({ length: geraeteMaxAnzahl() }, (_, i) => platz(i)));
    abschnitt.zeige(voll, OHNE);
    expect($('geraet-einsetzen').disabled).toBe(true);
    expect($('geraete-hoechstzahl').hidden).toBe(false);
    expect($('geraete-hoechstzahl').textContent).toBe(`Höchstens ${geraeteMaxAnzahl()} Geräte je Haus.`);
    abschnitt.zeige(haus(4, 2, Array.from({ length: geraeteMaxAnzahl() - 1 }, (_, i) => platz(i))), OHNE);
    expect($('geraet-einsetzen').disabled).toBe(false);
    expect($('geraete-hoechstzahl').hidden).toBe(true);
    expect($('geraete-hoechstzahl').textContent).toBe('');
  });
});

describe('Liste und Werkzeuge (A17)', () => {
  const zwei = () => haus(4, 2, [{ modell: 'ak30', x_dm: -100, z_dm: 0 }, { modell: 'at40', x_dm: 100, z_dm: 0 }], 2);

  it('test_h0_leer: Leertext, keine Liste, keine Werkzeuge, kein „Zu Speichern“', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(erzeugeKonfiguration(2, 1), OHNE);
    expect(document.body.textContent).toContain('Noch keine Heiztechnik im Haus. Wählen Sie ein Gerät und setzen Sie es ins Haus.');
    expect($('geraete-liste').hidden).toBe(true);
    expect($('geraet-drehen').closest('[hidden]')).not.toBeNull();
    expect($('zu-speichern')).toBeNull();
    expect($('pruefhinweise').hidden).toBe(true);
  });

  it('test_a17_liste: Zeilen, aria-selected, Klick und Pfeiltasten wählen aus', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(zwei(), { ausgewaehlt: 0, wartungZeigen: true });
    expect($('geraete-liste').getAttribute('role')).toBe('listbox');
    expect($('geraete-liste').getAttribute('aria-label')).toBe('Geräte im Haus');
    expect(alle('geraetezeile-')).toHaveLength(2);
    expect($('geraetezeile-0').getAttribute('aria-selected')).toBe('true');
    expect($('geraetezeile-1').getAttribute('aria-selected')).toBe('false');
    expect($('geraetezeile-0').getAttribute('aria-label')).toBe(`${mitLeistung('ak30', 30, ', ')}, 680${MAL}1440${MAL}1610${S}mm`);
    expect($('geraetezeile-0').textContent).toContain(mitLeistung('ak30', 30, ' · '));
    expect($('geraetezeile-1').textContent).toContain('Aschebehälter 40 l');
    expect($('geraetezeile-1').dataset.warnung).toBe('nein');

    $('geraetezeile-1').click();
    expect(rueckrufe.beiAuswahl).toHaveBeenLastCalledWith(1);
    taste($('geraetezeile-0'), 'ArrowDown');
    expect(rueckrufe.beiAuswahl).toHaveBeenLastCalledWith(1);
    taste($('geraetezeile-1'), 'ArrowUp');
    expect(rueckrufe.beiAuswahl).toHaveBeenLastCalledWith(0);
  });

  // Rot, wenn das Steuerkreuz die Richtungen vertauscht oder Umschalt ignoriert.
  it('test_a17_steuerkreuz: vier Pfeile, Umschalt = großer Schritt, Pfeiltasten auf dem Knopf', () => {
    const { abschnitt, rueckrufe } = baue();
    const k = zwei();
    abschnitt.zeige(k, { ausgewaehlt: 1, wartungZeigen: true });
    expect($('geraet-links').getAttribute('aria-label')).toBe('Nach links schieben');
    expect($('geraet-hinten').getAttribute('aria-label')).toBe('Nach hinten schieben');
    expect($('geraet-rechts').getAttribute('aria-label')).toBe('Nach rechts schieben');
    expect($('geraet-vorne').getAttribute('aria-label')).toBe('Nach vorne schieben');
    $('geraet-links').click();
    expect(rueckrufe.beiSchieben).toHaveBeenLastCalledWith('links', false);
    $('geraet-vorne').click();
    expect(rueckrufe.beiSchieben).toHaveBeenLastCalledWith('vorne', false);
    taste($('geraet-links'), 'ArrowUp');
    expect(rueckrufe.beiSchieben).toHaveBeenLastCalledWith('hinten', false);
    taste($('geraet-links'), 'ArrowRight', { shiftKey: true });
    expect(rueckrufe.beiSchieben).toHaveBeenLastCalledWith('rechts', true);
    expect($('geraet-position').textContent).toMatch(/^Abstand links \d+,\d\d m · vorne \d+,\d\d m$/);
  });

  it('test_a17_werkzeuge: Drehen und Entfernen rufen zurück; Spiegeln und Ascheseite nur beim Kessel', () => {
    const { abschnitt, rueckrufe } = baue();
    const k = zwei();
    abschnitt.zeige(k, { ausgewaehlt: 0, wartungZeigen: true });
    expect($('geraet-drehen').textContent).toBe('Drehen 90°');
    expect($('geraet-entfernen').textContent).toBe('Entfernen');
    expect($('geraet-spiegeln').textContent).toBe('Spiegeln');
    expect($('geraet-spiegeln').title).toBe('Ascheseite wechseln (S)');
    expect($('geraet-spiegeln').getAttribute('aria-label')).toBe(`${NAME('ak30')} spiegeln: Ascheseite und Schaltkasten auf die andere Längsseite`);
    expect($('geraet-ascheseite').textContent).toBe('Ascheseite rechts');
    expect($('geraet-ascheseite').dataset.seite).toBe('rechts');
    expect($('geraet-ascheseite').title).toBe('Rechts oder links, gesehen vom Einschub zum Gebläse.');
    $('geraet-drehen').click();
    $('geraet-spiegeln').click();
    $('geraet-entfernen').click();
    expect(rueckrufe.beiDrehen).toHaveBeenCalledTimes(1);
    expect(rueckrufe.beiSpiegeln).toHaveBeenCalledTimes(1);
    expect(rueckrufe.beiEntfernen).toHaveBeenCalledTimes(1);

    abschnitt.zeige(k, { ausgewaehlt: 1, wartungZeigen: true });
    expect($('geraet-spiegeln')).toBeNull();
    expect($('geraet-ascheseite')).toBeNull();
    expect($('geraet-drehen')).not.toBeNull();
  });

  it('test_a17_werkzeuge_nur_bei_auswahl: ohne Auswahl sind die Werkzeuge verborgen', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(zwei(), OHNE);
    expect($('geraet-drehen').closest('[hidden]')).not.toBeNull();
    abschnitt.zeige(zwei(), { ausgewaehlt: 0, wartungZeigen: true });
    expect($('geraet-drehen').closest('[hidden]')).toBeNull();
  });

  it('test_a17_tastatur: R dreht, S spiegelt Kessel, Entf entfernt, Esc hebt die Auswahl auf; in Eingabefeldern nichts', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(zwei(), { ausgewaehlt: 0, wartungZeigen: true });
    taste($('geraetezeile-0'), 'r');
    expect(rueckrufe.beiDrehen).toHaveBeenCalledTimes(1);
    taste($('geraet-drehen'), 'R');
    expect(rueckrufe.beiDrehen).toHaveBeenCalledTimes(2);
    taste($('geraetezeile-0'), 's');
    expect(rueckrufe.beiSpiegeln).toHaveBeenCalledTimes(1);
    taste($('geraetezeile-0'), 'Delete');
    expect(rueckrufe.beiEntfernen).toHaveBeenCalledTimes(1);
    taste($('geraetezeile-0'), 'Escape');
    expect(rueckrufe.beiAuswahl).toHaveBeenLastCalledWith(null);
    taste($('geraet-auswahl'), 'r');
    expect(rueckrufe.beiDrehen).toHaveBeenCalledTimes(2);

    abschnitt.zeige(zwei(), { ausgewaehlt: 1, wartungZeigen: true });
    taste($('geraetezeile-1'), 's');
    expect(rueckrufe.beiSpiegeln).toHaveBeenCalledTimes(1);
  });
});

describe('Prüfhinweise, Schalter, Puffer, Verweis (A18–A20, F8)', () => {
  it('test_p2_knopf: Hinweis mit Lösungsknopf „Auf 2 Wandlagen umstellen“ meldet die Aktion', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 1), OHNE);
    const zeilen = mitKennung('pruefhinweiszeile');
    const p2 = zeilen.find((z) => z.dataset.nr === 'P2');
    expect(p2.dataset.geraet).toBe('0');
    expect(p2.dataset.art).toBe('warnung');
    const knopf = aktionIn(p2);
    expect(knopf.textContent).toBe('Auf 2 Wandlagen umstellen');
    knopf.click();
    expect(rueckrufe.beiAktion).toHaveBeenCalledWith({ art: 'zwei-lagen', index: 0 });
    expect($('pruefhinweise').hidden).toBe(false);
  });

  it('test_p3_p4_knoepfe: Hinweise P3 und P4 mit „{Typ} hinzufügen“, P5 und P6 ohne Knopf', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 2), OHNE);
    const zeilen = mitKennung('pruefhinweiszeile');
    expect(zeilen.map((z) => [z.dataset.nr, z.dataset.art])).toEqual([['P3', 'hinweis'], ['P4', 'hinweis']]);
    const knoepfe = mitKennung('pruefhinweis-aktion');
    expect(knoepfe.map((b) => b.textContent)).toEqual(['MC202 hinzufügen', 'Aschebehälter 400 l hinzufügen']);
    knoepfe[1].click();
    expect(rueckrufe.beiAktion).toHaveBeenCalledWith({ art: 'aschebehaelter', index: 0 });
    expect(zeilen[0].textContent).toContain(`Für ${NAME('ak150')} ist ein Multizyklon MC202 vorgesehen.`);
  });

  it('test_p6_zeile: Prüfhinweis P6 steht als Warnzeile ohne Knopf, mit Satz zur Wand', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(haus(2, 1, [{ modell: 'ak300', x_dm: 0, z_dm: 0 }], 2), OHNE);
    const p6 = mitKennung('pruefhinweiszeile').find((z) => z.dataset.nr === 'P6');
    expect(p6.dataset.art).toBe('warnung');
    expect(p6.dataset.geraet).toBe('0');
    expect(aktionIn(p6)).toBeNull();
    expect(p6.textContent).toContain(`${NAME('ak300')}: An der Ascheseite sind nur 1,94${S}m frei, nötig sind mind. 2,00${S}m bis zur Wand.`);
  });

  it('test_a18_schalter: Kontrollkästchen „Wartungsflächen zeigen“ ist an und meldet jede Änderung', () => {
    const { abschnitt, rueckrufe } = baue();
    abschnitt.zeige(erzeugeKonfiguration(2, 1), OHNE);
    const schalter = $('wartung-zeigen');
    expect(schalter.type).toBe('checkbox');
    expect(schalter.checked).toBe(true);
    expect(schalter.closest('label').textContent).toBe('Wartungsflächen zeigen');
    schalter.click();
    expect(rueckrufe.beiWartung).toHaveBeenLastCalledWith(false);
    abschnitt.zeige(erzeugeKonfiguration(2, 1), { ausgewaehlt: null, wartungZeigen: false });
    expect(schalter.checked).toBe(false);
  });

  // Übergang A3-T3: „Zu Speichern ↑“ wandert ans Ende von Abschnitt 5, sobald es ihn gibt (DESIGN §22.1). Text,
  // Name und Sprung prüft darum die ganze App (app-auftrag2.test.js, test_zu_speichern), nicht dieser Abschnitt allein.
  it('test_f8_puffer_und_zu_speichern: Puffer-Text ab einem Kessel (Verweis „Zu Speichern ↑“ siehe App-Test)', () => {
    const { abschnitt } = baue();
    abschnitt.zeige(erzeugeKonfiguration(4, 2), OHNE);
    expect($('puffer-hinweis').hidden).toBe(true);
    abschnitt.zeige(haus(4, 2, [{ modell: 'ak150', x_dm: -100, z_dm: 0 }, { modell: 'ak30', x_dm: 100, z_dm: 0 }]), OHNE);
    expect($('puffer-hinweis').hidden).toBe(false);
    expect($('puffer-hinweis').textContent).toBe(`Puffer-Empfehlung: etwa 3.600${S}l (20${S}l je kW)`);
  });

  it('test_fokus_bleibt: die Listenzeile behält den Fokus, wenn sich der Stand ändert', () => {
    const { abschnitt } = baue();
    const k = haus(4, 2, [{ modell: 'ak30', x_dm: -100, z_dm: 0 }, { modell: 'at40', x_dm: 100, z_dm: 0 }]);
    abschnitt.zeige(k, { ausgewaehlt: 0, wartungZeigen: true });
    $('geraetezeile-0').focus();
    abschnitt.zeige(k, { ausgewaehlt: 1, wartungZeigen: true });
    expect(document.activeElement).toBe($('geraetezeile-0'));
  });
});
