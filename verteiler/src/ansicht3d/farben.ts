/** Farben der 3D-Rollen (an CRM-Tokens angelehnt: Vorlauf rot, Rücklauf kobalt, Stahl dunkelgrau wie im HiCAD-Beispiel). */
import type { Rolle } from '../kern/aufbau';
import type { MatArt } from './details';

export const ROLLEN_FARBE: Record<Rolle, number> = {
  vorlauf: 0xa61f17,
  ruecklauf: 0x1d3cc0,
  flansch: 0x4f5d6b,
  armatur: 0x26333e,
  pumpe: 0x17703f,
  motor: 0x14212b,
  messgeraet: 0x9a5300,
  gestell: 0xa9b3bb,
  daemmung: 0xc9d0d6,
  weiche: 0x3a4753,
};
export const AUSWAHL_FARBE = 0xf2b134;
/** Leichtes Selbstleuchten des gewählten Bauteils; die gelbe Kante zeigt die Auswahl (DESIGN-3D V1) */
export const AUSWAHL_LEUCHTEN = 0x221600;
export const HINTERGRUND = 0xeceFe8;
export const BODEN_FARBE = 0xdde3e9;

/** Werkstoffe der Detailteile: Farbe, Metallanteil (0–1), Rauheit (0–1) */
export const WERKSTOFF: Record<Exclude<MatArt, 'grund'>, { farbe: number; metall: number; rauheit: number; leuchten?: number }> = {
  verzinkt: { farbe: 0xa9b1b8, metall: 0.9, rauheit: 0.4 },
  chrom: { farbe: 0xe4e8ec, metall: 1, rauheit: 0.18 },
  guss: { farbe: 0x3b4248, metall: 0.35, rauheit: 0.62 },
  schwarz: { farbe: 0x1b1f23, metall: 0.2, rauheit: 0.5 },
  weiss: { farbe: 0xf1f1ec, metall: 0, rauheit: 0.38 },
  glas: { farbe: 0x0c1720, metall: 0.3, rauheit: 0.08, leuchten: 0x0a2a3a },
  griff: { farbe: 0xc8202a, metall: 0, rauheit: 0.45 },
  messing: { farbe: 0xc9a24a, metall: 0.9, rauheit: 0.3 },
  akzent: { farbe: 0x17703f, metall: 0.15, rauheit: 0.4 },
  gelb: { farbe: 0xf2c21b, metall: 0.05, rauheit: 0.42 },
  blau: { farbe: 0x1f3fd1, metall: 0.1, rauheit: 0.45 },
  lila: { farbe: 0x8088c0, metall: 0.55, rauheit: 0.28 },
  lilaDunkel: { farbe: 0x6c72a6, metall: 0.55, rauheit: 0.3 },
  petrol: { farbe: 0x14876e, metall: 0.2, rauheit: 0.45 },
  mag: { farbe: 0xc4161c, metall: 0.1, rauheit: 0.45 },
  gummi: { farbe: 0x1b1f23, metall: 0, rauheit: 0.85 },
  naht: { farbe: 0x2b2f33, metall: 0.3, rauheit: 0.85 },
  skalaThermo: { farbe: 0xffffff, metall: 0, rauheit: 0.5 },
  skalaMano: { farbe: 0xffffff, metall: 0, rauheit: 0.5 },
  grau: { farbe: 0x8d9398, metall: 0.3, rauheit: 0.5 },
  stahl: { farbe: 0x3d4045, metall: 0.35, rauheit: 0.5 },
};

/**
 * Farbschema „Stahl“ wie in den Werkstattplänen (HiCAD): Rohre, Sammler und Flansche dunkelgrau lackiert,
 * Gestell grau; Vorlauf/Rücklauf erkennt man an der Lage. Das Schema „Medium“ färbt Vorlauf rot und Rücklauf blau.
 */
export type Farbschema = 'stahl' | 'medium';
export const ROLLEN_FARBE_STAHL: Record<Rolle, number> = {
  vorlauf: 0x3d4045,
  ruecklauf: 0x3d4045,
  flansch: 0x44474c,
  armatur: 0x2e3136,
  pumpe: 0x3b4248,
  motor: 0x1b1f23,
  messgeraet: 0x9aa1a7,
  gestell: 0x4a4d52,
  daemmung: 0xc9d0d6,
  weiche: 0x3d4045,
};

/** Lackierte Werkstoffe mit Klarlack-Glanz (DESIGN-3D V2) */
export const LACK: ReadonlySet<MatArt> = new Set<MatArt>(['petrol', 'akzent', 'gelb', 'griff', 'lila', 'lilaDunkel', 'blau', 'mag']);
/** Werkstoffe ohne Kantenlinien: Schrauben, Muttern, Glas, Skalen, Nähte – sonst Strichrauschen (DESIGN-3D V1) */
export const OHNE_KANTE: ReadonlySet<MatArt> = new Set<MatArt>(['verzinkt', 'glas', 'weiss', 'naht', 'skalaThermo', 'skalaMano', 'gummi']);

/** Schema „Stahl“: Grautöne in Stufen, damit Bauteilgrenzen auch ohne Kanten sichtbar sind (DESIGN-3D V2) */
type Oberflaeche = { farbe: number; metall: number; rauheit: number };
const ROHR: Oberflaeche = { farbe: 0x42474d, metall: 0.3, rauheit: 0.55 };
export const SAMMLER_STAHL: Oberflaeche = { farbe: 0x383c41, metall: 0.25, rauheit: 0.62 };
export const ROLLEN_STAHL_OBERFLAECHE: Partial<Record<Rolle, Oberflaeche>> = {
  vorlauf: ROHR,
  ruecklauf: ROHR,
  weiche: ROHR,
  flansch: { farbe: 0x2d3136, metall: 0.45, rauheit: 0.45 },
  armatur: { farbe: 0x2a2e33, metall: 0.35, rauheit: 0.5 },
  gestell: { farbe: 0x55595f, metall: 0.2, rauheit: 0.65 },
  motor: { farbe: 0x1b1f23, metall: 0.2, rauheit: 0.5 },
};
