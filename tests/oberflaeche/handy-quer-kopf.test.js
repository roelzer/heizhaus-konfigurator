// Handy quer (DESIGN.md §3.3): Der Kopf lief mit ausgeschriebenen Befehlen über den rechten Rand (885 statt 750 px).
// jsdom rechnet kein Layout; geprüft wird darum der Text von stil.css.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../../src/oberflaeche/stil.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selektor) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter((m) => m[1].split(',').map((s) => s.trim()).includes(selektor)).map((m) => m[2]).join(';');

describe('Kopfzeile im niedrigen Fenster', () => {
  it('Titel ausgeblendet, Befehle nur als Symbol, Name bleibt für Vorleseprogramme', () => {
    expect(block('.app[data-layout="niedrig"] .kopf-marke .titel')).toMatch(/display:\s*none/);
    const name = block('.app[data-layout="niedrig"] .kopf-befehl > span');
    expect(name).toMatch(/clip-path:\s*inset\(50%\)/);
    expect(name).not.toMatch(/display:\s*none/);
  });
  it('Aussparung am Handy quer bleibt frei', () => {
    expect(block('.app[data-layout="niedrig"]')).toMatch(/padding-left:\s*env\(safe-area-inset-left\)/);
  });
});
