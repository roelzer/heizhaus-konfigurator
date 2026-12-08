// @vitest-environment jsdom
// Knöpfe „Bis zur Wand“ und „90° drehen“ an der gewählten Innenwand, Einrasten beim „Wand ziehen“
// (Simons Wunsch 2026-12-07). Grundriss in jsdom wie a3-ausbau-dom.test.js: 2×1, Maßstab 88 px / 12,116 m,
// Plattenmitte bei x 88 px, y 66 px. Erwartete Lagen von Hand: bündig hinten/vorne z = ∓2,9 m, links/rechts x = ∓6,0 m.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  $, mitKennung, starte, matchMediaAttrappe, haus,
} from './a3-app-hilfe.js';
import { erzeugeKonfiguration, fuegeInnenwandHinzu } from '../../src/logik/konfiguration.js';
import { innenwaendeListe } from '../../src/logik/ausbau-daten.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = String.fromCharCode(0x202f);
const MASSSTAB = 88 / 12.116;
const W = (x1_dm, z1_dm, x2_dm, z2_dm) => ({ x1_dm, z1_dm, x2_dm, z2_dm });

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

function planKlick(x_m, z_m, art = 'click') {
  document.querySelector('.schema-flaeche').dispatchEvent(new MouseEvent(art, {
    bubbles: true, clientX: 88 + x_m * MASSSTAB, clientY: 66 + z_m * MASSSTAB,
  }));
}
function mitWand(k, wand) {
  const e = fuegeInnenwandHinzu(k, wand);
  if (!e.ok) throw new Error(`Testaufbau: Innenwand abgewiesen (${e.grund})`);
  return e.konfig;
}
const waende = (app) => innenwaendeListe(app.holeKonfiguration());
const meldung = () => $('meldung')?.textContent ?? '';
function drueckeMitFokus(kennung) {
  const knopf = $(kennung);
  knopf.focus();
  knopf.click();
}
function wandWaehlen(konfig) {
  const gestartet = starte(konfig);
  $('innenwand-zeile-0').click();
  return gestartet;
}

describe('„Bis zur Wand“', () => {
  it('zieht die gewählte Wand an beiden Enden bündig, M17 mit neuer Länge, Fokus bleibt, Rückgängig stellt her', () => {
    const vorher = mitWand(erzeugeKonfiguration(2, 1), W(0, -10, 0, 10));
    const { app } = wandWaehlen(vorher);
    expect(mitKennung('innenwand-bis-wand')).toHaveLength(1);
    expect($('innenwand-bis-wand').textContent).toBe('Bis zur Wand');
    drueckeMitFokus('innenwand-bis-wand');
    expect(waende(app)).toEqual([W(0, -29, 0, 29)]);
    expect(meldung()).toContain(`Innenwand 1 bis zur Wand gezogen, 5,80${S}m.`);
    expect(document.activeElement).toBe($('innenwand-bis-wand'));
    [...$('meldung').querySelectorAll('button')].find((b) => b.textContent === 'Rückgängig').click();
    expect(app.holeKonfiguration()).toEqual(vorher);
  });

  it('schon bündig: Hinweis, Konfiguration bleibt dasselbe Objekt', () => {
    const { app } = wandWaehlen(mitWand(erzeugeKonfiguration(2, 1), W(0, -29, 0, 29)));
    const vorher = app.holeKonfiguration();
    $('innenwand-bis-wand').click();
    expect(app.holeKonfiguration()).toBe(vorher);
    expect(meldung()).toContain('Innenwand 1 liegt schon bündig an.');
  });

  it('Gerät im Weg → M19 mit Grund, Wand bleibt', () => {
    // Heizkessel 150 kW bei x = −3,0 (z ±0,89 m); Wand bei x = −3,0 von z = 1,0 bis 2,0 berührt ihn nicht.
    const k = mitWand(haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }]), W(-30, 10, -30, 20));
    const { app } = wandWaehlen(k);
    $('innenwand-bis-wand').click();
    expect(meldung()).toContain('Geht nicht: Die Wand würde Heizkessel 150 kW schneiden.');
    expect(waende(app)).toEqual([W(-30, 10, -30, 20)]);
  });
});

describe('„90° drehen“', () => {
  it('dreht um die Mitte, Länge bleibt, M17, Fokus bleibt, Rückgängig stellt her', () => {
    const vorher = mitWand(erzeugeKonfiguration(2, 1), W(-20, 0, 20, 0));
    const { app } = wandWaehlen(vorher);
    expect($('innenwand-drehen').textContent).toBe('90° drehen');
    drueckeMitFokus('innenwand-drehen');
    expect(waende(app)).toEqual([W(0, -20, 0, 20)]);
    expect(meldung()).toContain(`Innenwand 1 gedreht, 4,00${S}m.`);
    expect(document.activeElement).toBe($('innenwand-drehen'));
    [...$('meldung').querySelectorAll('button')].find((b) => b.textContent === 'Rückgängig').click();
    expect(app.holeKonfiguration()).toEqual(vorher);
  });

  it('Gerät im Weg → M19, Wand bleibt', () => {
    const k = mitWand(haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }]), W(-40, 15, -20, 15));
    const { app } = wandWaehlen(k);
    $('innenwand-drehen').click();
    expect(meldung()).toContain('Geht nicht: Die Wand würde Heizkessel 150 kW schneiden.');
    expect(waende(app)).toEqual([W(-40, 15, -20, 15)]);
  });
});

describe('„Wand ziehen“ rastet an Wänden ein', () => {
  it('Start und Ende nahe der Außenwand → Wand bündig von hinten bis vorne; Vorschau zeigt schon die Lage', () => {
    const { app } = starte();
    $('werkzeug-wand-ziehen').click();
    planKlick(0, -2.8);
    planKlick(0, 2.8, 'pointermove');
    const vorschau = $('plan-vorschau');
    const lage = [vorschau.style.left, vorschau.style.top, vorschau.style.width, vorschau.style.height];
    planKlick(0, 2.8);
    expect(waende(app)).toEqual([W(0, -29, 0, 29)]);
    const wand = $('plan-innenwand-0');
    expect([wand.style.left, wand.style.top, wand.style.width, wand.style.height]).toEqual(lage);
  });

  it('Ende nahe einer Innenwand → endet auf deren Mittellinie', () => {
    const { app } = starte(mitWand(erzeugeKonfiguration(2, 1), W(0, -29, 0, 29)));
    $('werkzeug-wand-ziehen').click();
    planKlick(-3.0, 1.0);
    planKlick(-0.2, 1.0);
    expect(waende(app)[1]).toEqual(W(-30, 10, 0, 10));
  });

  it('weiter weg: kein Einrasten (Raster 10 cm)', () => {
    const { app } = starte();
    $('werkzeug-wand-ziehen').click();
    planKlick(0, -2.0);
    planKlick(0, 2.0);
    expect(waende(app)).toEqual([W(0, -20, 0, 20)]);
  });
});
