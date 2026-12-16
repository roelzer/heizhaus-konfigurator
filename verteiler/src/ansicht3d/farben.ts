/** Farben der 3D-Rollen (an CRM-Tokens angelehnt: Vorlauf rot, Rücklauf kobalt, Stahl dunkelgrau wie im HiCAD-Beispiel). */
import type { Rolle } from '../kern/aufbau';

export const ROLLEN_FARBE: Record<Rolle, number> = {
  vorlauf: 0xb42318,
  ruecklauf: 0x2446e8,
  flansch: 0x4f5d6b,
  armatur: 0x26333e,
  pumpe: 0x17703f,
  motor: 0x14212b,
  messgeraet: 0x9a5300,
  gestell: 0x7a8998,
  daemmung: 0xdde3e9,
  weiche: 0x3a4753,
};
export const AUSWAHL_FARBE = 0xf2b134;
export const HINTERGRUND = 0xeceFe8;
export const BODEN_FARBE = 0xdde3e9;
