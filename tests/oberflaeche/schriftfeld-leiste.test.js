// Schriftfeld in der Bedienleiste (DESIGN.md §3.3, §10 T7; Befund 24): Im niedrigen Fenster und am Handy
// quer ist die Leiste 300 px breit. Mit fester Tabellenaufteilung (zwei gleich breite Spalten) ragte
// „24,232 × 24,232 m“ rechts über den Rahmen. jsdom rechnet kein Layout; geprüft werden darum die Regeln in
// stil.css, die das verhindern: Spalten nach Inhalt (der Wert bricht nie um, die Bezeichnung darf umbrechen),
// und die Projektzeile zählt beim Aufteilen nicht mit (sonst schöbe ein langer Name die Tabelle breiter).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(WURZEL, 'src', 'oberflaeche', 'stil.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Letzter Wert einer Eigenschaft in Blöcken, deren Selektorliste genau `selektor` enthält. */
function deklaration(selektor, eigenschaft) {
  const werte = [];
  for (const [, kopf, block] of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selektoren = kopf.split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (!selektoren.includes(selektor)) continue;
    for (const teil of block.split(';')) {
      const [name, ...rest] = teil.split(':');
      if (name.trim() === eigenschaft) werte.push(rest.join(':').trim());
    }
  }
  return werte.at(-1);
}

describe('Schriftfeld in der Bedienleiste (Befund 24)', () => {
  it('test_a13_schriftfeld_leiste_spalten_nach_inhalt: Wertspalte so breit wie der Wert, Wert ohne Umbruch', () => {
    expect(deklaration('.bedienleiste > .schriftfeld', 'table-layout')).toBe('auto');
    expect(deklaration('.schriftfeld-wert', 'white-space')).toBe('nowrap');
  });

  it('test_a13_schriftfeld_leiste_projektzeile: langer Projektname verbreitert die Tabelle nicht', () => {
    expect(deklaration('.bedienleiste > .schriftfeld .schriftfeld-projekt', 'max-width')).toBe('0');
    expect(deklaration('.schriftfeld-projekt', 'text-overflow')).toBe('ellipsis');
    expect(deklaration('.bedienleiste > .schriftfeld', 'max-width')).toBe('100%');
  });

  it('am Desktop bleibt die feste Aufteilung (schwebendes Schriftfeld, 340 px)', () => {
    expect(deklaration('.schriftfeld', 'table-layout')).toBe('fixed');
  });
});
