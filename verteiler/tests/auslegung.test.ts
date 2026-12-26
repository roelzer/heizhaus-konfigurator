/** Auslegung nach Briefing 26.12.2026: Mischventil, Druckverlust mit Pumpe, hydraulische Weiche, 1,0 m/s im Sammler */
import { describe, expect, it } from 'vitest';
import { aendereHydraulik, aendereZubehoer } from '../src/kern/aenderungen';
import { berechneAufbau } from '../src/kern/aufbau';
import { berechneKreis, kPaInMeter, kvWert, kvsVorschlag, ventilautoritaet, ventilverlust_kPa } from '../src/kern/auslegung';
import { sammlerDn, volumenstrom_m3h } from '../src/kern/hydraulik';
import type { Verteiler } from '../src/kern/modell';
import { pruefe } from '../src/kern/pruefung';
import { liesVerteiler } from '../src/kern/speicher';
import { berechneStueckliste } from '../src/kern/stueckliste';
import { abgang, basis } from '../src/kern/vorlagen';
import { berechneWeiche } from '../src/kern/weiche';
import { standardPumpe } from '../src/kern/aenderungen';

function kreis(extra: { netz?: number; mischer?: boolean; zaehler?: boolean; hoehe?: number } = {}): Verteiler {
  const v = basis('Test');
  const a = abgang('a1', 'Heizkreis', 'verbraucher', 280);
  a.pumpe = { ...standardPumpe(a), ruecklaufanhebung: false, mischer: extra.mischer ? '3-wege' : 'keiner', foerderhoehe_m: extra.hoehe ?? 8 };
  a.armaturen = { ...a.armaturen, waermemengenzaehler: !!extra.zaehler };
  if (extra.netz !== undefined) a.hydraulik = { netz_kPa: extra.netz };
  v.abgaenge = [a];
  return v;
}
const rechne = (v: Verteiler) => berechneKreis(v, berechneAufbau(v), 0)!;
const texte = (v: Verteiler) => pruefe(v, berechneAufbau(v)).map((h) => `${h.stufe}: ${h.text}`).join('\n');

describe('Mischventil', () => {
  it('kv = V̇/√Δp in bar, hin und zurück: 12 m³/h bei 0,09 bar → kv 40', () => {
    expect(kvWert(12, 9)).toBeCloseTo(40, 6);
    expect(ventilverlust_kPa(12, 40)).toBeCloseTo(9, 6);
  });
  it('Autorität: 3 kPa Ventil zu 7 kPa Strecke = 0,3', () => expect(ventilautoritaet(3, 7)).toBeCloseTo(0.3, 9));
  it('Vorschlag hält Mindestdruckverlust und Autorität zugleich ein', () => {
    for (const q of [0.5, 2, 6, 12, 40]) for (const strecke of [0, 5, 20]) {
      const kvs = kvsVorschlag(q, strecke)!;
      const dp = ventilverlust_kPa(q, kvs);
      expect(dp).toBeGreaterThanOrEqual(3);
      expect(ventilautoritaet(dp, strecke)).toBeGreaterThanOrEqual(0.3);
    }
  });
  it('genau auf der Grenze (3 kPa bei kvs 10) gilt als passend', () => expect(kvsVorschlag(10 * Math.sqrt(0.03), 0)).toBe(10));
  it('außerhalb der Reihe: kein Vorschlag statt eines falschen', () => {
    expect(kvsVorschlag(0, 5)).toBeNull();
    expect(kvsVorschlag(0.05, 0)).toBeNull();
    expect(kvsVorschlag(900, 0)).toBeNull();
  });
  it('zu großes Ventil → Warnung mit Vorschlag', () => {
    const v = aendereHydraulik(kreis({ mischer: true, netz: 20 }), 'a1', { kvs: 250, strecke_kPa: 10 });
    expect(texte(v)).toMatch(/warnung: .*Ventilautorität 0,02 mit kvs 250 .*Vorschlag: kvs/);
    expect(texte(aendereHydraulik(v, 'a1', { kvs: null }))).not.toMatch(/Ventilautorität/);
  });
});

describe('Druckverlust und Pumpe', () => {
  it('10 kPa sind rund 1,04 m Wassersäule', () => expect(kPaInMeter(10)).toBeCloseTo(1.042, 3));
  it('Summe = alle Teile', () => {
    const k = rechne(aendereHydraulik(kreis({ netz: 40, mischer: true, zaehler: true }), 'a1', { zaehler_kPa: 12.5 }));
    expect(k.fehlt).toEqual([]);
    expect(k.summe_kPa).toBeCloseTo(k.rohr_kPa + k.einzel_kPa + k.ventil!.verlust_kPa + 12.5 + 40, 9);
    expect(k.rohr_kPa).toBeGreaterThan(0.05);
    expect(k.rohr_kPa).toBeLessThan(1);
  });
  it('fehlende Angaben zählen nicht als 0, sondern werden genannt', () => {
    expect(rechne(kreis({ zaehler: true })).fehlt).toHaveLength(2);
    expect(texte(kreis({ zaehler: true }))).toMatch(/hinweis: .*noch nicht geprüft.*außerhalb des Verteilers, Druckverlust des Wärmemengenzählers/);
    expect(rechne(kreis({ netz: 0 })).fehlt).toEqual([]);
  });
  it('Pumpe zu schwach → Warnung, stark genug → keine', () => {
    expect(texte(kreis({ netz: 100, hoehe: 8 }))).toMatch(/warnung: .*fördert 8,0 m, nötig sind rund 1\d,\d m/);
    expect(texte(kreis({ netz: 100, hoehe: 14 }))).not.toMatch(/Pumpe/);
  });
  it('Reserve und Abgang ohne Leistung: keine Rechnung', () => {
    const v = kreis(); v.abgaenge[0].leistung_kW = 0;
    expect(berechneKreis(v, berechneAufbau(v), 0)).toBeNull();
  });
});

describe('Hydraulische Weiche', () => {
  const mit = (kw: number, dn?: number) => { const v = kreis(); v.abgaenge = [abgang('k', 'Kessel', 'erzeuger', kw), abgang('h', 'Netz', 'verbraucher', kw)]; return aendereZubehoer(v, { hydraulischeWeiche: true, weicheDn: dn }); };
  it('SBZ-Beispiel: 1,5 m³/h bei 0,2 m/s → 52 mm', () => expect(berechneWeiche(mit(1.5 * 1.163 * 20)).durchmesser_noetig_mm).toBeCloseTo(51.5, 1));
  it('500 kW bei 20 K → DN 200, gezeichnet und in der Stückliste', () => {
    const v = mit(500);
    expect(berechneWeiche(v).vorschlag?.dn).toBe(200);
    expect(berechneAufbau(v).koerper.find((k) => k.rolle === 'weiche')).toMatchObject({ durchmesser_mm: 219.1 });
    expect(berechneStueckliste(v).positionen.find((p) => p.schluessel === 'weiche')?.merkmal).toMatch(/^DN 200, Anschluss/);
    expect(texte(v)).not.toMatch(/Weiche/);
  });
  it('zu klein gewählt → Warnung mit Vorschlag', () => expect(texte(mit(500, 100))).toMatch(/warnung: Hydraulische Weiche DN 100.*Vorschlag: DN 200/));
  it('größer als die Reihe → sagt es', () => { expect(berechneWeiche(mit(10000)).vorschlag).toBeNull(); expect(texte(mit(10000))).toMatch(/größer als die Rohrreihe/); });
  it('Verbraucher ziehen mehr als die Erzeuger liefern → Hinweis', () => {
    const v = mit(300); v.abgaenge[1].leistung_kW = 400;
    expect(berechneWeiche(v).volumenstrom_m3h).toBeCloseTo(volumenstrom_m3h(400, 20), 9);
    expect(texte(v)).toMatch(/hinweis: Hydraulische Weiche: Die Verbraucher ziehen/);
  });
});

describe('Speichern und Grenzwert', () => {
  it('Angaben überleben Speichern, Ungültiges fällt weg, alte Projekte bleiben ohne', () => {
    const v = aendereZubehoer(aendereHydraulik(kreis({ mischer: true }), 'a1', { netz_kPa: 1250.5, kvs: 40 }), { weicheDn: 250 });
    const neu = liesVerteiler(JSON.parse(JSON.stringify(v)));
    expect(neu.abgaenge[0].hydraulik).toEqual({ netz_kPa: 1250.5, kvs: 40 });
    expect(neu.zubehoer.weicheDn).toBe(250);
    const roh = JSON.parse(JSON.stringify(v)); roh.abgaenge[0].hydraulik = { netz_kPa: '5', kvs: null }; roh.zubehoer.weicheDn = 77;
    expect(liesVerteiler(roh).abgaenge[0]).not.toHaveProperty('hydraulik');
    expect(liesVerteiler(roh).zubehoer).not.toHaveProperty('weicheDn');
  });
  it('negative Werte aus einer Datei gelten nicht als bekannte 0', () => {
    const roh = JSON.parse(JSON.stringify(kreis())); roh.abgaenge[0].hydraulik = { netz_kPa: -50, kvs: -1 };
    expect(liesVerteiler(roh).abgaenge[0]).not.toHaveProperty('hydraulik');
  });
  it('kvs 0,63 steht ungerundet in der Warnung', () => {
    const v = kreis({ mischer: true }); v.abgaenge[0].leistung_kW = 4; v.abgaenge[0].hydraulik = { kvs: 0.63, strecke_kPa: 100 };
    expect(texte(v)).toMatch(/mit kvs 0,63 /);
  });
  it('Puffer kann die Spitze decken: kein Hinweis auf sinkenden Vorlauf', () => {
    const v = aendereZubehoer(kreis(), { hydraulischeWeiche: true });
    v.abgaenge = [abgang('k', 'Kessel', 'erzeuger', 100), abgang('p', 'Puffer', 'puffer', 400), abgang('n', 'Netz', 'verbraucher', 300)];
    expect(texte(v)).not.toMatch(/Verbraucher ziehen/);
  });
  it('Angabe zurücknehmen macht sie wieder unbekannt', () => expect(aendereHydraulik(kreis({ netz: 5 }), 'a1', { netz_kPa: null }).abgaenge[0]).not.toHaveProperty('hydraulik'));
  it('Sammler mit 1,0 m/s: 280 kW bei 20 K → DN 65 (Tabelle im Briefing: bis 310 kW)', () => expect(sammlerDn(kreis())).toBe(65));
});
