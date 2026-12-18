/**
 * Verteiler im erkannten Heizhaus aufstellen: an die Wand des Verteiler-Raums mit dem längsten freien Stück
 * (ohne Tor, Tür, Durchbruch und ohne Kessel, Puffer … davor). Rückseite (+z des Verteilers, Seite der Wandkonsolen)
 * zur Wand. Rein rechnerisch, Ergebnis in Metern im Koordinatensystem des Heizhauses (x = x_mm/1000, z = −y_mm/1000).
 */
import { huelle, type Aufbau } from './aufbau';
import type { Heizhaus } from './heizhaus';
import { HEIZHAUS_ANNAHME } from './masse';

/** Luft zur Wand, seitlich zu Öffnungen/Einbauten und Bedienraum davor (Werte zentral in masse.ts) */
export const AUFSTELLUNG = {
  wandabstand_mm: HEIZHAUS_ANNAHME.wandabstand_mm,
  seitenluft_mm: HEIZHAUS_ANNAHME.seitenluft_mm,
  bedienraum_mm: HEIZHAUS_ANNAHME.bedienraum_mm,
} as const;

export interface Aufstellung {
  /** Lage des Verteiler-Ursprungs (m) und Drehung um die Hochachse (Grad), im Heizhaus */
  x_m: number;
  z_m: number;
  drehung_grad: number;
  /** freie Wandlänge an dieser Stelle */
  wandlaenge_mm: number;
  /** z. B. „Heizraum, Wand oben“ */
  text: string;
}

/** Außenmaße des Verteilers in seinem eigenen System (mm) */
export function verteilerHuelle(aufbau: Aufbau): { x0: number; x1: number; z0: number; z1: number } {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const k of aufbau.koerper) {
    if (k.rolle === 'daemmung') continue;
    const g = huelle(k);
    x0 = Math.min(x0, k.mitte[0] - g[0] / 2); x1 = Math.max(x1, k.mitte[0] + g[0] / 2);
    z0 = Math.min(z0, k.mitte[2] - g[2] / 2); z1 = Math.max(z1, k.mitte[2] + g[2] / 2);
  }
  return Number.isFinite(x0) ? { x0, x1, z0, z1 } : { x0: 0, x1: 1000, z0: -300, z1: 300 };
}

type Intervall = [number, number];
function abziehen(frei: Intervall[], weg: Intervall): Intervall[] {
  const out: Intervall[] = [];
  for (const [a, b] of frei) {
    if (weg[1] <= a || weg[0] >= b) { out.push([a, b]); continue; }
    if (weg[0] > a) out.push([a, weg[0]]);
    if (weg[1] < b) out.push([weg[1], b]);
  }
  return out;
}

type Seite = { name: string; fest: number; a: number; b: number; waag: boolean; n: readonly [number, number] };

/** vier Wände des Raums: Lage der Wandlinie, Laufrichtung, Normale nach außen (im Grundriss) */
function seitenVon(raum: Heizhaus['raeume'][number]): Seite[] {
  return [
    { name: 'oben', fest: raum.max[1], a: raum.min[0], b: raum.max[0], waag: true, n: [0, 1] },
    { name: 'unten', fest: raum.min[1], a: raum.min[0], b: raum.max[0], waag: true, n: [0, -1] },
    { name: 'rechts', fest: raum.max[0], a: raum.min[1], b: raum.max[1], waag: false, n: [1, 0] },
    { name: 'links', fest: raum.min[0], a: raum.min[1], b: raum.max[1], waag: false, n: [-1, 0] },
  ];
}

/** freie Stücke einer Wand (ohne Öffnungen und Einbauten im Band davor) */
function freieStuecke(hh: Heizhaus, s: Seite, band: number): Intervall[] {
  const luft = AUFSTELLUNG.seitenluft_mm;
  let frei: Intervall[] = [[s.a, s.b]];
  const quer = (p: [number, number]) => (s.waag ? p[1] : p[0]);
  const laengs = (p: [number, number]) => (s.waag ? p[0] : p[1]);
  for (const o of hh.oeffnungen) {
    if (Math.abs(quer(o.mitte) - s.fest) > o.dicke_mm + 50) continue;
    const m = laengs(o.mitte);
    frei = abziehen(frei, [m - o.breite_mm / 2 - luft, m + o.breite_mm / 2 + luft]);
  }
  for (const o of hh.objekte) {
    const ha = o.durchmesser_mm != null ? o.durchmesser_mm / 2 : (s.waag ? o.breite_mm! : o.tiefe_mm!) / 2;
    const hq = o.durchmesser_mm != null ? o.durchmesser_mm / 2 : (s.waag ? o.tiefe_mm! : o.breite_mm!) / 2;
    const q = quer(o.mitte), abstand = Math.abs(q - s.fest) - hq;
    // nur Einbauten im Raum und im Band vor der Wand
    if (abstand > band || o.art === 'kamin') continue;
    const m = laengs(o.mitte);
    frei = abziehen(frei, [m - ha - luft, m + ha + luft]);
  }
  return frei;
}

export function stelleVerteilerAuf(hh: Heizhaus, aufbau: Aufbau): Aufstellung | null {
  const raum = hh.raeume[hh.verteilerRaum];
  if (!raum) return null;
  const h = verteilerHuelle(aufbau);
  const laenge = h.x1 - h.x0, tiefe = h.z1 - h.z0;
  const band = tiefe + AUFSTELLUNG.wandabstand_mm + AUFSTELLUNG.bedienraum_mm;
  let best: { seite: Seite; iv: Intervall } | null = null;
  for (const s of seitenVon(raum)) {
    for (const iv of freieStuecke(hh, s, band)) {
      if (iv[1] - iv[0] < laenge + 2 * 100) continue;
      if (!best || iv[1] - iv[0] > best.iv[1] - best.iv[0]) best = { seite: s, iv };
    }
  }
  if (!best) return null;
  const { seite, iv } = best;
  // Punkt an der Wand (mm, Grundriss), dann ins 3D (x, −y) und Verteiler so drehen, dass seine +z-Seite zur Wand zeigt
  const mitte = (iv[0] + iv[1]) / 2;
  const innen = seite.fest - (seite.waag ? seite.n[1] : seite.n[0]) * AUFSTELLUNG.wandabstand_mm;
  const wand: [number, number] = seite.waag ? [mitte, innen] : [innen, mitte];
  const W = [wand[0], -wand[1]];
  const n3 = [seite.n[0], -seite.n[1]]; // Normale im 3D (x, z)
  const th = Math.atan2(n3[0], n3[1]);
  const cx = (h.x0 + h.x1) / 2;
  // lokaler Punkt (cx, z1) → W
  const ox = W[0] - (cx * Math.cos(th) + h.z1 * Math.sin(th));
  const oz = W[1] - (-cx * Math.sin(th) + h.z1 * Math.cos(th));
  const grad = Math.round((th * 180) / Math.PI);
  return {
    x_m: Math.round(ox) / 1000, z_m: Math.round(oz) / 1000, drehung_grad: grad === -180 ? 180 : grad,
    wandlaenge_mm: Math.round(iv[1] - iv[0]),
    text: `${raum.name}, Wand ${seite.name}`,
  };
}

/** so weit (zusätzlich zur Verteilertiefe) darf der Platzhalter von der Wand weg sein, damit der Verteiler an die Wand rückt */
const PLATZ_WANDNAEHE_mm = 1000;

/**
 * Verteiler an einen vorgegebenen Platz stellen (aus dem Heizhaus-Konfigurator: dort gesetzter Verteiler-Platzhalter).
 * Längs bleibt die Mitte des Platzhalters, gedreht wie vorgegeben. Steht dahinter eine Raumwand, kommt die Wandseite
 * des Verteilers mit dem üblichen Wandabstand an diese Wand (der echte Verteiler ist meist tiefer als der Platzhalter);
 * die freie Wandlänge ist dann das freie Wandstück an dieser Stelle. Sonst sitzt die Hülle mittig auf dem Platz.
 */
export function stelleVerteilerAnPlatz(
  hh: Heizhaus, aufbau: Aufbau, platz: { mitte_mm: [number, number]; drehung_grad: number; laenge_mm: number },
): Aufstellung {
  const h = verteilerHuelle(aufbau);
  const cx = (h.x0 + h.x1) / 2;
  const th = (platz.drehung_grad * Math.PI) / 180;
  const raum = hh.raeume[hh.verteilerRaum];
  // Wandseite (+z) des Verteilers zeigt im Grundriss nach (sin, −cos)
  const n: [number, number] = [Math.sin(th), -Math.cos(th)];
  // nur eine Wand in der Nähe zählt: steht der Platzhalter frei im Raum, bleibt der Verteiler dort
  const nah = (x: Seite) => Math.abs((x.waag ? platz.mitte_mm[1] : platz.mitte_mm[0]) - x.fest) <= h.z1 - h.z0 + PLATZ_WANDNAEHE_mm;
  const seite = raum ? seitenVon(raum).find((x) => x.n[0] * n[0] + x.n[1] * n[1] > 0.9 && nah(x)) : undefined;
  let lokal: [number, number] = [cx, (h.z0 + h.z1) / 2];
  let ziel: [number, number] = [platz.mitte_mm[0], -platz.mitte_mm[1]];
  let wandlaenge = Math.round(Math.max(platz.laenge_mm, h.x1 - h.x0));
  let wo = 'Platz aus dem Heizhaus-Konfigurator';
  if (seite) {
    const laengs = seite.waag ? platz.mitte_mm[0] : platz.mitte_mm[1];
    const band = h.z1 - h.z0 + AUFSTELLUNG.wandabstand_mm + AUFSTELLUNG.bedienraum_mm;
    const iv = freieStuecke(hh, seite, band).find(([a, b]) => laengs >= a && laengs <= b);
    if (iv) wandlaenge = Math.round(iv[1] - iv[0]);
    const innen = seite.fest - (seite.waag ? seite.n[1] : seite.n[0]) * AUFSTELLUNG.wandabstand_mm;
    const wand = seite.waag ? [laengs, innen] : [innen, laengs];
    lokal = [cx, h.z1];
    ziel = [wand[0], -wand[1]];
    wo = `Wand ${seite.name}, Platz aus dem Heizhaus-Konfigurator`;
  }
  const ox = ziel[0] - (lokal[0] * Math.cos(th) + lokal[1] * Math.sin(th));
  const oz = ziel[1] - (-lokal[0] * Math.sin(th) + lokal[1] * Math.cos(th));
  const grad = Math.round(platz.drehung_grad);
  return {
    x_m: Math.round(ox) / 1000, z_m: Math.round(oz) / 1000, drehung_grad: grad === -180 ? 180 : grad,
    wandlaenge_mm: wandlaenge,
    text: `${raum?.name ?? 'Heizhaus'}, ${wo}`,
  };
}
