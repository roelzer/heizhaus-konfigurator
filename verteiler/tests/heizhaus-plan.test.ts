/**
 * Heizhaus aus einem Vektorplan erkennen – mit erfundenen, neutralen Plänen (keine Kundendaten).
 * Der Bauplan ist ein Grundriss 1:50 wie aus einem CAD: schraffierte Doppellinien-Wände, Tor- und Türlücke,
 * Maßketten mit verkürzten Maßlinien, Beschriftungen, Kreise für Fräse und Kamin, Rechteck für den Kessel.
 */
import { describe, expect, it } from 'vitest';
import { erkenneHeizhaus, lesewinkel, type PlanText, type PlanVektoren } from '../src/kern/heizhausErkennung';
import { liesHeizhaus, type Heizhaus } from '../src/kern/heizhaus';
import { stelleVerteilerAuf, verteilerHuelle } from '../src/kern/heizhausPlatz';
import { wandAbschnitte } from '../src/ansicht3d/heizhaus3d';
import { brauchtTexterkennung, vektorenAusSeite, woerterAufSeite } from '../src/plan/planVektor';
import { berechneAufbau } from '../src/kern/aufbau';
import { VORLAGEN } from '../src/kern/vorlagen';

const S = (50 * 25.4) / 72; // 1:50 → mm je pt
const URSPRUNG: [number, number] = [300, 250]; // Lage des Hauses auf dem Blatt (pt)

/** erfundener Plan in mm, umgerechnet auf ein A3-Blatt (pt, y oben) */
class Zeichnung {
  pfade: number[][] = [];
  texte: PlanText[] = [];
  pt = (x: number, y: number): [number, number] => [URSPRUNG[0] + x / S, URSPRUNG[1] + y / S];
  linie(x1: number, y1: number, x2: number, y2: number) { this.pfade.push([...this.pt(x1, y1), ...this.pt(x2, y2)]); }
  rechteck(x0: number, y0: number, x1: number, y1: number) {
    this.pfade.push([...this.pt(x0, y0), ...this.pt(x1, y0), ...this.pt(x1, y1), ...this.pt(x0, y1), ...this.pt(x0, y0)]);
  }
  kreis(mx: number, my: number, r: number) {
    const p: number[] = [];
    for (let i = 0; i <= 48; i++) { const w = (i / 48) * 2 * Math.PI; p.push(...this.pt(mx + r * Math.cos(w), my + r * Math.sin(w))); }
    this.pfade.push(p);
  }
  text(t: string, x: number, y: number, winkel = 0, hoehe = 2.5) {
    const [px, py] = this.pt(x, y);
    this.texte.push({ text: t, x: px, y: py, winkel_grad: winkel, hoehe, breite: 0.55 * hoehe * t.length });
  }
  /** Wand als Rechteck mit 45°-Schraffur (Abstand 4 pt) */
  schraffur(x0: number, y0: number, x1: number, y1: number) {
    const waag = x1 - x0 >= y1 - y0;
    const d = waag ? y1 - y0 : x1 - x0;
    const schritt = 4 * S;
    if (waag) for (let x = x0; x + d <= x1; x += schritt) this.linie(x, y0, x + d, y1);
    else for (let y = y0; y + d <= y1; y += schritt) this.linie(x0, y, x1, y + d);
  }
  /** waagrechte Maßlinie (Pfeile kürzen die Linie um 2 pt je Seite) mit Zahl darüber */
  massW(x0: number, x1: number, y: number) {
    const k = 2 * S;
    this.linie(x0 + k, y, x1 - k, y);
    this.text(String(Math.round(x1 - x0)), (x0 + x1) / 2, y + 2 * S);
  }
  massS(y0: number, y1: number, x: number) {
    const k = 2 * S;
    this.linie(x, y0 + k, x, y1 - k);
    this.text(String(Math.round(y1 - y0)), x - 2 * S, (y0 + y1) / 2, 90);
  }
  vektoren(): PlanVektoren { return { breite: 1190, hoehe: 842, pfade: this.pfade, texte: this.texte }; }
}

/**
 * Grundriss 10 × 6 m außen, Wände 300 mm, Trennwand bei x = 4000 mit Tür (1000), Tor 3000 in der Südwand.
 * Links Bunker mit Fräse Ø 3000, rechts Heizraum mit Kessel 2000 × 1500, Kamin Ø 600 außen an der Ostwand.
 */
function beispielGrundriss(mitSchraffur = true, durchbruch = false): Zeichnung {
  const z = new Zeichnung();
  const W = 300;
  // Außenlinien
  // Nord außen (wahlweise mit Durchbruch 7000–8000)
  if (durchbruch) { z.linie(0, 6000, 7000, 6000); z.linie(8000, 6000, 10000, 6000); } else z.linie(0, 6000, 10000, 6000);
  z.linie(0, 0, 0, 6000); // West außen
  z.linie(10000, 0, 10000, 6000); // Ost außen
  z.linie(0, 0, 5500, 0); z.linie(8500, 0, 10000, 0); // Süd außen mit Tor 5500–8500
  // Innenlinien
  z.linie(W, 6000 - W, 4000, 6000 - W);
  if (durchbruch) { z.linie(4300, 6000 - W, 7000, 6000 - W); z.linie(8000, 6000 - W, 10000 - W, 6000 - W); } else z.linie(4300, 6000 - W, 10000 - W, 6000 - W);
  z.linie(W, W, W, 6000 - W);
  z.linie(10000 - W, W, 10000 - W, 6000 - W);
  z.linie(W, W, 4000, W); z.linie(4300, W, 5500, W); z.linie(8500, W, 10000 - W, W);
  // Torlaibung
  z.linie(5500, 0, 5500, W); z.linie(8500, 0, 8500, W);
  // Trennwand 4000–4300 mit Tür 2000–3000
  z.linie(4000, W, 4000, 2000); z.linie(4300, W, 4300, 2000);
  z.linie(4000, 3000, 4000, 6000 - W); z.linie(4300, 3000, 4300, 6000 - W);
  z.linie(4000, 2000, 4300, 2000); z.linie(4000, 3000, 4300, 3000);
  if (mitSchraffur) {
    if (durchbruch) { z.schraffur(0, 6000 - W, 7000, 6000); z.schraffur(8000, 6000 - W, 10000, 6000); } else z.schraffur(0, 6000 - W, 10000, 6000);
    z.schraffur(0, 0, 5500, W); z.schraffur(8500, 0, 10000, W);
    z.schraffur(0, W, W, 6000 - W); z.schraffur(10000 - W, W, 10000, 6000 - W);
    z.schraffur(4000, W, 4300, 2000); z.schraffur(4000, 3000, 4300, 6000 - W);
  }
  // Maßketten
  z.massW(0, 4000, 6800); z.massW(4000, 10000, 6800); z.massW(0, 10000, 7600);
  z.massW(0, 5500, -800); z.massW(5500, 8500, -800); z.massW(8500, 10000, -800);
  z.massS(0, 6000, -800);
  // Beschriftungen und Einbauten
  z.kreis(2150, 3000, 1500); z.text('Fräse', 2150, 3000);
  z.rechteck(5000, 3500, 7000, 5000); z.text('Kessel 500 kW', 6000, 4250);
  z.kreis(10600, 4500, 300); z.text('Kamin', 10600, 5100);
  z.text('Tor 3000x3000', 7000, -1600);
  z.text('Raumhöhe 3500', 7000, 1500);
  z.text('Heizhaus Grundriss', 5000, 8500);
  return z;
}

/** dreht alle Punkte und Texte um 90° gegen den Uhrzeigersinn um die Blattmitte (Plan hochkant gelegt) */
function gedreht(v: PlanVektoren): PlanVektoren {
  const cx = v.breite / 2, cy = v.hoehe / 2;
  const dreh = (x: number, y: number): [number, number] => [cx - (y - cy), cy + (x - cx)];
  return {
    breite: v.breite, hoehe: v.hoehe,
    pfade: v.pfade.map((p) => { const q: number[] = []; for (let i = 0; i < p.length; i += 2) q.push(...dreh(p[i], p[i + 1])); return q; }),
    texte: v.texte.map((t) => { const [x, y] = dreh(t.x, t.y); return { ...t, x, y, winkel_grad: t.winkel_grad + 90 }; }),
  };
}

const groesse = (r: { min: [number, number]; max: [number, number] }) => [r.max[0] - r.min[0], r.max[1] - r.min[1]];

describe('Heizhaus aus Grundriss', () => {
  const erg = erkenneHeizhaus(beispielGrundriss().vektoren(), 'test.pdf');
  const hh = erg.heizhaus!;

  it('erkennt den Maßstab 1:50 aus den Maßketten trotz verkürzter Maßlinien', () => {
    expect(hh).not.toBeNull();
    expect(hh.mm_je_pt).toBeCloseTo(S, 0);
    expect(Math.abs(hh.mm_je_pt / S - 1)).toBeLessThan(0.01);
    expect(hh.ansicht).toBeFalsy();
  });

  it('findet zwei Räume mit den Innenmaßen aus dem Plan', () => {
    expect(hh.raeume).toHaveLength(2);
    const masse = hh.raeume.map(groesse).sort((a, b) => b[0] - a[0]);
    expect(masse[0][0]).toBeCloseTo(5400, -2);
    expect(masse[0][1]).toBeCloseTo(5400, -2);
    expect(masse[1][0]).toBeCloseTo(3700, -2);
    expect(masse[1][1]).toBeCloseTo(5400, -2);
  });

  it('Wanddicke 300 mm, keine Maßlinie wird zur Wand', () => {
    expect(hh.waende.length).toBeGreaterThanOrEqual(5);
    for (const w of hh.waende) expect(w.dicke_mm).toBeCloseTo(300, -1);
    // Maßketten liegen 800 mm außerhalb: die Wände reichen nicht über den Außenumriss 10 × 6 m hinaus
    const xs = hh.waende.flatMap((w) => [w.a[0], w.b[0]]), ys = hh.waende.flatMap((w) => [w.a[1], w.b[1]]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(10000 + 20);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(6000 + 20);
  });

  it('Tor aus der Beschriftung 3000 × 3000, Tür in der Trennwand mit angenommener Höhe', () => {
    const tor = hh.oeffnungen.find((o) => o.art === 'tor');
    expect(tor).toBeDefined();
    expect(tor!.breite_mm).toBe(3000);
    expect(tor!.hoehe_mm).toBe(3000);
    expect(tor!.beschriftet).toBe(true);
    const tuer = hh.oeffnungen.find((o) => o.art === 'tuer');
    expect(tuer).toBeDefined();
    expect(tuer!.breite_mm).toBeCloseTo(1000, -2);
    expect(tuer!.hoehe_mm).toBe(2010);
    expect(hh.hinweise.some((h) => /Tür 1\.000 mm breit: Höhe 2\.010 mm angenommen/.test(h))).toBe(true);
  });

  it('Raumhöhe aus dem Text „Raumhöhe 3500“', () => {
    expect(hh.hoehe_mm).toBe(3500);
    expect(hh.hinweise).toContain('Raumhöhe 3.500 mm aus dem Plan.');
  });

  it('Fräse im Bunker, Kessel im Heizraum, Kamin außen', () => {
    const fraese = hh.objekte.find((o) => o.art === 'fraese');
    expect(fraese?.durchmesser_mm).toBe(3000);
    const kessel = hh.objekte.find((o) => o.art === 'kessel');
    expect(kessel?.breite_mm).toBe(2000);
    expect(kessel?.tiefe_mm).toBe(1500);
    const kamin = hh.objekte.find((o) => o.art === 'kamin');
    expect(kamin?.durchmesser_mm).toBe(600);
    expect(hh.raeume.map((r) => r.name).sort()).toEqual(['Bunker', 'Heizraum']);
    expect(hh.raeume[hh.verteilerRaum].name).toBe('Heizraum');
  });

  it('liefert dasselbe, wenn der Plan um 90° gedreht auf dem Blatt liegt', () => {
    const g = erkenneHeizhaus(gedreht(beispielGrundriss().vektoren()), 'gedreht.pdf').heizhaus!;
    expect(g).not.toBeNull();
    expect(g.lesewinkel_grad).toBe(90);
    const a = hh.raeume.map(groesse).flat().sort((x, y) => x - y);
    const b = g.raeume.map(groesse).flat().sort((x, y) => x - y);
    b.forEach((x, i) => expect(Math.abs(x - a[i])).toBeLessThanOrEqual(60));
    expect(g.oeffnungen.find((o) => o.art === 'tor')?.breite_mm).toBe(3000);
  });

  it('auch ohne Schraffur werden die Wände gefunden', () => {
    const o = erkenneHeizhaus(beispielGrundriss(false).vektoren(), 'ohne.pdf').heizhaus!;
    expect(o).not.toBeNull();
    expect(o.raeume).toHaveLength(2);
  });

  it('übernimmt den Text „Mauerdurchbruch 650x650mm“ für eine kleine Öffnung', () => {
    const z = beispielGrundriss(true, true);
    z.text('Mauerdurchbruch 650x650mm', 7500, 6400);
    const h = erkenneHeizhaus(z.vektoren(), 'db.pdf').heizhaus!;
    expect(h).not.toBeNull();
    const db = h.oeffnungen.find((o) => o.art === 'durchbruch');
    expect(db).toBeDefined();
    expect(db!.breite_mm).toBe(650);
    expect(db!.hoehe_mm).toBe(650);
    expect(db!.beschriftet).toBe(true);
    // die Räume bleiben trotz kleinerem Textmaß geschlossen
    expect(h.raeume).toHaveLength(2);
  });

  it('ohne Plan: nichts erkannt, mit Begründung statt Fantasie-Heizhaus', () => {
    const leer = erkenneHeizhaus({ breite: 1190, hoehe: 842, pfade: [], texte: [] }, 'leer.pdf');
    expect(leer.heizhaus).toBeNull();
    expect(leer.meldungen.length).toBeGreaterThan(0);
  });

  it('nur Maßketten ohne Wände: kein Heizhaus', () => {
    const z = new Zeichnung();
    z.massW(0, 4000, 0); z.massW(4000, 10000, 0); z.massW(0, 10000, 800);
    expect(erkenneHeizhaus(z.vektoren(), 'nur-masse.pdf').heizhaus).toBeNull();
  });
});

describe('Heizhaus aus einer Ansicht (Werkstattplan)', () => {
  /** Ansicht: Maßkette Wand 200 | 3000 | 2000 | 2500 | Wand 200 (1:50), Höhe 4500, Seitenansicht 4000 tief, Puffer Ø 2000 */
  function ansicht(): PlanVektoren {
    const z = new Zeichnung();
    z.text('M 1:50', 9000, -3000);
    const kette = [200, 3000, 2000, 2500, 200];
    let x = 0;
    for (const w of kette) { z.massW(x, x + w, -800); x += w; }
    // Raumumriss der Ansicht
    z.rechteck(0, 0, x, 4500);
    z.massS(0, 4500, -1500);
    // Puffer: Abschnitt 3200–5200 mit eigenem Höhenmaß 3800 und Kreis Ø 2000 in der Draufsicht
    z.rechteck(3200, 0, 5200, 3800);
    z.massS(0, 3800, 4200);
    z.kreis(4200, -6000, 1000);
    // Seitenansicht rechts daneben: Wände 200, innen 4000
    const sx = x + 3000;
    for (const xx of [sx, sx + 200, sx + 4200, sx + 4400]) z.linie(xx, 0, xx, 4500);
    z.text('Ansicht Heizraum', 3000, 5500);
    return z.vektoren();
  }

  it('baut den Raum aus Kette, Höhe und Seitenansicht', () => {
    const hh = erkenneHeizhaus(ansicht(), 'werkstatt.pdf').heizhaus!;
    expect(hh).not.toBeNull();
    expect(hh.ansicht).toBe(true);
    const [l, t] = groesse(hh.raeume[0]);
    expect(l).toBe(7500);
    expect(t).toBe(4000);
    expect(hh.hoehe_mm).toBe(4500);
    expect(hh.waende).toHaveLength(4);
    const puffer = hh.objekte.find((o) => o.art === 'puffer');
    expect(puffer?.durchmesser_mm).toBe(2000);
    expect(puffer?.hoehe_mm).toBe(3800);
  });
});

describe('Leserichtung', () => {
  it('nimmt die häufigste Textrichtung, gewichtet nach Buchstaben', () => {
    const t = (text: string, w: number): PlanText => ({ text, x: 0, y: 0, winkel_grad: w, hoehe: 2, breite: 10 });
    expect(lesewinkel([t('Heizraum', 90), t('Bunker', 90), t('Tor', 0)])).toBe(90);
    expect(lesewinkel([t('1234', 90)])).toBe(0);
    expect(lesewinkel([t('Heizraum', -180)])).toBe(180);
  });
});

describe('Gespeichertes Heizhaus einlesen (liesHeizhaus)', () => {
  const gut = (): Heizhaus => erkenneHeizhaus(beispielGrundriss().vektoren(), 'x.pdf').heizhaus!;

  it('liest ein erkanntes Heizhaus unverändert wieder ein', () => {
    const h = gut();
    const l = liesHeizhaus(JSON.parse(JSON.stringify(h)))!;
    expect(l.raeume).toEqual(h.raeume);
    expect(l.oeffnungen.find((o) => o.art === 'tor')?.beschriftet).toBe(true);
    expect(l.seite_pt).toEqual([1190, 842]);
  });

  it('verwirft Unsinn und kappt Ausreißer', () => {
    expect(liesHeizhaus(null)).toBeNull();
    expect(liesHeizhaus('x')).toBeNull();
    expect(liesHeizhaus({ version: 1 })).toBeNull();
    const h = gut() as unknown as Record<string, unknown>;
    const boese = { ...h, hoehe_mm: 1e9, mm_je_pt: -5, waende: [...(h.waende as unknown[]), { a: ['x', 0], b: [1, 2], dicke_mm: 300 }, { a: [NaN, 0], b: [1, 2], dicke_mm: 300 }], quelle: '<img src=x onerror=alert(1)>'.repeat(100) };
    const l = liesHeizhaus(boese);
    if (l) {
      expect(l.hoehe_mm).toBeLessThanOrEqual(20_000);
      expect(l.mm_je_pt).toBeGreaterThan(0);
      for (const w of l.waende) { expect(Number.isFinite(w.a[0])).toBe(true); expect(Number.isFinite(w.b[1])).toBe(true); }
      expect(l.quelle.length).toBeLessThanOrEqual(200);
    }
  });

  it('begrenzt sehr lange Listen', () => {
    const h = gut();
    const viele = { ...h, waende: Array.from({ length: 100_000 }, () => h.waende[0]) };
    const l = liesHeizhaus(viele);
    expect(l === null || l.waende.length <= 400).toBe(true);
  });
});

describe('Wände in 3D mit Öffnungen', () => {
  it('teilt die Südwand am Tor und setzt einen Sturz darüber', () => {
    const hh = erkenneHeizhaus(beispielGrundriss().vektoren(), 'x.pdf').heizhaus!;
    const tor = hh.oeffnungen.find((o) => o.art === 'tor')!;
    // durchgehende Wand über das Tor (so speichern es manche Pläne): Tor wird ausgespart, Sturz bleibt
    const sued = { a: [0, tor.mitte[1]] as [number, number], b: [10000, tor.mitte[1]] as [number, number], dicke_mm: tor.dicke_mm };
    const teile = wandAbschnitte(sued, hh);
    expect(teile).toHaveLength(3);
    const sturz = teile.find(([, , z0]) => z0 > 0)!;
    expect(sturz[2]).toBe(tor.hoehe_mm);
    expect(sturz[3]).toBe(hh.hoehe_mm);
    expect(sturz[1] - sturz[0]).toBeCloseTo(3000, -1);
  });

  it('eine Wand ohne Öffnung bleibt ein Stück in voller Höhe', () => {
    const hh = erkenneHeizhaus(beispielGrundriss().vektoren(), 'x.pdf').heizhaus!;
    const west = hh.waende.find((w) => w.a[0] === w.b[0] && Math.min(w.a[0], w.b[0]) < 500)!;
    const teile = wandAbschnitte(west, hh);
    expect(teile).toHaveLength(1);
    expect(teile[0][3]).toBe(hh.hoehe_mm);
  });
});

describe('Verteiler im Heizhaus aufstellen', () => {
  const aufbau = berechneAufbau(VORLAGEN[0].erzeuge());

  it('stellt den Verteiler an eine freie Wand im Heizraum, Rückseite zur Wand', () => {
    const hh = erkenneHeizhaus(beispielGrundriss().vektoren(), 'x.pdf').heizhaus!;
    const a = stelleVerteilerAuf(hh, aufbau);
    expect(a).not.toBeNull();
    expect(a!.text).toMatch(/^Heizraum, Wand /);
    const h = verteilerHuelle(aufbau);
    expect(a!.wandlaenge_mm).toBeGreaterThanOrEqual(h.x1 - h.x0);
    // Verteiler steht im Heizraum (Mittelpunkt der Hülle in Grundriss-Koordinaten)
    const raum = hh.raeume[hh.verteilerRaum];
    const th = (a!.drehung_grad * Math.PI) / 180;
    const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2;
    const x = a!.x_m * 1000 + cx * Math.cos(th) + cz * Math.sin(th);
    const y = -(a!.z_m * 1000 + -cx * Math.sin(th) + cz * Math.cos(th));
    expect(x).toBeGreaterThan(raum.min[0]); expect(x).toBeLessThan(raum.max[0]);
    expect(y).toBeGreaterThan(raum.min[1]); expect(y).toBeLessThan(raum.max[1]);
  });

  it('meidet das Tor: der gewählte Wandabschnitt überdeckt keine Öffnung', () => {
    const hh = erkenneHeizhaus(beispielGrundriss().vektoren(), 'x.pdf').heizhaus!;
    const a = stelleVerteilerAuf(hh, aufbau)!;
    expect(a.text).not.toBe('Heizraum, Wand unten');
  });

  it('kein Platz: kein Vorschlag statt Verteiler in der Wand', () => {
    const klein: Heizhaus = {
      version: 1, quelle: 'x', lesewinkel_grad: 0, mm_je_pt: S, hoehe_mm: 3000, waende: [], oeffnungen: [], objekte: [], hinweise: [],
      raeume: [{ name: 'Heizraum', min: [0, 0], max: [500, 500] }], verteilerRaum: 0,
    };
    expect(stelleVerteilerAuf(klein, aufbau)).toBeNull();
    expect(stelleVerteilerAuf({ ...klein, verteilerRaum: 5 }, aufbau)).toBeNull();
  });
});

describe('Texterkennung für gezeichnete Maßzahlen', () => {
  it('lohnt nur bei Grundrissen ohne Textmaßzahlen', () => {
    const z = beispielGrundriss();
    expect(brauchtTexterkennung(z.vektoren())).toBe(false); // hat Maßzahlen als Text
    const ohne = { ...z.vektoren(), texte: [] as PlanText[] };
    // viele Linien waagrecht und senkrecht
    for (let i = 0; i < 600; i++) ohne.pfade.push([0, i, 100, i], [i, 0, i, 100]);
    expect(brauchtTexterkennung(ohne)).toBe(true);
    // 3D-Bild: nur schräge Linien → keine Texterkennung
    const schraeg: PlanVektoren = { breite: 100, hoehe: 100, pfade: Array.from({ length: 3000 }, (_, i) => [0, i, 50, i + 30]), texte: [] };
    expect(brauchtTexterkennung(schraeg)).toBe(false);
  });

  it('rechnet Wörter aus dem gedrehten Seitenbild zurück auf die Seite', () => {
    // Seite 100 × 50 pt, 2 px/pt → Bild 200 × 100 px. Wort mittig bei Seitenpunkt (30 pt, 10 pt von oben)
    const wort = (x0: number, y0: number, x1: number, y1: number) => ({ text: '4000', sicherheit: 90, x0, y0, x1, y1 });
    // ungedreht: Bildmitte des Worts (60, 20) px → Seite (30, 50 − 10 = 40) pt (y oben)
    const [a] = woerterAufSeite([wort(50, 15, 70, 25)], 0, 2, 200, 100);
    expect(a.x).toBeCloseTo(30); expect(a.y).toBeCloseTo(40); expect(a.winkel_grad).toBe(0); expect(a.ocr).toBe(true);
    // im Uhrzeigersinn um 90° gedreht: Bild 100 × 200; Bildpunkt (u, v) = (H − y_px, x_px) = (80, 60)
    const [b] = woerterAufSeite([wort(75, 50, 85, 70)], 90, 2, 200, 100);
    expect(b.x).toBeCloseTo(30); expect(b.y).toBeCloseTo(40); expect(b.winkel_grad).toBe(90);
    // unsichere Wörter fallen weg
    expect(woerterAufSeite([{ ...wort(0, 0, 1, 1), sicherheit: 10 }], 0, 2, 200, 100)).toHaveLength(0);
  });
});

describe('Schutz vor Rechenzeit-Bomben (präparierte PDF)', () => {
  it('sehr dichter Plan mit vielen Linien und Texten endet schnell mit Meldung', () => {
    let seed = 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pfade: number[][] = [];
    for (let i = 0; i < 40000; i++) { const y = rnd() * 2000, x = rnd() * 3000; pfade.push([x, y, x + 30 + rnd() * 200, y]); }
    for (let i = 0; i < 40000; i++) { const x = rnd() * 3000, y = rnd() * 2000; pfade.push([x, y, x, y + 30 + rnd() * 200]); }
    const texte: PlanText[] = [{ text: '1:100', x: 10, y: 10, winkel_grad: 0, hoehe: 8, breite: 20 }];
    for (let i = 0; i < 20000; i++) texte.push({ text: '12', x: rnd() * 3000, y: rnd() * 2000, winkel_grad: 0, hoehe: 8, breite: 10 });
    const t0 = Date.now();
    const r = erkenneHeizhaus({ breite: 3000, hoehe: 2000, pfade, texte }, 'bombe.pdf');
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(r.heizhaus).toBeNull();
    expect(r.meldungen.length).toBeGreaterThan(0);
  }, 20000);

  it('zu viele Texte: sofort Abbruch mit Meldung', () => {
    const texte: PlanText[] = Array.from({ length: 30001 }, (_, i) => ({ text: 'x', x: i % 1000, y: 1, winkel_grad: 0, hoehe: 2, breite: 2 }));
    const r = erkenneHeizhaus({ breite: 1000, hoehe: 100, pfade: [], texte }, 'viel.pdf');
    expect(r.heizhaus).toBeNull();
    expect(r.meldungen[0]).toMatch(/zu dicht/);
  });
});

describe('Befunde aus dem Review', () => {
  it('„Tür 1010x2135“ neben der Innentür ändert nur die Tür, nicht das Tor', () => {
    const z = beispielGrundriss();
    z.text('Tür 1010x2135', 4600, 2500);
    const h = erkenneHeizhaus(z.vektoren(), 't.pdf').heizhaus!;
    const tor = h.oeffnungen.find((o) => o.breite_mm === 3000)!;
    expect(tor.art).toBe('tor');
    expect(tor.hoehe_mm).toBe(3000);
    const tuer = h.oeffnungen.find((o) => o.art === 'tuer')!;
    expect(tuer.breite_mm).toBe(1010);
    expect(tuer.hoehe_mm).toBe(2135);
    expect(h.oeffnungen.filter((o) => o.art === 'tuer')).toHaveLength(1);
  });

  it('Angabe in cm („Tür 101x213“) wird als 1010 × 2130 mm gelesen', () => {
    const z = beispielGrundriss();
    z.text('Tür 101x213', 4600, 2500);
    const h = erkenneHeizhaus(z.vektoren(), 't.pdf').heizhaus!;
    const tuer = h.oeffnungen.find((o) => o.art === 'tuer')!;
    expect(tuer.breite_mm).toBe(1010);
    expect(tuer.hoehe_mm).toBe(2130);
    expect(h.oeffnungen.find((o) => o.art === 'tor')?.breite_mm).toBe(3000);
  });

  it('ohne Raumhöhe im Plan ist die Höhe als Annahme gekennzeichnet', () => {
    const z = beispielGrundriss();
    z.texte = z.texte.filter((t) => !/Raumhöhe/.test(t.text));
    const h = erkenneHeizhaus(z.vektoren(), 'o.pdf').heizhaus!;
    expect(h.hoehe_angenommen).toBe(true);
    expect(liesHeizhaus(JSON.parse(JSON.stringify(h)))!.hoehe_angenommen).toBe(true);
    expect(erkenneHeizhaus(beispielGrundriss().vektoren(), 'm.pdf').heizhaus!.hoehe_angenommen).toBeUndefined();
  });

  it('gedrehte PDF-Seite (/Rotate 90): Linien und Texte in Ansichtslage wie das Planbild', async () => {
    // pdf.js-Ansicht einer 595 × 842 pt Seite mit /Rotate 90: Breite 842, Höhe 595, transform [0, 1, 1, 0, 0, 0]
    const seite = {
      getViewport: () => ({ width: 842, height: 595, transform: [0, 1, 1, 0, 0, 0] }),
      getOperatorList: async () => ({ fnArray: [9], argsArray: [[0, [new Float32Array([0, 0, 0, 1, 100, 0])]]] }),
      getTextContent: async () => ({ items: [{ str: 'Heizraum', transform: [10, 0, 0, 10, 100, 0], width: 40 }] }),
    };
    const v = await vektorenAusSeite(seite, { save: 1, restore: 2, transform: 3, constructPath: 9 });
    expect([v.breite, v.hoehe]).toEqual([842, 595]);
    // Seitenpunkt (100, 0) liegt in der Ansicht bei (0, 595 − 100), y nach oben
    expect(v.pfade[0][0]).toBeCloseTo(0); expect(v.pfade[0][1]).toBeCloseTo(595);
    expect(v.pfade[0][2]).toBeCloseTo(0); expect(v.pfade[0][3]).toBeCloseTo(495);
    // Text läuft in der Ansicht senkrecht (−90°)
    expect(Math.abs(v.texte[0].winkel_grad)).toBeCloseTo(90);
  });

  it('ungedrehte Seite bleibt unverändert (Seitenkoordinaten, y oben)', async () => {
    const seite = {
      getViewport: () => ({ width: 595, height: 842, transform: [1, 0, 0, -1, 0, 842] }),
      getOperatorList: async () => ({ fnArray: [9], argsArray: [[0, [new Float32Array([0, 10, 20, 1, 110, 20])]]] }),
      getTextContent: async () => ({ items: [] }),
    };
    const v = await vektorenAusSeite(seite, { save: 1, restore: 2, transform: 3, constructPath: 9 });
    expect(v.pfade[0]).toEqual([10, 20, 110, 20]);
  });

  it('„Kernbohrung 200x200“ neben der Innentür macht aus der Tür keinen kleinen Durchbruch', () => {
    const z = beispielGrundriss();
    z.text('Kernbohrung 200x200', 4600, 2500);
    const h = erkenneHeizhaus(z.vektoren(), 'k.pdf').heizhaus!;
    const tuer = h.oeffnungen.find((o) => o.mitte[1] < 0 && o.richtung[1] === 1)!;
    expect(tuer.art).toBe('tuer');
    expect(tuer.breite_mm).toBe(1000);
    expect(tuer.beschriftet).toBeUndefined();
  });

  it('„Mauerdurchbruch 100x100“ wird nicht als cm gelesen und nicht auf die Tür übertragen', () => {
    const z = beispielGrundriss();
    z.text('Mauerdurchbruch 100x100', 4600, 2500);
    const h = erkenneHeizhaus(z.vektoren(), 'm.pdf').heizhaus!;
    expect(h.oeffnungen.some((o) => o.breite_mm === 1000 && o.hoehe_mm === 1000)).toBe(false);
    expect(h.oeffnungen.find((o) => o.art === 'tuer')?.breite_mm).toBe(1000);
  });

  it('verschobene Seitenbox: Linien beginnen am Ansichtsursprung wie das Planbild', async () => {
    // Seitenbox [100 50 695 892]: pdf.js-Ansicht transform [1, 0, 0, −1, −100, 892]
    const seite = {
      getViewport: () => ({ width: 595, height: 842, transform: [1, 0, 0, -1, -100, 892] }),
      getOperatorList: async () => ({ fnArray: [9], argsArray: [[0, [new Float32Array([0, 100, 50, 1, 200, 50])]]] }),
      getTextContent: async () => ({ items: [] }),
    };
    const v = await vektorenAusSeite(seite, { save: 1, restore: 2, transform: 3, constructPath: 9 });
    expect(v.pfade[0]).toEqual([0, 0, 100, 0]);
  });
});
