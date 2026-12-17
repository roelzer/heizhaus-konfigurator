/**
 * Kleiner DXF-Leser (ASCII) für Kundengrundrisse: LINE, LWPOLYLINE, POLYLINE/VERTEX, CIRCLE, ARC, ELLIPSE (als Polygon),
 * INSERT (Blöcke mit Verschiebung, Skalierung, Drehung). Ergebnis in Zeichnungseinheiten plus Einheit in Metern.
 * Rein (kein Browser), damit testbar.
 */
export type P2 = [number, number];
export interface DxfLinie { ebene: string; punkte: P2[]; geschlossen: boolean }
export interface DxfErgebnis { einheit_m: number; einheitBekannt: boolean; linien: DxfLinie[]; ebenen: string[]; min: P2; max: P2 }

const EINHEIT_M: Record<number, number> = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 };
const MAX_LINIEN = 400_000;

interface Paar { code: number; wert: string }
interface Objekt { typ: string; paare: Paar[] }

function paare(text: string): Paar[] {
  if (text.startsWith('AutoCAD Binary DXF')) throw new Error('Binäre DXF wird nicht gelesen – bitte als ASCII-DXF speichern.');
  const z = text.split(/\r?\n/);
  const r: Paar[] = [];
  for (let i = 0; i + 1 < z.length; i += 2) {
    const code = parseInt(z[i].trim(), 10);
    if (Number.isNaN(code)) throw new Error('Keine gültige DXF-Datei (bitte als ASCII-DXF speichern).');
    r.push({ code, wert: z[i + 1].trim() });
  }
  return r;
}

const zahl = (o: Objekt, code: number, std = 0) => { const p = o.paare.find((x) => x.code === code); const n = p ? parseFloat(p.wert) : NaN; return Number.isFinite(n) ? n : std; };
const textVon = (o: Objekt, code: number, std = '') => o.paare.find((x) => x.code === code)?.wert ?? std;

function kreisPunkte(cx: number, cy: number, r: number, a0: number, a1: number, voll: boolean): P2[] {
  let span = voll ? Math.PI * 2 : a1 - a0;
  if (!voll) while (span <= 0) span += Math.PI * 2;
  const n = Math.max(8, Math.min(96, Math.ceil((span / (Math.PI * 2)) * 64)));
  const p: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (span * i) / n;
    p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return p;
}

/** Bulge (Bogen zwischen zwei Polylinienpunkten) als Zwischenpunkte */
function bulgePunkte(a: P2, b: P2, bulge: number): P2[] {
  if (!Number.isFinite(bulge) || Math.abs(bulge) < 1e-9) return [];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const c = Math.hypot(dx, dy);
  if (c === 0) return [];
  const winkel = 4 * Math.atan(bulge); // positiv = gegen den Uhrzeigersinn
  const d = (c * (1 - bulge * bulge)) / (4 * bulge); // Abstand Sehnenmitte → Mittelpunkt (links positiv)
  const cx = (a[0] + b[0]) / 2 - (dy / c) * d, cy = (a[1] + b[1]) / 2 + (dx / c) * d;
  const r = Math.hypot(a[0] - cx, a[1] - cy);
  const a0 = Math.atan2(a[1] - cy, a[0] - cx);
  const n = Math.max(4, Math.ceil(Math.abs(winkel) / (Math.PI / 16)));
  const pts: P2[] = [];
  for (let i = 1; i < n; i++) {
    const t = a0 + (winkel * i) / n;
    pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
  }
  return pts;
}

function objekteIn(p: Paar[]): Objekt[] {
  const r: Objekt[] = [];
  let akt: Objekt | null = null;
  for (const x of p) {
    if (x.code === 0) { akt = { typ: x.wert, paare: [] }; r.push(akt); } else akt?.paare.push(x);
  }
  return r;
}

export function liesDxf(text: string): DxfErgebnis {
  const alle = paare(text);
  // Abschnitte
  const abschnitte = new Map<string, Paar[]>();
  for (let i = 0; i < alle.length; i++) {
    if (alle[i].code === 0 && alle[i].wert === 'SECTION' && alle[i + 1]?.code === 2) {
      const name = alle[i + 1].wert;
      let j = i + 2;
      while (j < alle.length && !(alle[j].code === 0 && alle[j].wert === 'ENDSEC')) j++;
      abschnitte.set(name, alle.slice(i + 2, j));
      i = j;
    }
  }
  // Einheit
  let einheit = 0;
  const kopf = abschnitte.get('HEADER') ?? [];
  const iu = kopf.findIndex((x) => x.code === 9 && x.wert === '$INSUNITS');
  if (iu >= 0 && kopf[iu + 1]) einheit = parseInt(kopf[iu + 1].wert, 10) || 0;

  // Blöcke
  const bloecke = new Map<string, { basis: P2; objekte: Objekt[] }>();
  let blockName = '';
  let blockBasis: P2 = [0, 0];
  let blockObj: Objekt[] = [];
  for (const o of objekteIn(abschnitte.get('BLOCKS') ?? [])) {
    if (o.typ === 'BLOCK') { blockName = textVon(o, 2); blockBasis = [zahl(o, 10), zahl(o, 20)]; blockObj = []; }
    else if (o.typ === 'ENDBLK') { if (blockName) bloecke.set(blockName, { basis: blockBasis, objekte: blockObj }); blockName = ''; }
    else if (blockName) blockObj.push(o);
  }

  const linien: DxfLinie[] = [];
  const ebenen = new Set<string>();
  type T = (p: P2) => P2;
  const ident: T = (p) => p;

  const verarbeite = (objekte: Objekt[], t: T, ebeneErbe: string | null, tiefe: number) => {
    for (let i = 0; i < objekte.length; i++) {
      if (linien.length > MAX_LINIEN) throw new Error('Zeichnung ist zu groß (mehr als 400.000 Linien).');
      const o = objekte[i];
      let ebene = textVon(o, 8, '0');
      if (ebene === '0' && ebeneErbe) ebene = ebeneErbe;
      const add = (punkte: P2[], geschlossen = false) => { if (punkte.length >= 2) { ebenen.add(ebene); linien.push({ ebene, punkte: punkte.map(t), geschlossen }); } };
      switch (o.typ) {
        case 'LINE': add([[zahl(o, 10), zahl(o, 20)], [zahl(o, 11), zahl(o, 21)]]); break;
        case 'LWPOLYLINE': {
          const pts: P2[] = [];
          const bulges: number[] = [];
          for (const p of o.paare) {
            if (p.code === 10) { pts.push([parseFloat(p.wert), 0]); bulges.push(0); }
            else if (p.code === 20 && pts.length) pts[pts.length - 1][1] = parseFloat(p.wert);
            else if (p.code === 42 && bulges.length) bulges[bulges.length - 1] = parseFloat(p.wert);
          }
          const geschlossen = (zahl(o, 70) & 1) === 1;
          const voll: P2[] = [];
          for (let k = 0; k < pts.length; k++) {
            voll.push(pts[k]);
            const n = pts[k + 1] ?? (geschlossen ? pts[0] : null);
            if (n) voll.push(...bulgePunkte(pts[k], n, bulges[k]));
          }
          if (geschlossen && voll.length) voll.push(voll[0]);
          add(voll, geschlossen);
          break;
        }
        case 'POLYLINE': {
          const pts: P2[] = [];
          const geschlossen = (zahl(o, 70) & 1) === 1;
          let j = i + 1;
          while (j < objekte.length && objekte[j].typ === 'VERTEX') { pts.push([zahl(objekte[j], 10), zahl(objekte[j], 20)]); j++; }
          if (geschlossen && pts.length) pts.push(pts[0]);
          add(pts, geschlossen);
          i = j;
          break;
        }
        case 'CIRCLE': add(kreisPunkte(zahl(o, 10), zahl(o, 20), zahl(o, 40), 0, 0, true), true); break;
        case 'ARC': add(kreisPunkte(zahl(o, 10), zahl(o, 20), zahl(o, 40), (zahl(o, 50) * Math.PI) / 180, (zahl(o, 51) * Math.PI) / 180, false)); break;
        case 'ELLIPSE': {
          const cx = zahl(o, 10), cy = zahl(o, 20), ax = zahl(o, 11), ay = zahl(o, 21), q = zahl(o, 40, 1);
          const t0 = zahl(o, 41, 0), t1 = zahl(o, 42, Math.PI * 2);
          const pts: P2[] = [];
          const n = 48;
          for (let k = 0; k <= n; k++) {
            const tt = t0 + ((t1 - t0) * k) / n;
            pts.push([cx + ax * Math.cos(tt) - ay * q * Math.sin(tt), cy + ay * Math.cos(tt) + ax * q * Math.sin(tt)]);
          }
          add(pts);
          break;
        }
        case 'INSERT': {
          if (tiefe > 6) break;
          const b = bloecke.get(textVon(o, 2));
          if (!b) break;
          const ix = zahl(o, 10), iy = zahl(o, 20), sx = zahl(o, 41, 1), sy = zahl(o, 42, 1), rot = (zahl(o, 50) * Math.PI) / 180;
          const c = Math.cos(rot), s = Math.sin(rot);
          const tb: T = (p) => {
            const x = (p[0] - b.basis[0]) * sx, y = (p[1] - b.basis[1]) * sy;
            return t([ix + x * c - y * s, iy + x * s + y * c]);
          };
          verarbeite(b.objekte, tb, ebene, tiefe + 1);
          break;
        }
        default: break;
      }
    }
  };
  verarbeite(objekteIn(abschnitte.get('ENTITIES') ?? []), ident, null, 0);

  const min: P2 = [Infinity, Infinity], max: P2 = [-Infinity, -Infinity];
  for (const l of linien) for (const p of l.punkte) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    min[0] = Math.min(min[0], p[0]); min[1] = Math.min(min[1], p[1]);
    max[0] = Math.max(max[0], p[0]); max[1] = Math.max(max[1], p[1]);
  }
  if (!linien.length) throw new Error('In der DXF wurden keine Linien gefunden.');
  return { einheit_m: EINHEIT_M[einheit] ?? 0.001, einheitBekannt: einheit in EINHEIT_M, linien, ebenen: [...ebenen].sort(), min, max };
}
