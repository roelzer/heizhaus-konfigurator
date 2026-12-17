/**
 * 3D-Darstellung wie in den ENERPIPE-Werkstattplänen: Pumpengruppe am Boden, Rohrbögen, Notweiche als Bypass,
 * Absperrung oben am Anschluss. Neue Testdatei (bestehende Tests bleiben unverändert).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { berechneAufbau, bodenGruppeIndex, huelle, leitung, type Koerper } from '../src/kern/aufbau';
import { erkenneAusTexten, verteilerAusErkennung } from '../src/kern/erkennung';
import { berechneStueckliste } from '../src/kern/stueckliste';
import { liesVerteiler } from '../src/kern/speicher';
import { VORLAGEN } from '../src/kern/vorlagen';
import { detailForm } from '../src/ansicht3d/details';
import type { Verteiler } from '../src/kern/modell';

const PLAN = 'Wärmenetz DN80\nPuffer DN100\n2x Kessel 400 kW DN80\nReserve DN80\nEntgasung\nNotweiche (normal zu)\nKFE-Hahn';

function ausPlan(text = PLAN): Verteiler {
  return verteilerAusErkennung(erkenneAusTexten([{ datei: 'plan.pdf', text }])).verteiler;
}

function bodenVorlage(index: 'erster' | 'letzter' | 'mitte'): Verteiler {
  const v = VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge();
  const i = index === 'erster' ? 0 : index === 'letzter' ? v.abgaenge.length - 1 : 1;
  const a = v.abgaenge[i];
  a.seite = 'oben';
  a.pumpe = { bauart: 'inline', hersteller: 'Test', modell: 'P', baulaenge_mm: 400, anschluss_dn: 80, foerderhoehe_m: 12, leistung_W: 1500, doppelpumpe: true, mischer: 'keiner', ruecklaufanhebung: false, aufstellung: 'boden' };
  return v;
}

const mitForm = (k: Koerper[], f: string) => k.filter((x) => x.form === f);

describe('Rohrleitung mit Bögen', () => {
  it('setzt an jeder inneren Ecke einen Bogen und kürzt die Rohre um den Radius', () => {
    const t = leitung('a', 'vorlauf', [[0, 0, 0], [0, 1000, 0], [-1000, 1000, 0], [-1000, 300, 0]], 88.9);
    expect(mitForm(t, 'bogen')).toHaveLength(2);
    const rohre = t.filter((k) => k.art === 'zylinder');
    expect(rohre).toHaveLength(3);
    const r = 1.5 * 88.9;
    const summe = rohre.reduce((s, k) => s + (k.art === 'zylinder' ? k.laenge_mm : 0), 0);
    expect(summe).toBeCloseTo(1000 + 1000 + 700 - 4 * r, 3);
  });

  it('kurze Schenkel bekommen einen kleineren Bogen, gerade Durchgänge keinen', () => {
    const t = leitung('a', 'vorlauf', [[0, 0, 0], [0, 100, 0], [500, 100, 0]], 88.9);
    const b = mitForm(t, 'bogen')[0];
    expect(b.art === 'quader' && b.bogen!.radius_mm).toBeCloseTo(50, 3);
    expect(mitForm(leitung('a', 'vorlauf', [[0, 0, 0], [0, 500, 0], [0, 900, 0]], 50), 'bogen')).toHaveLength(0);
  });
});

describe('Pumpengruppe am Boden', () => {
  it('am ersten Abgang: zwei stehende Pumpen auf Grundrahmen links neben dem Sammler, Rahmen steht auf dem Boden', () => {
    const v = bodenVorlage('erster');
    const a = berechneAufbau(v);
    const pumpen = mitForm(a.koerper, 'pumpe-stehend');
    const rahmen = mitForm(a.koerper, 'grundrahmen');
    expect(pumpen).toHaveLength(2);
    expect(rahmen).toHaveLength(2);
    for (const p of [...pumpen, ...rahmen]) expect(p.mitte[0] + huelle(p)[0] / 2).toBeLessThan(0);
    for (const r of rahmen) expect(r.mitte[1] - huelle(r)[1] / 2).toBeCloseTo(0, 6);
    // keine Pumpe mehr im Stutzen, aber Bögen in der Leitung
    expect(a.koerper.some((k) => k.bauteil === v.abgaenge[0].id && k.form === 'pumpengehaeuse')).toBe(false);
    expect(mitForm(a.koerper, 'bogen').length).toBeGreaterThanOrEqual(5);
    expect(a.min[0]).toBeLessThan(-1500);
  });

  it('am letzten Abgang rechts neben dem Sammlerende; in der Mitte bleibt die Pumpe im Stutzen', () => {
    const rechts = berechneAufbau(bodenVorlage('letzter'));
    for (const p of mitForm(rechts.koerper, 'pumpe-stehend')) expect(p.mitte[0]).toBeGreaterThan(rechts.sammlerLaenge_mm);
    const mitte = bodenVorlage('mitte');
    expect(bodenGruppeIndex(mitte)).toBe(-1);
    const a = berechneAufbau(mitte);
    expect(mitForm(a.koerper, 'pumpe-stehend')).toHaveLength(0);
    expect(a.koerper.some((k) => k.bauteil === mitte.abgaenge[1].id && k.form === 'pumpengehaeuse')).toBe(true);
  });

  it('einzelne Pumpe: ein Strang; Stückliste nennt Grundrahmen und Klappen im Pumpenstrang', () => {
    const v = bodenVorlage('erster');
    v.abgaenge[0].pumpe!.doppelpumpe = false;
    const a = berechneAufbau(v);
    expect(mitForm(a.koerper, 'pumpe-stehend')).toHaveLength(1);
    const st = JSON.stringify(berechneStueckliste(v, a));
    expect(st).toMatch(/Grundrahmen für stehende Pumpe/);
    expect(st).toMatch(/Absperrklappe im Pumpenstrang/);
  });

  it('hydraulische Weiche weicht auf die andere Seite aus; Gefäß an der Wandkonsole ebenso', () => {
    const v = bodenVorlage('erster');
    v.zubehoer.hydraulischeWeiche = true;
    const a = berechneAufbau(v);
    const weiche = a.koerper.find((k) => k.bauteil === 'weiche' && k.rolle === 'weiche')!;
    expect(weiche.mitte[0]).toBeGreaterThan(a.sammlerLaenge_mm);

    const w = bodenVorlage('letzter');
    w.zubehoer.druckhaltung = true;
    w.sammler.befestigung = 'wandkonsole';
    const b = berechneAufbau(w);
    expect(mitForm(b.koerper, 'mag')[0].mitte[0]).toBeLessThan(0);
  });

  it('Aufstellung wird gespeichert und geladen, alte Stände ohne Feld bleiben im Stutzen', () => {
    const v = bodenVorlage('erster');
    const wieder = liesVerteiler(JSON.parse(JSON.stringify(v)));
    expect(wieder.abgaenge[0].pumpe!.aufstellung).toBe('boden');
    const alt = JSON.parse(JSON.stringify(v));
    delete alt.abgaenge[0].pumpe.aufstellung;
    expect(liesVerteiler(alt).abgaenge[0].pumpe!.aufstellung).toBeUndefined();
    expect(bodenGruppeIndex(liesVerteiler(alt))).toBe(-1);
  });

  it('jede neue Detailform bleibt in ihrer Hülle', () => {
    const v = bodenVorlage('erster');
    v.zubehoer.entluefter = true;
    v.zubehoer.hydraulischeWeiche = true;
    v.zubehoer.weicheBauart = 'notweiche';
    v.abgaenge[0].armaturen = { ...v.abgaenge[0].armaturen, schmutzfaenger: true, manometer: true, thermometer: true };
    const a = berechneAufbau(v);
    const mat = new THREE.MeshStandardMaterial();
    const neu = a.koerper.filter((k) => ['bogen', 'pumpe-stehend', 'grundrahmen', 'abscheider', 'klappe', 'hebel', 'schmutzfaenger', 'flansch'].includes(k.form ?? ''));
    expect(mitForm(neu, 'abscheider')).toHaveLength(1);
    for (const k of neu) {
      const g = detailForm(k, () => mat)!;
      expect(g, k.form).not.toBeNull();
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g);
      const h = huelle(k).map((x) => x * 0.001);
      const m = k.mitte.map((x) => x * 0.001);
      const tol = Math.max(0.03, Math.max(...h) * 0.35);
      for (let i = 0; i < 3; i++) {
        expect(box.min.getComponent(i), `${k.form} min ${i}`).toBeGreaterThan(m[i] - h[i] / 2 - tol);
        expect(box.max.getComponent(i), `${k.form} max ${i}`).toBeLessThan(m[i] + h[i] / 2 + tol);
      }
    }
  });
});

describe('Aus dem Plan übernommen', () => {
  it('Netzabgang ganz links mit Trockenläufern wird Pumpengruppe am Boden, mit Hinweis', () => {
    const { verteiler: v, annahmen } = verteilerAusErkennung(erkenneAusTexten([{ datei: 'plan.pdf', text: PLAN }]));
    expect(v.abgaenge[0].name).toMatch(/Wärmenetz/);
    expect(v.abgaenge[0].pumpe).toMatchObject({ bauart: 'inline', doppelpumpe: true, aufstellung: 'boden' });
    expect(annahmen.join(' ')).toMatch(/Pumpengruppe am Boden.*links/);
    expect(mitForm(berechneAufbau(v).koerper, 'pumpe-stehend')).toHaveLength(2);
  });

  it('Netzabgang in der Mitte bleibt im Stutzen (Reihenfolge des Plans bleibt)', () => {
    const v = ausPlan('Puffer DN100\nWärmenetz DN80\nKessel 400 kW DN80');
    expect(v.abgaenge.map((a) => a.name)[1]).toMatch(/Wärmenetz/);
    expect(v.abgaenge[1].pumpe?.aufstellung).toBeUndefined();
  });

  it('Notweiche ist ein Bypass mit Klappe zwischen den Sammlern, kein Behälter', () => {
    const v = ausPlan();
    expect(v.zubehoer).toMatchObject({ hydraulischeWeiche: true, weicheBauart: 'notweiche' });
    const a = berechneAufbau(v);
    const teile = a.koerper.filter((k) => k.bauteil === 'weiche');
    expect(teile.some((k) => k.form === 'klappe' && k.art === 'zylinder' && k.achse === 'z')).toBe(true);
    expect(teile.some((k) => k.rolle === 'weiche' && k.art === 'zylinder' && k.achse === 'y')).toBe(false);
    const st = JSON.stringify(berechneStueckliste(v, a));
    expect(st).toMatch(/Notweiche \(Bypass/);
    expect(st).not.toMatch(/"Hydraulische Weiche"/);
    // „hydraulische Weiche“ bleibt der Behälter
    expect(ausPlan('Kessel 400 kW DN80\nHydraulische Weiche').zubehoer.weicheBauart).toBeUndefined();
    expect(liesVerteiler(JSON.parse(JSON.stringify(v))).zubehoer.weicheBauart).toBe('notweiche');
  });

  it('Absperrung oben am Anschluss: in 3D je Stutzen eine zweite Klappe, in der Stückliste eigene Position', () => {
    const v = VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge();
    const a = berechneAufbau(v);
    const mitKlappe = v.abgaenge.filter((ab) => ab.armaturen.absperrung === 'klappe');
    expect(mitForm(a.koerper, 'klappe').length).toBe(mitKlappe.length * 4);
    const st = berechneStueckliste(v, a);
    const menge = st.positionen.filter((x) => x.bezeichnung === 'Absperrklappe am Anschluss').reduce((s, x) => s + x.menge, 0);
    expect(menge).toBe(mitKlappe.length * 2);
  });
});
