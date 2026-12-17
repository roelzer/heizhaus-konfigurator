/**
 * Texterkennung (OCR) für Bilder und gescannte PDF-Seiten – läuft komplett im Browser (tesseract.js, deutsche
 * Sprachdaten). Worker, Rechenkern und Sprachdaten liefert die App selbst unter ./ocr/ aus (vite.config.ts);
 * es werden keine Daten an fremde Dienste geschickt.
 */
import type { Worker } from 'tesseract.js';

export type Fortschritt = (anteil: number, text: string) => void;
export type Bildquelle = Blob | HTMLCanvasElement;

/** Größere Bilder werden verkleinert – Erkennung bleibt schnell und speicherschonend */
export const MAX_OCR_PIXEL = 16_000_000;

let worker: Promise<Worker> | null = null;
let melden: Fortschritt | null = null;

function ocrPfad(name = ''): string {
  return new URL(`ocr/${name}`, document.baseURI).href;
}

async function holeWorker(): Promise<Worker> {
  if (!worker) {
    worker = (async () => {
      const { createWorker, OEM } = await import('tesseract.js');
      return createWorker('deu', OEM.LSTM_ONLY, {
        workerPath: ocrPfad('worker.min.js'),
        corePath: ocrPfad(),
        langPath: ocrPfad().replace(/\/$/, ''),
        gzip: true,
        workerBlobURL: false,
        logger: (m) => { if (m.status === 'recognizing text') melden?.(m.progress, 'Texterkennung'); },
      });
    })();
    worker.catch(() => { worker = null; });
  }
  return worker;
}

/** Verkleinert sehr große Bilder auf höchstens MAX_OCR_PIXEL */
async function begrenze(bild: Bildquelle): Promise<Bildquelle> {
  const bmp = bild instanceof Blob ? await createImageBitmap(bild) : bild;
  try {
    const px = bmp.width * bmp.height;
    if (px <= MAX_OCR_PIXEL) return bild instanceof Blob ? canvasAus(bmp, 1) : bild;
    return canvasAus(bmp, Math.sqrt(MAX_OCR_PIXEL / px));
  } finally {
    if (bmp instanceof ImageBitmap) bmp.close();
  }
}

function canvasAus(bmp: ImageBitmap | HTMLCanvasElement, f: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * f));
  c.height = Math.max(1, Math.round(bmp.height * f));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

/** Erkennt Text in einem Bild; Zeilen bleiben erhalten */
export async function textAusBild(bild: Bildquelle, fortschritt?: Fortschritt): Promise<string> {
  const w = await holeWorker();
  melden = fortschritt ?? null;
  try {
    const r = await w.recognize(await begrenze(bild));
    return r.data.text;
  } finally {
    melden = null;
  }
}

/** Erkanntes Wort mit Lage im Bild (Pixel, y nach unten) */
export interface OcrWort { text: string; x0: number; y0: number; x1: number; y1: number; sicherheit: number }

/** Erkennt einzelne Wörter mit Lage (für Maßzahlen in Zeichnungen: verstreuter Text, Seitenaufteilung „spärlich“).
 *  Das Bild wird nicht verkleinert – der Aufrufer liefert eine passende Größe. */
export async function woerterAusBild(bild: HTMLCanvasElement, fortschritt?: Fortschritt): Promise<OcrWort[]> {
  const w = await holeWorker();
  melden = fortschritt ?? null;
  try {
    await w.setParameters({ tessedit_pageseg_mode: '11' as never });
    const r = await w.recognize(bild, {}, { blocks: true });
    const out: OcrWort[] = [];
    for (const b of r.data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const wd of l.words) {
      out.push({ text: wd.text, x0: wd.bbox.x0, y0: wd.bbox.y0, x1: wd.bbox.x1, y1: wd.bbox.y1, sicherheit: wd.confidence });
    }
    return out;
  } finally {
    melden = null;
    await w.setParameters({ tessedit_pageseg_mode: '3' as never }).catch(() => undefined);
  }
}
