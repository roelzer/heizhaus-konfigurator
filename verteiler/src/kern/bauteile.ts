/**
 * Bauteilbibliothek: Datensatz, CSV-Import und -Export (Excel, Semikolon, deutsche Zahlen), Umwandlung in den Stücklisten-Katalog.
 * Reine Logik ohne Speicherort – lokal (Browser) und Server nutzen dieselben Regeln.
 */
import type { Artikel } from './katalog';
import type { Gruppe, Stueckliste } from './stueckliste';

export const KATEGORIEN = ['pumpe', 'armatur', 'messtechnik', 'rohr', 'flansch', 'sammler', 'gestell', 'zubehoer', 'daemmung'] as const;
export type Kategorie = (typeof KATEGORIEN)[number];
export const KATEGORIE_NAME: Record<Kategorie, string> = {
  pumpe: 'Pumpe', armatur: 'Armatur', messtechnik: 'Messtechnik', rohr: 'Rohr', flansch: 'Flansch', sammler: 'Sammler', gestell: 'Gestell', zubehoer: 'Zubehör', daemmung: 'Dämmung',
};

export interface Bauteil {
  id: number | string;
  schluessel: string;
  kategorie: Kategorie;
  hersteller: string;
  bezeichnung: string;
  artikelnr: string;
  dn: number | null;
  masse: Record<string, number>;
  gewicht_kg: number | null;
  preis_eur: number | null;
  modell_datei: boolean;
  aktiv: boolean;
}
export type BauteilDaten = Omit<Bauteil, 'id' | 'modell_datei'>;

export const CSV_SPALTEN = ['schluessel', 'kategorie', 'hersteller', 'bezeichnung', 'artikelnr', 'dn', 'gewicht_kg', 'preis_eur'] as const;

/** Deutsche Zahl lesen: „1.250,50“, „1.000“ (= tausend), „12,5“, „12“. Leer → null. Unklares wie „1.25“ → Fehler. */
export function deutscheZahl(roh: string): number | null {
  const t = roh.trim().replace(/\s|€/g, '');
  if (t === '') return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^-?\d+(,\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  throw new Error(`„${roh.trim()}“ ist keine eindeutige Zahl (Beispiele: 1.250,50 oder 12,5)`);
}

/** Datei-Bytes als Text: UTF-8, sonst Windows-1252 (Excel-Standard unter Windows) */
export function dekodiere(bytes: Uint8Array): string {
  let t: string;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { t = new TextDecoder('windows-1252').decode(bytes); }
  return t.replace(/^\uFEFF/, '');
}

/** CSV-Zeile mit Semikolon und Anführungszeichen zerlegen */
function zerlege(zeile: string, trenner: string): string[] {
  const felder: string[] = [];
  let feld = '', inQ = false;
  for (let i = 0; i < zeile.length; i++) {
    const c = zeile[i];
    if (inQ) {
      if (c === '"' && zeile[i + 1] === '"') { feld += '"'; i++; }
      else if (c === '"') inQ = false;
      else feld += c;
    } else if (c === '"') inQ = true;
    else if (c === trenner) { felder.push(feld); feld = ''; }
    else feld += c;
  }
  felder.push(feld);
  return felder.map((f) => f.trim());
}

const MAX_ZEILEN = 20000;

/** gesetzt: je Zeile die Felder, die in der Datei stehen und nicht leer sind – nur diese überschreiben vorhandene Bauteile */
export interface CsvErgebnis { zeilen: BauteilDaten[]; gesetzt: (keyof BauteilDaten)[][]; fehler: { zeile: number; text: string }[] }

export function liesBauteilCsv(text: string): CsvErgebnis {
  const zeilen = text.split(/\r\n|\n|\r/).filter((z) => z.trim() !== '');
  if (zeilen.length === 0) return { zeilen: [], gesetzt: [], fehler: [{ zeile: 1, text: 'Die Datei ist leer.' }] };
  if (zeilen.length > MAX_ZEILEN + 1) return { zeilen: [], gesetzt: [], fehler: [{ zeile: 1, text: `Höchstens ${MAX_ZEILEN} Zeilen je Datei.` }] };
  const trenner = zeilen[0].includes(';') ? ';' : zeilen[0].includes('\t') ? '\t' : ',';
  const kopf = zerlege(zeilen[0], trenner).map((k) => k.toLowerCase());
  const index: Record<string, number> = {};
  for (const s of CSV_SPALTEN) index[s] = kopf.indexOf(s);
  const fehlend = ['schluessel', 'bezeichnung'].filter((s) => index[s] < 0);
  if (fehlend.length) return { zeilen: [], gesetzt: [], fehler: [{ zeile: 1, text: `Spalte fehlt: ${fehlend.join(', ')}. Erwartet: ${CSV_SPALTEN.join(';')}` }] };
  const erg: CsvErgebnis = { zeilen: [], gesetzt: [], fehler: [] };
  const gesehen = new Set<string>();
  zeilen.slice(1).forEach((z, i) => {
    const nr = i + 2;
    const f = zerlege(z, trenner);
    const wert = (s: string) => (index[s] >= 0 ? (f[index[s]] ?? '') : '');
    try {
      const schluessel = wert('schluessel').slice(0, 120);
      if (!schluessel) throw new Error('Schlüssel fehlt');
      if (gesehen.has(schluessel)) throw new Error(`Schlüssel „${schluessel}“ steht doppelt in der Datei`);
      const kat = (wert('kategorie') || 'zubehoer').toLowerCase().replace('ö', 'oe').replace('ä', 'ae') as Kategorie;
      if (!KATEGORIEN.includes(kat)) throw new Error(`Kategorie „${wert('kategorie')}“ unbekannt (erlaubt: ${KATEGORIEN.join(', ')})`);
      const dn = deutscheZahl(wert('dn'));
      const gewicht = deutscheZahl(wert('gewicht_kg'));
      const preis = deutscheZahl(wert('preis_eur'));
      if (preis !== null && (preis < 0 || preis > 10_000_000)) throw new Error('Preis außerhalb 0 … 10.000.000 €');
      if (gewicht !== null && (gewicht < 0 || gewicht > 100_000)) throw new Error('Gewicht außerhalb 0 … 100.000 kg');
      if (dn !== null && (!Number.isInteger(dn) || dn < 6 || dn > 1200)) throw new Error('DN muss eine ganze Zahl zwischen 6 und 1200 sein');
      gesehen.add(schluessel);
      const felder: (keyof BauteilDaten)[] = ['schluessel'];
      for (const sp of ['kategorie', 'hersteller', 'bezeichnung', 'artikelnr', 'dn', 'gewicht_kg', 'preis_eur'] as const) if (wert(sp) !== '') felder.push(sp);
      erg.gesetzt.push(felder);
      erg.zeilen.push({
        schluessel, kategorie: kat, hersteller: wert('hersteller').slice(0, 120), bezeichnung: wert('bezeichnung').slice(0, 200) || schluessel,
        artikelnr: wert('artikelnr').slice(0, 80), dn, masse: {}, gewicht_kg: gewicht, preis_eur: preis, aktiv: true,
      });
    } catch (e) { erg.fehler.push({ zeile: nr, text: (e as Error).message }); }
  });
  return erg;
}

const zelle = (x: string) => {
  const s = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dz = (x: number | null) => (x === null ? '' : x.toLocaleString('de-DE', { maximumFractionDigits: 4, useGrouping: false }));

export function bauteileCsv(liste: Bauteil[]): string {
  const z = [CSV_SPALTEN.join(';')];
  for (const b of liste) z.push([b.schluessel, b.kategorie, b.hersteller, b.bezeichnung, b.artikelnr, dz(b.dn), dz(b.gewicht_kg), dz(b.preis_eur)].map((x) => zelle(String(x))).join(';'));
  return `\uFEFF${z.join('\r\n')}\r\n`;
}

/** Importzeile auf ein vorhandenes Bauteil anwenden: nur gesetzte Felder, Rest bleibt (Preise gehen nicht verloren) */
export function uebernimmZeile<T extends BauteilDaten>(alt: T, zeile: BauteilDaten, felder: (keyof BauteilDaten)[]): T {
  const neu = { ...alt };
  for (const f of felder) (neu as Record<string, unknown>)[f] = zeile[f];
  return neu;
}

/** Aktive Bauteile als Katalog für die Stückliste */
export function zuKatalog(liste: Bauteil[]): Artikel[] {
  return liste.filter((b) => b.aktiv).map((b) => ({ schluessel: b.schluessel, artikelnr: b.artikelnr, bezeichnung: b.bezeichnung, preis_eur: b.preis_eur, gewicht_kg: b.gewicht_kg, hersteller: b.hersteller }));
}

const GRUPPE_KATEGORIE: Record<Gruppe, Kategorie> = {
  Sammler: 'sammler', 'Abgänge': 'rohr', Pumpen: 'pumpe', Armaturen: 'armatur', Messtechnik: 'messtechnik', Gestell: 'gestell', 'Zubehör': 'zubehoer', 'Dämmung': 'daemmung',
};

/** Positionen der Stückliste, die in der Bibliothek noch keinen Eintrag haben, als neue Bauteile (Schlüssel „schluessel|merkmal“) */
export function fehlendeBauteile(st: Stueckliste, vorhanden: Bauteil[]): BauteilDaten[] {
  const da = new Set(vorhanden.map((b) => b.schluessel));
  const neu = new Map<string, BauteilDaten>();
  for (const p of st.positionen) {
    if (da.has(p.schluessel) || da.has(`${p.schluessel}|${p.merkmal}`)) continue;
    const schluessel = p.merkmal ? `${p.schluessel}|${p.merkmal}` : p.schluessel;
    if (neu.has(schluessel)) continue;
    const dn = /DN\s*(\d+)/.exec(p.merkmal);
    neu.set(schluessel, {
      schluessel, kategorie: GRUPPE_KATEGORIE[p.gruppe], hersteller: '', bezeichnung: p.merkmal ? `${p.bezeichnung}, ${p.merkmal}` : p.bezeichnung,
      artikelnr: '', dn: dn ? Number(dn[1]) : null, masse: {}, gewicht_kg: null, preis_eur: null, aktiv: true,
    });
  }
  return [...neu.values()];
}
