import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  schalteWand,
  setzeAlleWaende,
  setzeDach,
  setzeLagen,
  aendereRaster,
  wandLagen,
  geraeteListe,
  fuegeGeraetEin,
  fuegeGeraetHinzu,
  verschiebeGeraet,
  dreheGeraet,
  spiegleGeraet,
  entferneGeraet,
} from '../../src/logik/konfiguration.js';

const dm = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung });

function mitGeraeten(konfig, geraete) {
  let k = konfig;
  for (const [modell, x, z, d] of geraete) {
    const r = fuegeGeraetEin(k, dm(modell, x, z, d), geraeteListe(k).length);
    if (!r.ok) throw new Error(`Aufbau fehlgeschlagen: ${modell} ${r.grund}`);
    k = r.konfig;
  }
  return k;
}

describe('Geräte in der Konfiguration (konfiguration.js)', () => {
  it('test_a17_einfuegen: Reihenfolge, Index, eingefrorene Ergebnisse, Standardwerte', () => {
    const start = startKonfiguration();
    expect(geraeteListe(start)).toEqual([]);
    const a = fuegeGeraetEin(start, dm('at40', 0, 0), 0);
    const b = fuegeGeraetEin(a.konfig, dm('at40', 20, 0), 1);
    const mitte = fuegeGeraetEin(b.konfig, dm('at40', -20, 0), 1);
    expect(geraeteListe(mitte.konfig).map((g) => g.x_dm)).toEqual([0, -20, 20]);
    expect(geraeteListe(mitte.konfig)[0]).toEqual({ modell: 'at40', x_dm: 0, z_dm: 0, drehung: 0, gespiegelt: false });
    expect(Object.isFrozen(mitte.konfig)).toBe(true);
    expect(Object.isFrozen(geraeteListe(mitte.konfig))).toBe(true);
    expect(Object.isFrozen(geraeteListe(mitte.konfig)[0])).toBe(true);
    expect(geraeteListe(start)).toEqual([]);
  });

  it('test_a17_ungueltige_eingaben: Fehler statt stiller Ersatzwerte', () => {
    const k = startKonfiguration();
    expect(() => fuegeGeraetEin(k, dm('xx', 0, 0), 0)).toThrow(/Unbekanntes Gerät/);
    expect(() => fuegeGeraetEin(k, dm('constructor', 0, 0), 0)).toThrow(Error);
    expect(() => fuegeGeraetEin(k, dm('at40', 1.5, 0), 0)).toThrow(RangeError);
    expect(() => fuegeGeraetEin(k, dm('at40', 0, '3'), 0)).toThrow(RangeError);
    expect(() => fuegeGeraetEin(k, dm('at40', 0, 0, 45), 0)).toThrow(RangeError);
    expect(() => fuegeGeraetEin(k, dm('at40', 0, 0), 1)).toThrow(RangeError);
    expect(() => fuegeGeraetEin(k, dm('at40', 0, 0), -1)).toThrow(RangeError);
    expect(() => fuegeGeraetEin(k, null, 0)).toThrow(Error);
    expect(() => fuegeGeraetHinzu(k, 'xx')).toThrow(/Unbekanntes Gerät/);
    const mit = mitGeraeten(k, [['at40', 0, 0]]);
    expect(() => verschiebeGeraet(mit, 1, 0, 0)).toThrow(RangeError);
    expect(() => verschiebeGeraet(mit, 0, 0.5, 0)).toThrow(RangeError);
    expect(() => dreheGeraet(mit, 7)).toThrow(RangeError);
    expect(() => entferneGeraet(mit, -1)).toThrow(RangeError);
    expect(() => spiegleGeraet(mit, 2)).toThrow(RangeError);
  });

  it('test_a17_verschieben: gültig, gleiche Stelle, abgewiesen', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', 0, 0], ['at40', 20, 0]]);
    const ok = verschiebeGeraet(k, 0, -10, 5);
    expect(ok.ok).toBe(true);
    expect(geraeteListe(ok.konfig)[0]).toMatchObject({ x_dm: -10, z_dm: 5 });
    expect(verschiebeGeraet(k, 0, 0, 0)).toEqual({ ok: true, konfig: k });
    const gegen = verschiebeGeraet(k, 0, 18, 0);
    expect(gegen).toMatchObject({ ok: false, grund: 'geraet', mit: 1 });
    expect(gegen.konfig).toBe(k);
    expect(verschiebeGeraet(k, 0, 90, 0)).toMatchObject({ ok: false, grund: 'aussen' });
  });

  it('test_a17_drehen: im Uhrzeigersinn, 0 → 270 → 180 → 90 → 0', () => {
    let k = mitGeraeten(erzeugeKonfiguration(2, 1), [['ak30', 0, 0]]);
    const folge = [];
    for (let i = 0; i < 4; i += 1) {
      const r = dreheGeraet(k, 0);
      expect(r.ok).toBe(true);
      k = r.konfig;
      folge.push(geraeteListe(k)[0].drehung);
    }
    expect(folge).toEqual([270, 180, 90, 0]);
  });

  it('test_a17_entfernen: nur das gewählte Gerät, Index außerhalb ist ein Fehler', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', 0, 0], ['at40', 20, 0], ['at40', -20, 0]]);
    const ohne = entferneGeraet(k, 1);
    expect(geraeteListe(ohne).map((g) => g.x_dm)).toEqual([0, -20]);
    expect(entferneGeraet(entferneGeraet(ohne, 0), 0)).toEqual(erzeugeKonfiguration(2, 1));
    expect(() => entferneGeraet(k, 3)).toThrow(RangeError);
  });

  it('test_geraete_wand_unabhaengig: Wände, Dach und Lagen berühren die Geräte nicht', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', 0, 0]]);
    const g = geraeteListe(k);
    const voll = setzeDach(setzeAlleWaende(k), true);
    expect(geraeteListe(voll)).toBe(g);
    expect(geraeteListe(schalteWand(voll, 'hinten-0'))).toBe(g);
    expect(geraeteListe(setzeLagen(voll, 2))).toBe(g);
    expect(wandLagen(setzeLagen(k, 2))).toBe(2);
    const zurueck = setzeLagen(setzeLagen(k, 2), 1);
    expect(zurueck).toEqual(k);
    expect(geraeteListe(aendereRaster(k, 2, 1))).toBe(g);
  });

  it('test_m18_verkleinern: Geräte, die nicht mehr passen, entfallen, die anderen bleiben unverändert', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', 50, 0], ['at40', 20, 0]]);
    expect(geraeteListe(aendereRaster(k, 1, 1))).toEqual([geraeteListe(k)[1]]);
    expect(geraeteListe(aendereRaster(mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', 50, 0]]), 1, 1))).toEqual([]);
    const gross = aendereRaster(k, 4, 4);
    expect(geraeteListe(gross)).toEqual(geraeteListe(k));
    expect(aendereRaster(k, 2, 1)).toBe(k);
    // Lagen bleiben beim Verkleinern.
    expect(wandLagen(aendereRaster(setzeLagen(k, 2), 1, 1))).toBe(2);
  });

  it('test_a17_hinzu: neues Gerät kommt ans Ende, bestehende bleiben', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['at40', -57, 26]]);
    const r = fuegeGeraetHinzu(k, 'at40');
    expect(r.ok).toBe(true);
    expect(geraeteListe(r.konfig)).toHaveLength(2);
    expect(geraeteListe(r.konfig)[0]).toBe(geraeteListe(k)[0]);
    expect(geraeteListe(r.konfig)[1].x_dm).not.toBe(-57);
  });

  it('test_spiegeln_adresse_basis: gespiegelt ist Teil des Geräts und wird gemerkt', () => {
    const k = mitGeraeten(erzeugeKonfiguration(2, 1), [['ak30', -40, 15]]);
    const r = spiegleGeraet(k, 0);
    expect(r.ok).toBe(true);
    expect(geraeteListe(r.konfig)[0]).toEqual({ modell: 'ak30', x_dm: -40, z_dm: 15, drehung: 0, gespiegelt: true });
    const ein = fuegeGeraetEin(startKonfiguration(), { ...dm('ak30', 0, 0), gespiegelt: true }, 0);
    expect(geraeteListe(ein.konfig)[0].gespiegelt).toBe(true);
    expect(() => fuegeGeraetEin(startKonfiguration(), { ...dm('ak30', 0, 0), gespiegelt: 1 }, 0)).toThrow(TypeError);
  });
});
