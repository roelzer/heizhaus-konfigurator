// Platten-Stepper „– Zahl +“ (A1, DESIGN.md §4); aus app.js ausgelagert (Wachstumsbremse R13, §23).
import { element } from './dom.js';

/**
 * @param {string} idPraefix
 * @param {{ min: number, max: number }} grenze
 * @param {'x'|'z'} achse
 * @param {string} beschriftung
 * @param {string} minusText
 * @param {string} plusText
 */
export function baueStepper(idPraefix, { min, max }, achse, beschriftung, minusText, plusText) {
  const labelId = `${idPraefix}-stepper-${achse}`;
  const label = element('span', { id: labelId, class: 'stepper-beschriftung', text: beschriftung });
  const minus = element('button', { type: 'button', class: 'knopf sekundaer stepper-knopf', 'data-test': `raster-${achse}-minus`, 'aria-label': minusText, text: '–' });
  const plus = element('button', { type: 'button', class: 'knopf sekundaer stepper-knopf', 'data-test': `raster-${achse}-plus`, 'aria-label': plusText, text: '+' });
  const wert = element('span', {
    class: 'stepper-wert',
    role: 'spinbutton',
    tabindex: '0',
    'data-test': `raster-${achse}-wert`,
    'aria-labelledby': labelId,
    'aria-valuemin': min,
    'aria-valuemax': max,
  });
  const mass = element('span', { class: 'stepper-mass' });
  const el = element('div', { class: 'stepper' }, [label, element('div', { class: 'stepper-zeile' }, [minus, wert, plus]), mass]);
  return { el, minus, plus, wert, mass, min, max };
}
