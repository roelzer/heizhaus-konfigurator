// @vitest-environment jsdom
// Anzeige „über fiktivem First“ nach Kesselleistung (VDI 3781 Blatt 4 HÜ, LAI Frage 31): 0,40 m bis einschließlich
// 400 kW, darüber 1,00 m. Rauchrohr-Feld und 3D-Beschriftung am Mündungsmaß. Haus 3 × 2: First 4,999335 m.
// 3D: bis 400 kW ist der Zuschlag das gesetzliche Minimum („mind.“), darüber ein „Planwert“ (bei ak1000 wären 3,0 m verlangt).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Sprite } from 'three';
import { setzeDach, setzeAlleWaende } from '../../src/logik/konfiguration.js';
import { baueRauchrohre } from '../../src/ansicht3d/rauchrohr-modell.js';
import {
  $, haus, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = '\u202f';
const mit = (...modelle) => haus(3, 2, modelle.map((modell, i) => ({ modell, x_dm: -60, z_dm: [-30, 30][i] })));

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Rauchrohr-Feld „Kamin über fiktivem First“', () => {
  it.each([['ak400', `0,40${S}m`], ['ak500', `1,00${S}m`]])('test_a26_ueber_first: %s → %s', (modell, soll) => {
    starte(mit(modell));
    $('rauchrohr-liste').querySelector('li').click();
    expect($('kamin-ueber-dach').textContent).toBe(soll);
  });

  it('test_a26_ueber_first_zwei: beim Wechsel der Auswahl gilt der jeweilige Kessel', () => {
    starte(mit('ak400', 'ak500'));
    const waehle = (i) => $('rauchrohr-liste').querySelectorAll('li')[i].click();
    waehle(0);
    expect($('kamin-ueber-dach').textContent).toBe(`0,40${S}m`);
    waehle(1);
    expect($('kamin-ueber-dach').textContent).toBe(`1,00${S}m`);
    waehle(0);
    expect($('kamin-ueber-dach').textContent).toBe(`0,40${S}m`);
  });
});

/** Ersetzt nur das Zeichen-Canvas der Schrift-Sprites und baut das Haus mit Dach in 3D. */
function mass3d(...modelle) {
  const ctx = { font: '', fillStyle: '', textAlign: '', textBaseline: '', measureText: (t) => ({ width: t.length * 10 }), fillText() {} };
  const echt = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag) => (
    tag === 'canvas' ? { width: 0, height: 0, getContext: () => ctx } : echt(tag)));
  const gruppe = baueRauchrohre(setzeDach(setzeAlleWaende(mit(...modelle)), true), null);
  return gruppe.children.filter((o) => o.name === 'muendungsmass');
}
const schrift = (m) => m.children.find((o) => o instanceof Sprite).userData.beschriftung;

describe('3D-Mündungsmaß', () => {
  it.each([
    ['ak400', '0,40\u202fm über fiktivem First (mind. 0,40\u202fm)'],
    ['ak500', '1,00\u202fm über fiktivem First (Planwert)'],
    ['ak1000', '1,00\u202fm über fiktivem First (Planwert)'],
  ])('test_a26_mass_3d_text: %s', (modell, soll) => {
    expect(mass3d(modell).map(schrift)).toEqual([soll]);
  });

  it('test_a26_mass_3d: je Kessel eigene Beschriftung und Maßlinie vom First bis zur Mündung', () => {
    const masse = mass3d('ak400', 'ak500');
    expect(masse.map(schrift)).toEqual([
      '0,40\u202fm über fiktivem First (mind. 0,40\u202fm)',
      '1,00\u202fm über fiktivem First (Planwert)',
    ]);
    const oben = masse.map((m) => {
      const p = m.children.find((o) => o.name === 'masslinie').geometry.getAttribute('position');
      return Math.max(...Array.from({ length: p.count }, (_, i) => p.getY(i)));
    });
    expect(oben[0]).toBeCloseTo(5.399335, 5);
    expect(oben[1]).toBeCloseTo(5.999335, 5);
  });
});
