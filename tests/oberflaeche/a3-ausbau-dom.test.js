// @vitest-environment jsdom
// Abschnitt „5 Innenausbau“ in der ganzen App (DESIGN §22.1–22.3, §22.7, §22.8; Bauplan A3-T3 „Tests“).
// Grundriss in jsdom: Breite = Mindestbreite 2·44 + 2·44 = 176 px (2×1), Maßstab 88 px / 12,116 m;
// Plattenmitte bei x 44 + 44 = 88 px, y 44 + 22 = 66 px. Die Fläche liegt bei 0/0 (jsdom misst 0).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  $, mitKennung, ansage, starte, matchMediaAttrappe, haus,
} from './a3-app-hilfe.js';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeLagen, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
} from '../../src/logik/konfiguration.js';
import { innenwaendeListe, oeffnungenListe } from '../../src/logik/ausbau-daten.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = String.fromCharCode(0x202f);
const MASSSTAB = 88 / 12.116;

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

/** Klickt im Grundriss auf den Weltpunkt (Meter). */
function planKlick(x_m, z_m, art = 'click') {
  const flaeche = document.querySelector('.schema-flaeche');
  flaeche.dispatchEvent(new MouseEvent(art, {
    bubbles: true, clientX: 88 + x_m * MASSSTAB, clientY: 66 + z_m * MASSSTAB,
  }));
}
const taste = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
const setze = (kennung, wert) => {
  const feld = $(kennung);
  feld.value = wert;
  feld.dispatchEvent(new Event('input', { bubbles: true }));
  feld.dispatchEvent(new Event('change', { bubbles: true }));
};
const waende = (app) => innenwaendeListe(app.holeKonfiguration());
const oeffnungen = (app) => oeffnungenListe(app.holeKonfiguration());
const meldung = () => $('meldung')?.textContent ?? '';
const hilfe = () => $('ausbau-hilfe').textContent;

function mitWand(k, wand) {
  const e = fuegeInnenwandHinzu(k, wand);
  if (!e.ok) throw new Error(`Testaufbau: Innenwand abgewiesen (${e.grund})`);
  return e.konfig;
}
function mitOeffnung(k, oeffnung) {
  const e = fuegeOeffnungHinzu(k, oeffnung);
  if (!e.ok) throw new Error(`Testaufbau: Öffnung abgewiesen (${e.grund})`);
  return e.konfig;
}

describe('Abschnitt 5 und „Zu Speichern ↑“ (§22.1)', () => {
  it('Abschnitt „5 Innenausbau“ folgt auf „4 Heiztechnik“, Leertexte I0', () => {
    starte();
    const titel = [...document.querySelectorAll('.bedienleiste .abschnitt-titel')].map((t) => t.textContent);
    expect(titel.slice(-2)).toEqual(['4 Heiztechnik', '5 Innenausbau']);
    expect(document.body.textContent).toContain('Noch keine Innenwände. Ziehen Sie eine Wand im Grundriss oder in 3D.');
    expect(document.body.textContent).toContain('Noch keine Tore, Türen oder Lüftungsöffnungen.');
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('false');
    expect($('zu-speichern')).toBeNull();
  });

  it('„Zu Speichern ↑“ steht genau einmal am Ende von Abschnitt 5 – mit Gerät und auch nur mit Innenwand', () => {
    starte(haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]));
    const abschnitt = $('abschnitt-innenausbau');
    expect(mitKennung('zu-speichern')).toHaveLength(1);
    expect(abschnitt.lastElementChild).toBe($('zu-speichern'));
    document.body.replaceChildren();
    starte(mitWand(erzeugeKonfiguration(2, 1), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }));
    expect($('abschnitt-innenausbau').lastElementChild).toBe($('zu-speichern'));
    $('zu-speichern').click();
    expect(document.activeElement).toBe($('projekt-eingabe'));
  });
});

describe('Innenwand ziehen (A24, I1–I3)', () => {
  it('test_a24_klick_klick: zwei Klicks setzen eine achsparallele Wand im 10-cm-Raster, Modus bleibt an', () => {
    const { app } = starte();
    $('werkzeug-wand-ziehen').click();
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('true');
    expect(hilfe()).toBe('Klicken Sie auf den Startpunkt. Esc bricht ab.');
    planKlick(0.02, -2.01);
    expect(hilfe()).toBe('Klicken Sie auf den Endpunkt. Esc bricht ab.');
    planKlick(0.6, 2.0);
    expect(waende(app)).toEqual([{ x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }]);
    expect(ansage()).toBe(`Innenwand 1, 4,00${S}m, eingefügt.`);
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('true');
    expect(hilfe()).toBe('Klicken Sie auf den Startpunkt. Esc bricht ab.');
    expect($('plan-innenwand-0')).not.toBeNull();
    expect($('innenwand-liste').querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('Vorschau folgt dem Zeiger (orange) und wird rot, wenn die Wand ein Gerät schneidet; Klick dann → M19', () => {
    const { app } = starte(haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }]));
    $('werkzeug-wand-ziehen').click();
    planKlick(3.0, -2.0);
    planKlick(3.0, 2.0, 'pointermove');
    expect($('plan-vorschau').classList.contains('abgewiesen')).toBe(false);
    taste('Escape');
    // Kessel liegt bei x −4,19 … −1,81 m: eine Wand bei x −3,0 schneidet ihn
    planKlick(-3.0, -2.0);
    planKlick(-3.0, 2.0, 'pointermove');
    expect($('plan-vorschau').classList.contains('abgewiesen')).toBe(true);
    planKlick(-3.0, 2.0);
    expect(meldung()).toContain('Geht nicht: Die Wand würde Heizkessel 150 kW schneiden.');
    expect(waende(app).some((w) => w.x1_dm === -30)).toBe(false);
  });

  it('test_a24_esc: 1× Esc verwirft das Gummiband, 2× beendet den Modus mit Fokus am Knopf', () => {
    const { app } = starte();
    $('werkzeug-wand-ziehen').click();
    planKlick(0, -2);
    planKlick(0, 2, 'pointermove');
    expect($('plan-vorschau')).not.toBeNull();
    taste('Escape');
    expect($('plan-vorschau')).toBeNull();
    expect(hilfe()).toBe('Klicken Sie auf den Startpunkt. Esc bricht ab.');
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('true');
    taste('Escape');
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe($('werkzeug-wand-ziehen'));
    expect(ansage()).toBe('Wand ziehen beendet.');
    planKlick(0, -2);
    planKlick(0, 2);
    expect(waende(app)).toEqual([]);
  });

  it('Knopf erneut beendet den Modus; Klick auf denselben Punkt setzt keine Wand', () => {
    const { app } = starte();
    $('werkzeug-wand-ziehen').click();
    planKlick(1, 1);
    planKlick(1, 1);
    expect(waende(app)).toEqual([]);
    $('werkzeug-wand-ziehen').click();
    expect($('werkzeug-wand-ziehen').getAttribute('aria-pressed')).toBe('false');
  });

  it('test_a24_feldweg: Start x 2,40 / z 0,00 / Länge 3,00 / nach hinten = gleiche Wand wie der Klickweg', () => {
    const { app } = starte();
    setze('innenwand-start-x', '2,40');
    setze('innenwand-start-z', '0,00');
    setze('innenwand-laenge', '3,00');
    $('innenwand-richtung').querySelector('input[value="hinten"]').click();
    $('innenwand-einfuegen').click();
    const feldweg = waende(app);
    expect(feldweg).toEqual([{ x1_dm: -35, z1_dm: -1, x2_dm: -35, z2_dm: 29 }]);
    document.body.replaceChildren();
    const zweite = starte();
    $('werkzeug-wand-ziehen').click();
    planKlick(-5.908 + 2.4, 2.879);
    planKlick(-5.908 + 2.4, 2.879 - 3.0);
    expect(waende(zweite.app)).toEqual(feldweg);
  });

  it('Feldfehler „abc“: Text unter dem Feld, aria-invalid, nichts eingefügt; danach gültig → Fehler weg', () => {
    const { app } = starte();
    setze('innenwand-start-x', 'abc');
    setze('innenwand-start-z', '1');
    setze('innenwand-laenge', '3');
    $('innenwand-einfuegen').click();
    const feld = $('innenwand-start-x');
    expect(feld.getAttribute('aria-invalid')).toBe('true');
    const fehler = document.getElementById(feld.getAttribute('aria-describedby').split(' ').find((id) => document.getElementById(id)?.classList.contains('fehler')));
    expect(fehler.textContent).toBe('Bitte eine Zahl in Metern eingeben, z. B. 2,40.');
    expect(waende(app)).toEqual([]);
    setze('innenwand-start-x', '2,4');
    $('innenwand-einfuegen').click();
    expect(feld.getAttribute('aria-invalid')).toBeNull();
    expect(fehler.textContent).toBe('');
    expect(waende(app)).toEqual([{ x1_dm: -35, z1_dm: 19, x2_dm: -5, z2_dm: 19 }]);
  });

  it('Felder runden beim Verlassen auf 0,10 m', () => {
    starte();
    setze('innenwand-laenge', '2,46');
    $('innenwand-laenge').dispatchEvent(new Event('blur'));
    expect($('innenwand-laenge').value).toBe('2,50');
  });
});

describe('Innenwand wählen, verschieben, Länge, entfernen (§22.2)', () => {
  const start = () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    k = mitWand(k, { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 });
    return mitOeffnung(k, { modell: 'tu1021', wand: 'innen-0', pos_dm: 20 });
  };

  it('Zeile „Innenwand 1“ mit Maßen; Klick wählt (Steuerkreuz, zustand().ausbau), → schiebt 10 cm', () => {
    const { app, aufstellung } = starte(start());
    const zeile = $('innenwand-zeile-0');
    expect(zeile.textContent).toContain('Innenwand 1');
    expect(zeile.textContent).toContain(`4,00${S}m · quer · ab x 5,91${S}m, z 0,88${S}m`);
    zeile.click();
    expect($('innenwand-zeile-0').getAttribute('aria-selected')).toBe('true');
    expect(aufstellung.zustand().ausbau).toEqual({ art: 'innenwand', index: 0 });
    $('innenwand-rechts').click();
    expect(waende(app)).toEqual([{ x1_dm: 1, z1_dm: -20, x2_dm: 1, z2_dm: 20 }]);
    setze('innenwand-werkzeug-laenge', '3,00');
    expect(waende(app)).toEqual([{ x1_dm: 1, z1_dm: -20, x2_dm: 1, z2_dm: 10 }]);
  });

  it('Klick auf die Wand im Grundriss wählt sie; Gerät wählen hebt die Auswahl auf', () => {
    const { aufstellung } = starte(start());
    $('plan-innenwand-0').click();
    expect(aufstellung.zustand().ausbau).toEqual({ art: 'innenwand', index: 0 });
    expect($('plan-innenwand-0').classList.contains('ausgewaehlt')).toBe(true);
  });

  it('× entfernt die Wand samt Öffnung, M17 „Innenwand 1 mit 1 Öffnung entfernt.“, Rückgängig stellt her', () => {
    const vorher = start();
    const { app } = starte(vorher);
    $('innenwand-entfernen-0').click();
    expect(waende(app)).toEqual([]);
    expect(oeffnungen(app)).toEqual([]);
    expect(meldung()).toContain('Innenwand 1 mit 1 Öffnung entfernt.');
    [...$('meldung').querySelectorAll('button')].find((b) => b.textContent === 'Rückgängig').click();
    expect(app.holeKonfiguration()).toEqual(vorher);
  });

  it('Verschieben gegen ein Gerät → M19, Wand bleibt', () => {
    const k = mitWand(haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }]), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 });
    const { app } = starte(k);
    $('innenwand-zeile-0').click();
    setze('innenwand-werkzeug-laenge', 'x');
    expect($('innenwand-werkzeug-laenge').getAttribute('aria-invalid')).toBe('true');
    for (let i = 0; i < 6; i += 1) $('innenwand-links').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(meldung()).toContain('Geht nicht: Die Wand würde Heizkessel 150 kW schneiden.');
    expect(waende(app)[0].x1_dm).toBeGreaterThan(-20);
  });
});

describe('Öffnungen (A25, F16)', () => {
  it('test_a25_tor_gesperrt: bei 1 Lage ist rt3530 gesperrt mit Zusatz, bei 2 Lagen frei', () => {
    starte(setzeAlleWaende(erzeugeKonfiguration(2, 1)));
    const option = (m) => $('oeffnung-auswahl').querySelector(`option[value="${m}"]`);
    expect(option('rt3530').disabled).toBe(true);
    expect(option('rt3530').textContent).toBe('Rolltor 3,50 × 3,00 m (2 Wandlagen nötig)');
    expect(option('rt3522').disabled).toBe(false);
    expect([...$('oeffnung-auswahl').querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Tore', 'Türen', 'Lüftung']);
    document.body.replaceChildren();
    starte(setzeLagen(setzeAlleWaende(erzeugeKonfiguration(2, 1)), 2));
    expect(option('rt3530').disabled).toBe(false);
    expect(option('rt4540').disabled).toBe(false);
  });

  it('test_a25_setzen: „An Wand setzen“ → Feld „Wand“ + „Hier setzen“ → mittig im Modul, ausgewählt, Modus aus', () => {
    const { app, aufstellung } = starte(setzeAlleWaende(erzeugeKonfiguration(2, 1)));
    setze('oeffnung-auswahl', 'rt3522');
    expect($('oeffnung-wand').closest('[hidden]')).not.toBeNull();
    $('oeffnung-setzen').click();
    expect(hilfe()).toBe('Klicken Sie auf eine Wand. Esc bricht ab.');
    expect($('oeffnung-wand').closest('[hidden]')).toBeNull();
    setze('oeffnung-wand', 'vorne-0');
    $('oeffnung-hier-setzen').click();
    expect(oeffnungen(app)).toEqual([{ modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }]);
    expect(aufstellung.zustand().ausbau).toEqual({ art: 'oeffnung', index: 0 });
    expect(ansage()).toBe('Rolltor 3,50 × 2,20 m gesetzt.');
    expect($('oeffnung-wand').closest('[hidden]')).not.toBeNull();
    expect($('oeffnung-zeile-0').textContent).toContain(`Außenwand vorne, Modul 1 · Abstand 1,25${S}m`);
    expect($('plan-oeffnung-0').textContent).toBe('RT 3,50');
  });

  it('Platziermodus: Klick auf eine Wand im Grundriss setzt dort statt die Wand umzuschalten; Esc beendet', () => {
    const { app } = starte(setzeAlleWaende(erzeugeKonfiguration(2, 1)));
    setze('oeffnung-auswahl', 'tu1021');
    $('oeffnung-setzen').click();
    $('kante-hinten-1').click();
    expect(app.holeKonfiguration().waende).toContain('hinten-1');
    expect(oeffnungen(app)).toEqual([{ modell: 'tu1021', wand: 'hinten-1', pos_dm: 30 }]);
    $('oeffnung-setzen').click();
    taste('Escape');
    $('kante-hinten-0').click();
    expect(app.holeKonfiguration().waende).not.toContain('hinten-0');
  });

  it('M20: überlappt → Grund mit anderer Öffnung; zu kurze Innenwand → „das Wandmodul ist zu kurz“', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    k = mitWand(k, { x1_dm: 0, z1_dm: -10, x2_dm: 0, z2_dm: 10 });
    const { app } = starte(mitOeffnung(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }));
    setze('oeffnung-auswahl', 'tu1021');
    $('oeffnung-setzen').click();
    setze('oeffnung-wand', 'vorne-0');
    $('oeffnung-hier-setzen').click();
    expect(meldung()).toContain('Geht nicht: Tür 1,00 × 2,10 m passt hier nicht – sie überlappt Rolltor 3,50 × 2,20 m.');
    setze('oeffnung-auswahl', 'rt3522');
    $('oeffnung-setzen').click();
    setze('oeffnung-wand', 'innen-0');
    $('oeffnung-hier-setzen').click();
    expect(meldung()).toContain('Geht nicht: Rolltor 3,50 × 2,20 m passt hier nicht – das Wandmodul ist zu kurz.');
    expect(oeffnungen(app)).toHaveLength(1);
  });

  it('← → schieben aus Sicht von innen (vorne: → = −x), Feld „Abstand vom Modulrand“, × entfernt', () => {
    const k = mitOeffnung(setzeAlleWaende(erzeugeKonfiguration(2, 1)), { modell: 'tu1021', wand: 'vorne-0', pos_dm: 30 });
    const { app } = starte(k);
    $('oeffnung-zeile-0').click();
    $('oeffnung-rechts').click();
    expect(oeffnungen(app)[0].pos_dm).toBe(29);
    $('oeffnung-links').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(oeffnungen(app)[0].pos_dm).toBe(39);
    setze('oeffnung-abstand', '0,5');
    expect(oeffnungen(app)[0].pos_dm).toBe(10);
    setze('oeffnung-abstand', '0,0');
    expect(meldung()).toContain('das Wandmodul ist zu kurz');
    expect(oeffnungen(app)[0].pos_dm).toBe(10);
    $('oeffnung-entfernen-0').click();
    expect(oeffnungen(app)).toEqual([]);
  });
});

describe('Plattengröße ändern (M22)', () => {
  it('verkleinern entfernt Innenwand und Öffnung, die nicht mehr passen, mit Zahl', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(2, 1));
    k = mitWand(k, { x1_dm: 40, z1_dm: -10, x2_dm: 40, z2_dm: 10 });
    k = mitWand(k, { x1_dm: 0, z1_dm: -10, x2_dm: 0, z2_dm: 10 });
    k = mitOeffnung(k, { modell: 'tu1021', wand: 'vorne-1', pos_dm: 30 });
    const { app } = starte(k);
    $('raster-x-minus').click();
    expect(app.holeKonfiguration().rasterX).toBe(1);
    expect($('meldung').dataset.nr).toBe('M22');
    expect(meldung()).toContain('Plattengröße geändert. 2 Innenwände/Öffnungen wurden entfernt, weil sie nicht mehr ins Haus passen.');
  });
});
