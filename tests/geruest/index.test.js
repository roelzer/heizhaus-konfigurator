import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const INDEX = join(import.meta.dirname, '..', '..', 'index.html');

describe('Einstiegsseite (index.html)', () => {
  it('index.html existiert', () => {
    expect(existsSync(INDEX), 'index.html fehlt').toBe(true);
  });

  it('hat Sprache, Zeichensatz, Viewport, Titel und Einhängepunkt', () => {
    const html = readFileSync(INDEX, 'utf8');
    expect(html).toContain('<html lang="de">');
    expect(html).toContain('<meta charset="utf-8" />');
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />');
    expect(html).toContain('<title>Heizhaus-Konfigurator</title>');
    expect(html).toContain('<div id="app"></div>');
  });

  it('lädt main.js als Modul und enthält die Meldung M10 für ausgeschaltetes JavaScript', () => {
    const html = readFileSync(INDEX, 'utf8');
    expect(html).toContain('<script type="module" src="/src/main.js"></script>');
    expect(html).toMatch(
      /<noscript>\s*Der Konfigurator braucht JavaScript\. Bitte im Browser einschalten und die Seite neu laden\.\s*<\/noscript>/,
    );
  });

  it('setzt die Content-Security-Policy nicht als meta-Element (kommt als HTTP-Kopfzeile)', () => {
    const html = readFileSync(INDEX, 'utf8');
    expect(html.toLowerCase()).not.toContain('http-equiv');
  });
});
