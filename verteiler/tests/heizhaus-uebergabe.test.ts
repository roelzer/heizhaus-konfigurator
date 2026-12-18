/** Heizhaus aus dem Heizhaus-Konfigurator übernehmen: abwehrend lesen, einmal abholen, Verteiler auf den Platz stellen. */
import { describe, expect, it } from 'vitest';
import {
  liesUebergabe, liesUebergabeText, nimmUebergabe, rueckweg, uebergabeDateiname, UEBERGABE_SCHLUESSEL, UEBERGABE_MAX_ZEICHEN,
} from '../src/kern/heizhausUebergabe';
import { stelleVerteilerAnPlatz, verteilerHuelle, AUFSTELLUNG } from '../src/kern/heizhausPlatz';
import { berechneAufbau } from '../src/kern/aufbau';
import { VORLAGEN } from '../src/kern/vorlagen';
import { artVon, ladePlan } from '../src/plan/laden';

/** 2 × 1 Container, geschlossen (wie der Heizhaus-Konfigurator ihn liefert) */
function beispiel(platz: unknown = { mitte_mm: [2000, 2600], drehung_grad: 180, laenge_mm: 2000 }) {
  return {
    art: 'heizhaus-konfigurator', version: 1, name: 'Heizhaus 2 × 1', adresse: 'v=2&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=1&l=1&g=vt2000.20.-26.0.0',
    heizhaus: {
      version: 1, quelle: 'Heizhaus 2 × 1 aus dem Heizhaus-Konfigurator', lesewinkel_grad: 0, mm_je_pt: 1, hoehe_mm: 2441,
      waende: [
        { a: [-6058, 2954], b: [0, 2954], dicke_mm: 150 }, { a: [0, 2954], b: [6058, 2954], dicke_mm: 150 },
        { a: [5983, 3029], b: [5983, -3029], dicke_mm: 150 },
        { a: [-6058, -2954], b: [0, -2954], dicke_mm: 150 }, { a: [0, -2954], b: [6058, -2954], dicke_mm: 150 },
        { a: [-5983, 3029], b: [-5983, -3029], dicke_mm: 150 },
      ],
      oeffnungen: [{ mitte: [-3000, -2954], richtung: [1, 0], breite_mm: 3500, hoehe_mm: 2200, dicke_mm: 150, art: 'tor' }],
      raeume: [{ name: 'Heizraum', min: [-5908, -2879], max: [5908, 2879] }],
      objekte: [{ art: 'kessel', name: 'Kessel', mitte: [-3000, 0], breite_mm: 2000, tiefe_mm: 1200, hoehe_mm: 1800 }],
      verteilerRaum: 0, hinweise: ['Aus dem Heizhaus-Konfigurator übernommen.'],
    },
    verteilerPlatz: platz,
  };
}

describe('Übergabe lesen', () => {
  it('nimmt ein gültiges Heizhaus mit Platz und Rückweg-Adresse an', () => {
    const u = liesUebergabe(beispiel())!;
    expect(u).not.toBeNull();
    expect(u.name).toBe('Heizhaus 2 × 1');
    expect(u.heizhaus.waende).toHaveLength(6);
    expect(u.heizhaus.raeume[0].name).toBe('Heizraum');
    expect(u.verteilerPlatz).toEqual({ mitte_mm: [2000, 2600], drehung_grad: 180, laenge_mm: 2000 });
  });

  it('lehnt fremde Art, andere Version, Heizhaus ohne Wände oder Raum und kaputten Text ab', () => {
    expect(liesUebergabe({ ...beispiel(), art: 'anderes' })).toBeNull();
    expect(liesUebergabe({ ...beispiel(), version: 2 })).toBeNull();
    expect(liesUebergabe({ ...beispiel(), heizhaus: { ...beispiel().heizhaus, waende: [] } })).toBeNull();
    expect(liesUebergabe({ ...beispiel(), heizhaus: { ...beispiel().heizhaus, raeume: [] } })).toBeNull();
    expect(liesUebergabe(null)).toBeNull();
    expect(liesUebergabe([])).toBeNull();
    expect(liesUebergabeText('{kaputt')).toBeNull();
    expect(liesUebergabeText(' '.repeat(UEBERGABE_MAX_ZEICHEN + 1))).toBeNull();
  });

  it('unbrauchbarer Platz wird verworfen, das Heizhaus bleibt', () => {
    for (const p of [null, 'x', { mitte_mm: [1, 2] }, { mitte_mm: [1, 'a'], drehung_grad: 0, laenge_mm: 1 }, { mitte_mm: [1, 2], drehung_grad: 0, laenge_mm: 0 }, { mitte_mm: [Infinity, 2], drehung_grad: 0, laenge_mm: 5 }]) {
      const u = liesUebergabe(beispiel(p));
      expect(u).not.toBeNull();
      expect(u!.verteilerPlatz).toBeNull();
    }
  });

  it('Rückweg-Adresse: nur Zeichen der Adresszeile, sonst kein Link; Link nur, wenn der Verteiler unter /verteiler/ läuft', () => {
    const ok = liesUebergabe(beispiel())!;
    expect(rueckweg(ok, '/verteiler/')).toBe(`../#${ok.adresse}`);
    expect(rueckweg(ok, '/verteiler/index.html')).toBe(`../#${ok.adresse}`);
    expect(rueckweg(ok, '/')).toBeNull();
    for (const boese of ['javascript:alert(1)', '"><img src=x onerror=alert(1)>', 'v=1#x', 'a b', '//fremd.example', '']) {
      const u = liesUebergabe({ ...beispiel(), adresse: boese })!;
      expect(u.adresse).toBe('');
      expect(rueckweg(u, '/verteiler/')).toBeNull();
    }
  });

  it('Name wird gekürzt; Dateiname ohne Sonderzeichen mit Endung .heizhaus.json', () => {
    expect(uebergabeDateiname(liesUebergabe(beispiel())!)).toBe('heizhaus-2-1.heizhaus.json');
    const u = liesUebergabe({ ...beispiel(), name: '../../<x>'.repeat(40) })!;
    expect(u.name.length).toBeLessThanOrEqual(120);
    expect(uebergabeDateiname(u)).toMatch(/^[\w-]+\.heizhaus\.json$/);
    expect(artVon(uebergabeDateiname(u))).toBe('heizhaus');
  });
});

describe('Übergabe einmal abholen', () => {
  function speicher(start: Record<string, string>) {
    const daten = new Map(Object.entries(start));
    return { daten, getItem: (k: string) => daten.get(k) ?? null, removeItem: (k: string) => { daten.delete(k); } };
  }
  it('liest und löscht den Eintrag; beim zweiten Mal kommt nichts', () => {
    const s = speicher({ [UEBERGABE_SCHLUESSEL]: JSON.stringify(beispiel()) });
    expect(nimmUebergabe(s)?.uebergabe.name).toBe('Heizhaus 2 × 1');
    expect(s.daten.has(UEBERGABE_SCHLUESSEL)).toBe(false);
    expect(nimmUebergabe(s)).toBeNull();
  });
  it('löscht auch einen unbrauchbaren Eintrag und meldet nichts; gesperrter Speicher wirft nicht', () => {
    const s = speicher({ [UEBERGABE_SCHLUESSEL]: '{"art":"x"}' });
    expect(nimmUebergabe(s)).toBeNull();
    expect(s.daten.size).toBe(0);
    expect(nimmUebergabe({ getItem: () => { throw new Error('gesperrt'); }, removeItem: () => undefined })).toBeNull();
  });
});

describe('Heizhaus-Datei als Kundenplan', () => {
  it('lädt ohne Planbild und liefert die Übergabe mit; fremdes JSON wird abgelehnt', async () => {
    const text = JSON.stringify(beispiel());
    const p = await ladePlan('heizhaus-2x1.heizhaus.json', new TextEncoder().encode(text).buffer as ArrayBuffer);
    expect(p.art).toBe('heizhaus');
    expect(p.objekt.children).toHaveLength(0);
    expect(p.uebergabe?.name).toBe('Heizhaus 2 × 1');
    await expect(ladePlan('x.json', new TextEncoder().encode('{"a":1}').buffer as ArrayBuffer)).rejects.toThrow(/keine Heizhaus-Datei/);
  });
});

describe('Verteiler auf den Platz aus dem Heizhaus-Konfigurator', () => {
  const aufbau = berechneAufbau(VORLAGEN[0].erzeuge());
  const h = verteilerHuelle(aufbau);
  const hh = liesUebergabe(beispiel())!.heizhaus;
  /** lokaler Punkt des Verteilers → Grundriss (mm) bei Aufstellung a */
  const welt = (a: { x_m: number; z_m: number; drehung_grad: number }, x: number, z: number) => {
    const t = (a.drehung_grad * Math.PI) / 180;
    const X = a.x_m * 1000 + x * Math.cos(t) + z * Math.sin(t);
    const Z = a.z_m * 1000 - x * Math.sin(t) + z * Math.cos(t);
    return [X, -Z];
  };

  it('an der hinteren Wand (oben im Grundriss): Wandseite mit Wandabstand an der Wand, längs auf der Platz-Mitte', () => {
    const a = stelleVerteilerAnPlatz(hh, aufbau, { mitte_mm: [2000, 2600], drehung_grad: 180, laenge_mm: 2000 });
    expect(a.drehung_grad).toBe(180);
    const rueckenMitte = welt(a, (h.x0 + h.x1) / 2, h.z1);
    expect(rueckenMitte[0]).toBeCloseTo(2000, -1);
    expect(rueckenMitte[1]).toBeCloseTo(2879 - AUFSTELLUNG.wandabstand_mm, -1);
    // ganzer Verteiler steht im Raum
    for (const [x, z] of [[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1]]) {
      const [X, Y] = welt(a, x, z);
      expect(Math.abs(X)).toBeLessThanOrEqual(5908 + 1);
      expect(Math.abs(Y)).toBeLessThanOrEqual(2879 + 1);
    }
    expect(a.text).toMatch(/Wand oben/);
    // hintere Wand ist frei (Tor und Kessel liegen woanders): ganze Raumlänge
    expect(a.wandlaenge_mm).toBe(2 * 5908);
  });

  it('an der vorderen Wand mit Tor: freie Wandlänge ist das freie Stück neben dem Tor', () => {
    const a = stelleVerteilerAnPlatz(hh, aufbau, { mitte_mm: [2500, -2600], drehung_grad: 0, laenge_mm: 2000 });
    expect(a.text).toMatch(/Wand unten/);
    const torRand = -3000 + 3500 / 2 + AUFSTELLUNG.seitenluft_mm;
    expect(a.wandlaenge_mm).toBe(Math.round(5908 - torRand));
    expect(welt(a, (h.x0 + h.x1) / 2, h.z1)[1]).toBeCloseTo(-2879 + AUFSTELLUNG.wandabstand_mm, -1);
  });

  it('quer an der rechten Wand (90°)', () => {
    const a = stelleVerteilerAnPlatz(hh, aufbau, { mitte_mm: [5500, 0], drehung_grad: 90, laenge_mm: 2000 });
    expect(a.text).toMatch(/Wand rechts/);
    const r = welt(a, (h.x0 + h.x1) / 2, h.z1);
    expect(r[0]).toBeCloseTo(5908 - AUFSTELLUNG.wandabstand_mm, -1);
    expect(r[1]).toBeCloseTo(0, -1);
  });
});

describe('Platzhalter frei im Raum', () => {
  it('weit weg von jeder Wand: Verteiler bleibt mittig auf dem Platz, kein Ranrücken an die Wand', () => {
    const aufbau = berechneAufbau(VORLAGEN[0].erzeuge());
    const h = verteilerHuelle(aufbau);
    const hh = liesUebergabe(beispiel())!.heizhaus;
    const a = stelleVerteilerAnPlatz(hh, aufbau, { mitte_mm: [0, 0], drehung_grad: 0, laenge_mm: 2000 });
    expect(a.text).not.toMatch(/Wand/);
    const t = 0;
    const mx = a.x_m * 1000 + ((h.x0 + h.x1) / 2) * Math.cos(t) + ((h.z0 + h.z1) / 2) * Math.sin(t);
    const mz = a.z_m * 1000 + ((h.z0 + h.z1) / 2) * Math.cos(t);
    expect(mx).toBeCloseTo(0, -1);
    expect(mz).toBeCloseTo(0, -1);
  });
});
