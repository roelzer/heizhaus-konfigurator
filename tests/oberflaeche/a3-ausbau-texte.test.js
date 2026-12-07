// A3-T3 Texte (DESIGN §22.6, Bauplan A3-T3 „Nutzt“): M15 gegen Innenwand, M23 nach altem Link. Texte von Hand.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, fuegeInnenwandHinzu, verschiebeGeraet,
} from '../../src/logik/konfiguration.js';
import { meldungNachAdresse, meldungNachGeraeteAktion } from '../../src/oberflaeche/texte.js';

function ok(ergebnis) {
  expect(ergebnis.ok).toBe(true);
  return ergebnis.konfig;
}

describe('M15 gegen eine Innenwand (§22.5)', () => {
  it('test_m15_innenwand: Gerät stößt an Innenwand 1 → „… würde in die Innenwand 1 ragen.“', () => {
    let k = ok(fuegeGeraetEin(erzeugeKonfiguration(2, 1), { modell: 'ak150', x_dm: -30, z_dm: 0, drehung: 0 }, 0));
    k = ok(fuegeInnenwandHinzu(k, { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }));
    const ergebnis = verschiebeGeraet(k, 0, 0, 0);
    expect(ergebnis).toMatchObject({ ok: false, grund: 'wand', mit: 0 });
    expect(meldungNachGeraeteAktion(k, ergebnis, 'verschieben', 'Heizkessel 150 kW')).toEqual({
      nr: 'M15', art: 'warnung', text: 'Geht nicht: Heizkessel 150 kW würde in die Innenwand 1 ragen.',
    });
  });

  it('test_m15_aussenwand_bleibt: Außenwand (mit null) → alter Text', () => {
    const k = erzeugeKonfiguration(2, 1);
    expect(meldungNachGeraeteAktion(k, { ok: false, grund: 'wand', mit: null }, 'drehen', 'Puffer 5000 l').text)
      .toBe('Drehen geht nicht: Puffer 5000 l würde in die Wand ragen.');
  });
});

describe('M23 nach einem alten Link mit HSK-RA (AE-41)', () => {
  it('test_a28_m23: ein Kessel → „… – entfernt.“, zwei → „… – 2 entfernt.“', () => {
    expect(meldungNachAdresse('ok', ['ra30'])).toEqual({
      nr: 'M23', art: 'warnung', text: 'HSK-RA-Kessel gibt es nicht mehr – entfernt.',
    });
    expect(meldungNachAdresse('ok', ['ra30', 'ra40'])).toEqual({
      nr: 'M23', art: 'warnung', text: 'HSK-RA-Kessel gibt es nicht mehr – 2 entfernt.',
    });
  });

  it('test_a28_m23_ohne: ohne entfallene Geräte keine Meldung; ungültig bleibt M14', () => {
    expect(meldungNachAdresse('ok')).toBeNull();
    expect(meldungNachAdresse('ok', [])).toBeNull();
    expect(meldungNachAdresse('ungueltig').nr).toBe('M14');
  });
});
