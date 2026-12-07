// Kleine DOM-Bausteine. Text kommt nur über textContent ins DOM, nie als HTML (ARCHITEKTUR.md AE-13).

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Erzeugt ein Element mit Attributen und Kindern.
 * @param {string} tag
 * @param {Record<string, string|number|boolean>} [attribute]  `text` setzt textContent; `false` lässt das Attribut weg
 * @param {Array<Node>} [kinder]
 * @returns {HTMLElement}
 */
export function element(tag, attribute = {}, kinder = []) {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(attribute)) {
    if (name === 'text') el.textContent = String(wert);
    else if (wert === true) el.setAttribute(name, '');
    else if (wert !== false) el.setAttribute(name, String(wert));
  }
  el.append(...kinder);
  return el;
}

/** Linien-Symbole (design/vorgabe.md §7) als Pfade in einem 20er-Raster. */
const SYMBOLE = Object.freeze({
  haus: 'M3 10 L10 3 L17 10 M5 8.5 V17 H15 V8.5',
  draufsicht: 'M4 4 H16 V16 H4 Z',
  hilfe: 'M7.5 7.5 A2.5 2.5 0 1 1 10 10 V12 M10 15 V15.5',
  warnung: 'M10 3 L18 17 H2 Z M10 8 V12 M10 14.5 V15',
  kreuz: 'M5 5 L15 15 M15 5 L5 15',
});

/**
 * Inline-SVG-Symbol, für Bildschirmleser ausgeblendet (der Knopf trägt den Namen).
 * @param {keyof typeof SYMBOLE} name
 * @returns {SVGSVGElement}
 */
export function symbol(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'symbol');
  const pfad = document.createElementNS(SVG_NS, 'path');
  pfad.setAttribute('d', SYMBOLE[name]);
  svg.append(pfad);
  return svg;
}

/**
 * Ersetzt die Kinder eines Behälters; stand der Tastaturfokus auf einem Kind, steht er danach auf dem Kind an
 * gleicher Stelle (oder dem letzten, wenn die Liste kürzer wurde). Listen werden bei jeder Anzeige neu gebaut,
 * ohne das ginge der Fokus an den Seitenanfang verloren.
 * @param {Element} behaelter
 * @param {Element[]} kinder
 */
export function ersetzeKinderMitFokus(behaelter, kinder) {
  const vorher = [...behaelter.children].findIndex((kind) => kind.contains(document.activeElement));
  behaelter.replaceChildren(...kinder);
  if (vorher === -1 || kinder.length === 0) return;
  kinder[Math.min(vorher, kinder.length - 1)].focus();
}
