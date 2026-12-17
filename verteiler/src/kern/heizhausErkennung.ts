/**
 * Heizhaus aus einem Vektorplan (PDF) erkennen: Maßstab aus Maßzahlen, Wände aus parallelen Linienpaaren,
 * Öffnungen aus Lücken in Wänden, Räume aus den umschlossenen Flächen, Raumhöhe aus dem Text,
 * Puffer/Fräse/Kamin aus Kreisen, Kessel/Schaltschrank aus Beschriftungen.
 * Grundsatz wie bei der Unterlagen-Erkennung: lieber unklar als falsch – was nicht sicher ist, wird Hinweis.
 * Reine Rechnung ohne Browser: Eingabe sind Linien und Texte einer Seite (src/plan/planVektor.ts).
 */
import { HEIZHAUS_ANNAHME } from './masse';
import type { Heizhaus, HhObjekt, HhOeffnung, HhRaum, HhWand, ObjektArt, OeffnungArt, Punkt } from './heizhaus';

/** Text auf der Planseite (pt, y nach oben); x/y = Mitte des Textes */
export interface PlanText {
  text: string;
  x: number;
  y: number;
  winkel_grad: number;
  hoehe: number;
  breite: number;
  /** aus der Texterkennung (Zahlen als Zeichnung, nicht als Text im PDF) */
  ocr?: boolean;
}

export interface PlanVektoren {
  breite: number;
  hoehe: number;
  /** Linienzüge als [x0, y0, x1, y1, …] in pt (Kurven als Sehnen angenähert) */
  pfade: number[][];
  texte: PlanText[];
}

export interface HeizhausErgebnis {
  heizhaus: Heizhaus | null;
  /** Gründe, warum nichts erkannt wurde, oder was unsicher blieb */
  meldungen: string[];
}

/** Grenzen der Erkennung (mm Natur) */
export const ERKENNUNG = {
  wand_dicke_mm: { min: 90, max: 650 },
  wand_laenge_min_mm: 700,
  /** Schutz vor Rechenzeit-Bomben (präparierte oder extrem dichte Pläne): darüber Abbruch mit Meldung */
  max_wandkandidaten: 6000,
  max_waende: 400,
  max_texte: 30_000,
  max_linien: 400_000,
  oeffnung_max_mm: 4500,
  raum_flaeche_min_m2: 3,
  raster_mm: 50,
  zahl_mm: { min: 100, max: 60_000 },
  /** angenommene Höhen, wenn der Plan nichts sagt */
  tuer_hoehe_mm: HEIZHAUS_ANNAHME.tuer_hoehe_mm,
  tor_hoehe_mm: HEIZHAUS_ANNAHME.tor_hoehe_mm,
  durchbruch_hoehe_mm: HEIZHAUS_ANNAHME.durchbruch_hoehe_mm,
  kessel_hoehe_mm: HEIZHAUS_ANNAHME.kessel_hoehe_mm,
  puffer_hoehe_mm: HEIZHAUS_ANNAHME.puffer_hoehe_mm,
  raum_hoehe_mm: HEIZHAUS_ANNAHME.raum_hoehe_mm,
  raum_tiefe_mm: HEIZHAUS_ANNAHME.raum_tiefe_mm,
} as const;

type Seg = { x1: number; y1: number; x2: number; y2: number };
/** achsparallele Linie: c = feste Koordinate, a..b = Ausdehnung */
type Linie = { c: number; a: number; b: number; masslinie?: boolean };

const rad = (g: number) => (g * Math.PI) / 180;
const norm180 = (g: number) => { let w = ((g % 360) + 360) % 360; if (w > 180) w -= 360; return w; };

// ---------------------------------------------------------------- Leserichtung und Drehung

/** Häufigste Textrichtung (auf 90° gerundet), gewichtet nach Buchstabenzahl; 0 wenn kaum Text */
export function lesewinkel(texte: PlanText[]): number {
  const zaehl = new Map<number, number>();
  for (const t of texte) {
    const n = (t.text.match(/[A-Za-zÄÖÜäöüß]/g) ?? []).length;
    if (n < 4) continue;
    const w = norm180(Math.round(t.winkel_grad / 90) * 90);
    zaehl.set(w, (zaehl.get(w) ?? 0) + n);
  }
  let best = 0, bestN = 0;
  for (const [w, n] of zaehl) if (n > bestN) { best = w; bestN = n; }
  return best === -180 ? 180 : best;
}

/** dreht einen Seitenpunkt in die Leserichtung (Text waagrecht), Ursprung = Seitenmitte */
function dreher(v: PlanVektoren, winkel: number) {
  const cx = v.breite / 2, cy = v.hoehe / 2;
  const c = Math.cos(rad(-winkel)), s = Math.sin(rad(-winkel));
  return (x: number, y: number): Punkt => [(x - cx) * c - (y - cy) * s, (x - cx) * s + (y - cy) * c];
}

// ---------------------------------------------------------------- Linien

function segmente(v: PlanVektoren, d: (x: number, y: number) => Punkt): Seg[] {
  const out: Seg[] = [];
  for (const p of v.pfade) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [x1, y1] = d(p[i], p[i + 1]);
      const [x2, y2] = d(p[i + 2], p[i + 3]);
      if (Math.hypot(x2 - x1, y2 - y1) > 0.05) out.push({ x1, y1, x2, y2 });
    }
  }
  return out;
}

/** achsparallele Linien, kollineare Stücke zusammengefasst (Lücke ≤ 0,4 pt) */
function achsLinien(segs: Seg[]): { h: Linie[]; v: Linie[] } {
  const h: Linie[] = [], v: Linie[] = [];
  for (const s of segs) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const l = Math.hypot(dx, dy);
    if (l < 1) continue;
    if (Math.abs(dy) <= l * 0.004) h.push({ c: (s.y1 + s.y2) / 2, a: Math.min(s.x1, s.x2), b: Math.max(s.x1, s.x2) });
    else if (Math.abs(dx) <= l * 0.004) v.push({ c: (s.x1 + s.x2) / 2, a: Math.min(s.y1, s.y2), b: Math.max(s.y1, s.y2) });
  }
  return { h: verschmelze(h), v: verschmelze(v) };
}

function verschmelze(l: Linie[]): Linie[] {
  l.sort((p, q) => p.c - q.c || p.a - q.a);
  const out: Linie[] = [];
  let gruppe: Linie[] = [];
  const fertig = () => {
    gruppe.sort((p, q) => p.a - q.a);
    let cur: Linie | null = null;
    for (const g of gruppe) {
      if (cur && g.a <= cur.b + 0.4) cur.b = Math.max(cur.b, g.b);
      else { if (cur) out.push(cur); cur = { ...g }; }
    }
    if (cur) out.push(cur);
    gruppe = [];
  };
  for (const x of l) {
    if (gruppe.length && x.c - gruppe[0].c > 0.15) fertig();
    gruppe.push(x);
  }
  if (gruppe.length) fertig();
  return out;
}

/** Linien mit fester Koordinate in [c0, c1] (Liste nach c sortiert) */
function imBereich(l: Linie[], c0: number, c1: number): Linie[] {
  let lo = 0, hi = l.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (l[m].c < c0) lo = m + 1; else hi = m; }
  const out: Linie[] = [];
  for (let i = lo; i < l.length && l[i].c <= c1; i++) out.push(l[i]);
  return out;
}

// ---------------------------------------------------------------- Maßzahlen und Maßstab

interface Mass { wert: number; x: number; y: number; waagrecht: boolean; h: number; w: number; text: PlanText }

const MASS_RE = /^(\d{3,5})(?:[.,]\d{1,2})?$/;

function masszahlen(texte: PlanText[], d: (x: number, y: number) => Punkt, winkel: number): Mass[] {
  const out: Mass[] = [];
  for (const t of texte) {
    const s = t.text.trim().replace(/mm$/i, '');
    const m = MASS_RE.exec(s);
    if (!m) continue;
    const wert = Number(s.replace(',', '.'));
    if (wert < ERKENNUNG.zahl_mm.min || wert > ERKENNUNG.zahl_mm.max) continue;
    const rel = norm180(t.winkel_grad - winkel);
    const r90 = Math.abs(Math.abs(rel) - 90) < 3, r0 = Math.abs(rel) < 3 || Math.abs(Math.abs(rel) - 180) < 3;
    if (!r0 && !r90) continue;
    const [x, y] = d(t.x, t.y);
    out.push({ wert, x, y, waagrecht: r0, h: t.hoehe, w: t.breite, text: t });
  }
  return out;
}

interface MassTreffer { mass: Mass; linie: Linie; laenge: number; verh: number }

/** Kandidaten-Maßlinien zu einer Maßzahl: parallel, knapp neben der Zahl, die Zahl liegt über der Linie oder in ihrer Lücke */
function masslinienKandidaten(m: Mass, l: { h: Linie[]; v: Linie[] }): MassTreffer[] {
  const linien = m.waagrecht ? l.h : l.v;
  const quer = m.waagrecht ? m.y : m.x, laengs = m.waagrecht ? m.x : m.y;
  const abst = Math.max(1.6 * m.h, 2.5);
  const nah = imBereich(linien, quer - abst, quer + abst).filter((x) => x.b - x.a > 1);
  const out: MassTreffer[] = [];
  // kollineare Stücke (gleiche Lage ±0,2 pt) zusammen betrachten
  const gruppen: Linie[][] = [];
  for (const x of [...nah].sort((p, q) => p.c - q.c)) {
    const g = gruppen[gruppen.length - 1];
    if (g && x.c - g[0].c <= 0.2) g.push(x); else gruppen.push([x]);
  }
  for (const stuecke of gruppen) {
    stuecke.sort((p, q) => p.a - q.a);
    for (let i = 0; i < stuecke.length; i++) {
      const s = stuecke[i];
      if (s.a - 0.5 <= laengs && laengs <= s.b + 0.5 && s.b - s.a >= m.w * 0.9) out.push({ mass: m, linie: s, laenge: s.b - s.a, verh: m.wert / (s.b - s.a) });
    }
    // Maßlinie durch die Zahl unterbrochen (kleine Striche der gezeichneten Ziffern in der Lücke übergehen)
    const lang = stuecke.filter((x) => x.b - x.a >= 3);
    const li = lang.filter((x) => x.b <= laengs + 1).sort((p, q) => q.b - p.b)[0];
    const re = lang.filter((x) => x.a >= laengs - 1).sort((p, q) => p.a - q.a)[0];
    if (li && re && li !== re && re.a - li.b <= m.w * 1.6 + 6 && re.a - li.b >= m.w * 0.5) {
      const ges = { c: li.c, a: li.a, b: re.b };
      out.push({ mass: m, linie: ges, laenge: ges.b - ges.a, verh: m.wert / (ges.b - ges.a) });
    }
  }
  return out;
}

/**
 * Maßstab (mm je pt) aus Maßzahl und Linienlänge: Wert = mm_je_pt · (Länge + Kürzung). Die Kürzung (0–8 pt) deckt
 * Maßlinien ab, die vor den Pfeilspitzen enden. Gewählt wird die Lösung, zu der die meisten verschiedenen Maßzahlen passen.
 */
export function massstabAusMassen(treffer: MassTreffer[], vorgabe: number | null): { mm_je_pt: number; kuerzung_pt: number; anzahl: number; treffer: MassTreffer[] } | null {
  if (!treffer.length) return null;
  const t = treffer.slice(0, 400);
  const passt = (u: MassTreffer, s: number, k: number) => Math.abs(s * (u.laenge + k) - u.mass.wert) <= Math.max(u.mass.wert * 0.01, s * 0.5);
  const bewerte = (s: number, k: number) => {
    const je = new Map<Mass, MassTreffer>();
    for (const u of t) if (passt(u, s, k)) { const alt = je.get(u.mass); if (!alt || Math.abs(s * (u.laenge + k) - u.mass.wert) < Math.abs(s * (alt.laenge + k) - alt.mass.wert)) je.set(u.mass, u); }
    return je;
  };
  let best: { s: number; k: number; je: Map<Mass, MassTreffer>; punkte: number } | null = null;
  const pruefe = (s: number, k: number) => {
    if (!(s > 0) || k < -0.5 || k > 8) return;
    const je = bewerte(s, k);
    const punkte = je.size + (vorgabe && Math.abs(Math.log(s / vorgabe)) < 0.02 ? 1.5 : 0) - Math.abs(k) * 0.01;
    if (!best || punkte > best.punkte) best = { s, k, je, punkte };
  };
  for (const u of t) pruefe(u.verh, 0);
  for (let i = 0; i < t.length; i++) {
    for (let j = i + 1; j < t.length; j++) {
      const p = t[i], q = t[j];
      if (p.mass === q.mass || Math.abs(p.laenge - q.laenge) < 10) continue;
      const s = (p.mass.wert - q.mass.wert) / (p.laenge - q.laenge);
      pruefe(s, p.mass.wert / s - p.laenge);
    }
  }
  if (!best) return null;
  const b = best as { s: number; k: number; je: Map<Mass, MassTreffer> };
  // Ausgleichsgerade über die passenden Maße: Wert = s·Länge + s·k
  const pts = [...b.je.values()];
  let s = b.s, k = b.k;
  if (pts.length >= 3) {
    const n = pts.length, mx = pts.reduce((a, u) => a + u.laenge, 0) / n, my = pts.reduce((a, u) => a + u.mass.wert, 0) / n;
    const sxx = pts.reduce((a, u) => a + (u.laenge - mx) ** 2, 0), sxy = pts.reduce((a, u) => a + (u.laenge - mx) * (u.mass.wert - my), 0);
    if (sxx > 0) { const s2 = sxy / sxx, k2 = (my - s2 * mx) / s2; if (s2 > 0 && k2 >= -0.5 && k2 <= 8) { s = s2; k = k2; } }
  }
  return { mm_je_pt: s, kuerzung_pt: k, anzahl: b.je.size, treffer: pts };
}

/** „M 1:50“, „Maßstab 1:100“ … → mm je pt */
function massstabAusText(texte: PlanText[]): number | null {
  for (const t of texte) {
    const m = /^(?:m(?:aßstab|assstab)?\.?:?\s*)?1\s*:\s*(\d{1,4})$/i.exec(t.text.trim());
    if (m && Number(m[1]) >= 5) return (Number(m[1]) * 25.4) / 72;
  }
  return null;
}

// ---------------------------------------------------------------- Wände

interface WandStueck { waagrecht: boolean; c1: number; c2: number; a: number; b: number; schraffur: number; /** Bereiche ohne Schraffur in einer schraffierten Wand (Tor, Tür) */ luecken: [number, number][] }

/** Paare paralleler Linien im Wandabstand mit Überlappung */
type TextPunkt = { p: Punkt; woerter: boolean };

/** Texte in einem Gitter (pt), damit die Suche „Text zwischen zwei Linien“ nicht über alle Texte läuft */
function textGitter(punkte: TextPunkt[]) {
  const zelle = 20;
  const g = new Map<string, TextPunkt[]>();
  for (const t of punkte) {
    const k = `${Math.floor(t.p[0] / zelle)},${Math.floor(t.p[1] / zelle)}`;
    const l = g.get(k); if (l) l.push(t); else g.set(k, [t]);
  }
  /** Texte echt innerhalb des Rechtecks; bricht ab, sobald genug gefunden sind */
  return (x0: number, x1: number, y0: number, y1: number, genug: (gefunden: TextPunkt[]) => boolean): TextPunkt[] => {
    const out: TextPunkt[] = [];
    for (let i = Math.floor(x0 / zelle); i <= Math.floor(x1 / zelle); i++) for (let j = Math.floor(y0 / zelle); j <= Math.floor(y1 / zelle); j++) {
      for (const t of g.get(`${i},${j}`) ?? []) {
        if (t.p[0] > x0 && t.p[0] < x1 && t.p[1] > y0 && t.p[1] < y1) { out.push(t); if (genug(out)) return out; }
      }
    }
    return out;
  };
}
type TextSuche = ReturnType<typeof textGitter>;

function wandPaare(linien: Linie[], waagrecht: boolean, s: number, schraffur: Schraffur, texte: TextSuche, seite: number, max: number): WandStueck[] {
  // Blattrahmen (fast so lang wie die Seite) und Maßlinien sind keine Wände
  const lang = linien.filter((l) => !l.masslinie && (l.b - l.a) * s >= ERKENNUNG.wand_laenge_min_mm * 0.7 && l.b - l.a < seite * 0.85);
  const out: WandStueck[] = [];
  const dmin = ERKENNUNG.wand_dicke_mm.min / s, dmax = ERKENNUNG.wand_dicke_mm.max / s;
  for (const l of lang) {
    const paare: WandStueck[] = [];
    for (const k of imBereich(lang, l.c + dmin, l.c + dmax)) {
      const a = Math.max(l.a, k.a), b = Math.min(l.b, k.b);
      if ((b - a) * s < ERKENNUNG.wand_laenge_min_mm) continue;
      // keine andere lange Linie dazwischen, die den gemeinsamen Teil größtenteils abdeckt
      if (imBereich(lang, l.c + 0.3, k.c - 0.3).some((z) => Math.min(z.b, b) - Math.max(z.a, a) > (b - a) * 0.5)) continue;
      // Text zwischen den Linien: Tabelle oder Schriftfeld, keine Wand
      const genug = (f: TextPunkt[]) => f.length >= 3 || f.some((t) => t.woerter);
      const drin = waagrecht ? texte(a, b, l.c, k.c, genug) : texte(l.c, k.c, a, b, genug);
      if (drin.length >= 3 || drin.some((t) => t.woerter)) continue;
      const sch = schraffur(waagrecht, l.c, k.c, a, b);
      paare.push({ waagrecht, c1: l.c, c2: k.c, a, b, schraffur: sch.dichte, luecken: sch.dichte * (1000 / s) >= 2 ? schraffurLuecken(sch.lagen, a, b, 600 / s) : [] });
    }
    // gibt es schraffierte Partner, zählen nur diese (sonst paart sich die Wandkante mit nahen Hilfslinien)
    const mitSchraffur = paare.filter((p) => p.schraffur * (1000 / s) >= 2);
    out.push(...(mitSchraffur.length ? mitSchraffur : paare));
    if (out.length > max) return out;
  }
  return out;
}

type Schraffur = (waagrecht: boolean, c1: number, c2: number, a: number, b: number) => { dichte: number; lagen: number[] };

/** Lücken in der Schraffur (mindestens min lang, nicht an den Enden) */
function schraffurLuecken(lagen: number[], a: number, b: number, min: number): [number, number][] {
  const l = [...lagen].sort((x, y) => x - y);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < l.length; i++) if (l[i + 1] - l[i] >= min) out.push([l[i], l[i + 1]]);
  void a; void b;
  return out;
}

/** Schraffur-Zähler: schräge kurze Striche zwischen zwei Wandlinien je pt Wandlänge (Gitter für Tempo) */
function schraffurZaehler(segs: Seg[]): Schraffur {
  const zelle = 10;
  const gitter = new Map<string, Seg[]>();
  for (const g of segs) {
    const k = `${Math.floor((g.x1 + g.x2) / 2 / zelle)},${Math.floor((g.y1 + g.y2) / 2 / zelle)}`;
    const l = gitter.get(k); if (l) l.push(g); else gitter.set(k, [g]);
  }
  return (waagrecht, c1, c2, a, b) => {
    const x0 = waagrecht ? a : c1, x1 = waagrecht ? b : c2, y0 = waagrecht ? c1 : a, y1 = waagrecht ? c2 : b;
    let n = 0;
    const lagen: number[] = [];
    for (let i = Math.floor(x0 / zelle); i <= Math.floor(x1 / zelle); i++) for (let j = Math.floor(y0 / zelle); j <= Math.floor(y1 / zelle); j++) {
      for (const g of gitter.get(`${i},${j}`) ?? []) {
        const qa = waagrecht ? g.y1 : g.x1, qb = waagrecht ? g.y2 : g.x2;
        const la = waagrecht ? g.x1 : g.y1, lb = waagrecht ? g.x2 : g.y2;
        if (Math.min(qa, qb) < c1 - 0.3 || Math.max(qa, qb) > c2 + 0.3) continue;
        if (Math.min(la, lb) < a - 0.5 || Math.max(la, lb) > b + 0.5) continue;
        if (Math.abs(qa - qb) < (c2 - c1) * 0.5) continue;
        n++;
        lagen.push((la + lb) / 2);
      }
    }
    return { dichte: n / Math.max(1e-9, b - a), lagen };
  };
}

// ---------------------------------------------------------------- Hauptfunktion

const ZU_DICHT = 'Plan zu dicht für die Erkennung (sehr viele Linien oder Texte) – bitte eine Seite nur mit dem Grundriss hochladen.';

export function erkenneHeizhaus(v: PlanVektoren, quelle: string): HeizhausErgebnis {
  if (v.texte.length > ERKENNUNG.max_texte) return { heizhaus: null, meldungen: [ZU_DICHT] };
  const g = ausGrundriss(v, quelle);
  if (g.heizhaus) return g;
  const a = ausAnsicht(v, quelle);
  if (a.heizhaus) return { heizhaus: a.heizhaus, meldungen: a.meldungen };
  return { heizhaus: null, meldungen: [...g.meldungen, ...a.meldungen] };
}

function ausGrundriss(v: PlanVektoren, quelle: string): HeizhausErgebnis {
  const meldungen: string[] = [];
  const winkel = lesewinkel(v.texte);
  const d = dreher(v, winkel);
  const segs = segmente(v, d);
  const linien = achsLinien(segs);
  if (linien.h.length + linien.v.length > ERKENNUNG.max_linien) return { heizhaus: null, meldungen: [ZU_DICHT] };

  // Maßstab
  const masse = masszahlen(v.texte, d, winkel);
  const textMassstab = massstabAusText(v.texte);
  const treffer = masse.flatMap((m) => masslinienKandidaten(m, linien));
  const ms = massstabAusMassen(treffer, textMassstab);
  let mm_je_pt: number;
  if (ms && (ms.anzahl >= 3 || (ms.anzahl >= 2 && textMassstab && Math.abs(Math.log(ms.mm_je_pt / textMassstab)) < 0.02))) {
    mm_je_pt = ms.mm_je_pt;
  } else if (textMassstab) {
    mm_je_pt = textMassstab;
    meldungen.push('Maßstab aus dem Schriftfeld übernommen (zu wenige Maßzahlen zum Gegenprüfen).');
  } else {
    return { heizhaus: null, meldungen: [...meldungen, `Maßstab nicht sicher erkennbar (${masse.length} Maßzahlen gefunden, keine passen zusammen). Bei gezeichneten Zahlen hilft die Texterkennung.`] };
  }
  // Maßlinien merken: sie dürfen keine Wände bilden
  const massTreffer = ms?.treffer ?? [];
  for (const t of massTreffer) {
    const liste = t.mass.waagrecht ? linien.h : linien.v;
    for (const l of imBereich(liste, t.linie.c - 0.2, t.linie.c + 0.2)) if (l.a >= t.linie.a - 0.5 && l.b <= t.linie.b + 0.5) l.masslinie = true;
  }
  const s = mm_je_pt;

  // Wände
  const schraffur = schraffurZaehler(segs.filter((g) => { const dx = Math.abs(g.x2 - g.x1), dy = Math.abs(g.y2 - g.y1); return dx > 0.05 && dy > 0.05 && Math.hypot(dx, dy) * s < 800; }));
  const textPunkte = textGitter(v.texte.filter((t) => t.text.trim().length >= 2).map((t) => ({ p: d(t.x, t.y), woerter: /[A-Za-zÄÖÜäöü]{3}/.test(t.text) })));
  const [sw, sh] = Math.abs(winkel) === 90 ? [v.hoehe, v.breite] : [v.breite, v.hoehe];
  const maxK = ERKENNUNG.max_wandkandidaten;
  const roh = wandPaare(linien.h, true, s, schraffur, textPunkte, sw, maxK);
  if (roh.length <= maxK) roh.push(...wandPaare(linien.v, false, s, schraffur, textPunkte, sh, maxK - roh.length));
  if (roh.length > maxK) return { heizhaus: null, meldungen: [...meldungen, ZU_DICHT] };
  const stuecke = waendeAuswaehlen(roh, s);
  if (stuecke.length > ERKENNUNG.max_waende) return { heizhaus: null, meldungen: [...meldungen, ZU_DICHT] };
  if (stuecke.length < 3) {
    return { heizhaus: null, meldungen: [...meldungen, 'Keinen Grundriss mit Wänden (Doppellinien) gefunden.'] };
  }
  const mm = (p: number) => p * s;
  // Lücken in der Schraffur sind Öffnungen: Wand dort teilen
  const geteilt: WandStueck[] = stuecke.flatMap((w) => {
    const teile: WandStueck[] = [];
    let start = w.a;
    for (const [g0, g1] of w.luecken) {
      if (g0 - start > 0.5) teile.push({ ...w, a: start, b: g0, luecken: [] });
      start = g1;
    }
    if (w.b - start > 0.5) teile.push({ ...w, a: start, b: w.b, luecken: [] });
    return teile;
  });
  const waende: HhWand[] = geteilt.map((w) => {
    const c = mm((w.c1 + w.c2) / 2);
    return w.waagrecht ? { a: [mm(w.a), c], b: [mm(w.b), c], dicke_mm: rund(mm(w.c2 - w.c1)) } : { a: [c, mm(w.a)], b: [c, mm(w.b)], dicke_mm: rund(mm(w.c2 - w.c1)) };
  });
  verlaengereEcken(waende);

  // Öffnungen: Lücken zwischen fluchtenden Wandstücken gleicher Dicke
  const tor = torAusText(v.texte);
  const oeffnungen = findeOeffnungen(waende, tor);
  // Räume mit den gemessenen Lücken schließen (vor dem Übernehmen beschrifteter Maße)
  const raeume = findeRaeume(waende, oeffnungen.map((o) => ({ ...o })));
  oeffnungenAusText(oeffnungen, v.texte.map((t) => { const p = d(t.x, t.y); return { text: t.text, p: [p[0] * s, p[1] * s] as Punkt }; }));

  if (!raeume.length) return { heizhaus: null, meldungen: [...meldungen, 'Wände gefunden, aber kein geschlossener Raum.'] };

  // Raumhöhe
  const rh = raumhoeheAusText(v.texte, d, winkel);
  let hoehe_mm: number = ERKENNUNG.raum_hoehe_mm;
  const hinweise: string[] = [];
  if (rh) hinweise.push(`Raumhöhe ${fmt(rh)} mm aus dem Plan.`);
  else hinweise.push(`Raumhöhe nicht im Plan – ${fmt(ERKENNUNG.raum_hoehe_mm)} mm angenommen.`);
  if (rh) hoehe_mm = rh;
  for (const o of oeffnungen) {
    if (o.beschriftet) { hinweise.push(`${o.art === 'tor' ? 'Tor' : o.art === 'tuer' ? 'Tür' : 'Wanddurchbruch'} ${fmt(o.breite_mm)} × ${fmt(o.hoehe_mm)} mm aus der Beschriftung.`); continue; }
    hinweise.push(`${o.art === 'tor' ? 'Tor' : o.art === 'tuer' ? 'Tür' : 'Öffnung'} ${fmt(o.breite_mm)} mm breit: Höhe ${fmt(o.hoehe_mm)} mm angenommen.`);
  }

  // Einbauten
  const objekte = findeObjekte(v, d, winkel, s, raeume, waende, linien, hoehe_mm, hinweise);
  // Räume benennen
  for (const r of raeume) {
    const drin = objekte.filter((o) => imRaum(r, o.mitte, 100));
    if (drin.some((o) => o.art === 'fraese')) r.name = 'Bunker';
    else if (drin.some((o) => o.art === 'kessel')) r.name = 'Heizraum';
  }
  raeume.forEach((r, i) => { if (r.name === 'Raum') r.name = `Raum ${i + 1}`; });
  // Verteiler in den Heizraum, sonst in den größten Raum ohne Fräse
  let verteilerRaum = raeume.findIndex((r) => r.name === 'Heizraum');
  if (verteilerRaum < 0) {
    let best = -1, bestF = 0;
    raeume.forEach((r, i) => { const f = (r.max[0] - r.min[0]) * (r.max[1] - r.min[1]); if (r.name !== 'Bunker' && f > bestF) { best = i; bestF = f; } });
    verteilerRaum = best;
  }

  return {
    heizhaus: {
      version: 1, quelle, lesewinkel_grad: winkel, mm_je_pt: s, hoehe_mm, seite_pt: [v.breite, v.hoehe], ...(rh ? {} : { hoehe_angenommen: true }),
      waende: waende.map((w) => ({ a: rundP(w.a), b: rundP(w.b), dicke_mm: w.dicke_mm })),
      oeffnungen, raeume, objekte, verteilerRaum, hinweise,
    },
    meldungen: [...meldungen, `Maßstab aus ${ms?.anzahl ?? 0} Maßzahlen: 1 pt = ${fmt(s, 2)} mm.`],
  };
}

const rund = (x: number, schritt = 5) => Math.round(x / schritt) * schritt;
const rundP = (p: Punkt): Punkt => [Math.round(p[0]), Math.round(p[1])];
const fmt = (x: number, nk = 0) => x.toLocaleString('de-DE', { maximumFractionDigits: nk });

/** Wandstücke filtern: Schraffur oder Anschluss an andere Wände; dann größte zusammenhängende Gruppe (der Grundriss) */
function waendeAuswaehlen(roh: WandStueck[], s: number): WandStueck[] {
  if (!roh.length) return [];
  // Kästen in pt (für Berührung)
  const kasten = (w: WandStueck) => (w.waagrecht ? { x0: w.a, x1: w.b, y0: w.c1, y1: w.c2 } : { x0: w.c1, x1: w.c2, y0: w.a, y1: w.b });
  const tol = 30 / s;
  const beruehrt = (p: WandStueck, q: WandStueck) => {
    const a = kasten(p), b = kasten(q);
    if (a.x0 - tol <= b.x1 && b.x0 - tol <= a.x1 && a.y0 - tol <= b.y1 && b.y0 - tol <= a.y1) return true;
    // fluchtende Stücke gleicher Wand über eine Öffnung (Tor, Tür, Durchbruch) hinweg gehören zusammen
    if (p.waagrecht !== q.waagrecht || Math.abs(p.c1 - q.c1) > 0.3 || Math.abs(p.c2 - q.c2) > 0.3) return false;
    const luecke = Math.max(p.a, q.a) - Math.min(p.b, q.b);
    return luecke <= ERKENNUNG.oeffnung_max_mm / s;
  };
  // doppelte Paare (z. B. Innen- und Außenlinie mehrfach gepaart) zusammenfassen
  const eindeutig: WandStueck[] = [];
  for (const w of roh.sort((p, q) => (q.b - q.a) - (p.b - p.a))) {
    if (eindeutig.some((e) => e.waagrecht === w.waagrecht && Math.abs(e.c1 - w.c1) < 0.3 && Math.abs(e.c2 - w.c2) < 0.3 && w.a >= e.a - 0.5 && w.b <= e.b + 0.5)) continue;
    eindeutig.push(w);
  }
  // Sind Wände schraffiert gezeichnet, zählen nur schraffierte Paare mit passender Dicke (Schnitte, Hilfslinien fallen weg)
  const schraffiert = eindeutig.filter((w) => w.schraffur * (1000 / s) >= 2);
  let ok: WandStueck[];
  if (schraffiert.length >= 3) {
    const dicken = schraffiert.map((w) => w.c2 - w.c1).sort((a, b) => a - b);
    const med = dicken[dicken.length >> 1];
    ok = schraffiert.filter((w) => Math.abs(w.c2 - w.c1 - med) <= med * 0.35);
  } else {
    ok = eindeutig.filter((w) => eindeutig.some((q) => q !== w && q.waagrecht !== w.waagrecht && beruehrt(w, q)));
  }
  // Gruppen
  const gruppe = new Array<number>(ok.length).fill(-1);
  let n = 0;
  for (let i = 0; i < ok.length; i++) {
    if (gruppe[i] >= 0) continue;
    const stapel = [i];
    gruppe[i] = n;
    while (stapel.length) {
      const k = stapel.pop()!;
      for (let j = 0; j < ok.length; j++) if (gruppe[j] < 0 && beruehrt(ok[k], ok[j])) { gruppe[j] = n; stapel.push(j); }
    }
    n++;
  }
  let best = -1, bestL = 0;
  for (let g = 0; g < n; g++) {
    const glieder = ok.filter((_, i) => gruppe[i] === g);
    const hatBeide = glieder.some((w) => w.waagrecht) && glieder.some((w) => !w.waagrecht);
    const l = glieder.reduce((a, w) => a + (w.b - w.a), 0);
    if (hatBeide && l > bestL) { best = g; bestL = l; }
  }
  return best < 0 ? [] : ok.filter((_, i) => gruppe[i] === best);
}

/** Wandenden bis in die Ecke verlängern (beide Wände enden dort an der Außenkante), damit Ecken geschlossen sind */
function verlaengereEcken(waende: HhWand[]) {
  for (const w of waende) {
    const waag = w.a[1] === w.b[1];
    for (const q of waende) {
      if (q === w || (q.a[1] === q.b[1]) === waag) continue;
      // q ist senkrecht zu w; schneidet die Verlängerung?
      const qc = waag ? q.a[0] : q.a[1];
      const q0 = waag ? Math.min(q.a[1], q.b[1]) : Math.min(q.a[0], q.b[0]);
      const q1 = waag ? Math.max(q.a[1], q.b[1]) : Math.max(q.a[0], q.b[0]);
      const wc = waag ? w.a[1] : w.a[0];
      if (wc < q0 - q.dicke_mm || wc > q1 + q.dicke_mm) continue;
      const i0 = waag ? 0 : 1;
      const lo = Math.min(w.a[i0], w.b[i0]), hi = Math.max(w.a[i0], w.b[i0]);
      const reich = q.dicke_mm / 2 + w.dicke_mm + 60;
      if (qc < lo && lo - qc <= reich) { if (w.a[i0] < w.b[i0]) w.a[i0] = qc - q.dicke_mm / 2; else w.b[i0] = qc - q.dicke_mm / 2; }
      if (qc > hi && qc - hi <= reich) { if (w.a[i0] > w.b[i0]) w.a[i0] = qc + q.dicke_mm / 2; else w.b[i0] = qc + q.dicke_mm / 2; }
    }
  }
}

function torAusText(texte: PlanText[]): { breite: number; hoehe: number } | null {
  const alle = texte.map((t) => t.text).join(' ');
  const m = /\b(?:tor|einbringöffnung|einbringung)\b[^\d]{0,40}?(\d{3,4})\s*[x×]\s*(\d{3,4})/i.exec(alle) ?? /\btor\b.{0,60}?(\d{3,4})\s*[x×]\s*(\d{3,4})/i.exec(alle);
  if (!m) {
    // „3000x3000mm“ als eigener Text direkt nach einem Text mit „Tor“
    for (let i = 0; i < texte.length; i++) {
      if (!/\btor\b/i.test(texte[i].text)) continue;
      for (const t of texte) {
        const k = /^(\d{3,4})\s*[x×]\s*(\d{3,4})\s*(?:mm)?$/i.exec(t.text.trim());
        if (k && Math.hypot(t.x - texte[i].x, t.y - texte[i].y) < 4 * Math.max(t.hoehe, texte[i].hoehe, 8)) return { breite: Number(k[1]), hoehe: Number(k[2]) };
      }
    }
    return null;
  }
  return { breite: Number(m[1]), hoehe: Number(m[2]) };
}

const DURCHBRUCH_RE = /(mauer|wand)?durchbruch|kernbohrung|aussparung/i;

/**
 * Beschriftete Öffnungen („Mauerdurchbruch 650x650mm“, „Tür 1010x2135“): jede Beschriftung gilt nur für die nächste
 * passende Öffnung (höchstens 4,5 m entfernt). Passend heißt: das Maß aus dem Text ist nicht breiter als die gemessene
 * Lücke, und ein Tor (Lücke ab 2 m) wird nicht durch eine kleinere Tür- oder Durchbruchsangabe ersetzt.
 * Angaben in cm (z. B. „Tür 101x213“) werden erkannt, wenn erst ×10 zur Lücke passt.
 */
/**
 * Passt die Angabe aus dem Text zur gemessenen Lücke? Tür: Breite ±15 % (mindestens ±150 mm), Angabe in cm nur bei Türen
 * (z. B. „101x213“). Durchbruch: nicht breiter als die Lücke und mindestens 40 % davon (eine Kernbohrung ist keine Türlücke).
 */
function passendesMass(art: OeffnungArt, b: number, h: number, luecke: number): [number, number] | null {
  if (art === 'tuer') {
    const tuerPasst = (x: number) => Math.abs(x - luecke) <= Math.max(150, luecke * 0.15);
    if (tuerPasst(b)) return [b, h];
    if (tuerPasst(b * 10)) return [b * 10, h * 10];
    return null;
  }
  return b >= luecke * 0.4 && b <= luecke + 150 ? [b, h] : null;
}

function oeffnungenAusText(oeffnungen: HhOeffnung[], texte: { text: string; p: Punkt }[]) {
  const zuordnung = new Map<HhOeffnung, { b: number; h: number; art: OeffnungArt; abst: number }>();
  for (const t of texte) {
    const art: OeffnungArt | null = DURCHBRUCH_RE.test(t.text) ? 'durchbruch' : /\btür\b|\btuer\b/i.test(t.text) ? 'tuer' : null;
    if (!art) continue;
    // Maße im selben Text oder in einer Folgezeile direkt daneben
    const nachbarn = texte.filter((u) => Math.hypot(u.p[0] - t.p[0], u.p[1] - t.p[1]) < 1200).map((u) => u.text).join(' ');
    const m = /(\d{2,4})\s*[x×]\s*(\d{2,4})/.exec(t.text) ?? /(\d{2,4})\s*[x×]\s*(\d{2,4})/.exec(nachbarn);
    if (!m) continue;
    let bestO: HhOeffnung | null = null, bestAbst = 4500, bestMass: [number, number] | null = null;
    for (const o of oeffnungen) {
      const abst = Math.hypot(t.p[0] - o.mitte[0], t.p[1] - o.mitte[1]);
      if (abst >= bestAbst || o.art === 'tor') continue;
      const mass = passendesMass(art, Number(m[1]), Number(m[2]), o.breite_mm);
      if (!mass) continue;
      const [bb, hh] = mass;
      bestO = o; bestAbst = abst; bestMass = [bb, hh];
    }
    if (!bestO || !bestMass) continue;
    const alt = zuordnung.get(bestO);
    if (!alt || bestAbst < alt.abst) zuordnung.set(bestO, { b: bestMass[0], h: bestMass[1], art, abst: bestAbst });
  }
  for (const [o, z] of zuordnung) { o.art = z.art; o.breite_mm = z.b; o.hoehe_mm = z.h; o.beschriftet = true; }
}

function findeOeffnungen(waende: HhWand[], tor: { breite: number; hoehe: number } | null): HhOeffnung[] {
  const out: HhOeffnung[] = [];
  for (let i = 0; i < waende.length; i++) {
    for (let j = 0; j < waende.length; j++) {
      if (i === j) continue;
      const p = waende[i], q = waende[j];
      const waag = p.a[1] === p.b[1];
      if ((q.a[1] === q.b[1]) !== waag) continue;
      if (Math.abs(p.dicke_mm - q.dicke_mm) > 40) continue;
      const i0 = waag ? 0 : 1, i1 = waag ? 1 : 0;
      if (Math.abs(p.a[i1] - q.a[i1]) > 20) continue;
      const pEnde = Math.max(p.a[i0], p.b[i0]), qAnf = Math.min(q.a[i0], q.b[i0]);
      const luecke = qAnf - pEnde;
      if (luecke < 300 || luecke > ERKENNUNG.oeffnung_max_mm) continue;
      // nächste fluchtende Wand: keine andere ragt in die Lücke (auch keine, die p überlappt, z. B. am Anschluss einer Innenwand)
      if (waende.some((r, k) => k !== i && k !== j && (r.a[1] === r.b[1]) === waag && Math.abs(r.a[i1] - p.a[i1]) <= 20 && Math.max(r.a[i0], r.b[i0]) > pEnde + 1 && Math.min(r.a[i0], r.b[i0]) < qAnf - 1)) continue;
      const art: OeffnungArt = luecke >= 2000 ? 'tor' : luecke >= 600 ? 'tuer' : 'durchbruch';
      const torPasst = art === 'tor' && !!tor && Math.abs(tor.breite - luecke) <= 400;
      const hoehe = art === 'tor' ? (torPasst ? tor!.hoehe : ERKENNUNG.tor_hoehe_mm) : art === 'tuer' ? ERKENNUNG.tuer_hoehe_mm : ERKENNUNG.durchbruch_hoehe_mm;
      const mitte: Punkt = waag ? [Math.round((pEnde + qAnf) / 2), Math.round(p.a[1])] : [Math.round(p.a[0]), Math.round((pEnde + qAnf) / 2)];
      out.push({ mitte, richtung: waag ? [1, 0] : [0, 1], breite_mm: torPasst ? tor!.breite : rund(luecke, 10), hoehe_mm: hoehe, dicke_mm: p.dicke_mm, art, ...(torPasst ? { beschriftet: true } : {}) });
    }
  }
  return out;
}

/** Räume als umschlossene Flächen eines Rasters (Wände und geschlossene Öffnungen sind Grenzen) */
function findeRaeume(waende: HhWand[], oeffnungen: HhOeffnung[]): HhRaum[] {
  const r = ERKENNUNG.raster_mm;
  const kaesten = waende.map((w) => {
    const h = w.dicke_mm / 2;
    return { x0: Math.min(w.a[0], w.b[0]) - (w.a[1] === w.b[1] ? 0 : h), x1: Math.max(w.a[0], w.b[0]) + (w.a[1] === w.b[1] ? 0 : h), y0: Math.min(w.a[1], w.b[1]) - (w.a[1] === w.b[1] ? h : 0), y1: Math.max(w.a[1], w.b[1]) + (w.a[1] === w.b[1] ? h : 0) };
  });
  for (const o of oeffnungen) {
    const h = o.dicke_mm / 2, b = o.breite_mm / 2 + r;
    kaesten.push(o.richtung[0] ? { x0: o.mitte[0] - b, x1: o.mitte[0] + b, y0: o.mitte[1] - h, y1: o.mitte[1] + h } : { x0: o.mitte[0] - h, x1: o.mitte[0] + h, y0: o.mitte[1] - b, y1: o.mitte[1] + b });
  }
  const x0 = Math.min(...kaesten.map((k) => k.x0)) - 2 * r, y0 = Math.min(...kaesten.map((k) => k.y0)) - 2 * r;
  const x1 = Math.max(...kaesten.map((k) => k.x1)) + 2 * r, y1 = Math.max(...kaesten.map((k) => k.y1)) + 2 * r;
  const nx = Math.ceil((x1 - x0) / r), ny = Math.ceil((y1 - y0) / r);
  if (nx * ny > 4_000_000) return [];
  const feld = new Int32Array(nx * ny); // 0 frei, -1 Wand, >0 Raum
  for (const k of kaesten) {
    const i0 = Math.max(0, Math.floor((k.x0 - x0) / r)), i1 = Math.min(nx - 1, Math.floor((k.x1 - x0) / r));
    const j0 = Math.max(0, Math.floor((k.y0 - y0) / r)), j1 = Math.min(ny - 1, Math.floor((k.y1 - y0) / r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) feld[j * nx + i] = -1;
  }
  const fuellen = (start: number, wert: number): number[] => {
    const zellen: number[] = [];
    const stapel = [start];
    feld[start] = wert;
    while (stapel.length) {
      const z = stapel.pop()!;
      zellen.push(z);
      const i = z % nx, j = (z / nx) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const n = b * nx + a;
        if (feld[n] === 0) { feld[n] = wert; stapel.push(n); }
      }
    }
    return zellen;
  };
  fuellen(0, 1); // außen
  const raeume: HhRaum[] = [];
  let nummer = 2;
  for (let z = 0; z < feld.length; z++) {
    if (feld[z] !== 0) continue;
    const zellen = fuellen(z, nummer++);
    if (zellen.length * r * r < ERKENNUNG.raum_flaeche_min_m2 * 1e6) continue;
    let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity;
    for (const q of zellen) { const i = q % nx, j = (q / nx) | 0; a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); e = Math.max(e, j); }
    // Innenkante = Wandkante (Rasterzelle Rand abgleichen an den nächsten Wandkasten)
    const min: Punkt = [x0 + a * r, y0 + b * r], max: Punkt = [x0 + (c + 1) * r, y0 + (e + 1) * r];
    raeume.push({ name: 'Raum', min: schnappe(min, kaesten, 'min'), max: schnappe(max, kaesten, 'max') });
  }
  raeume.sort((p, q) => (q.max[0] - q.min[0]) * (q.max[1] - q.min[1]) - (p.max[0] - p.min[0]) * (p.max[1] - p.min[1]));
  return raeume;
}

/** Rasterkante auf die nächste Wandkante ziehen (genauere Innenmaße) */
function schnappe(p: Punkt, kaesten: { x0: number; x1: number; y0: number; y1: number }[], seite: 'min' | 'max'): Punkt {
  const r = ERKENNUNG.raster_mm;
  let x = p[0], y = p[1], bx = r * 1.5, by = r * 1.5;
  for (const k of kaesten) {
    const kx = seite === 'min' ? k.x1 : k.x0, ky = seite === 'min' ? k.y1 : k.y0;
    if (Math.abs(kx - p[0]) < bx) { bx = Math.abs(kx - p[0]); x = kx; }
    if (Math.abs(ky - p[1]) < by) { by = Math.abs(ky - p[1]); y = ky; }
  }
  return [Math.round(x), Math.round(y)];
}

function imRaum(r: HhRaum, p: Punkt, rand = 0) {
  return p[0] >= r.min[0] - rand && p[0] <= r.max[0] + rand && p[1] >= r.min[1] - rand && p[1] <= r.max[1] + rand;
}

/** Text in der Nähe eines Punkts (mm), Abstand in mm */
function naheTexte(texte: { t: PlanText; p: Punkt }[], p: Punkt, radius: number) {
  return texte.filter((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) <= radius);
}

const RAUMHOEHE_RE = /(?:raumh(?:ö|oe|o)he|lichte\s*h(?:ö|oe|o)he|\bLH\b|\bRH\b)/i;

/** „Raumhöhe … 3500 mm“ im selben Text oder als Zahl in derselben Zeile rechts daneben */
function raumhoeheAusText(texte: PlanText[], d: (x: number, y: number) => Punkt, winkel: number): number | null {
  const ok = (x: number) => x >= 2000 && x <= 20_000;
  for (const t of texte) {
    if (!RAUMHOEHE_RE.test(t.text)) continue;
    const m = /(\d{1,2}[.,]\d{1,3})\s*m\b|(\d{4,5})\s*(?:mm)?/i.exec(t.text.replace(RAUMHOEHE_RE, ''));
    if (m) { const x = m[1] ? Number(m[1].replace(',', '.')) * 1000 : Number(m[2]); if (ok(x)) return Math.round(x); }
    // Zahl in derselben Zeile rechts
    const [lx, ly] = d(t.x, t.y);
    const rechtsKante = lx + t.breite / 2;
    let best: number | null = null, bestAbst = Infinity;
    for (const u of texte) {
      if (u === t || Math.abs(norm180(u.winkel_grad - winkel)) > 3) continue;
      const [ux, uy] = d(u.x, u.y);
      if (Math.abs(uy - ly) > Math.max(t.hoehe, u.hoehe) * 0.8) continue;
      const abst = ux - u.breite / 2 - rechtsKante;
      if (abst < -2 || abst > 250) continue;
      const k = /^(\d{1,2}[.,]\d{1,3})\s*m$|^(\d{4,5})\s*(?:mm)?$/i.exec(u.text.trim());
      if (!k) continue;
      const x = k[1] ? Number(k[1].replace(',', '.')) * 1000 : Number(k[2]);
      if (ok(x) && abst < bestAbst) { best = Math.round(x); bestAbst = abst; }
    }
    if (best) return best;
  }
  return null;
}

// ---------------------------------------------------------------- Einbauten

/** Kreise aus Linienzügen (geschlossen, Punkte gleich weit vom Mittelpunkt) */
export function kreiseAus(v: PlanVektoren, d: (x: number, y: number) => Punkt): { m: Punkt; r: number }[] {
  const out: { m: Punkt; r: number }[] = [];
  for (const p of v.pfade) {
    if (p.length < 24) continue;
    const roh: Punkt[] = [];
    for (let i = 0; i < p.length; i += 2) {
      const q = d(p[i], p[i + 1]);
      const l = roh[roh.length - 1];
      if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-3) roh.push(q);
    }
    const zu = Math.hypot(roh[0][0] - roh[roh.length - 1][0], roh[0][1] - roh[roh.length - 1][1]);
    // Schlusspunkt (= Anfang) nicht doppelt zählen, sonst verschiebt er den Mittelpunkt
    const pts = zu < 1e-3 ? roh.slice(0, -1) : roh;
    const n = pts.length;
    if (n < 12) continue;
    let mx = 0, my = 0;
    for (const q of pts) { mx += q[0]; my += q[1]; }
    mx /= n; my /= n;
    const rs = pts.map((q) => Math.hypot(q[0] - mx, q[1] - my));
    const r = rs.reduce((a, b) => a + b, 0) / n;
    if (r < 1 || zu > r * 0.15) continue;
    if (rs.some((x) => Math.abs(x - r) > r * 0.03)) continue;
    // Winkelabdeckung (ganzer Kreis, nicht nur Bogen)
    const w = new Set(pts.map((q) => Math.floor(((Math.atan2(q[1] - my, q[0] - mx) + Math.PI) / (2 * Math.PI)) * 12)));
    if (w.size < 11) continue;
    if (out.some((k) => Math.hypot(k.m[0] - mx, k.m[1] - my) < r * 0.02 && Math.abs(k.r - r) < r * 0.02)) continue;
    out.push({ m: [mx, my], r });
  }
  return out;
}

const KESSEL_RE = /\b(kessel|hackgut|pellet|rhk|hsk|biomatic|hargassner|fröling|froling|eta\b|kwb|herz\b|viessmann|guntamatic|solarfocus|schmid|binder|heizomat|ökofen|oekofen|windhager|hdg)\b/i;
const PUFFER_RE = /\b(puffer|pufferspeicher|speicher)\b/i;
const FRAESE_RE = /\b(fräse|fräser|fraese|raumaustragung|rührwerk|federkern)/i;
const KAMIN_RE = /\b(kamin|schornstein|abgas)/i;
const SCHALT_RE = /schaltschrank/i;

function findeObjekte(v: PlanVektoren, d: (x: number, y: number) => Punkt, winkel: number, s: number, raeume: HhRaum[], waende: HhWand[], linien: { h: Linie[]; v: Linie[] }, raumhoehe: number, hinweise: string[]): HhObjekt[] {
  const objekte: HhObjekt[] = [];
  const texte = v.texte.map((t) => { const p = d(t.x, t.y); return { t, p: [p[0] * s, p[1] * s] as Punkt }; });
  const imHaus = (p: Punkt, rand = 0) => raeume.some((r) => imRaum(r, p, rand));
  const huelle = waende.length ? { x0: Math.min(...waende.flatMap((w) => [w.a[0], w.b[0]])), x1: Math.max(...waende.flatMap((w) => [w.a[0], w.b[0]])), y0: Math.min(...waende.flatMap((w) => [w.a[1], w.b[1]])), y1: Math.max(...waende.flatMap((w) => [w.a[1], w.b[1]])) } : null;
  const nahHaus = (p: Punkt, rand: number) => !!huelle && p[0] >= huelle.x0 - rand && p[0] <= huelle.x1 + rand && p[1] >= huelle.y0 - rand && p[1] <= huelle.y1 + rand;

  // Kreise
  const kreise = kreiseAus(v, d).map((k) => ({ m: [k.m[0] * s, k.m[1] * s] as Punkt, r: k.r * s })).filter((k) => k.r >= 100 && k.r <= 4000 && nahHaus(k.m, 1500));
  // konzentrische Kreise: der größte zählt (Text-Ø bevorzugt)
  kreise.sort((a, b) => b.r - a.r);
  const genommen: { m: Punkt; r: number }[] = [];
  for (const k of kreise) {
    if (genommen.some((g) => Math.hypot(g.m[0] - k.m[0], g.m[1] - k.m[1]) < g.r * 0.2)) continue;
    genommen.push(k);
  }
  for (const k of genommen) {
    const nah = naheTexte(texte, k.m, k.r * 1.3).map((x) => x.t.text).join(' ');
    // Ø aus Text (z. B. „Ø 4000“), wenn er zum Kreis passt
    let durchmesser = k.r * 2;
    const dm = [...nah.matchAll(/[Ø∅]\s*(\d{3,5})/g)].map((m) => Number(m[1])).filter((x) => Math.abs(x - k.r * 2) < k.r * 0.25);
    if (dm.length) durchmesser = Math.min(...dm);
    durchmesser = rund(durchmesser, 10);
    const beschriftet = FRAESE_RE.test(nah) || PUFFER_RE.test(nah) || KAMIN_RE.test(nah);
    // kleine unbeschriftete Kreise im Raum sind Teile von Maschinen (Motoren, Rohre), keine eigenen Bauteile
    if (!beschriftet && imHaus(k.m) && durchmesser < 800) continue;
    let art: ObjektArt = 'sonstiges', name = 'Rundes Bauteil', hoehe = 1000;
    if (FRAESE_RE.test(nah)) { art = 'fraese'; name = `Austragung (Fräse) Ø ${fmt(durchmesser)}`; hoehe = 400; }
    else if (PUFFER_RE.test(nah)) { art = 'puffer'; name = `Puffer Ø ${fmt(durchmesser)}`; hoehe = Math.min(raumhoehe - 300, ERKENNUNG.puffer_hoehe_mm); hinweise.push(`Puffer Ø ${fmt(durchmesser)} mm: Höhe ${fmt(hoehe)} mm angenommen.`); }
    else if (KAMIN_RE.test(nah) || (!imHaus(k.m) && durchmesser <= 1200)) { art = 'kamin'; name = `Kamin Ø ${fmt(durchmesser)}`; hoehe = raumhoehe + 1000; if (!KAMIN_RE.test(nah)) hinweise.push(`Runder Körper Ø ${fmt(durchmesser)} mm außen an der Wand als Kamin gedeutet – bitte prüfen.`); }
    else { hinweise.push(`Runder Körper Ø ${fmt(durchmesser)} mm ohne Beschriftung – Art bitte prüfen.`); }
    objekte.push({ art, name, mitte: rundP(k.m), durchmesser_mm: rund(durchmesser, 10), hoehe_mm: rund(hoehe, 10) });
  }

  // Kessel und Schaltschrank über Beschriftung + umgebendes Rechteck
  const gesehen: Punkt[] = [];
  for (const { t, p } of texte) {
    const kessel = KESSEL_RE.test(t.text) && !/kesselnr|kessel nr|kessel-nr|kesseltyp/i.test(t.text) && t.text.length <= 40;
    const schalt = SCHALT_RE.test(t.text);
    if (!kessel && !schalt) continue;
    if (!imHaus(p, 50)) continue;
    if (gesehen.some((g) => Math.hypot(g[0] - p[0], g[1] - p[1]) < 1500)) continue;
    const kasten = umgebendesRechteck(linien, [p[0] / s, p[1] / s], s, schalt ? 2500 : 6000);
    if (schalt) {
      const m = /(\d{3,4})\s*H\s*\/\s*(\d{3,4})\s*B\s*\/\s*(\d{2,4})\s*T/i.exec(t.text);
      const b = m ? Number(m[2]) : 800, tiefe = m ? Number(m[3]) : 400, h = m ? Number(m[1]) : 2000;
      objekte.push({ art: 'schaltschrank', name: 'Schaltschrank', mitte: rundP(kasten ? kasten.m : p), breite_mm: kasten ? kasten.b : b, tiefe_mm: kasten ? kasten.t : tiefe, hoehe_mm: h });
      gesehen.push(p);
      continue;
    }
    if (!kasten) { hinweise.push(`„${t.text.trim()}“ gefunden, aber kein Umriss – Kessel nicht gesetzt.`); continue; }
    objekte.push({ art: 'kessel', name: `Kessel ${t.text.trim()}`.slice(0, 120), mitte: rundP(kasten.m), breite_mm: kasten.b, tiefe_mm: kasten.t, hoehe_mm: ERKENNUNG.kessel_hoehe_mm });
    hinweise.push(`Kessel „${t.text.trim()}“: Höhe ${fmt(ERKENNUNG.kessel_hoehe_mm)} mm angenommen.`);
    gesehen.push(p);
  }
  return objekte;
}

/** größtes achsparalleles Rechteck um einen Punkt (pt), dessen vier Seiten als Linien gezeichnet sind */
function umgebendesRechteck(l: { h: Linie[]; v: Linie[] }, p: Punkt, s: number, maxMm: number): { m: Punkt; b: number; t: number } | null {
  const max = maxMm / s, min = 400 / s;
  const deckt = (x: Linie, a: number, b: number) => x.a <= a + (b - a) * 0.1 && x.b >= b - (b - a) * 0.1;
  const links = imBereich(l.v, p[0] - max, p[0] - 0.5).filter((x) => x.a <= p[1] && x.b >= p[1] && !x.masslinie).sort((a, b) => b.c - a.c).slice(0, 8);
  const rechts = imBereich(l.v, p[0] + 0.5, p[0] + max).filter((x) => x.a <= p[1] && x.b >= p[1] && !x.masslinie).sort((a, b) => a.c - b.c).slice(0, 8);
  const unten = imBereich(l.h, p[1] - max, p[1] - 0.5).filter((x) => x.a <= p[0] && x.b >= p[0] && !x.masslinie).sort((a, b) => b.c - a.c).slice(0, 8);
  const oben = imBereich(l.h, p[1] + 0.5, p[1] + max).filter((x) => x.a <= p[0] && x.b >= p[0] && !x.masslinie).sort((a, b) => a.c - b.c).slice(0, 8);
  let best: { x0: number; x1: number; y0: number; y1: number } | null = null, bestF = 0;
  for (const a of links) for (const b of rechts) {
    if (b.c - a.c > max || b.c - a.c < min) continue;
    for (const c of unten) for (const e of oben) {
      if (e.c - c.c > max || e.c - c.c < min) continue;
      if (!deckt(a, c.c, e.c) || !deckt(b, c.c, e.c) || !deckt(c, a.c, b.c) || !deckt(e, a.c, b.c)) continue;
      const f = (b.c - a.c) * (e.c - c.c);
      if (f > bestF) { bestF = f; best = { x0: a.c, x1: b.c, y0: c.c, y1: e.c }; }
    }
  }
  if (!best) return null;
  return { m: [((best.x0 + best.x1) / 2) * s, ((best.y0 + best.y1) / 2) * s], b: rund((best.x1 - best.x0) * s, 10), t: rund((best.y1 - best.y0) * s, 10) };
}

// ---------------------------------------------------------------- Ansicht (Werkstattplan mit Raum im Schnitt)

/**
 * Pläne ohne Grundriss mit Doppellinien, aber mit Raum-Ansicht (z. B. Verteiler-Werkstattplan mit Heizhaus):
 * waagrechte Maßkette „Wand | … | Wand“ ergibt Länge und Wanddicken, das größte senkrechte Maß die Raumhöhe,
 * eine zweite Ansicht gleicher Höhe die Raumtiefe. Ein Abschnitt der Kette mit eigenem Höhenmaß und passendem
 * Kreis in der Draufsicht ist ein Puffer.
 */
function ausAnsicht(v: PlanVektoren, quelle: string): HeizhausErgebnis {
  const winkel = lesewinkel(v.texte);
  const d = dreher(v, winkel);
  const masse = masszahlen(v.texte, d, winkel);
  const textMassstab = massstabAusText(v.texte);
  // Maßketten: waagrechte Maßzahlen auf einer Höhe
  const waag = masse.filter((m) => m.waagrecht).sort((a, b) => a.y - b.y || a.x - b.x);
  const ketten: Mass[][] = [];
  for (const m of waag) {
    const k = ketten.find((x) => Math.abs(x[0].y - m.y) < 1);
    if (k) k.push(m); else ketten.push([m]);
  }
  let best: { kette: Mass[]; s: number; passend: number } | null = null;
  for (const k of ketten) {
    if (k.length < 3) continue;
    k.sort((a, b) => a.x - b.x);
    // Maßstab aus den Abständen benachbarter Zahlen (Zahl steht mittig über ihrem Abschnitt)
    const verh: number[] = [];
    // Randmaße (Wände) stehen oft neben ihrem Abschnitt: nur Paare innerer Maße
    for (let i = 1; i + 2 < k.length; i++) {
      const p = k[i], q = k[i + 1];
      verh.push(((p.wert + q.wert) / 2) / (q.x - p.x));
    }
    if (!verh.length) continue;
    verh.sort((a, b) => a - b);
    const sk = verh[verh.length >> 1];
    const s = textMassstab && verh.some((x) => Math.abs(Math.log(x / textMassstab)) < 0.03) ? textMassstab : sk;
    const passend = verh.filter((x) => Math.abs(Math.log(x / s)) < 0.03).length + (textMassstab && s === textMassstab ? 1 : 0);
    if (!best || passend > best.passend) best = { kette: k, s, passend };
  }
  if (!best || best.passend < 2) return { heizhaus: null, meldungen: ['Keine Raum-Ansicht mit Maßkette gefunden.'] };
  const { kette, s } = best;
  const wandL = kette[0].wert <= 500 ? kette[0].wert : null;
  const wandR = kette[kette.length - 1].wert <= 500 ? kette[kette.length - 1].wert : null;
  if (wandL == null || wandR == null) return { heizhaus: null, meldungen: ['Maßkette ohne Wanddicken an beiden Enden – kein Raum ableitbar.'] };
  const innen = kette.slice(1, -1);
  const laenge = innen.reduce((a, m) => a + m.wert, 0);
  // Lage der Abschnitte (pt): Anfang der Kette = Mitte der ersten Innenzahl − halber Abschnitt
  const start = innen[0].x - innen[0].wert / 2 / s;
  const ende = start + laenge / s;
  const hinweise: string[] = [`Raum aus der Ansicht: Länge ${fmt(laenge)} mm innen aus der Maßkette, Wände ${fmt(wandL)} und ${fmt(wandR)} mm.`];
  // Höhe: größtes senkrechtes Maß
  const senk = masse.filter((m) => !m.waagrecht && m.wert >= 2000 && m.wert <= 20000).sort((a, b) => b.wert - a.wert);
  const hoehe_mm = senk[0]?.wert ?? ERKENNUNG.raum_hoehe_mm;
  hinweise.push(senk[0] ? `Raumhöhe ${fmt(hoehe_mm)} mm aus dem größten Höhenmaß der Ansicht.` : `Raumhöhe nicht im Plan – ${fmt(hoehe_mm)} mm angenommen.`);
  // Tiefe: zweite Ansicht mit senkrechten Linien in Raumhöhe außerhalb der Kette
  const linien = achsLinien(segmente(v, d));
  const inHoehe = linien.v.filter((l) => Math.abs((l.b - l.a) * s - hoehe_mm) <= hoehe_mm * 0.06);
  const rand = 1000 / s;
  const rechts = inHoehe.filter((l) => l.c > ende + rand), links = inHoehe.filter((l) => l.c < start - rand);
  const hoch = rechts.length >= links.length ? rechts : links;
  let tiefe: number | null = null, wandHinten = Math.max(wandL, wandR);
  if (hoch.length >= 2) {
    // die Gruppe mit gleicher Unterkante wie die meisten
    const xs = hoch.map((l) => l.c).sort((a, b) => a - b);
    const breite = (xs[xs.length - 1] - xs[0]) * s;
    // Doppellinie am Rand = Wand
    const rechtsDoppel = xs.length >= 2 && (xs[xs.length - 1] - xs[xs.length - 2]) * s <= 600 ? (xs[xs.length - 1] - xs[xs.length - 2]) * s : 0;
    const linksDoppel = xs.length >= 2 && (xs[1] - xs[0]) * s <= 600 ? (xs[1] - xs[0]) * s : 0;
    if (breite >= 1500 && breite <= 30000) {
      tiefe = rund(breite - rechtsDoppel - linksDoppel, 10);
      if (rechtsDoppel || linksDoppel) wandHinten = rund(Math.max(rechtsDoppel, linksDoppel), 5);
    }
  }
  if (tiefe == null) { tiefe = ERKENNUNG.raum_tiefe_mm; hinweise.push(`Raumtiefe nicht im Plan – ${fmt(tiefe)} mm angenommen.`); }
  else hinweise.push(`Raumtiefe ${fmt(tiefe)} mm aus der Seitenansicht.`);
  // Grundriss: Innenraum von (0,0) bis (Länge, Tiefe), Ursprung links vorne
  const x0 = -laenge / 2, y0 = -tiefe / 2, x1 = laenge / 2, y1 = tiefe / 2;
  const wv = Math.max(wandL, wandR);
  const waende: HhWand[] = [
    { a: [x0 - wandL / 2, y0 - wv], b: [x0 - wandL / 2, y1 + wandHinten], dicke_mm: wandL },
    { a: [x1 + wandR / 2, y0 - wv], b: [x1 + wandR / 2, y1 + wandHinten], dicke_mm: wandR },
    { a: [x0 - wandL, y0 - wv / 2], b: [x1 + wandR, y0 - wv / 2], dicke_mm: wv },
    { a: [x0 - wandL, y1 + wandHinten / 2], b: [x1 + wandR, y1 + wandHinten / 2], dicke_mm: wandHinten },
  ];
  if (wandHinten === wv) hinweise.push(`Vorder- und Rückwand: Dicke ${fmt(wv)} mm angenommen.`);
  // Puffer: Abschnitt mit eigenem Höhenmaß darin, bestätigt durch Kreis gleichen Durchmessers
  const objekte: HhObjekt[] = [];
  const kreise = kreiseAus(v, d).map((k) => k.r * 2 * s);
  let pos = start;
  for (const m of innen) {
    const a = pos, b = pos + m.wert / s;
    pos = b;
    if (m.wert < 600 || m.wert > 6000) continue;
    const h = senk.find((q) => q.x > a && q.x < b && q.wert < hoehe_mm);
    const kreis = kreise.some((dk) => Math.abs(dk - m.wert) <= m.wert * 0.05);
    if (!h || !kreis) continue;
    const mitteX = x0 + (((a + b) / 2) - start) * s;
    objekte.push({ art: 'puffer', name: `Puffer Ø ${fmt(m.wert)}`, mitte: [Math.round(mitteX), 0], durchmesser_mm: m.wert, hoehe_mm: h.wert });
    hinweise.push(`Puffer Ø ${fmt(m.wert)} × ${fmt(h.wert)} mm aus Ansicht und Draufsicht; Lage in der Tiefe mittig angenommen.`);
  }
  return {
    heizhaus: {
      version: 1, quelle, lesewinkel_grad: winkel, mm_je_pt: s, hoehe_mm,
      waende: waende.map((w) => ({ a: rundP(w.a), b: rundP(w.b), dicke_mm: w.dicke_mm })),
      oeffnungen: [], raeume: [{ name: 'Heizraum', min: rundP([x0, y0]), max: rundP([x1, y1]) }], objekte, verteilerRaum: 0, hinweise,
      ansicht: true, ...(senk[0] ? {} : { hoehe_angenommen: true }),
    },
    meldungen: [`Kein Grundriss, Raum aus der Ansicht abgeleitet (Maßstab 1 pt = ${fmt(s, 2)} mm).`],
  };
}
