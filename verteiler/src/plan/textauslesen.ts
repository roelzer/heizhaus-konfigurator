/**
 * Holt lesbaren Text aus hochgeladenen Unterlagen, damit die Erkennung (src/kern/erkennung.ts) daraus einen
 * Verteiler-Vorschlag machen kann. Nichts wird ausgeführt oder nach außen geschickt; alles läuft im Browser.
 *
 * - TXT/CSV: Text (UTF-8, sonst Windows-1252)
 * - DOCX: word/document.xml aus dem ZIP (eigener kleiner ZIP-Leser, Entpacken mit DecompressionStream)
 * - PDF: Textebene über pdf.js (gescannte PDFs ohne Textebene liefern nichts – das wird gemeldet)
 * - DXF: TEXT/MTEXT/ATTRIB-Inhalte
 * - IFC: Namen und Beschreibungen relevanter Bauteile, dazu der Bauteiltyp als Stichwort und Leistungen
 * - STEP: Produktnamen
 * - Bilder: keine Texterkennung (wird gemeldet)
 */
import { dekodiere } from './laden';
import type { Quelltext } from '../kern/erkennung';
import type { Bildquelle, Fortschritt } from './texterkennung';

export const MAX_UNTERLAGE_BYTES = 100 * 1024 * 1024;
/** Obergrenze für entpackte Word-Dokumente (Schutz vor ZIP-Bomben) */
const MAX_ENTPACKT_BYTES = 50 * 1024 * 1024;

export interface Auslesung { quelle: Quelltext | null; hinweis?: string }

/** Texterkennung für Bilder und gescannte PDFs (im Browser: textAusBild aus texterkennung.ts; in Tests ersetzbar) */
export interface Lesehilfen { ocr?: (bild: Bildquelle, fortschritt?: Fortschritt) => Promise<string>; fortschritt?: Fortschritt }
/** So viele Seiten eines gescannten PDFs werden höchstens erkannt (Anfragen und Schemata sind kurz) */
export const MAX_OCR_SEITEN = 3;
const OCR_HINWEIS = 'per Texterkennung gelesen – erkannte Werte bitte prüfen.';

export async function textAusDatei(dateiname: string, daten: ArrayBuffer, hilfen: Lesehilfen = {}): Promise<Auslesung> {
  if (daten.byteLength > MAX_UNTERLAGE_BYTES) return { quelle: null, hinweis: `${dateiname}: größer als 100 MB, übersprungen.` };
  const endung = dateiname.toLowerCase().split('.').pop() ?? '';
  const q = (text: string): Auslesung => {
    const t = text.trim();
    return t ? { quelle: { datei: dateiname, text: t } } : { quelle: null, hinweis: `${dateiname}: kein lesbarer Text gefunden.` };
  };
  try {
    switch (endung) {
      case 'txt': case 'csv': case 'md': return q(dekodiere(daten));
      case 'docx': return q(await docxText(daten));
      case 'pdf': {
        const r = await pdfText(daten, hilfen);
        if (!r.text.trim()) {
          return { quelle: null, hinweis: hilfen.ocr
            ? `${dateiname}: auch per Texterkennung kein Text gefunden – bitte Angaben ins Textfeld schreiben.`
            : `${dateiname}: PDF ohne Textebene (gescannt?) – bitte Angaben ins Textfeld schreiben.` };
        }
        const a = q(r.text);
        return r.ocr && a.quelle ? { quelle: { ...a.quelle, ocr: true }, hinweis: `${dateiname}: ${OCR_HINWEIS}` } : a;
      }
      case 'dxf': return q(dxfTexte(dekodiere(daten)));
      case 'ifc': return q(ifcTexte(dekodiere(daten)));
      case 'stp': case 'step': return q(stepTexte(dekodiere(daten)));
      case 'png': case 'jpg': case 'jpeg': case 'webp': case 'gif': {
        if (!hilfen.ocr) return { quelle: null, hinweis: `${dateiname}: Bild – Texte in Bildern werden nicht gelesen. Bitte Angaben ins Textfeld schreiben.` };
        const a = q(await hilfen.ocr(new Blob([daten]), hilfen.fortschritt));
        return a.quelle ? { quelle: { ...a.quelle, ocr: true }, hinweis: `${dateiname}: ${OCR_HINWEIS}` } : a;
      }
      case 'dwg':
        return { quelle: null, hinweis: `${dateiname}: DWG bitte als DXF speichern oder im Kundenplan laden; Texte werden aus DXF gelesen.` };
      default:
        return { quelle: null, hinweis: `${dateiname}: Dateityp wird für den Vorschlag nicht gelesen.` };
    }
  } catch (f) {
    return { quelle: null, hinweis: `${dateiname}: konnte nicht gelesen werden (${f instanceof Error ? f.message : 'unbekannter Fehler'}).` };
  }
}

// ---------- DOCX ----------

/** Liest word/document.xml aus einer DOCX-Datei und macht daraus Text mit Absätzen */
export async function docxText(daten: ArrayBuffer): Promise<string> {
  const xml = await zipEintrag(daten, 'word/document.xml');
  if (xml == null) throw new Error('keine Word-Datei');
  return xml
    .replace(/<w:tab\/>/g, ' ')
    .replace(/<w:br\/>|<\/w:p>/g, '\n')
    .replace(/<[^<>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&amp;/g, '&');
}

/** Minimaler ZIP-Leser: sucht einen Eintrag über das zentrale Verzeichnis und entpackt ihn (gespeichert oder Deflate) */
export async function zipEintrag(daten: ArrayBuffer, name: string): Promise<string | null> {
  const dv = new DataView(daten);
  const n = daten.byteLength;
  // Ende des zentralen Verzeichnisses suchen (Signatur 0x06054b50, max. 64 KB Kommentar)
  let eocd = -1;
  for (let i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const anzahl = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder('utf-8');
  for (let k = 0; k < anzahl && p + 46 <= n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) return null;
    const methode = dv.getUint16(p + 10, true);
    const groesseGepackt = dv.getUint32(p + 20, true);
    const groesse = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), kl = dv.getUint16(p + 32, true);
    const lokal = dv.getUint32(p + 42, true);
    const eintrag = dec.decode(new Uint8Array(daten, p + 46, Math.min(nl, n - p - 46)));
    p += 46 + nl + el + kl;
    if (eintrag !== name) continue;
    if (groesse > MAX_ENTPACKT_BYTES) throw new Error('Eintrag zu groß');
    if (lokal + 30 > n || dv.getUint32(lokal, true) !== 0x04034b50) return null;
    const start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true);
    if (start + groesseGepackt > n) return null;
    const roh = new Uint8Array(daten, start, groesseGepackt);
    if (methode === 0) return dec.decode(roh);
    if (methode !== 8) throw new Error('unbekannte ZIP-Packart');
    const strom = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const leser = strom.getReader();
    const teile: Uint8Array[] = [];
    let summe = 0;
    for (;;) {
      const { done, value } = await leser.read();
      if (done) break;
      summe += value.byteLength;
      if (summe > MAX_ENTPACKT_BYTES) { await leser.cancel(); throw new Error('Eintrag zu groß'); }
      teile.push(value);
    }
    const alles = new Uint8Array(summe);
    let o = 0;
    for (const t of teile) { alles.set(t, o); o += t.byteLength; }
    return dec.decode(alles);
  }
  return null;
}

// ---------- PDF ----------

async function pdfText(daten: ArrayBuffer, hilfen: Lesehilfen = {}): Promise<{ text: string; ocr: boolean }> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const aufgabe = pdfjs.getDocument({ data: new Uint8Array(daten.slice(0)), enableXfa: false });
  try {
    const dok = await aufgabe.promise;
    const zeilen: string[] = [];
    let summe = 0;
    for (let s = 1; s <= Math.min(dok.numPages, 30); s++) {
      const seite = await dok.getPage(s);
      const inhalt = await seite.getTextContent();
      let zeile = '';
      for (const it of inhalt.items) {
        if (!('str' in it)) continue;
        zeile += it.str;
        if (it.hasEOL) { zeilen.push(zeile); zeile = ''; } else zeile += ' ';
      }
      if (zeile.trim()) zeilen.push(zeile);
      summe += inhalt.items.length;
      if (summe > 200_000) break; // genug Text; schützt vor riesigen Textebenen
    }
    const text = zeilen.map((z) => z.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    if (text.trim() || !hilfen.ocr) return { text, ocr: false };
    // Gescanntes PDF: die ersten Seiten als Bild rendern (lange Seite ca. 3000 px) und Text erkennen
    const teile: string[] = [];
    const n = Math.min(dok.numPages, MAX_OCR_SEITEN);
    for (let s = 1; s <= n; s++) {
      const seite = await dok.getPage(s);
      const v1 = seite.getViewport({ scale: 1 });
      const vp = seite.getViewport({ scale: Math.min(6, 3000 / Math.max(v1.width, v1.height)) });
      const c = document.createElement('canvas');
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      await seite.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
      teile.push(await hilfen.ocr(c, hilfen.fortschritt ? (p, t) => hilfen.fortschritt!((s - 1 + p) / n, `${t} Seite ${s} von ${n}`) : undefined));
    }
    return { text: teile.join('\n'), ocr: true };
  } finally {
    await aufgabe.destroy();
  }
}

// ---------- DXF ----------

/** Inhalte von TEXT, MTEXT und ATTRIB, MTEXT-Formatierungen entfernt, je Text eine Zeile */
export function dxfTexte(dxf: string): string {
  const z = dxf.split(/\r?\n/);
  const texte: string[] = [];
  let typ = '';
  let teile: string[] = [];
  const fertig = () => {
    if ((typ === 'TEXT' || typ === 'MTEXT' || typ === 'ATTRIB') && teile.length) texte.push(mtextKlar(teile.join('')));
    teile = [];
  };
  for (let i = 0; i + 1 < z.length; i += 2) {
    const code = z[i].trim();
    const wert = z[i + 1];
    if (code === '0') { fertig(); typ = wert.trim(); continue; }
    if ((code === '1' || code === '3') && (typ === 'TEXT' || typ === 'MTEXT' || typ === 'ATTRIB')) teile.push(wert);
  }
  fertig();
  return texte.filter((t) => t.trim()).join('\n');
}

function mtextKlar(s: string): string {
  return s
    .replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\P/g, '\n')
    .replace(/\\[ACcFfHhQTWp][^;]*;/g, '')
    .replace(/\\[LlOoKk]/g, '')
    .replace(/\\S([^;]*);/g, (_, b) => b.replace(/[\^#]/g, '/'))
    .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±')
    .replace(/[{}]/g, '')
    .replace(/\\\\/g, '\\');
}

// ---------- IFC / STEP ----------

/** Wandelt STEP-Zeichenketten um: '' → ', \X2\00E4\X0\ → ä, \X\E4 → ä, \S\d → ä (ISO 8859-1 + 128) */
export function stepZeichen(s: string): string {
  return s
    .replace(/\\X2\\([0-9A-Fa-f]+)\\X0\\/g, (_, h: string) => (h.match(/.{4}/g) ?? []).map((c) => String.fromCharCode(parseInt(c, 16))).join(''))
    .replace(/\\X\\([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\S\\(.)/g, (_, c: string) => String.fromCharCode(c.charCodeAt(0) + 128))
    .replace(/''/g, "'");
}

/** IFC-Typen, die für einen Verteiler etwas aussagen, mit dem Stichwort, das die Erkennung versteht */
const IFC_TYPEN: Record<string, string> = {
  IFCBOILER: 'Kessel', IFCBOILERTYPE: 'Kessel',
  IFCTANK: 'Pufferspeicher', IFCTANKTYPE: 'Pufferspeicher',
  IFCHEATEXCHANGER: '', IFCHEATEXCHANGERTYPE: '',
  IFCSOLARDEVICE: 'Solar', IFCSOLARDEVICETYPE: 'Solar',
  IFCENGINE: 'BHKW', IFCELECTRICGENERATOR: 'BHKW',
  IFCCHILLER: 'Wärmepumpe', IFCUNITARYEQUIPMENT: '',
  IFCSPACEHEATER: 'Heizkreis', IFCPUMP: '', IFCDISTRIBUTIONSYSTEM: '', IFCSYSTEM: '',
  IFCPIPESEGMENT: '', IFCFLOWSEGMENT: '',
  IFCBUILDINGELEMENTPROXY: '', IFCFLOWTERMINAL: '', IFCENERGYCONVERSIONDEVICE: '',
  IFCSPACE: '',
};

/**
 * Liest aus einer IFC-Datei (STEP-Klartext) die Namen und Beschreibungen relevanter Bauteile.
 * Typen wie IfcBoiler bekommen das passende Stichwort vorangestellt; Leistungen aus IfcPowerMeasure (Watt) werden als kW angehängt.
 */
export function ifcTexte(ifc: string): string {
  const zeilen: string[] = [];
  // Satzweise statt einer Regex über die ganze Datei: linear, auch bei präparierten Dateien ohne Semikolon
  const re = /^\s*#\d+\s*=\s*(IFC[A-Z0-9]+)\s*\(([\s\S]*)\)\s*$/;
  let einheitKilo = false;
  const saetze = ifc.split(';');
  for (const satz of saetze) {
    if (satz.length > 20000) continue;
    if (/IFCSIUNIT\([^)]*\.POWERUNIT\.\s*,\s*\.KILO\./i.test(satz)) einheitKilo = true;
  }
  for (const satz of saetze) {
    if (satz.length > 20000) continue;
    const m = re.exec(satz);
    if (!m) continue;
    const typ = m[1].toUpperCase();
    if (typ === 'IFCPROPERTYSINGLEVALUE') {
      const pm = /^'([^']*)'.*IFCPOWERMEASURE\(\s*([0-9.E+-]+)\s*\)/i.exec(m[2]);
      if (pm) {
        const w = Number(pm[2]);
        if (Number.isFinite(w) && w > 0) zeilen.push(`${stepZeichen(pm[1])}: ${Math.round(einheitKilo ? w : w / 1000)} kW`);
      }
      continue;
    }
    if (!(typ in IFC_TYPEN)) continue;
    const strings = [...m[2].matchAll(/'((?:[^']|'')*)'/g)].map((s) => stepZeichen(s[1])).slice(1, 3) // Name, Beschreibung (GlobalId überspringen)
      .filter((s) => s && s !== '$');
    if (!strings.length) continue;
    const stichwort = IFC_TYPEN[typ];
    const text = strings.join(' ');
    zeilen.push(stichwort && !text.toLowerCase().includes(stichwort.toLowerCase()) ? `${stichwort} ${text}` : text);
  }
  return [...new Set(zeilen)].join('\n');
}

/** Produktnamen aus einer STEP-Datei (PRODUCT('id','Name',…)) */
export function stepTexte(step: string): string {
  const namen = new Set<string>();
  // satzweise (linear), lange Sätze überspringen
  for (const satz of step.split(';')) {
    if (satz.length > 20000 || !/PRODUCT\s*\(/i.test(satz)) continue;
    const m = /\bPRODUCT\s*\(\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'/i.exec(satz);
    if (!m) continue;
    const n = stepZeichen(m[2] || m[1]).trim();
    if (n) namen.add(n);
  }
  return [...namen].join('\n');
}
