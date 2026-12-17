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
/** Bilder darüber werden gar nicht erst entpackt (Schutz vor „Bildbomben“: kleine Datei, riesiges Bild) */
export const MAX_BILD_PIXEL = 100_000_000;

/** Breite und Höhe aus dem Dateikopf (PNG, JPEG, WEBP, GIF), ohne das Bild zu entpacken; null = unbekannt */
export function bildMasse(daten: ArrayBuffer): { breite: number; hoehe: number } | null {
  const b = new Uint8Array(daten);
  const dv = new DataView(daten);
  const n = b.length;
  if (n >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { breite: dv.getUint32(16), hoehe: dv.getUint32(20) };
  if (n >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { breite: dv.getUint16(6, true), hoehe: dv.getUint16(8, true) };
  if (n >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const art = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (art === 'VP8X') return { breite: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), hoehe: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (art === 'VP8 ') return { breite: dv.getUint16(26, true) & 0x3fff, hoehe: dv.getUint16(28, true) & 0x3fff };
    if (art === 'VP8L') { const v = dv.getUint32(21, true); return { breite: (v & 0x3fff) + 1, hoehe: ((v >> 14) & 0x3fff) + 1 }; }
    return null;
  }
  if (n >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < n) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const laenge = dv.getUint16(i + 2);
      // SOF0–SOF15 außer DHT (C4), JPG (C8), DAC (CC)
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { breite: dv.getUint16(i + 7), hoehe: dv.getUint16(i + 5) };
      }
      if (laenge < 2) return null;
      i += 2 + laenge;
    }
  }
  return null;
}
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
        const masse = bildMasse(daten);
        if (masse && masse.breite * masse.hoehe > MAX_BILD_PIXEL) {
          return { quelle: null, hinweis: `${dateiname}: Bild zu groß (${masse.breite} × ${masse.hoehe} Pixel), nicht gelesen.` };
        }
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

/** Ein Textstück von pdf.js. w = Breite, dx/dy = Schreibrichtung (fehlt: waagerecht von links nach rechts). */
export interface PdfStueck { str: string; hasEOL: boolean; x: number; y: number; h: number; w?: number; dx?: number; dy?: number }
/** Beschriftungen bis zu dieser Länge gelten als Plan-Beschriftung und werden mit der Zeile darunter zusammengefasst */
const MAX_BESCHRIFTUNG_ZEICHEN = 40;

interface Feld { text: string; u: number; ende: number; v: number; h: number; dx: number; dy: number }

/**
 * Setzt die Textstücke einer PDF-Seite zu Zeilen zusammen.
 * 1. Stücke derselben Zeile werden verbunden, außer zwischen ihnen ist eine deutliche Lücke – dann sind es zwei
 *    Beschriftungen nebeneinander („Heizmobil“ … „WP“, „KFE-Hahn“ … „Druckhaltung“).
 * 2. In Zeichnungen steht eine Beschriftung oft mehrzeilig („Puffer“ / „DN100“, „Kessel“ / „500kW“ / „DN80“).
 *    Kurze Zusätze mit Zahl, die bündig direkt darunter stehen, werden an die Bezeichnung gehängt – auch bei
 *    gedrehten Plänen (es zählt die Schreibrichtung). Zwei Bezeichnungen ohne Zahl untereinander bleiben getrennt,
 *    ebenso Listen, deren oberste Zeile schon eine vollständige Angabe mit Leistung oder Volumen ist.
 */
export function pdfZeilen(teile: PdfStueck[]): string[] {
  const felder: Feld[] = [];
  let akt: Feld | null = null;
  const schliessen = () => {
    if (akt) {
      akt.text = akt.text.replace(/\s+/g, ' ').trim();
      if (akt.text) felder.push(akt);
    }
    akt = null;
  };
  for (const t of teile) {
    const n = Math.hypot(t.dx ?? 1, t.dy ?? 0) || 1;
    const dx = (t.dx ?? 1) / n;
    const dy = (t.dy ?? 0) / n;
    const u = t.x * dx + t.y * dy;
    const v = -t.x * dy + t.y * dx;
    const h = Math.max(t.h, 1);
    if (t.str.trim()) {
      const a = akt as Feld | null;
      const gleicheZeile = a !== null && Math.abs(a.dx - dx) < 0.01 && Math.abs(a.dy - dy) < 0.01 && Math.abs(a.v - v) < 0.3 * h;
      // Breite unbekannt (w fehlt): wie früher anhängen
      // Lücke nach rechts oder Sprung zurück nach links: zwei getrennte Beschriftungen auf gleicher Höhe
      const luecke = a !== null && t.w !== undefined && (u - a.ende > Math.max(0.6 * h, 4) || u < a.u - 1);
      if (a && gleicheZeile && !luecke) {
        a.text += ' ' + t.str;
        a.ende = Math.max(a.ende, u + (t.w ?? 0));
      } else {
        schliessen();
        akt = { text: t.str, u, ende: u + (t.w ?? 0), v, h: t.h, dx, dy };
      }
    }
    if (t.hasEOL) schliessen();
  }
  schliessen();
  // Nachbarn über Raster der Spaltenlage suchen (sonst wächst der Aufwand quadratisch mit der Zahl der Textstücke)
  const raster = new Map<string, number[]>();
  const schluessel = (f: Feld, u: number) => `${f.dx.toFixed(2)}|${f.dy.toFixed(2)}|${Math.round(u / 4)}`;
  felder.forEach((f, k) => {
    const key = schluessel(f, f.u);
    const l = raster.get(key);
    if (l) l.push(k); else raster.set(key, [k]);
  });

  const kurz = (t: string) => t.length <= MAX_BESCHRIFTUNG_ZEICHEN;
  const darunter = (o: Feld, f: Feld) => Math.abs(o.dx - f.dx) < 0.01 && Math.abs(o.dy - f.dy) < 0.01
    && Math.abs(o.u - f.u) <= 2 && Math.abs(o.h - f.h) <= 1 && o.v - f.v >= 0.5 * Math.max(f.h, 1) && o.v - f.v <= 1.6 * Math.max(f.h, 1);
  // Zusatz: kurz, mit Zahl (DN100, 500kW, 2x IG 1/2")
  const zusatz = (f: Feld) => kurz(f.text) && /\d/.test(f.text) && f.text.split(' ').length <= 3;
  const benutzt = new Set<number>();
  const ergebnis: string[] = [];
  for (let i = 0; i < felder.length; i++) {
    if (benutzt.has(i)) continue;
    const kopf = felder[i];
    let text = kopf.text;
    // Steht oben schon eine vollständige Angabe („Kessel 400 kW“), darf darunter nur ein reiner Zusatz ohne eigene
    // Bezeichnung folgen („DN100“) – „Puffer 1000 l“ darunter ist ein eigener Eintrag (Legende, Stückliste).
    if (kurz(text)) {
      let unten = kopf;
      for (let n = 0; n < 2; n++) {
        const kandidaten = [-1, 0, 1].flatMap((d) => raster.get(schluessel(unten, unten.u + 4 * d)) ?? []).sort((x, y) => x - y);
        const j = kandidaten.find((k) => k !== i && !benutzt.has(k) && darunter(unten, felder[k])) ?? -1;
        if (j < 0 || !zusatz(felder[j])) break;
        // Hat die Zeile darunter eine eigene Bezeichnung („Puffer DN100“ unter „Kessel DN80“), ist sie ein eigener
        // Eintrag. Einzige Ausnahme: sie liefert die fehlende Leistung („HDG 400kW“ unter „2x Kessel DN80“).
        const bezeichnung = felder[j].text.split(' ').some((w) => /\p{L}{3,}/u.test(w) && !/^(?:DN|PN|kW|MW)/i.test(w));
        const leistungFehlt = !/\d\s*(?:kW|MW|l)\b/i.test(text) && /\d\s*(?:kW|MW)\b/i.test(felder[j].text) && !/\bDN\s*\d/i.test(felder[j].text);
        if (bezeichnung && !leistungFehlt) break;
        benutzt.add(j);
        // steht die Angabe oben schon („… DN100“ / „DN100“), nicht doppelt anhängen
        if (!text.toLowerCase().includes(felder[j].text.toLowerCase())) text += ' ' + felder[j].text;
        unten = felder[j];
      }
    }
    ergebnis.push(text);
  }
  return ergebnis;
}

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
      const teile: PdfStueck[] = [];
      for (const it of inhalt.items) {
        if (!('str' in it)) continue;
        teile.push({ str: it.str, hasEOL: it.hasEOL, x: it.transform[4], y: it.transform[5], h: it.height, w: it.width, dx: it.transform[0], dy: it.transform[1] });
      }
      zeilen.push(...pdfZeilen(teile));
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
