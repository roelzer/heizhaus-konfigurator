// Betrieb (ARCHITEKTUR §8): public/.htaccess wird unverändert nach dist/ kopiert. Unter Windows checkt
// Git Textdateien sonst mit CRLF aus – Apache verträgt das in .htaccess nicht zuverlässig.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

describe('.gitattributes', () => {
  // Rot, solange die Zeile fehlt (dann bekommt dist/.htaccess unter Windows CRLF).
  it('test_a8_htaccess_lf: *.htaccess wird immer mit LF ausgecheckt', () => {
    const zeilen = readFileSync(join(WURZEL, '.gitattributes'), 'utf8').split(/\r?\n/).map((z) => z.trim());
    expect(zeilen).toContain('*.htaccess text eol=lf');
  });
});
