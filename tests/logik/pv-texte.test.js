// Stückliste und Hilfetext zur PV (2026-12-21). 2×1 Ost-West: 16 Module × 440 W = 7,04 kWp; Süd: 12 × 440 W = 5,28 kWp.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende, setzeDach } from '../../src/logik/konfiguration.js';
import { setzePv } from '../../src/logik/pv-daten.js';
import { berechneStueckliste, stuecklistenZeilen } from '../../src/logik/stueckliste.js';
import { pvHilfeText } from '../../src/oberflaeche/oberflaechen-texte.js';

const S = '\u202F';
const mitDach = () => setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
const flachdach = (k) => stuecklistenZeilen(berechneStueckliste(k)).find((z) => z.schluessel === 'flachdach').wert;

describe('PV in Stückliste und Hilfetext', () => {
  it('Zeile Flachdach: „ja“ ohne PV, „ja + PV 7,04 kWp“ mit Ost-West, „nein“ ohne Dach', () => {
    expect(flachdach(mitDach())).toBe('ja');
    expect(flachdach(setzePv(mitDach(), 'ostwest'))).toBe(`ja + PV 7,04${S}kWp`);
    expect(flachdach(setzePv(mitDach(), 'sued'))).toBe(`ja + PV 5,28${S}kWp`);
    expect(flachdach(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBe('nein');
  });

  it('Stückliste trägt Anzahl, Leistung, Art und Neigung', () => {
    expect(berechneStueckliste(setzePv(mitDach(), 'ostwest')).pv).toEqual({ anzahl: 16, leistung_kWp: 7.04, art: 'ostwest', neigung_grad: 10 });
    expect(berechneStueckliste(mitDach()).pv).toBeNull();
  });

  it('Hilfetext nennt Module, kWp, Aufständerung und Randabstand', () => {
    expect(pvHilfeText(setzePv(mitDach(), 'ostwest'))).toBe(
      `16 Module · 7,04${S}kWp · Ost-West 10°, 0,60${S}m Randabstand. Statik und Ballast prüfen lassen.`,
    );
    expect(pvHilfeText(setzePv(mitDach(), 'sued'))).toContain('Süd 15°, vorne = Süden');
    expect(pvHilfeText(mitDach())).toContain('Ballastierte Aufständerung');
  });
});
