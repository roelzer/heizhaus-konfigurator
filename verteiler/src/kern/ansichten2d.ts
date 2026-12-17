/**
 * 2D-Ableitung (Vorder-, Seiten-, Draufsicht) mit Bemaßung aus dem Aufbau. Rein; genutzt von 2D-Anzeige, PDF und DXF.
 * Koordinaten in mm: u nach rechts, v nach oben (Blatt).
 */
import type { Aufbau, Koerper, Rolle } from './aufbau';
import { exportKoerper, huelle } from './aufbau';
import type { Verteiler } from './modell';

export type Blickrichtung = 'vorne' | 'seite' | 'oben';
export type Element2D =
  | { typ: 'rechteck'; u: number; v: number; b: number; h: number; rolle: Rolle; bauteil: string }
  | { typ: 'kreis'; u: number; v: number; d: number; rolle: Rolle; bauteil: string };
export interface Mass2D { von: [number, number]; bis: [number, number]; /** Abstand der Maßlinie, + = oben/rechts */ versatz: number; text: string; richtung: 'h' | 'v' }
export interface Text2D { u: number; v: number; text: string }

/** Geschätzte Zeichenbreite der Beschriftung in Zeichnungs-mm (DXF-Schrifthöhe 70 mm; PDF bei 1:25 ähnlich). */
export const ZEICHENBREITE_mm = 45;
const ZEILENABSTAND_mm = 160;

/** Verteilt zentrierte Beschriftungen auf so wenige Zeilen wie nötig, ohne dass sich zwei in einer Zeile überlappen. */
function zeilenOhneUeberlappung(eintraege: { u: number; text: string }[], basis_v: number): Text2D[] {
  const zeilenEnde: number[] = [];
  return eintraege.map(({ u, text }) => {
    const halb = (text.length * ZEICHENBREITE_mm) / 2 + 30;
    let z = zeilenEnde.findIndex((ende) => ende <= u - halb);
    if (z < 0) { z = zeilenEnde.length; zeilenEnde.push(0); }
    zeilenEnde[z] = u + halb;
    return { u, v: basis_v + z * ZEILENABSTAND_mm, text };
  });
}
export interface Ansicht2D { blick: Blickrichtung; titel: string; elemente: Element2D[]; masse: Mass2D[]; texte: Text2D[]; min: [number, number]; max: [number, number] }

const TITEL: Record<Blickrichtung, string> = { vorne: 'Vorderansicht', seite: 'Seitenansicht von rechts', oben: 'Draufsicht' };

function abbilden(blick: Blickrichtung, p: [number, number, number]): [number, number] {
  if (blick === 'vorne') return [p[0], p[1]];
  if (blick === 'seite') return [-p[2], p[1]];
  return [p[0], -p[2]];
}
const tiefenAchse: Record<Blickrichtung, 'x' | 'y' | 'z'> = { vorne: 'z', seite: 'x', oben: 'y' };

function element(blick: Blickrichtung, k: Koerper): Element2D {
  const [u, v] = abbilden(blick, k.mitte);
  if (k.art === 'zylinder' && k.achse === tiefenAchse[blick]) return { typ: 'kreis', u, v, d: k.durchmesser_mm, rolle: k.rolle, bauteil: k.bauteil };
  const g = huelle(k);
  const b = blick === 'seite' ? g[2] : g[0];
  const h = blick === 'oben' ? g[2] : g[1];
  return { typ: 'rechteck', u, v, b, h, rolle: k.rolle, bauteil: k.bauteil };
}

const ganz = (x: number) => String(Math.round(x));

export function ansicht2d(v: Verteiler, a: Aufbau, blick: Blickrichtung): Ansicht2D {
  const elemente = exportKoerper(a.koerper).filter((k) => k.rolle !== 'daemmung').map((k) => element(blick, k));
  const min: [number, number] = [Infinity, Infinity], max: [number, number] = [-Infinity, -Infinity];
  for (const e of elemente) {
    const hb = e.typ === 'kreis' ? e.d / 2 : e.b / 2, hh = e.typ === 'kreis' ? e.d / 2 : e.h / 2;
    min[0] = Math.min(min[0], e.u - hb); max[0] = Math.max(max[0], e.u + hb);
    min[1] = Math.min(min[1], e.v - hh); max[1] = Math.max(max[1], e.v + hh);
  }
  const masse: Mass2D[] = [];
  const texte: Text2D[] = [];
  const y0 = v.sammler.achshoehe_mm;
  const L = a.sammlerLaenge_mm;
  const unten = min[1];
  if (blick === 'vorne' || blick === 'oben') {
    const vMin = blick === 'vorne' ? unten : min[1];
    masse.push({ von: [0, vMin], bis: [L, vMin], versatz: -350, text: ganz(L), richtung: 'h' });
    // Kette: Überstand, Abstände, Überstand
    const xs = [0, ...a.abgaenge.map((l) => l.x_mm), L];
    for (let i = 0; i + 1 < xs.length; i++) masse.push({ von: [xs[i], vMin], bis: [xs[i + 1], vMin], versatz: -200, text: ganz(xs[i + 1] - xs[i]), richtung: 'h' });
    if (blick === 'vorne') {
      texte.push(...zeilenOhneUeberlappung(v.abgaenge.map((ab, i) => ({ u: a.abgaenge[i].x_mm, text: `${ab.name} DN ${a.abgaenge[i].dn}` })), max[1] + 120));
    }
  }
  if (blick === 'vorne' || blick === 'seite') {
    masse.push({ von: [max[0], 0], bis: [max[0], max[1]], versatz: 350, text: ganz(max[1]), richtung: 'v' });
    masse.push({ von: [max[0], 0], bis: [max[0], y0], versatz: 200, text: ganz(y0), richtung: 'v' });
  }
  if (blick === 'seite' || blick === 'oben') {
    const zVL = -v.sammler.achsabstand_mm / 2, zRL = v.sammler.achsabstand_mm / 2;
    if (blick === 'seite') {
      masse.push({ von: [-zRL, unten], bis: [-zVL, unten], versatz: -200, text: ganz(v.sammler.achsabstand_mm), richtung: 'h' });
      masse.push({ von: [min[0], unten], bis: [max[0], unten], versatz: -350, text: ganz(max[0] - min[0]), richtung: 'h' });
      texte.push({ u: -zVL, v: max[1] + 120, text: 'VL' }, { u: -zRL, v: max[1] + 120, text: 'RL' });
    } else {
      masse.push({ von: [max[0], -zRL], bis: [max[0], -zVL], versatz: 200, text: ganz(v.sammler.achsabstand_mm), richtung: 'v' });
      masse.push({ von: [max[0], min[1]], bis: [max[0], max[1]], versatz: 350, text: ganz(max[1] - min[1]), richtung: 'v' });
    }
  }
  // Rand für Maße und Texte
  const textOben = Math.max(max[1], ...texte.map((t) => t.v + 100));
  const textLinks = Math.min(min[0], ...texte.map((t) => t.u - (t.text.length * ZEICHENBREITE_mm) / 2));
  const textRechts = Math.max(max[0], ...texte.map((t) => t.u + (t.text.length * ZEICHENBREITE_mm) / 2));
  return { blick, titel: TITEL[blick], elemente, masse, texte, min: [Math.min(min[0] - 500, textLinks - 100), min[1] - 500], max: [Math.max(max[0] + 500, textRechts + 100), Math.max(max[1] + 500, textOben + 100)] };
}

export function alleAnsichten(v: Verteiler, a: Aufbau): Ansicht2D[] {
  return (['vorne', 'seite', 'oben'] as const).map((b) => ansicht2d(v, a, b));
}
