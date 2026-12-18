/**
 * Heizhaus aus einer PDF erkennen (im Browser): jede Seite (höchstens MAX_SEITEN) auslesen und erkennen;
 * klappt es ohne Texterkennung nicht, werden gezeichnete Maßzahlen per Texterkennung gelesen (zwei Lagen: Leserichtung
 * und quer dazu für senkrechte Maße). Es verlässt nichts den Browser.
 */
import { erkenneHeizhaus, lesewinkel, type PlanVektoren } from '../kern/heizhausErkennung';
import type { Heizhaus } from '../kern/heizhaus';
import { brauchtTexterkennung, vektorenAusSeite, woerterAufSeite } from './planVektor';
import { MAX_OCR_PIXEL, woerterAusBild, type Fortschritt } from './texterkennung';

export const MAX_SEITEN = 6;

export interface HeizhausFund { heizhaus: Heizhaus; seite: number; meldungen: string[] }

export async function heizhausAusPdf(dateiname: string, daten: ArrayBuffer, fortschritt?: Fortschritt): Promise<{ fund: HeizhausFund | null; meldungen: string[] }> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const dok = await pdfjs.getDocument({ data: new Uint8Array(daten.slice(0)), enableXfa: false }).promise;
  const meldungen: string[] = [];
  const offen: { nr: number; v: PlanVektoren & { abgeschnitten: boolean }; seite: Awaited<ReturnType<typeof dok.getPage>> }[] = [];
  let best: HeizhausFund | null = null;
  const bewerte = (h: Heizhaus) => (h.ansicht ? 1 : 10) + h.raeume.length + h.waende.length / 10;
  try {
    const n = Math.min(dok.numPages, MAX_SEITEN);
    if (dok.numPages > MAX_SEITEN) meldungen.push(`Nur die ersten ${MAX_SEITEN} von ${dok.numPages} Seiten durchsucht.`);
    for (let nr = 1; nr <= n; nr++) {
      fortschritt?.((nr - 1) / n, `Seite ${nr} von ${n} wird gelesen`);
      const seite = await dok.getPage(nr);
      const v = await vektorenAusSeite(seite as never, pdfjs.OPS);
      const r = erkenneHeizhaus(v, `${dateiname}, Seite ${nr}`);
      if (r.heizhaus && v.abgeschnitten) r.heizhaus.hinweise.unshift('Plan sehr groß: nur ein Teil der Linien wurde gelesen – Ergebnis bitte genau prüfen.');
      if (r.heizhaus && (!best || bewerte(r.heizhaus) > bewerte(best.heizhaus))) best = { heizhaus: r.heizhaus, seite: nr, meldungen: r.meldungen };
      else if (!r.heizhaus) { meldungen.push(`Seite ${nr}: ${r.meldungen[r.meldungen.length - 1] ?? 'nichts erkannt'}`); if (brauchtTexterkennung(v)) offen.push({ nr, v, seite }); }
    }
    // Nichts gefunden: gezeichnete Maßzahlen per Texterkennung lesen (Seiten mit den meisten Linien zuerst)
    if (!best) {
      offen.sort((a, b) => b.v.pfade.length - a.v.pfade.length);
      for (const o of offen.slice(0, 2)) {
        const texte = await texterkennung(o.seite, o.v, fortschritt);
        const r = erkenneHeizhaus({ ...o.v, texte: [...o.v.texte, ...texte] }, `${dateiname}, Seite ${o.nr}`);
        if (r.heizhaus && (!best || bewerte(r.heizhaus) > bewerte(best.heizhaus))) {
          best = { heizhaus: r.heizhaus, seite: o.nr, meldungen: [...r.meldungen, 'Maßzahlen per Texterkennung gelesen – bitte prüfen.'] };
          if (o.v.abgeschnitten) r.heizhaus.hinweise.unshift('Plan sehr groß: nur ein Teil der Linien wurde gelesen – Ergebnis bitte genau prüfen.');
        } else if (!r.heizhaus) meldungen.push(`Seite ${o.nr} mit Texterkennung: ${r.meldungen[r.meldungen.length - 1] ?? 'nichts erkannt'}`);
      }
    }
  } finally {
    void dok.cleanup();
  }
  return { fund: best, meldungen };
}

/** Seite als Bild rendern und in Leserichtung sowie quer dazu Wörter erkennen */
async function texterkennung(seite: { getViewport(o: { scale: number }): { width: number; height: number }; render(o: unknown): { promise: Promise<void> } }, v: PlanVektoren, fortschritt?: Fortschritt) {
  const vp1 = seite.getViewport({ scale: 1 });
  const pxJePt = Math.min(300 / 72, Math.sqrt(MAX_OCR_PIXEL / (vp1.width * vp1.height)));
  const vp = seite.getViewport({ scale: pxJePt });
  const c = document.createElement('canvas');
  c.width = Math.floor(vp.width);
  c.height = Math.floor(vp.height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
  const w0 = lesewinkel(v.texte);
  const texte = [];
  for (const [i, winkel] of [w0, w0 + 90].entries()) {
    const r = ((winkel % 360) + 360) % 360;
    const quer = r === 90 || r === 270;
    const g = document.createElement('canvas');
    g.width = quer ? c.height : c.width;
    g.height = quer ? c.width : c.height;
    const gx = g.getContext('2d')!;
    gx.fillStyle = '#fff';
    gx.fillRect(0, 0, g.width, g.height);
    gx.translate(g.width / 2, g.height / 2);
    gx.rotate((r * Math.PI) / 180);
    gx.drawImage(c, -c.width / 2, -c.height / 2);
    const woerter = await woerterAusBild(g, (a, t) => fortschritt?.((i + a) / 2, `${t} (${i + 1}/2)`));
    texte.push(...woerterAufSeite(woerter, r > 180 ? r - 360 : r, pxJePt, c.width, c.height));
    g.width = g.height = 0;
  }
  c.width = c.height = 0;
  return texte;
}
