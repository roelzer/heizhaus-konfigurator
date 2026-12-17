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
export const HINTERGRUND = 0xeceFe8;
export const BODEN_FARBE = 0xdde3e9;

/** Werkstoffe der Detailteile: Farbe, Metallanteil (0–1), Rauheit (0–1) */
export const WERKSTOFF: Record<Exclude<MatArt, 'grund'>, { farbe: number; metall: number; rauheit: number; leuchten?: number }> = {
  verzinkt: { farbe: 0xb9c1c7, metall: 0.85, rauheit: 0.34 },
  chrom: { farbe: 0xe4e8ec, metall: 1, rauheit: 0.12 },
  guss: { farbe: 0x3b4248, metall: 0.35, rauheit: 0.62 },
  schwarz: { farbe: 0x1b1f23, metall: 0.2, rauheit: 0.5 },
  weiss: { farbe: 0xf1f1ec, metall: 0, rauheit: 0.38 },
  glas: { farbe: 0x0c1720, metall: 0.3, rauheit: 0.08, leuchten: 0x0a2a3a },
  griff: { farbe: 0xc8202a, metall: 0, rauheit: 0.42 },
  messing: { farbe: 0xc9a24a, metall: 0.9, rauheit: 0.3 },
  akzent: { farbe: 0x17703f, metall: 0.15, rauheit: 0.4 },
  gelb: { farbe: 0xf2b134, metall: 0, rauheit: 0.45 },
};
