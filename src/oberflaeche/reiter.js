// Ein Link, zwei Reiter (Simon, 18.12.2026): oben links „Heizhaus | Verteiler“. Der Verteiler-Konfigurator liegt
// beim Ausliefern unter verteiler/ derselben Adresse. Erst beim Klick auf „Verteiler“ wird das aktuelle Heizhaus im
// Browser-Speicher abgelegt (A8: beim Bearbeiten selbst bleibt der Speicher leer); dort holt es der Kundenplan ab,
// und der Reiter „Heizhaus“ drüben führt zu genau diesem Stand zurück.
import { heizhausFuerVerteiler } from '../logik/verteiler-uebergabe.js';
import { element } from './dom.js';

/** Zuletzt gezeigtes Heizhaus; der Verteiler-Konfigurator liest es, löscht es aber nicht. */
export const AKTUELL_SCHLUESSEL = 'heizhaus-konfigurator:aktuell';
/** Zuletzt geöffnetes Verteiler-Projekt (schreibt der Verteiler-Konfigurator). */
export const LETZTES_PROJEKT_SCHLUESSEL = 'verteiler-konfigurator:letztes-projekt';
const PROJEKT_ID = /^[\w-]{1,64}$/;

/**
 * Adresse des Reiters „Verteiler“: zum zuletzt offenen Projekt, sonst zur Projektliste.
 * @param {Pick<Storage, 'getItem'> | null} speicher
 * @returns {string}
 */
export function verteilerAdresse(speicher) {
  let id = null;
  try { id = speicher ? speicher.getItem(LETZTES_PROJEKT_SCHLUESSEL) : null; } catch { id = null; }
  return id && PROJEKT_ID.test(id) ? `./verteiler/#projekt=${id}` : './verteiler/';
}

/**
 * Legt das Heizhaus für den Verteiler-Konfigurator ab. false, wenn der Speicher gesperrt oder voll ist.
 * @param {import('../logik/konfiguration.js').Konfiguration} konfig
 * @param {Pick<Storage, 'setItem'> | null} speicher
 * @returns {boolean}
 */
export function merkeHeizhaus(konfig, speicher) {
  if (!speicher) return false;
  try {
    speicher.setItem(AKTUELL_SCHLUESSEL, JSON.stringify(heizhausFuerVerteiler(konfig)));
    return true;
  } catch {
    return false;
  }
}

function browserSpeicher() {
  try { return window.localStorage; } catch { return null; }
}

/**
 * @param {{ holeKonfig: () => import('../logik/konfiguration.js').Konfiguration, speicher?: Storage | null, oeffne?: (adresse: string) => void }} opt
 * @returns {HTMLElement}
 */
export function erzeugeAppReiter({ holeKonfig, speicher = undefined, oeffne = null }) {
  const sp = () => (speicher === undefined ? browserSpeicher() : speicher);
  const heizhaus = element('span', {
    class: 'app-reiter-knopf aktiv', role: 'tab', 'aria-selected': 'true', 'data-test': 'reiter-heizhaus', text: 'Heizhaus',
  });
  const verteiler = element('a', {
    class: 'app-reiter-knopf', role: 'tab', 'aria-selected': 'false', href: './verteiler/', 'data-test': 'reiter-verteiler', text: 'Verteiler',
  });
  verteiler.addEventListener('click', (ereignis) => {
    if (ereignis.ctrlKey || ereignis.metaKey || ereignis.shiftKey) return;
    ereignis.preventDefault();
    // Klappt das Ablegen nicht, öffnet der Verteiler trotzdem; dort fehlt dann nur „Heizhaus holen“.
    merkeHeizhaus(holeKonfig(), sp());
    (oeffne ?? ((adresse) => window.location.assign(adresse)))(verteilerAdresse(sp()));
  });
  return element('nav', { class: 'app-reiter', role: 'tablist', 'aria-label': 'Konfigurator wählen' }, [heizhaus, verteiler]);
}
