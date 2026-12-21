// Stückliste und Hilfetext zur PV (2026-12-21). 2×1 (Pult, 5°): parallel 18 Module × 440 W = 7,92 kWp; Ost-West 16 × 440 W = 7,04 kWp (Herleitung siehe pv.test.js).
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { berechneStueckliste, stuecklistenZeilen } from '../../src/logik/stueckliste.js';
import { pvHilfeText } from '../../src/oberflaeche/oberflaechen-texte.js';

const S = '\u202F';
const mitDach = () => setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
const flachdach = (k) => stuecklistenZeilen(berechneStueckliste(k)).find((z) => z.schluessel === 'flachdach').wert;

describe('PV in Stückliste und Hilfetext', () => {
  it('Zeile Flachdach: „ja“ ohne PV, „ja + PV 7,92 kWp“ parallel, „ja + PV 7,04 kWp“ Ost-West, „nein“ ohne Dach', () => {
    expect(flachdach(mitDach())).toBe('ja');
    expect(flachdach(setzePv(mitDach(), 'parallel'))).toBe(`ja + PV 7,92${S}kWp`);
    expect(flachdach(setzePv(mitDach(), 'ostwest'))).toBe(`ja + PV 7,04${S}kWp`);
    expect(flachdach(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBe('nein');
  });

  it('Stückliste trägt Anzahl, Leistung, Art und Neigung', () => {
    expect(berechneStueckliste(setzePv(mitDach(), 'ostwest')).pv).toEqual({ anzahl: 16, leistung_kWp: 7.04, art: 'ostwest', neigung_grad: 10 });
    expect(berechneStueckliste(setzePv(mitDach(), 'parallel')).pv).toEqual({ anzahl: 18, leistung_kWp: 7.92, art: 'parallel', neigung_grad: 0 });
    expect(berechneStueckliste(mitDach()).pv).toBeNull();
  });

  it('Hilfetext nennt Module, kWp, Aufständerung bzw. Dachneigung und Randabstand', () => {
    // Der genaue Wortlaut ist Gestaltung; die Inhalte (Zahlen, Art, Winkel) stehen fest.
    const ow = pvHilfeText(setzePv(mitDach(), 'ostwest'));
    expect(ow).toContain(`16 Module · 7,04${S}kWp`);
    expect(ow).toContain('Ost-West 10°');
    expect(ow).toContain(`0,60${S}m Randabstand`);
    const par = pvHilfeText(setzePv(mitDach(), 'parallel'));
    expect(par).toContain(`18 Module · 7,92${S}kWp`);
    expect(par).toContain('dachparallel 5°');
    expect(par).toContain(`0,60${S}m Randabstand`);
    expect(par).not.toContain('Ost-West');
    const keine = pvHilfeText(mitDach());
    expect(keine).toContain('Trapezblech');
    expect(keine).not.toMatch(/\d Module/);
  });
});
