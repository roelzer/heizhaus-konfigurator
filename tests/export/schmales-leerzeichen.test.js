// Befundrunde M1+M2 (P2 K1, ARCHITEKTUR §5/§6): Das schmale Leerzeichen U+202F hat genau eine
// Quelle, `SCHMAL` in src/logik/format.js. Andere Module übernehmen es von dort (export/ darf
// logik/ benutzen, R1), statt es selbst zu schreiben – als Escape oder als rohes Zeichen.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(WURZEL, 'src');
const QUELLE = 'src/logik/format.js';

function jsDateien(ordner) {
  return readdirSync(ordner).flatMap((name) => {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) return jsDateien(pfad);
    return name.endsWith('.js') ? [pfad] : [];
  });
}

describe('U+202F nur aus logik/format.js', () => {
  // Rot, solange z. B. export/schriftfeld.js eine eigene Konstante mit U+202F führt.
  it('test_a6_schmal_eine_quelle: keine andere Datei unter src/ schreibt U+202F selbst', () => {
    const verstoesse = [];
    for (const pfad of jsDateien(SRC)) {
      const rel = relative(WURZEL, pfad).split(sep).join('/');
      if (rel === QUELLE) continue;
      const code = readFileSync(pfad, 'utf8');
      if (/\\u202f|\\u\{202f\}/i.test(code) || code.includes('\u202F')) verstoesse.push(rel);
    }
    expect(verstoesse).toEqual([]);
  });

  it('export/schriftfeld.js übernimmt SCHMAL aus logik/format.js', () => {
    const code = readFileSync(join(SRC, 'export', 'schriftfeld.js'), 'utf8');
    expect(code).toMatch(/import\s*\{[^}]*\bSCHMAL\b[^}]*\}\s*from\s*'\.\.\/logik\/format\.js'/);
  });
});
