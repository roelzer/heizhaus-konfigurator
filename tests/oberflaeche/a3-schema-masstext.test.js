// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { $, starte, matchMediaAttrappe } from './a3-app-hilfe.js';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
} from '../../src/logik/konfiguration.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = String.fromCharCode(0x202f);

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

// Mangel aus der Sichtprüfung: Der Plattenmaß-Text mitten in der Grundriss-Zeichnung lag unter Innenwand,
// Öffnungen und Geräten. Er steht deshalb unter der Zeichnung, nicht in ihr.
describe('Grundriss-Schema: Plattenmaß unter der Zeichnung', () => {
  it('2 × 1 mit Innenwand: Maßtext „12,116 × 6,058 m“ außerhalb der Zeichenfläche, Platte selbst ohne Text', () => {
    const k = fuegeInnenwandHinzu(setzeAlleWaende(erzeugeKonfiguration(2, 1)), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }).konfig;
    starte(k);
    const mass = $('schema-masstext');
    expect(mass.textContent).toBe(`12,116${S}×${S}6,058${S}m`);
    expect(mass.closest('.schema-flaeche')).toBeNull();
    expect(document.querySelector('.schema-innen').textContent).toBe('');
  });

  it('Maßtext folgt der Plattengröße (1 × 1: „6,058 × 6,058 m“)', () => {
    starte(erzeugeKonfiguration(1, 1));
    expect($('schema-masstext').textContent).toBe(`6,058${S}×${S}6,058${S}m`);
  });
});

// Bei kleinem Maßstab ist die Öffnung nur wenige Pixel dick; ihr Kurztext steht darum in einem eigenen Schild
// (mit Grund), das über die Wandlinie hinausragen darf, statt in den Strichen des Rahmens zu verschwinden.
describe('Grundriss-Schema: Kurztext der Öffnungen als eigenes Schild', () => {
  it('Rolltor „RT 3,50“ und Zuluft „ZL“ mit Schild, Tür ohne Text auch ohne Schild', () => {
    let k = fuegeInnenwandHinzu(setzeAlleWaende(erzeugeKonfiguration(2, 1)), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }).konfig;
    k = fuegeOeffnungHinzu(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }).konfig;
    k = fuegeOeffnungHinzu(k, { modell: 'zl3030', wand: 'innen-0', pos_dm: 20 }).konfig;
    k = fuegeOeffnungHinzu(k, { modell: 'tu1021', wand: 'hinten-1', pos_dm: 30 }).konfig;
    starte(k);
    const schild = (i) => $(`plan-oeffnung-${i}`).querySelector('.plan-oeffnung-text');
    expect(schild(0).textContent).toBe('RT 3,50');
    expect(schild(1).textContent).toBe('ZL');
    expect(schild(2)).toBeNull();
  });
});
