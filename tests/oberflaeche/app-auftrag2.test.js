// @vitest-environment jsdom
// Oberfläche Auftrag 2 im DOM (Bauplan P15): Meldung mit Knopf, Schriftfeld, Grundriss mit Geräten und
// der Ablauf in der ganzen App. Die 3D-Ansicht ist eine neue Attrappe, die `optionen.aufstellung` aufzeichnet.
// Erwartete Werte und Texte stehen von Hand da (docs/DESIGN.md §12–§20); U+202F steht als  .
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const { exportiere } = await import('../../src/export/export.js');
const { starteApp } = await import('../../src/oberflaeche/app.js');
const { erzeugeMeldungsplatz } = await import('../../src/oberflaeche/meldung.js');
const { erzeugeSchriftfeld } = await import('../../src/oberflaeche/schriftfeld-dom.js');
const { erzeugeSchema } = await import('../../src/oberflaeche/schema-dom.js');
const konf = await import('../../src/logik/konfiguration.js');
const { schreibeKonfiguration } = await import('../../src/logik/adresse.js');
const { eintrag } = await import('../../src/katalog/katalog.js');
const { exportLayout, inhaltAusZusatz } = await import('../../src/export/layout.js');

// Übergang Auftrag 3 (AE-42): Gerätenamen kommen aus dem Katalog („RHK-AK 150 P“ heute, „Heizkessel 150 kW“ nach A3-T1).
const NAME = (modell) => eintrag(modell).bezeichnung;
const alsMuster = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Kesseltitel: alter Name „RHK-AK 150 P · 150 kW“; neuer Name „Heizkessel 150 kW“ steht allein (DESIGN §22.6). */
const kesselTitel = (modell, kw) => (NAME(modell).startsWith('Heizkessel ') ? NAME(modell) : `${NAME(modell)} · ${kw}${S}kW`);

const { erzeugeKonfiguration, setzeLagen, fuegeGeraetEin, geraeteListe, wandLagen } = konf;

const S = ' ';
const AUFNAHME = Object.freeze({ dataUrl: 'data:image/png;base64,AAAA', breite_px: 1, hoehe_px: 1 });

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

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
});

describe('Meldung mit Knopf (M17) und Dauer (M15)', () => {
  afterEach(() => { vi.useRealTimers(); });

  // Rot, solange `zeige` keinen zweiten Parameter kennt.
  it('test_m17_knopf: „Rückgängig“ schließt die Meldung und ruft den Rückruf einmal', () => {
    const platz = erzeugeMeldungsplatz();
    document.body.append(platz.element);
    const rueckruf = vi.fn();
    platz.zeige({ nr: 'M17', art: 'erfolg', text: 'Aschebehälter 400 l entfernt.' }, { text: 'Rückgängig', beiKlick: rueckruf });
    const knopf = $('meldung-rueckgaengig');
    expect(knopf.textContent).toBe('Rückgängig');
    knopf.click();
    expect(rueckruf).toHaveBeenCalledTimes(1);
    expect($('meldung')).toBeNull();
  });

  it('test_m15_dauer: M15 verschwindet nach 4 s, M17 erst nach 6 s', () => {
    vi.useFakeTimers();
    const platz = erzeugeMeldungsplatz();
    document.body.append(platz.element);
    platz.zeige({ nr: 'M15', art: 'warnung', text: 'Geht nicht: X würde in die Wand ragen.' });
    vi.advanceTimersByTime(3999);
    expect($('meldung')).not.toBeNull();
    vi.advanceTimersByTime(2);
    expect($('meldung')).toBeNull();
    platz.zeige({ nr: 'M17', art: 'erfolg', text: 'X entfernt.' });
    vi.advanceTimersByTime(5999);
    expect($('meldung')).not.toBeNull();
    vi.advanceTimersByTime(2);
    expect($('meldung')).toBeNull();
  });
});

describe('Schriftfeld am Bildschirm (A20)', () => {
  const JETZT = new Date(2026, 11, 3, 10, 0, 0);

  // Rot, solange das Schriftfeld nur die 7 Zeilen der Stückliste kennt.
  it('test_a20_schriftfeld: Wandlagen nach dem Plattenmaß, Geräteblock, Prüfhinweise, feste Prüfgrenzen', () => {
    const feld = erzeugeSchriftfeld();
    document.body.append(feld.element);
    feld.zeige(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 2), '', JETZT);

    const zeilen = [...feld.element.querySelectorAll('tbody tr')];
    const plattenmass = zeilen.findIndex((z) => z.dataset.test === 'zeile-plattenmass');
    expect(zeilen[plattenmass + 1].dataset.test).toBe('schriftfeld-wandlagen');
    expect($('schriftfeld-wandlagen').textContent).toBe('Wandlagen2');
    expect(alle('zeile-')).toHaveLength(7);

    const block = $('schriftfeld-geraete');
    expect(block.textContent).toBe(`Heiztechnik${kesselTitel('ak150', 150)}`);
    // Ein Kessel ohne Multizyklon und ohne Aschebehälter: zwei Hinweise P3 und P4.
    expect($('schriftfeld-pruefhinweise').textContent).toBe('Prüfhinweise2 offen');
    expect($('pruefgrenzen').textContent).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.');
  });

  it('test_a20_schriftfeld_leer: ohne Geräte kein Geräteblock und keine Prüfhinweise, Wandlagen „1“, Prüfgrenzen bleiben', () => {
    const feld = erzeugeSchriftfeld();
    document.body.append(feld.element);
    feld.zeige(erzeugeKonfiguration(2, 1), '', JETZT);
    expect($('schriftfeld-geraete')).toBeNull();
    expect($('schriftfeld-pruefhinweise')).toBeNull();
    expect($('schriftfeld-wandlagen').textContent).toBe('Wandlagen1');
    expect($('pruefgrenzen')).not.toBeNull();
  });

  it('test_a20_schriftfeld_weitere: bei 5 Geräten vier Zeilen und „und 1 weitere“', () => {
    const feld = erzeugeSchriftfeld();
    document.body.append(feld.element);
    const fuenf = [-100, -50, 0, 50, 100].map((x) => ({ modell: 'at40', x_dm: x, z_dm: 0 }));
    feld.zeige(haus(4, 2, fuenf), '', JETZT);
    const zeilen = [...$('schriftfeld-geraete').querySelectorAll('tr')].map((z) => z.textContent);
    expect(zeilen).toEqual(['Heiztechnik', 'Aschebehälter 40 l', 'Aschebehälter 40 l', 'Aschebehälter 40 l', 'Aschebehälter 40 l', 'und 1 weitere']);
  });

  it('test_a20_schriftfeld_verschwindet: Block und Hinweiszeile entfallen wieder, wenn die Geräte weg sind', () => {
    const feld = erzeugeSchriftfeld();
    document.body.append(feld.element);
    feld.zeige(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }]), '', JETZT);
    expect($('schriftfeld-geraete')).not.toBeNull();
    feld.zeige(erzeugeKonfiguration(4, 2), '', JETZT);
    expect($('schriftfeld-geraete')).toBeNull();
    expect($('schriftfeld-pruefhinweise')).toBeNull();
  });
});

describe('Grundriss mit Geräten (A17)', () => {
  function schemaMit(konfig, auswahl = { ausgewaehlt: null, wartungZeigen: true }) {
    const rueckrufe = { beiSchalten: vi.fn(), beiFokus: vi.fn(), beiGeraet: vi.fn(), beiGeraetVerschieben: vi.fn() };
    const schema = erzeugeSchema(rueckrufe);
    document.body.append(schema.element);
    schema.zeige(konfig, auswahl);
    return { schema, rueckrufe };
  }
  const zeiger = (art, x, y) => new MouseEvent(art, { clientX: x, clientY: y, bubbles: true });

  // Rot, solange der Grundriss keine Geräte kennt.
  it('test_a17_plan: ein Rechteck je Gerät, Auswahl als aria-selected, Klick wählt aus', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }, { modell: 'at40', x_dm: 20, z_dm: 0 }]);
    const { rueckrufe } = schemaMit(k, { ausgewaehlt: 1, wartungZeigen: true });
    expect(alle('plan-geraet-')).toHaveLength(2);
    expect($('plan-geraet-0').getAttribute('aria-selected')).toBe('false');
    expect($('plan-geraet-1').getAttribute('aria-selected')).toBe('true');
    $('plan-geraet-0').click();
    expect(rueckrufe.beiGeraet).toHaveBeenCalledWith(0);
  });

  it('test_a17_plan_wartung: Wartungsflächen nur mit dem Schalter; ohne Geräte nichts', () => {
    const k = haus(4, 2, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]);
    schemaMit(k, { ausgewaehlt: null, wartungZeigen: true });
    expect(document.querySelectorAll('.plan-wartung').length).toBe(4);
    document.body.replaceChildren();
    schemaMit(k, { ausgewaehlt: null, wartungZeigen: false });
    expect(document.querySelectorAll('.plan-wartung').length).toBe(0);
    document.body.replaceChildren();
    schemaMit(erzeugeKonfiguration(2, 1));
    expect(alle('plan-geraet-')).toHaveLength(0);
  });

  // Rot, wenn das Ziehen nicht in Dezimeter gerastet wird oder die Richtung vertauscht ist.
  // Maßstab bei 2×1 ohne Messbreite: (176 − 88) / 12,116 = 7,2631 px/m; 2 m = 14,5262 px, 0,5 m = 3,6316 px.
  it('test_a17_ziehen_grundriss: Ziehen verschiebt gerastet, Loslassen meldet Index und neue Lage', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const { rueckrufe } = schemaMit(k);
    const el = $('plan-geraet-0');
    el.dispatchEvent(zeiger('pointerdown', 100, 100));
    el.dispatchEvent(zeiger('pointermove', 100 + 14.5262, 100 + 3.6316));
    el.dispatchEvent(zeiger('pointerup', 100 + 14.5262, 100 + 3.6316));
    expect(rueckrufe.beiGeraetVerschieben).toHaveBeenCalledTimes(1);
    expect(rueckrufe.beiGeraetVerschieben).toHaveBeenCalledWith({ index: 0, x_dm: 20, z_dm: 5 });
  });

  it('test_a17_tippen_statt_ziehen: unter 8 px Bewegung wählt das Gerät aus und verschiebt nichts', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const { rueckrufe } = schemaMit(k);
    const el = $('plan-geraet-0');
    el.dispatchEvent(zeiger('pointerdown', 100, 100));
    el.dispatchEvent(zeiger('pointermove', 102, 101));
    el.dispatchEvent(zeiger('pointerup', 102, 101));
    el.click();
    expect(rueckrufe.beiGeraetVerschieben).not.toHaveBeenCalled();
    expect(rueckrufe.beiGeraet).toHaveBeenCalledWith(0);
  });

  it('test_a17_ziehen_kein_klick: nach einem Ziehen löst der folgende Klick keine Auswahl aus', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const { rueckrufe } = schemaMit(k);
    const el = $('plan-geraet-0');
    el.dispatchEvent(zeiger('pointerdown', 100, 100));
    el.dispatchEvent(zeiger('pointermove', 130, 100));
    el.dispatchEvent(zeiger('pointerup', 130, 100));
    el.click();
    expect(rueckrufe.beiGeraet).not.toHaveBeenCalled();
  });

  // Rot, wenn ein Ziehen ohne folgenden Klick (Rechteck neu gezeichnet) den nächsten Tipp schluckt.
  it('test_a17_ziehen_ohne_klick: der Tipp nach einem Ziehen ohne Klick wählt trotzdem aus', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const { rueckrufe } = schemaMit(k);
    const el = $('plan-geraet-0');
    el.dispatchEvent(zeiger('pointerdown', 100, 100));
    el.dispatchEvent(zeiger('pointermove', 130, 100));
    el.dispatchEvent(zeiger('pointerup', 130, 100));
    const neu = $('plan-geraet-0');
    neu.dispatchEvent(zeiger('pointerdown', 100, 100));
    neu.dispatchEvent(zeiger('pointerup', 100, 100));
    neu.click();
    expect(rueckrufe.beiGeraet).toHaveBeenCalledWith(0);
  });
});

// ---------------------------------------------------------------------------------------------
// Die ganze App mit einer Ansicht-Attrappe, die `optionen.aufstellung` aufzeichnet (ARCHITEKTUR.md §6.2).

function fakeFabrik() {
  const fabrik = vi.fn((container, optionen) => {
    const ansicht = {
      container,
      optionen,
      gezeigt: [],
      bereit: Promise.resolve(),
      zeige: vi.fn((konfig) => { ansicht.gezeigt.push(konfig); }),
      beiKantenKlick() {},
      beiMehrdeutig() {},
      beiVerloren() {},
      beiKameraBewegung() {},
      beiVorschau() {},
      zeigeFokus: vi.fn(),
      kameraZuruecksetzen: vi.fn(),
      draufsicht: vi.fn(),
      bildAufnehmen: vi.fn(() => AUFNAHME),
      entsorge: vi.fn(),
    };
    fabrik.ansichten.push(ansicht);
    return ansicht;
  });
  fabrik.ansichten = [];
  return fabrik;
}

function matchMediaAttrappe() {
  window.matchMedia = vi.fn((query) => ({
    matches: false, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
  }));
}

/** Startet die App; mit `konfig` beginnt sie genau in diesem Stand (über die Adresse, wie ein gespeicherter Link). */
function starte(konfig = null, fabrik = fakeFabrik()) {
  history.replaceState(null, '', konfig === null ? '/' : `/#${schreibeKonfiguration(konfig)}`);
  const wurzel = document.createElement('div');
  document.body.appendChild(wurzel);
  const app = starteApp(wurzel, fabrik);
  return { app, fabrik, ansicht: fabrik.ansichten[0], aufstellung: fabrik.ansichten[0]?.optionen.aufstellung };
}

const meldungNr = () => $('meldung')?.dataset.nr ?? null;
const ansage = () => document.querySelector('.ansage').textContent;
const geraete = (app) => geraeteListe(app.holeKonfiguration());
const waehleAus = (modell) => {
  const feld = $('geraet-auswahl');
  feld.value = modell;
  feld.dispatchEvent(new Event('change', { bubbles: true }));
};
const taste = (ziel, key, zusatz = {}) => ziel.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...zusatz }));
const warte = () => new Promise((r) => { setTimeout(r, 0); });

beforeEach(() => {
  matchMediaAttrappe();
  exportiere.mockReset();
  exportiere.mockResolvedValue(undefined);
});

describe('Bedienleiste und Wandlagen (A22)', () => {
  // Rot, solange es „4 Heiztechnik“ nicht gibt oder der Abschnitt vor „3 Speichern“ steht.
  it('test_a14_abschnitte: Überschriften in DOM-Reihenfolge, Speichern bleibt 3', () => {
    starte();
    // Übergang A3-T3: danach folgt „5 Innenausbau“ (DESIGN §22.1); sonst darf nichts dazukommen.
    const titel = [...document.querySelectorAll('.bedienleiste h2.abschnitt-titel')].map((h) => h.textContent);
    expect(titel.slice(0, 4)).toEqual(['1 Bodenplatte', '2 Wände', '3 Speichern', '4 Heiztechnik']);
    expect(titel.slice(4)).toEqual(['5 Innenausbau'].slice(0, titel.length - 4));
  });

  it('test_a22_umschalter: zwei Knöpfe, Hilfetext, Ansage, Schriftfeld und 3D folgen', () => {
    const { app, ansicht } = starte();
    expect($('wandlagen-1').getAttribute('role')).toBe('radio');
    expect($('wandlagen-1').getAttribute('aria-checked')).toBe('true');
    expect($('wandlagen-2').getAttribute('aria-checked')).toBe('false');
    expect($('wandlagen-1').getAttribute('aria-label')).toBe('1 Wandlage');
    expect($('wandlagen-2').getAttribute('aria-label')).toBe('2 Wandlagen');
    expect(document.querySelector('.bedienleiste').textContent).toContain(`Raumhöhe außen 2,591${S}m`);

    $('wandlagen-2').click();
    expect(wandLagen(app.holeKonfiguration())).toBe(2);
    expect($('wandlagen-2').getAttribute('aria-checked')).toBe('true');
    expect($('wandlagen-1').getAttribute('aria-checked')).toBe('false');
    expect(document.querySelector('.bedienleiste').textContent).toContain(`Raumhöhe außen 5,182${S}m`);
    expect(ansage()).toBe(`Jetzt 2 Wandlagen, Raumhöhe außen 5,182${S}m.`);
    expect($('schriftfeld-wandlagen').textContent).toBe('Wandlagen2');
    expect(wandLagen(ansicht.gezeigt.at(-1))).toBe(2);
    expect($('meldung')).toBeNull();
    expect(window.location.hash).toContain('l=2');
  });
});

describe('Geräte einsetzen, bewegen, entfernen (A17)', () => {
  it('test_a17_einsetzen: Gerät erscheint, ist ausgewählt, steht in Liste, Adresse und 3D-Zustand', () => {
    const { app, ansicht, aufstellung } = starte();
    waehleAus('ak150');
    $('geraet-einsetzen').click();
    expect(geraete(app)).toHaveLength(1);
    expect(geraete(app)[0].modell).toBe('ak150');
    expect($('geraetezeile-0').getAttribute('aria-selected')).toBe('true');
    // Ein Kessel ohne Multizyklon und Aschebehälter in einem Haus mit einer Lage löst neue Prüfhinweise aus (§16.4).
    expect(ansage()).toMatch(new RegExp(`^${alsMuster(NAME('ak150'))} ins Haus gesetzt\\. Prüfhinweis: `));
    // Übergang A3-T3: zustand() liefert zusätzlich `ausbau` (Bauplan A3-T3 „Liefert an T2“); ohne Innenausbau-Auswahl null.
    const { ausbau = null, ...zustand } = aufstellung.zustand();
    expect(zustand).toEqual({ ausgewaehlt: 0, wartungZeigen: true });
    expect(ausbau).toBeNull();
    expect(geraeteListe(ansicht.gezeigt.at(-1))).toHaveLength(1);
    expect(window.location.hash).toMatch(/^#v=2&.*g=ak150\./);
    expect($('plan-geraet-0').getAttribute('aria-selected')).toBe('true');
  });

  it('test_a17_einsetzen_kein_platz: ohne freien Platz bleibt alles, M16 erscheint', () => {
    // 1×1-Haus: innen 5,758 m × 5,758 m; zwei AK 1000 (je mindestens 4,95 m × 2,5 m) füllen es, ein dritter hat keinen Platz.
    const { app } = starte(haus(1, 1, [{ modell: 'ak1000', x_dm: 0, z_dm: -14 }, { modell: 'ak1000', x_dm: 0, z_dm: 14 }], 2));
    waehleAus('ak1000');
    $('geraet-einsetzen').click();
    expect(geraete(app)).toHaveLength(2);
    expect(meldungNr()).toBe('M16');
    expect($('meldung').textContent).toBe(`Für ${NAME('ak1000')} ist im Haus kein freier Platz. Vergrößern Sie die Bodenplatte oder verschieben Sie andere Geräte.`);
  });

  // Rot, wenn das Steuerkreuz die Richtung vertauscht (↑ = hinten = kleineres z) oder Umschalt ignoriert.
  it('test_a17_steuerkreuz: rechts +1 dm, hinten −1 dm, mit Umschalt 10 dm, Ansage mit Abstand', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]));
    $('geraetezeile-0').click();
    $('geraet-rechts').click();
    expect(geraete(app)[0]).toMatchObject({ x_dm: 1, z_dm: 0 });
    $('geraet-hinten').click();
    expect(geraete(app)[0]).toMatchObject({ x_dm: 1, z_dm: -1 });
    taste($('geraet-links'), 'ArrowDown', { shiftKey: true });
    expect(geraete(app)[0]).toMatchObject({ x_dm: 1, z_dm: 9 });
    // links: 12,116 − 0,15 − 0,2 + 0,1 = 11,866 → 11,87 m; vorne: 6,058 − 0,15 − 0,2 − 0,9 = 4,808 → 4,81 m
    expect(ansage()).toBe(`Aschebehälter 40 l: links 11,87${S}m, vorne 4,81${S}m.`);
    expect($('geraet-position').textContent).toBe(`Abstand links 11,87${S}m · vorne 4,81${S}m`);
  });

  // Rot, wenn eine abgewiesene Drehung die Konfiguration verändert oder keine Meldung zeigt.
  it('test_a23_drehen_abgewiesen: AK 150 dicht an der hinteren Wand lässt sich nicht drehen, M15, Lage bleibt', () => {
    const { app } = starte(haus(1, 1, [{ modell: 'ak150', x_dm: 0, z_dm: -20 }]));
    const vorher = app.holeKonfiguration();
    $('geraetezeile-0').click();
    $('geraet-drehen').click();
    expect(app.holeKonfiguration()).toBe(vorher);
    expect(meldungNr()).toBe('M15');
    expect($('meldung').textContent).toMatch(new RegExp(`^Drehen geht nicht: ${alsMuster(NAME('ak150'))} würde (in die Wand|aus dem Haus) ragen\\.$`));
  });

  it('test_a17_drehen_gueltig: R dreht, Ansage; Spiegeln mit Knopf und S (D1): Adresse enthält .1', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]));
    $('geraetezeile-0').click();
    taste($('geraetezeile-0'), 'r');
    expect(geraete(app)[0].drehung).toBe(270);
    expect(ansage()).toBe(`${NAME('ak30')} gedreht.`);
    $('geraet-spiegeln').click();
    expect(geraete(app)[0].gespiegelt).toBe(true);
    expect(ansage()).toBe(`${NAME('ak30')} gespiegelt.`);
    expect(window.location.hash).toMatch(/ak30\.0\.0\.270\.1/);
    taste($('geraetezeile-0'), 's');
    expect(geraete(app)[0].gespiegelt).toBe(false);
    expect($('geraet-ascheseite').dataset.seite).toBe('rechts');
  });

  // Rot, solange „Entfernen“ keine Meldung mit Knopf zeigt oder der Knopf nichts zurückholt.
  it('test_m17_rueckgaengig: Entfernen zeigt M17; Rückgängig stellt das Gerät an gleicher Stelle wieder her', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: -50, z_dm: 0 }, { modell: 'at40', x_dm: 50, z_dm: 10 }]));
    const vorher = app.holeKonfiguration();
    $('geraetezeile-0').click();
    $('geraet-entfernen').click();
    expect(geraete(app)).toHaveLength(1);
    expect(meldungNr()).toBe('M17');
    expect($('meldung').textContent).toContain(`${NAME('ak30')} entfernt.`);
    expect(ansage()).toBe(`${NAME('ak30')} entfernt.`);
    expect(alle('geraetezeile-')).toHaveLength(1);
    $('meldung-rueckgaengig').click();
    expect(geraete(app)).toEqual(geraeteListe(vorher));
    expect($('meldung')).toBeNull();
  });

  it('test_m17_rueckgaengig_nach_aenderung: nach einer weiteren Änderung wird das Gerät an alter Stelle eingefügt', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: -50, z_dm: 0 }, { modell: 'at40', x_dm: 50, z_dm: 10 }]));
    const vorher = geraete(app);
    $('geraetezeile-0').click();
    $('geraet-entfernen').click();
    $('wandlagen-2').click();
    $('meldung-rueckgaengig').click();
    expect(geraete(app)).toEqual(vorher);
    expect(wandLagen(app.holeKonfiguration())).toBe(2);
  });

  it('test_a17_entfernen_taste: Entf entfernt, danach ist nichts ausgewählt und der Fokus liegt auf „Gerät wählen“', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: -50, z_dm: 0 }]));
    $('geraetezeile-0').click();
    taste($('geraetezeile-0'), 'Delete');
    expect(geraete(app)).toHaveLength(0);
    expect($('geraet-drehen').closest('[hidden]')).not.toBeNull();
    expect(document.activeElement).toBe($('geraet-auswahl'));
  });
});

describe('Prüfhinweise lösen (A19, F3, F5)', () => {
  it('test_p2_knopf: „Auf 2 Wandlagen umstellen“ setzt zwei Lagen, der Hinweis verschwindet', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 1));
    const p2 = () => mitKennung('pruefhinweiszeile').find((z) => z.dataset.nr === 'P2');
    expect(p2()).toBeDefined();
    aktionIn(p2()).click();
    expect(wandLagen(app.holeKonfiguration())).toBe(2);
    expect(p2()).toBeUndefined();
    expect($('wandlagen-2').getAttribute('aria-checked')).toBe('true');
  });

  it('test_p3_p4_knoepfe: MC202 und Aschebehälter hinzufügen, danach weder P3, P4 noch P5', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 2));
    const knopf = (text) => mitKennung('pruefhinweis-aktion').find((b) => b.textContent === text);
    knopf('MC202 hinzufügen').click();
    expect(geraete(app).map((g) => g.modell)).toEqual(['ak150', 'mc202']);
    knopf('Aschebehälter 400 l hinzufügen').click();
    expect(geraete(app).map((g) => g.modell)).toEqual(['ak150', 'mc202', 'at400']);
    expect(mitKennung('pruefhinweiszeile').filter((z) => ['P3', 'P4', 'P5'].includes(z.dataset.nr))).toHaveLength(0);
  });

  it('test_p6_zeile_in_app: P6 erscheint als Zeile ohne Knopf (AK 300 im 2×1-Haus)', () => {
    starte(haus(2, 1, [{ modell: 'ak300', x_dm: 0, z_dm: 0 }], 2));
    const p6 = mitKennung('pruefhinweiszeile').find((z) => z.dataset.nr === 'P6');
    expect(p6).toBeDefined();
    expect(p6.querySelector('button')).toBeNull();
  });
});

describe('Größe ändern (M18) und Wartungsflächen (A18)', () => {
  it('test_m18: Platte verkleinern entfernt Geräte mit M18 (Einzahl)', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: -50, z_dm: 0 }, { modell: 'at40', x_dm: 100, z_dm: 0 }]));
    $('raster-x-minus').click();
    expect(geraete(app).map((g) => g.modell)).toEqual(['ak30']);
    expect(meldungNr()).toBe('M18');
    expect($('meldung').textContent).toBe('Plattengröße geändert. Aschebehälter 40 l wurde entfernt, weil es nicht mehr ins Haus passt.');
  });

  it('test_m18_mehrzahl: zwei entfernte Geräte', () => {
    const { app } = starte(haus(4, 2, [{ modell: 'at40', x_dm: 100, z_dm: 0 }, { modell: 'at40', x_dm: 106, z_dm: 0 }]));
    $('raster-x-minus').click();
    expect(geraete(app)).toHaveLength(0);
    expect($('meldung').textContent).toBe('Plattengröße geändert. 2 Geräte wurden entfernt, weil sie nicht mehr ins Haus passen.');
  });

  it('test_m18_auswahl_folgt_dem_geraet: die Auswahl bleibt beim selben Gerät, wenn ein früheres entfällt', () => {
    const { app, aufstellung } = starte(haus(4, 2, [{ modell: 'at40', x_dm: 100, z_dm: 0 }, { modell: 'ak30', x_dm: -50, z_dm: 0 }]));
    $('geraetezeile-1').click();
    $('raster-x-minus').click();
    expect(geraete(app).map((g) => g.modell)).toEqual(['ak30']);
    expect(aufstellung.zustand().ausgewaehlt).toBe(0);
  });

  it('test_a18_schalter: Wartungsflächen ein/aus gelangt zur 3D-Ansicht (neues Zeigen)', () => {
    const { ansicht, aufstellung } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]));
    const gezeigt = ansicht.gezeigt.length;
    $('wartung-zeigen').click();
    expect(aufstellung.zustand().wartungZeigen).toBe(false);
    expect(ansicht.gezeigt.length).toBe(gezeigt + 1);
    expect(document.querySelectorAll('.plan-wartung')).toHaveLength(0);
  });
});

describe('3D-Rückrufe und Grundriss in der App (A17)', () => {
  const zwei = () => haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }, { modell: 'at40', x_dm: 30, z_dm: 0 }]);

  it('test_a17_3d_rueckrufe: Auswahl, Verschieben, abgewiesenes Verschieben, Schild', () => {
    const { app, aufstellung } = starte(zwei());
    aufstellung.beiAuswahl(1);
    expect($('geraetezeile-1').getAttribute('aria-selected')).toBe('true');
    expect(aufstellung.zustand().ausgewaehlt).toBe(1);
    expect(ansage()).toBe('Aschebehälter 40 l ausgewählt.');
    expect($('auswahl-leiste').hidden).toBe(false);
    expect($('auswahl-leiste').textContent).toBe('Aschebehälter 40 l ausgewählt · Werkzeuge ↓');

    aufstellung.beiVerschieben({ index: 1, x_dm: 40, z_dm: 5 });
    expect(geraete(app)[1]).toMatchObject({ x_dm: 40, z_dm: 5 });

    aufstellung.beiVerschieben({ index: 1, x_dm: 0, z_dm: 0 });
    expect(geraete(app)[1]).toMatchObject({ x_dm: 40, z_dm: 5 });
    expect(meldungNr()).toBe('M15');
    expect($('meldung').textContent).toBe('Geht nicht: Aschebehälter 40 l würde Aschebehälter 40 l überlappen.');

    aufstellung.beiGeraetVorschau({ index: 0, x_px: 10, y_px: 20 });
    expect($('zeiger-schild').hidden).toBe(false);
    expect($('zeiger-schild').textContent).toBe('Aschebehälter 40 l – ziehen zum Verschieben');
    aufstellung.beiGeraetVorschau(null);
    expect($('zeiger-schild').hidden).toBe(true);

    aufstellung.beiAuswahl(null);
    expect(aufstellung.zustand().ausgewaehlt).toBeNull();
    expect($('auswahl-leiste').hidden).toBe(true);
  });

  it('test_a17_auswahl_leiste: Tipp auf die Leiste bringt den Fokus zu den Werkzeugen', () => {
    const { aufstellung } = starte(zwei());
    aufstellung.beiAuswahl(0);
    $('auswahl-leiste').click();
    expect(document.activeElement).toBe($('geraet-links'));
  });

  // Maßstab ohne Messbreite 7,2631 px/m: 2 m = 14,5262 px, 3 m = 21,7893 px.
  it('test_a17_ziehen_grundriss: Ziehen verschiebt gerastet; ins andere Gerät gezogen bleibt die Lage, M15', () => {
    const { app } = starte(zwei());
    const ziehe = (dx) => {
      const el = $('plan-geraet-0');
      el.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100, clientY: 100, bubbles: true }));
      el.dispatchEvent(new MouseEvent('pointermove', { clientX: 100 + dx, clientY: 100, bubbles: true }));
      el.dispatchEvent(new MouseEvent('pointerup', { clientX: 100 + dx, clientY: 100, bubbles: true }));
    };
    ziehe(21.7893);
    expect(geraete(app)[0]).toMatchObject({ x_dm: 0, z_dm: 0 });
    expect(meldungNr()).toBe('M15');
    expect($('meldung').textContent).toBe('Geht nicht: Aschebehälter 40 l würde Aschebehälter 40 l überlappen.');
    ziehe(14.5262);
    expect(geraete(app)[0]).toMatchObject({ x_dm: 20, z_dm: 0 });
  });

  it('test_a17_plan_klick_waehlt: Klick auf ein Gerät im Grundriss wählt es aus', () => {
    const { aufstellung } = starte(zwei());
    $('plan-geraet-1').click();
    expect(aufstellung.zustand().ausgewaehlt).toBe(1);
    expect($('geraetezeile-1').getAttribute('aria-selected')).toBe('true');
  });

  it('test_h10_ohne_webgl: ohne 3D-Ansicht gehen Einsetzen, Steuerkreuz und Grundriss weiter', () => {
    history.replaceState(null, '', '/');
    const wurzel = document.createElement('div');
    document.body.appendChild(wurzel);
    const app = starteApp(wurzel, () => { throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.'); });
    waehleAus('at40');
    $('geraet-einsetzen').click();
    const x_dm = geraete(app)[0].x_dm;
    $('geraet-rechts').click();
    expect(geraete(app)[0].x_dm).toBe(x_dm + 1);
    expect($('plan-geraet-0')).not.toBeNull();
  });
});

describe('Schriftfeld, Export, Adresse und Verweis (A20, A11)', () => {
  it('test_zu_speichern: erst ab einem Gerät; Klick setzt den Fokus auf das Projekt-Feld', () => {
    starte();
    expect($('zu-speichern')).toBeNull();
    waehleAus('at40');
    $('geraet-einsetzen').click();
    // Text und Name hier statt im Abschnitt-Test: der Verweis wandert mit A3-T3 ans Ende von Abschnitt 5 (DESIGN §22.1).
    expect($('zu-speichern').textContent).toBe('Zu Speichern ↑');
    expect($('zu-speichern').getAttribute('aria-label')).toBe('Zu Abschnitt 3 Speichern springen');
    $('zu-speichern').click();
    expect(document.activeElement).toBe($('projekt-eingabe'));
  });

  it('test_a11_projektname_nicht_in_v2: der Projektname steht nie in der Adresse', () => {
    starte(haus(4, 2, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]));
    const feld = $('projekt-eingabe');
    feld.value = 'Kunde Mueller';
    feld.dispatchEvent(new Event('input', { bubbles: true }));
    $('raster-x-plus').click();
    expect(window.location.hash).toContain('v=2');
    expect(window.location.hash).not.toContain('Kunde');
    expect(window.location.hash).not.toContain('Mueller');
  });

  it('test_ae23_ohne_geraete_keine_zusatzaufrufe: Abläufe ohne Geräte zeigen genau einmal je Änderung', () => {
    const { ansicht } = starte();
    const start = ansicht.zeige.mock.calls.length;
    $('kante-vorne-0').click();
    expect(ansicht.zeige.mock.calls.length).toBe(start + 1);
    $('wartung-zeigen').click();
    expect(ansicht.zeige.mock.calls.length).toBe(start + 1);
    $('raster-x-plus').click();
    expect(ansicht.zeige.mock.calls.length).toBe(start + 2);
  });

  it('test_a20_export_mit_zusatz: Wandlagen, Geräteblock, Prüfhinweise und Prüfgrenzen gehen in den Export', async () => {
    const { ansicht } = starte(haus(4, 2, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }], 2));
    await warte();
    $('png-knopf').click();
    await warte();
    // Schriftfeld: 392 + 40 (Wandlagen) + 32 + 40 (Geräteblock, 1 Gerät) + 40 (Prüfhinweise: P4) + 44 (Prüfgrenzen) = 588.
    // Übergang A3-T3: Mit dem Kessel kommen Rauchrohr- und Kaminzeilen in den Export (A29, ausbauZeilen) – die Höhe
    // wächst dann über 588. Geprüft: Bild und Schriftfeld nutzen genau die Fläche zum Zusatz (W2), und ohne die
    // neuen Zeilen bleiben es die 588 von Hand.
    expect(exportLayout({ wandlagen: true, geraeteAnzahl: 1, pruefhinweise: true, pruefgrenzen: true }).schriftfeld.hoehe_px).toBe(588);
    expect(exportiere).toHaveBeenCalledTimes(1);
    const zusatz = exportiere.mock.calls[0][6];
    const hoehe_px = ansicht.bildAufnehmen.mock.calls[0][0].schriftfeld.hoehe_px;
    expect(hoehe_px).toBe(exportLayout(inhaltAusZusatz(zusatz)).schriftfeld.hoehe_px);
    expect(hoehe_px).toBeGreaterThanOrEqual(588);
    expect(zusatz.wandlagenZeile.wert).toBe('2');
    expect(zusatz.geraeteZeilen).toHaveLength(1);
    expect(zusatz.pruefhinweise).toBe(1);
    expect(zusatz.pruefgrenzen).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.');
  });

  // Simon 2026-12-03 („Ja, nachziehen“): Prüfgrenzen-Hinweis immer im Export (Paket S4).
  it('test_a20_export_einfachstes_haus_mit_pruefgrenzen: 1 Lage und keine Geräte – der Export trägt trotzdem den Prüfgrenzen-Hinweis', async () => {
    const { ansicht } = starte();
    await warte();
    $('png-knopf').click();
    await warte();
    expect(exportiere).toHaveBeenCalledTimes(1);
    const zusatz = exportiere.mock.calls[0][6];
    expect(zusatz?.pruefgrenzen).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.');
    expect(zusatz.geraeteZeilen ?? []).toHaveLength(0);
    // Von Hand: 392 px Grundwert + 44 px Prüfgrenzen = mindestens 436 px.
    expect(ansicht.bildAufnehmen.mock.calls[0][0].schriftfeld.hoehe_px).toBeGreaterThanOrEqual(436);
  });
});
