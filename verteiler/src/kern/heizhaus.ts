/**
 * Heizhaus aus einem Plan: Wände, Öffnungen, Räume und große Einbauten (Puffer, Kessel, Fräse …) im Grundriss.
 * Koordinaten in mm im Grundriss: x nach rechts, y nach oben (im 3D wird y zu −z). Ursprung = Mitte der Planseite.
 * Erzeugt von src/kern/heizhausErkennung.ts, gespeichert in der Platzierung des Plans, korrigierbar im Kundenplan.
 */

export type Punkt = [number, number];
export type OeffnungArt = 'tor' | 'tuer' | 'durchbruch';
export type ObjektArt = 'puffer' | 'kessel' | 'fraese' | 'kamin' | 'schaltschrank' | 'sonstiges';

export interface HhWand {
  /** Mittellinie */
  a: Punkt;
  b: Punkt;
  dicke_mm: number;
}

export interface HhOeffnung {
  /** Mitte der Öffnung auf der Wandmittellinie */
  mitte: Punkt;
  /** Richtung der Wand (Einheitsvektor) */
  richtung: Punkt;
  breite_mm: number;
  hoehe_mm: number;
  dicke_mm: number;
  art: OeffnungArt;
  /** Maße aus einer Beschriftung im Plan (sonst aus der Zeichnung gemessen bzw. angenommen) */
  beschriftet?: boolean;
}

export interface HhObjekt {
  art: ObjektArt;
  name: string;
  mitte: Punkt;
  /** rund (Puffer, Fräse, Kamin) */
  durchmesser_mm?: number;
  /** eckig (Kessel, Schaltschrank) */
  breite_mm?: number;
  tiefe_mm?: number;
  hoehe_mm: number;
}

export interface HhRaum {
  name: string;
  /** Innenmaße, achsparallel */
  min: Punkt;
  max: Punkt;
}

export interface Heizhaus {
  version: 1;
  /** Dateiname und Seite, aus der erkannt wurde */
  quelle: string;
  /** Leserichtung der Planseite in Grad (Text-Winkel); der Plan wird beim Erkennen so gedreht, dass Text waagrecht liegt */
  lesewinkel_grad: number;
  /** Maßstab in mm Natur je pt Papier */
  mm_je_pt: number;
  hoehe_mm: number;
  waende: HhWand[];
  oeffnungen: HhOeffnung[];
  raeume: HhRaum[];
  objekte: HhObjekt[];
  /** Raum, in dem der Verteiler steht (Index in raeume, −1 = keiner) */
  verteilerRaum: number;
  /** was angenommen wurde oder unklar blieb */
  hinweise: string[];
  /** Größe der Planseite (pt), damit das 3D-Heizhaus deckungsgleich auf dem Planbild liegt */
  seite_pt?: Punkt;
  /** aus einer Ansicht abgeleitet (Rechteckraum, Lage nicht deckungsgleich mit dem Planbild) */
  ansicht?: boolean;
  /** Raumhöhe stand nicht im Plan (Annahme): eine vorhandene Eingabe hat Vorrang */
  hoehe_angenommen?: boolean;
}

export const HEIZHAUS_GRENZEN = {
  waende: 400, oeffnungen: 60, raeume: 20, objekte: 60, hinweise: 40,
  koordinate_mm: 1_000_000, mass_mm: { min: 1, max: 100_000 }, hoehe_mm: { min: 1000, max: 30_000 },
} as const;

const istObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const zahl = (x: unknown, min: number, max: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : null);
const punkt = (x: unknown): Punkt | null => {
  if (!Array.isArray(x) || x.length !== 2) return null;
  const a = zahl(x[0], -HEIZHAUS_GRENZEN.koordinate_mm, HEIZHAUS_GRENZEN.koordinate_mm);
  const b = zahl(x[1], -HEIZHAUS_GRENZEN.koordinate_mm, HEIZHAUS_GRENZEN.koordinate_mm);
  return a == null || b == null ? null : [a, b];
};
const text = (x: unknown, n = 200) => (typeof x === 'string' ? x.slice(0, n) : '');
const M = HEIZHAUS_GRENZEN.mass_mm;
const OEFFNUNG_ARTEN: OeffnungArt[] = ['tor', 'tuer', 'durchbruch'];
const OBJEKT_ARTEN: ObjektArt[] = ['puffer', 'kessel', 'fraese', 'kamin', 'schaltschrank', 'sonstiges'];

/** Liest ein gespeichertes Heizhaus abwehrend ein (Daten kommen aus Browser-Speicher oder Server); null = unbrauchbar */
export function liesHeizhaus(roh: unknown): Heizhaus | null {
  if (!istObj(roh) || roh.version !== 1 || !Array.isArray(roh.waende)) return null;
  const liste = <T>(x: unknown, max: number, f: (e: unknown) => T | null): T[] =>
    (Array.isArray(x) ? x.slice(0, max) : []).map(f).filter((e): e is T => e != null);
  const waende = liste(roh.waende, HEIZHAUS_GRENZEN.waende, (w): HhWand | null => {
    if (!istObj(w)) return null;
    const a = punkt(w.a), b = punkt(w.b), d = zahl(w.dicke_mm, M.min, 5000);
    return a && b && d != null ? { a, b, dicke_mm: d } : null;
  });
  const oeffnungen = liste(roh.oeffnungen, HEIZHAUS_GRENZEN.oeffnungen, (o): HhOeffnung | null => {
    if (!istObj(o)) return null;
    const mitte = punkt(o.mitte), richtung = punkt(o.richtung);
    const breite = zahl(o.breite_mm, M.min, M.max), hoehe = zahl(o.hoehe_mm, M.min, M.max), dicke = zahl(o.dicke_mm, M.min, 5000);
    const art = OEFFNUNG_ARTEN.includes(o.art as OeffnungArt) ? (o.art as OeffnungArt) : null;
    if (!mitte || !richtung || breite == null || hoehe == null || dicke == null || !art) return null;
    const l = Math.hypot(richtung[0], richtung[1]);
    return l > 0 ? { mitte, richtung: [richtung[0] / l, richtung[1] / l], breite_mm: breite, hoehe_mm: hoehe, dicke_mm: dicke, art, ...(o.beschriftet === true ? { beschriftet: true } : {}) } : null;
  });
  const raeume = liste(roh.raeume, HEIZHAUS_GRENZEN.raeume, (r): HhRaum | null => {
    if (!istObj(r)) return null;
    const min = punkt(r.min), max = punkt(r.max);
    return min && max && max[0] > min[0] && max[1] > min[1] ? { name: text(r.name, 80) || 'Raum', min, max } : null;
  });
  const objekte = liste(roh.objekte, HEIZHAUS_GRENZEN.objekte, (o): HhObjekt | null => {
    if (!istObj(o)) return null;
    const mitte = punkt(o.mitte), hoehe = zahl(o.hoehe_mm, M.min, M.max);
    const art = OBJEKT_ARTEN.includes(o.art as ObjektArt) ? (o.art as ObjektArt) : null;
    if (!mitte || hoehe == null || !art) return null;
    const d = zahl(o.durchmesser_mm, M.min, M.max), b = zahl(o.breite_mm, M.min, M.max), t = zahl(o.tiefe_mm, M.min, M.max);
    if (d == null && (b == null || t == null)) return null;
    return { art, name: text(o.name, 120), mitte, hoehe_mm: hoehe, ...(d != null ? { durchmesser_mm: d } : { breite_mm: b!, tiefe_mm: t! }) };
  });
  const hoehe = zahl(roh.hoehe_mm, HEIZHAUS_GRENZEN.hoehe_mm.min, HEIZHAUS_GRENZEN.hoehe_mm.max) ?? 3500;
  const vr = typeof roh.verteilerRaum === 'number' && Number.isInteger(roh.verteilerRaum) && roh.verteilerRaum < raeume.length ? Math.max(-1, roh.verteilerRaum) : -1;
  return {
    version: 1,
    quelle: text(roh.quelle),
    lesewinkel_grad: zahl(roh.lesewinkel_grad, -360, 360) ?? 0,
    mm_je_pt: zahl(roh.mm_je_pt, 0.001, 100_000) ?? 35.28,
    hoehe_mm: hoehe,
    waende, oeffnungen, raeume, objekte,
    verteilerRaum: vr,
    ...(roh.ansicht === true ? { ansicht: true } : {}),
    ...(roh.hoehe_angenommen === true ? { hoehe_angenommen: true } : {}),
    ...(punkt(roh.seite_pt) ? { seite_pt: punkt(roh.seite_pt)! } : {}),
    hinweise: liste(roh.hinweise, HEIZHAUS_GRENZEN.hinweise, (h) => (typeof h === 'string' ? h.slice(0, 300) : null)),
  };
}
