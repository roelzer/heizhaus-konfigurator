import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WURZEL = join(import.meta.dirname, '..', '..');
const HTACCESS = join(WURZEL, 'public', '.htaccess');
const VITE_CONFIG = join(WURZEL, 'vite.config.js');
const ARCHITEKTUR = join(WURZEL, 'docs', 'ARCHITEKTUR.md');

// Die Kopfzeilen stehen in ARCHITEKTUR.md §8 als `Name: Wert` in Backticks.
// Sie werden von dort gelesen, damit Test, Vorschau und Webspace nicht auseinanderlaufen.
function kopfzeilenAusArchitektur() {
  const text = readFileSync(ARCHITEKTUR, 'utf8');
  const abschnitt = text.slice(text.indexOf('**HTTP-Kopfzeilen beim Hosting:**'));
  const zeile = abschnitt.split('\n')[0];
  const gefunden = [];
  for (const m of zeile.matchAll(/`((?:Content-Security-Policy|X-Content-Type-Options|Referrer-Policy): [^`]+)`/g)) {
    const [name, ...rest] = m[1].split(': ');
    gefunden.push({ name, wert: rest.join(': ') });
  }
  return gefunden;
}

describe('Betrieb: Kopfzeilen und public/.htaccess (ARCHITEKTUR.md §8)', () => {
  it('liest genau drei Kopfzeilen aus ARCHITEKTUR.md §8', () => {
    expect(kopfzeilenAusArchitektur().map((k) => k.name)).toEqual([
      'Content-Security-Policy',
      'X-Content-Type-Options',
      'Referrer-Policy',
    ]);
  });

  it('public/.htaccess existiert', () => {
    expect(existsSync(HTACCESS), 'public/.htaccess fehlt').toBe(true);
  });

  it('public/.htaccess enthält jede Kopfzeile wörtlich', () => {
    const datei = readFileSync(HTACCESS, 'utf8');
    for (const { name, wert } of kopfzeilenAusArchitektur()) {
      expect(datei, `${name} fehlt oder weicht ab`).toContain(`Header always set ${name} "${wert}"`);
    }
  });

  it('public/.htaccess erzwingt HTTPS, HSTS und keine Ordnerauflistung', () => {
    const datei = readFileSync(HTACCESS, 'utf8');
    expect(datei).toContain('RewriteCond %{HTTPS} !=on');
    expect(datei).toContain('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    expect(datei).toContain('Header always set Strict-Transport-Security "max-age=31536000"');
    expect(datei).toMatch(/^Options -Indexes$/m);
  });

  it('vite.config.js (preview.headers) enthält dieselben Kopfzeilen wörtlich, aber kein HSTS', () => {
    const datei = readFileSync(VITE_CONFIG, 'utf8');
    for (const { name, wert } of kopfzeilenAusArchitektur()) {
      expect(datei, `${name} fehlt oder weicht ab`).toContain(`'${name}': "${wert}"`);
    }
    expect(datei).not.toContain('Strict-Transport-Security');
  });
});
