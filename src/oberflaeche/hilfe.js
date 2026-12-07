// Hilfe-Dialog (DESIGN.md §8 „Hilfe“): Element mit role="dialog" und aria-modal, bewusst ohne
// showModal (jsdom kennt es nicht). Esc über einen eigenen keydown-Handler, Fokus zurück zum Auslöser.
import { TEXT } from './oberflaechen-texte.js';
import { element, symbol } from './dom.js';

/**
 * @param {string} idPraefix  macht die Kennung für aria-labelledby im Dokument eindeutig
 * @returns {{ element: HTMLElement, oeffne(ausloeser: HTMLElement): void, schliesse(): void }}
 */
export function erzeugeHilfe(idPraefix) {
  const titelId = `${idPraefix}-hilfe-titel`;
  const schliessen = element('button', {
    type: 'button', class: 'knopf still dialog-schliessen', 'aria-label': TEXT.hilfeSchliessen,
  }, [symbol('kreuz')]);
  const fenster = element('div', {
    class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titelId, tabindex: '-1',
  }, [
    element('h2', { id: titelId, class: 'dialog-titel', text: TEXT.hilfeBedienung }),
    element('ul', { class: 'dialog-liste' }, TEXT.hilfe.map((zeile) => element('li', { text: zeile }))),
    schliessen,
  ]);
  const huelle = element('div', { class: 'dialog-huelle' }, [fenster]);
  huelle.hidden = true;

  /** @type {HTMLElement | null} */
  let ausloeser = null;

  function schliesse() {
    if (huelle.hidden) return;
    huelle.hidden = true;
    if (ausloeser !== null) ausloeser.focus();
    ausloeser = null;
  }

  schliessen.addEventListener('click', schliesse);
  fenster.addEventListener('keydown', (ereignis) => {
    if (ereignis.key === 'Escape') {
      ereignis.preventDefault();
      schliesse();
    } else if (ereignis.key === 'Tab') {
      // aria-modal: Der Fokus bleibt im Dialog; der Schließen-Knopf ist sein einziges Bedienelement.
      ereignis.preventDefault();
      schliessen.focus();
    }
  });
  // Klick neben das Fenster schließt (Touch hat kein Esc).
  huelle.addEventListener('click', (ereignis) => {
    if (ereignis.target === huelle) schliesse();
  });

  return {
    element: huelle,
    oeffne(knopf) {
      ausloeser = knopf;
      huelle.hidden = false;
      fenster.focus();
    },
    schliesse,
  };
}
