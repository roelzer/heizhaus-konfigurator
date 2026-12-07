// Meldung (design/vorgabe.md §6 „Meldung“): höchstens eine gleichzeitig, eine neue ersetzt die alte.
// Erfolg und Warnung verschwinden von selbst (nicht, solange Maus oder Fokus darauf liegen), Fehler bleiben.
import { TEXT } from './oberflaechen-texte.js';
import { element, symbol } from './dom.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('./texte.js').Meldung} Meldung */

/** Anzeigedauer (tokens.bewegung.$meldungDauer): Erfolg und Warnung lang, die Hinweise M11 und M15 kurz. */
const { meldungDauer_ms: DAUER_ms, meldungDauerKurz_ms: DAUER_KURZ_ms } = tokens.bewegung;

/** Meldungen, die schneller verschwinden (DESIGN.md §16.2: M15 „4 s“). */
const KURZE_MELDUNGEN = new Set(['M11', 'M15']);

/**
 * @typedef {Object} MeldungsAktion
 * @property {string} text  Beschriftung des Knopfes, z. B. „Rückgängig“
 * @property {() => void} beiKlick  wird nach dem Schließen der Meldung gerufen
 */

/**
 * @returns {{ element: HTMLElement, zeige(meldung: Meldung, aktion?: MeldungsAktion | null): void }}
 */
export function erzeugeMeldungsplatz() {
  const platz = element('div', { class: 'meldungsplatz' });
  let timer = 0;

  function schliesse() {
    clearTimeout(timer);
    platz.replaceChildren();
  }

  return {
    element: platz,
    zeige(meldung, aktion = null) {
      clearTimeout(timer);
      const schliessen = element('button', {
        type: 'button', class: 'meldung-schliessen', 'aria-label': TEXT.meldungSchliessen,
      }, [symbol('kreuz')]);
      schliessen.addEventListener('click', schliesse);
      const box = element('div', {
        class: 'meldung',
        'data-test': 'meldung',
        'data-art': meldung.art,
        'data-nr': meldung.nr,
        role: meldung.art === 'fehler' ? 'alert' : 'status',
      }, [element('p', { class: 'meldung-text', text: meldung.text }), schliessen]);
      if (aktion !== null) {
        // Rückgängig (M17): erst schließen, dann ausführen – der Rückruf zeigt womöglich selbst eine neue Meldung.
        const knopf = element('button', {
          type: 'button', class: 'knopf still meldung-aktion', 'data-test': 'meldung-rueckgaengig', text: aktion.text,
        });
        knopf.addEventListener('click', () => {
          schliesse();
          aktion.beiKlick();
        });
        schliessen.before(knopf);
      }
      platz.replaceChildren(box);

      if (meldung.art === 'fehler') return;
      const dauer_ms = KURZE_MELDUNGEN.has(meldung.nr) ? DAUER_KURZ_ms : DAUER_ms;
      const zaehleAb = () => {
        clearTimeout(timer);
        timer = setTimeout(schliesse, dauer_ms);
      };
      const halte = () => clearTimeout(timer);
      box.addEventListener('mouseenter', halte);
      box.addEventListener('focusin', halte);
      box.addEventListener('mouseleave', zaehleAb);
      box.addEventListener('focusout', zaehleAb);
      zaehleAb();
    },
  };
}
