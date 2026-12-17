/**
 * Linien und Texte einer PDF-Seite für die Heizhaus-Erkennung (src/kern/heizhausErkennung.ts).
 * Liest die Zeichenbefehle über pdf.js (keine Daten nach außen). Kurven werden in kurze Sehnen zerlegt.
 * Sind Maßzahlen nur gezeichnet (kein Text im PDF), liest die Texterkennung sie aus einem Bild der Seite.
 */
import type { PlanText, PlanVektoren } from '../kern/heizhausErkennung';
import type { OcrWort } from './texterkennung';

/** die Teile von pdf.js, die gebraucht werden (Browser- und Node-Ausgabe von pdf.js passen) */
export interface PdfSeite {
  getViewport(o: { scale: number }): { width: number; height: number; transform?: number[] };
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
  getTextContent(): Promise<{ items: unknown[] }>;
}
export interface PdfOps { save: number; restore: number; transform: number; constructPath: number }

/** Obergrenze, damit riesige Pläne den Browser nicht lahmlegen */
export const MAX_PUNKTE = 3_000_000;
const KURVE_SCHRITTE = 6;

type M = [number, number, number, number, number, number];
const mal = (a: M, b: number[]): M => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

export async function vektorenAusSeite(seite: PdfSeite, ops: PdfOps): Promise<PlanVektoren & { abgeschnitten: boolean }> {
  const vp = seite.getViewport({ scale: 1 });
  // Seitenansicht wie im Planbild: /Rotate und verschobene Seitenbox einrechnen, dann y nach oben (Ursprung unten links)
  const ansicht = mal([1, 0, 0, -1, 0, vp.height], vp.transform ?? [1, 0, 0, -1, 0, vp.height]);
  const liste = await seite.getOperatorList();
  const pfade: number[][] = [];
  let ctm: M = ansicht;
  const stapel: M[] = [];
  let punkte = 0, abgeschnitten = false;
  for (let i = 0; i < liste.fnArray.length; i++) {
    const fn = liste.fnArray[i], args = liste.argsArray[i];
    if (fn === ops.save) stapel.push(ctm);
    else if (fn === ops.restore) ctm = stapel.pop() ?? ctm;
    else if (fn === ops.transform) ctm = mal(ctm, args as number[]);
    else if (fn === ops.constructPath) {
      const daten = (args?.[1] as unknown[] | undefined)?.[0] as ArrayLike<number> | null | undefined;
      if (!daten) continue;
      if (punkte > MAX_PUNKTE) { abgeschnitten = true; break; }
      const P = (x: number, y: number): [number, number] => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
      let pf: number[] | null = null;
      let cur: [number, number] = [0, 0], start: [number, number] = [0, 0];
      for (let k = 0; k < daten.length;) {
        const op = daten[k++];
        if (op === 0) { cur = P(daten[k++], daten[k++]); start = cur; pf = [cur[0], cur[1]]; pfade.push(pf); }
        else if (op === 1) { cur = P(daten[k++], daten[k++]); pf?.push(cur[0], cur[1]); }
        else if (op === 2 || op === 3) {
          // Bézier (kubisch 2 / quadratisch 3) in Sehnen zerlegen
          const n = op === 2 ? 3 : 2;
          const q: [number, number][] = [cur];
          for (let j = 0; j < n; j++) q.push(P(daten[k++], daten[k++]));
          for (let s = 1; s <= KURVE_SCHRITTE; s++) {
            const t = s / KURVE_SCHRITTE;
            let x: number, y: number;
            if (n === 3) {
              const u = 1 - t;
              x = u * u * u * q[0][0] + 3 * u * u * t * q[1][0] + 3 * u * t * t * q[2][0] + t * t * t * q[3][0];
              y = u * u * u * q[0][1] + 3 * u * u * t * q[1][1] + 3 * u * t * t * q[2][1] + t * t * t * q[3][1];
            } else {
              const u = 1 - t;
              x = u * u * q[0][0] + 2 * u * t * q[1][0] + t * t * q[2][0];
              y = u * u * q[0][1] + 2 * u * t * q[1][1] + t * t * q[2][1];
            }
            pf?.push(x, y);
          }
          cur = q[n];
        } else if (op === 4) { pf?.push(start[0], start[1]); cur = start; }
        else break; // unbekannter Befehl: Rest des Pfads verwerfen
      }
      if (pf) punkte += pf.length / 2;
    }
  }
  const tc = await seite.getTextContent();
  const texte: PlanText[] = [];
  for (const it of tc.items as { str?: string; transform?: number[]; width?: number }[]) {
    if (!it.str?.trim() || !it.transform) continue;
    const [a, b, c, d, e, f] = mal(ansicht, it.transform);
    const w = Math.atan2(b, a);
    const h = Math.hypot(c, d);
    const breite = it.width ?? 0;
    texte.push({
      text: it.str, winkel_grad: (w * 180) / Math.PI, hoehe: h, breite,
      x: e + Math.cos(w) * breite / 2 - Math.sin(w) * h / 2,
      y: f + Math.sin(w) * breite / 2 + Math.cos(w) * h / 2,
    });
  }
  return { breite: vp.width, hoehe: vp.height, pfade, texte, abgeschnitten };
}

/** Maßzahlen im PDF-Text: wenig davon heißt, die Zahlen sind gezeichnet → Texterkennung lohnt */
export function brauchtTexterkennung(v: PlanVektoren): boolean {
  // winzige Zahlen (Teilenummern, Maße in Herstellerblöcken) zählen nicht: Maßzahlen eines Plans sind lesbar groß
  const zahlen = v.texte.filter((t) => /^\d{3,5}$/.test(t.text.trim()) && t.hoehe >= 1.5).length;
  const punkte = v.pfade.reduce((a, p) => a + p.length / 2, 0);
  if (zahlen >= 6 || punkte <= 2000) return false;
  // Grundrisse bestehen überwiegend aus waagrechten und senkrechten Linien; 3D-Bilder (schräg) brauchen keine Maßzahlen
  // (3D-Ansichten haben senkrechte, aber kaum waagrechte Linien)
  let waag = 0, senk = 0, alle = 0;
  for (const p of v.pfade) for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = Math.abs(p[i + 2] - p[i]), dy = Math.abs(p[i + 3] - p[i + 1]), l = Math.hypot(dx, dy);
    alle += l;
    if (dy < l * 0.01) waag += l; else if (dx < l * 0.01) senk += l;
  }
  return alle > 0 && waag / alle >= 0.2 && senk / alle >= 0.2;
}

/**
 * Wörter aus der Texterkennung eines gedrehten Seitenbilds zurück auf die Seite (pt, y oben).
 * Bild: Seite mit pxJePt gerendert (breitePx × hoehePx), dann im Uhrzeigersinn um winkel gedreht (Vielfaches von 90°),
 * damit Text mit diesem Winkel waagrecht steht.
 */
export function woerterAufSeite(woerter: OcrWort[], winkel: number, pxJePt: number, breitePx: number, hoehePx: number, minSicherheit = 50): PlanText[] {
  const r = (winkel * Math.PI) / 180, c = Math.round(Math.cos(r)), s = Math.round(Math.sin(r));
  const gw = Math.abs(c) * breitePx + Math.abs(s) * hoehePx, gh = Math.abs(s) * breitePx + Math.abs(c) * hoehePx;
  const out: PlanText[] = [];
  for (const w of woerter) {
    if (w.sicherheit < minSicherheit || !w.text.trim()) continue;
    const cu = (w.x0 + w.x1) / 2 - gw / 2, cv = (w.y0 + w.y1) / 2 - gh / 2;
    const X = cu * c + cv * s + breitePx / 2, Y = -cu * s + cv * c + hoehePx / 2;
    out.push({ text: w.text, x: X / pxJePt, y: (hoehePx - Y) / pxJePt, winkel_grad: winkel, hoehe: (w.y1 - w.y0) / pxJePt, breite: (w.x1 - w.x0) / pxJePt, ocr: true });
  }
  return out;
}
