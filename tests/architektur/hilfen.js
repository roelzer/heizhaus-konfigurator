// Hilfsfunktionen für die Architekturtests. Liest Dateien als Text, führt keinen Projektcode aus.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = join(WURZEL, 'src');
export const DESIGN = join(WURZEL, 'design');

export function lies(pfad) {
  return readFileSync(pfad, 'utf8');
}

export function gibtEs(pfad) {
  return existsSync(pfad);
}

/** Alle Dateien unter `ordner` (rekursiv), optional gefiltert nach Endungen. */
export function dateien(ordner, endungen = null) {
  if (!existsSync(ordner)) return [];
  const aus = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) aus.push(...dateien(pfad, endungen));
    else if (!endungen || endungen.some((e) => name.endsWith(e))) aus.push(pfad);
  }
  return aus;
}

export function relPfad(pfad) {
  return relative(WURZEL, pfad).split(sep).join('/');
}

/**
 * Entfernt Kommentare aus JS-Code (Zeilenumbrüche bleiben für Zeilennummern erhalten).
 * Mit `stringsLeeren` wird zusätzlich der Inhalt von String-/Template-Literalen durch Leerzeichen ersetzt.
 * Grenze: Regex-Literale mit Anführungszeichen oder `//` werden nicht erkannt.
 */
export function ohneKommentare(code, { stringsLeeren = false } = {}) {
  let aus = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const c = code[i];
    const d = code[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && d === '*') {
      const e = code.indexOf('*/', i + 2);
      const ende = e < 0 ? n : e + 2;
      aus += code.slice(i, ende).replace(/[^\n]/g, ' ');
      i = ende;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && code[j] !== c) {
        if (code[j] === '\\') j++;
        j++;
      }
      const inhalt = code.slice(i + 1, Math.min(j, n));
      aus += c + (stringsLeeren ? inhalt.replace(/[^\n]/g, ' ') : inhalt) + (j < n ? c : '');
      i = j + 1;
      continue;
    }
    aus += c;
    i++;
  }
  return aus;
}

/** Entfernt /* *\/-Kommentare (für CSS). */
export function ohneBlockKommentare(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

export function zeileVon(text, index) {
  return text.slice(0, index).split('\n').length;
}

/** Alle Import-Ziele einer JS-Datei: [{ ziel, zeile }]. */
export function importe(code) {
  const sauber = ohneKommentare(code);
  const muster = [
    /\bimport\s+(?:[^'"`;]*?\s+from\s+|)['"]([^'"]+)['"]/g,
    /\bexport\s+[^'"`;]*?\s+from\s+['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  const aus = [];
  for (const m of muster) {
    for (const treffer of sauber.matchAll(m)) {
      aus.push({ ziel: treffer[1], zeile: zeileVon(sauber, treffer.index) });
    }
  }
  return aus;
}

/** Modul einer Datei unter src/: 'masse' | 'main' | 'logik' | 'ansicht3d' | 'export' | 'oberflaeche' | 'unbekannt:<pfad>' */
export function modulVon(pfad) {
  const rel = relative(SRC, pfad).split(sep);
  if (rel.length === 1) {
    if (rel[0] === 'masse.js') return 'masse';
    if (rel[0] === 'main.js') return 'main';
    return `unbekannt:${rel[0]}`;
  }
  const ordner = rel[0];
  if (['katalog', 'logik', 'ansicht3d', 'export', 'oberflaeche'].includes(ordner)) return ordner;
  return `unbekannt:${ordner}`;
}

/**
 * Wohin zeigt ein Import? Liefert { art: 'datei', pfad, modul } für Projektdateien,
 * { art: 'design' } für design/, { art: 'paket', name } für npm-Pakete,
 * { art: 'fremd', pfad } für relative Pfade außerhalb von src/ und design/.
 */
export function zielVon(dateiPfad, ziel) {
  if (ziel.startsWith('.') || ziel.startsWith('/')) {
    const pfad = ziel.startsWith('/') ? join(WURZEL, ziel) : resolve(dirname(dateiPfad), ziel);
    if (pfad.startsWith(SRC + sep)) return { art: 'datei', pfad: mitEndung(pfad), modul: modulVon(pfad) };
    if (pfad.startsWith(DESIGN + sep)) return { art: 'design' };
    return { art: 'fremd', pfad };
  }
  const teile = ziel.split('/');
  const name = ziel.startsWith('@') ? teile.slice(0, 2).join('/') : teile[0];
  return { art: 'paket', name };
}

function mitEndung(pfad) {
  if (existsSync(pfad) && statSync(pfad).isFile()) return pfad;
  for (const e of ['.js', '/index.js']) if (existsSync(pfad + e)) return pfad + e;
  return pfad;
}
