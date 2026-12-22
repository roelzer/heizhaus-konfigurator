// @vitest-environment jsdom
// PV-Knöpfe tragen Wörter: Die Breite richtet sich nach dem Text, auch gegen das feste Stepper-Quadrat am
// Desktop. jsdom rechnet kein Layout; wie in stil-befund-m2.test.js wird der Text von stil.css geprüft – hier
// mit der Vorrangregel (mehr Klassen/Attribute gewinnt, bei Gleichstand die spätere Regel).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { erzeugePvAuswahl } from '../../src/oberflaeche/pv-dom.js';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(WURZEL, 'src', 'oberflaeche', 'stil.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const rang = (selektor) => (selektor.match(/\.[\w-]+|\[[^\]]*\]/g) ?? []).length;

/** Gewinnender `width`-Wert für das Element. */
function breite(el) {
  let sieger = null;
  for (const [, kopf, block] of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const wert = /(?:^|;)\s*width\s*:\s*([^;]+)/.exec(block)?.[1].trim();
    if (wert === undefined) continue;
    for (const selektor of kopf.split(',').map((s) => s.trim())) {
      if (!/stepper|pv-|knopf|^button/.test(selektor) || !el.matches(selektor)) continue;
      if (sieger === null || rang(selektor) >= sieger.rang) sieger = { rang: rang(selektor), wert };
    }
  }
  return sieger?.wert;
}

function knoepfe(layout) {
  const app = document.createElement('div');
  app.className = 'app';
  app.dataset.layout = layout;
  app.append(erzeugePvAuswahl('t', () => {}).element);
  document.body.replaceChildren(app);
  return [...app.querySelectorAll('[data-test^="pv-"][role="radio"]')];
}

describe('PV-Knöpfe: Breite nach Text (A8)', () => {
  it.each(['desktop', 'handy'])('test_a8_pv_knopf_breite: %s → alle drei Knöpfe width auto', (layout) => {
    const alle = knoepfe(layout);
    expect(alle).toHaveLength(3);
    expect(alle.map(breite)).toEqual(['auto', 'auto', 'auto']);
  });

  it('test_a8_stepper_quadrat: andere Stepper-Knöpfe behalten am Desktop das kompakte Quadrat', () => {
    const [knopf] = knoepfe('desktop');
    knopf.classList.remove('pv-knopf');
    expect(breite(knopf)).toBe('var(--masse-knopfHoeheKompakt_px)');
  });
});
