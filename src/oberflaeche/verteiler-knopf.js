// Abschnitt „Verteiler planen“: übergibt das Heizhaus an den Verteiler-Konfigurator.
// Auf derselben Adresse (Cloudflare: /verteiler/) über den Browser-Speicher; überall sonst als Datei,
// die im Verteiler-Konfigurator unter „Kundenplan“ geladen wird. Es verlässt nichts den Browser.
import { heizhausFuerVerteiler, uebergabeDateiname } from '../logik/verteiler-uebergabe.js';
import { dateiHerunterladen } from '../export/download.js';
import { element } from './dom.js';
import { merkeHeizhaus } from './reiter.js';

/** Schlüssel im Browser-Speicher; der Verteiler-Konfigurator liest ihn einmal und löscht ihn dann. */
export const UEBERGABE_SCHLUESSEL = 'heizhaus-konfigurator:uebergabe';
/** Der Verteiler-Konfigurator liegt beim Ausliefern im Unterordner verteiler/ derselben Adresse. */
const VERTEILER_ADRESSE = './verteiler/';

const TEXT = Object.freeze({
  titel: 'Verteiler',
  hilfe: 'Übergibt das Heizhaus mit Wänden, Toren, Türen, Kesseln und Puffern an den Verteiler-Konfigurator. '
    + 'Ein gesetzter Verteiler gibt dort den Platz vor, sonst kommt er an die längste freie Wand.',
  planen: 'Verteiler planen',
  datei: 'Heizhaus-Datei speichern',
  dateiHilfe: 'Die Heizhaus-Datei laden Sie im Verteiler-Konfigurator unter „Kundenplan“ hoch, wenn er auf einem anderen Rechner oder unter einer anderen Adresse läuft.',
  fehler: 'Übergabe nicht möglich: Der Browser-Speicher ist gesperrt oder voll. Bitte die Heizhaus-Datei nehmen.',
});

/**
 * @param {{ holeKonfig: () => import('../logik/konfiguration.js').Konfiguration, speicher?: Storage | null, oeffne?: (adresse: string) => void }} opt
 * @returns {{ element: HTMLElement }}
 */
export function erzeugeVerteilerUebergabe({ holeKonfig, speicher = null, oeffne = null }) {
  const hinweis = element('p', { class: 'hilfetext', role: 'status' });
  const planenKnopf = element('button', { type: 'button', class: 'knopf primaer breit', 'data-test': 'verteiler-planen', text: TEXT.planen });
  const dateiKnopf = element('button', { type: 'button', class: 'knopf sekundaer breit', 'data-test': 'heizhaus-datei', text: TEXT.datei });

  planenKnopf.addEventListener('click', () => {
    const daten = JSON.stringify(heizhausFuerVerteiler(holeKonfig()));
    try {
      (speicher ?? window.localStorage).setItem(UEBERGABE_SCHLUESSEL, daten);
    } catch {
      hinweis.textContent = TEXT.fehler;
      return;
    }
    hinweis.textContent = '';
    merkeHeizhaus(holeKonfig(), speicher ?? window.localStorage); // für den Reiter „Heizhaus“ drüben
    // gleiches Fenster: Heizhaus und Verteiler sind zwei Reiter unter einem Link (Simon, 18.12.2026)
    (oeffne ?? ((adresse) => window.location.assign(adresse)))(VERTEILER_ADRESSE);
  });
  dateiKnopf.addEventListener('click', () => {
    const konfig = holeKonfig();
    const blob = new Blob([JSON.stringify(heizhausFuerVerteiler(konfig), null, 2)], { type: 'application/json' });
    dateiHerunterladen(blob, uebergabeDateiname(konfig));
  });

  // Teil von „3 Speichern“ (eigene Überschrift h3: die Abschnittsfolge 1–5 bleibt, DESIGN §22.1)
  const abschnitt = element('div', { class: 'verteiler-uebergabe', 'data-test': 'verteiler-abschnitt' }, [
    element('h3', { class: 'feld-beschriftung', text: TEXT.titel }),
    element('p', { class: 'hilfetext', text: TEXT.hilfe }),
    planenKnopf,
    dateiKnopf,
    element('p', { class: 'hilfetext', text: TEXT.dateiHilfe }),
    hinweis,
  ]);
  return { element: abschnitt };
}
