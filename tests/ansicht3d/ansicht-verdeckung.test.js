// @vitest-environment jsdom
// 3D-Ansicht mit optionen.verdeckung (ARCHITEKTUR §6, W-N1, R11): Die Ansicht fragt keine Medien ab,
// sondern die Abfrage der Oberfläche. Nur der WebGLRenderer ist eine Attrappe.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { erzeugeAnsicht } from '../../src/ansicht3d/ansicht.js';

const h = vi.hoisted(() => ({ kamera: null, renderer: null }));

vi.mock('three', async (importOriginal) => {
  const echt = await importOriginal();
  class AttrappenRenderer {
    constructor() {
      const leinwand = document.createElement('canvas');
      leinwand.setPointerCapture = () => {};
      leinwand.releasePointerCapture = () => {};
      leinwand.getBoundingClientRect = () => ({ left: 0, top: 0, width: 912, height: 748 });
      leinwand.toDataURL = () => 'data:image/png;base64,TEST';
      this.domElement = leinwand;
      this.pixeldichte = 1;
      this.breite = 300;
      this.hoehe = 150;
      h.renderer = this;
    }

    setPixelRatio(wert) { this.pixeldichte = wert; }

    getPixelRatio() { return this.pixeldichte; }

    getSize(ziel) { return ziel.set(this.breite, this.hoehe); }

    setSize(breite, hoehe) {
      this.breite = breite;
      this.hoehe = hoehe;
    }

    render(szene, kamera) { h.kamera = kamera; }

    dispose() {}
  }
  return { ...echt, WebGLRenderer: AttrappenRenderer };
});

let warteschlange;
let ansicht;
let flaeche;
let groessenRueckruf;
let medienAbfragen;

function bild() {
  const faellig = [...warteschlange.values()];
  warteschlange.clear();
  for (const r of faellig) r(0);
}

function erzeuge(optionen) {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { get: () => flaeche.breite });
  Object.defineProperty(container, 'clientHeight', { get: () => flaeche.hoehe });
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: flaeche.breite, height: flaeche.hoehe });
  document.body.appendChild(container);
  ansicht = optionen === undefined ? erzeugeAnsicht(container) : erzeugeAnsicht(container, optionen);
  return ansicht;
}

const ohneVersatz = () => h.kamera.view === null || h.kamera.view.enabled === false;

beforeEach(() => {
  warteschlange = new Map();
  let id = 0;
  flaeche = { breite: 912, hoehe: 748 };
  medienAbfragen = [];
  vi.stubGlobal('requestAnimationFrame', (r) => { id += 1; warteschlange.set(id, r); return id; });
  vi.stubGlobal('cancelAnimationFrame', (i) => { warteschlange.delete(i); });
  vi.stubGlobal('ResizeObserver', class {
    constructor(r) { groessenRueckruf = r; }

    observe() {}

    disconnect() {}
  });
  vi.stubGlobal('matchMedia', (abfrage) => {
    medienAbfragen.push(abfrage);
    return { matches: false, addEventListener() {}, removeEventListener() {} };
  });
  vi.stubGlobal('devicePixelRatio', 1);
  const ctx = { font: '', measureText: (t) => ({ width: t.length * 10 }), fillText() {} };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx);
});

afterEach(() => {
  if (ansicht) ansicht.entsorge();
  ansicht = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('optionen.verdeckung (W-N1)', () => {
  it('ohne optionen: kein Bildversatz, keine Breiten-/Höhen-Medienabfrage', () => {
    const a = erzeuge();
    a.zeige(erzeugeKonfiguration(2, 1));
    bild();
    expect(ohneVersatz()).toBe(true);
    expect(medienAbfragen.filter((q) => /width|height/.test(q))).toEqual([]);
  });

  // Rot, solange die Ansicht die Verdeckung nicht abfragt (Desktop nur über eigene Medienabfragen).
  it('test_a5_verdeckung_372: Bildversatz nach links, Drehpunkt in der Mitte des freien Rechtecks', () => {
    const verdeckung = vi.fn(() => ({ rechts_px: 372 }));
    const a = erzeuge({ verdeckung });
    a.zeige(erzeugeKonfiguration(2, 1));
    bild();
    expect(verdeckung).toHaveBeenCalled();
    expect(h.kamera.view.enabled).toBe(true);
    // Bildmitte 456, freie Mitte 32 + (912 − 64 − 372) / 2 = 270 → Versatz 186.
    expect(h.kamera.view.offsetX).toBeCloseTo(186, 9);
    expect(h.kamera.view.offsetY).toBeCloseTo(0, 9);
  });

  it('wird bei Größenänderung und bei zeige() neu abgefragt', () => {
    let rechts_px = 372;
    const verdeckung = vi.fn(() => ({ rechts_px }));
    const a = erzeuge({ verdeckung });
    a.zeige(erzeugeKonfiguration(2, 1));
    bild();
    rechts_px = 0;
    a.zeige(erzeugeKonfiguration(2, 1));
    bild();
    expect(ohneVersatz()).toBe(true);
    rechts_px = 372;
    groessenRueckruf();
    bild();
    expect(h.kamera.view.offsetX).toBeCloseTo(186, 9);
  });

  it('test_a5_verdeckung_ungueltig: −1 bzw. werfende Abfrage → console.error, kein Versatz, keine Ausnahme', () => {
    const fehler = [];
    const original = console.error;
    console.error = (...args) => { fehler.push(args); original(...args); };
    try {
      const a = erzeuge({ verdeckung: () => ({ rechts_px: -1 }) });
      expect(() => { a.zeige(erzeugeKonfiguration(2, 1)); bild(); }).not.toThrow();
      expect(ohneVersatz()).toBe(true);
      expect(fehler.length).toBeGreaterThan(0);
      a.entsorge();
      fehler.length = 0;
      const b = erzeuge({ verdeckung: () => { throw new Error('kaputt'); } });
      expect(() => { b.zeige(erzeugeKonfiguration(2, 1)); bild(); }).not.toThrow();
      expect(ohneVersatz()).toBe(true);
      expect(fehler.length).toBeGreaterThan(0);
    } finally {
      console.error = original;
    }
  });
});
