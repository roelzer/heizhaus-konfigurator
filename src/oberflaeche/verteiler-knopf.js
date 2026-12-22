// Abschnitt „Verteiler planen“: übergibt das Heizhaus an den Verteiler-Konfigurator.
// Auf derselben Adresse (Cloudflare: /verteiler/) über den Browser-Speicher; überall sonst als Datei,
// die im Verteiler-Konfigurator unter „Kundenplan“ geladen wird. Es verlässt nichts den Browser.
import { heizhausFuerVerteiler, uebergabeDateiname } from '../logik/verteiler-uebergabe.js';
import { liesVerteilerMasse } from '../logik/verteiler-planung.js';
import { formatiereZahl, SCHMAL } from '../logik/format.js';
import { dateiHerunterladen } from '../export/download.js';
import { element } from './dom.js';
import { merkeHeizhaus } from './reiter.js';

/** Schlüssel im Browser-Speicher; der Verteiler-Konfigurator liest ihn einmal und löscht ihn dann. */
export const UEBERGABE_SCHLUESSEL = 'heizhaus-konfigurator:uebergabe';
/** Maße des zuletzt geplanten Verteilers (schreibt der Verteiler-Konfigurator, verteiler/src/kern/kopplung.ts). */
export const VERTEILER_MASSE_SCHLUESSEL = 'verteiler-konfigurator:verteiler-masse';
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
  einsetzen: 'Geplanten Verteiler einsetzen',
  angebot: 'Im Reiter „Verteiler“ ist ein Verteiler geplant. Ins Heizhaus setzen?',
  angebotKnopf: 'Einsetzen',
  keinGeplanter: 'Im Reiter „Verteiler“ ist noch kein Verteiler geplant. Ist einer geplant, setzt du ihn hier mit seinen echten Maßen ins Heizhaus.',
  geplant: (name, masse) => `Aus dem Reiter „Verteiler“: ${name === '' ? 'Verteiler' : name}, L × T × H ${masse}. Steht schon ein Verteiler im Haus, bekommt er diese Maße.`,
});

/**
 * Geplanter Verteiler aus dem Browser-Speicher, oder null (keiner, kaputt, Speicher gesperrt).
 * @param {Pick<Storage, 'getItem'> | null} speicher
 * @returns {{ name: string, masse: { laenge_cm: number, breite_cm: number, hoehe_cm: number } } | null}
 */
export function liesGeplantenVerteiler(speicher) {
  try {
    return speicher ? liesVerteilerMasse(speicher.getItem(VERTEILER_MASSE_SCHLUESSEL)) : null;
  } catch {
    return null;
  }
}

/**
 * Beim Start: Gibt es im Reiter „Verteiler“ einen geplanten Verteiler, der noch nicht im Haus steht, einmal anbieten.
 * @param {ReadonlyArray<{ masse?: object }>} geraete
 * @param {{ zeige: (meldung: object, aktion?: object) => void }} meldungen
 * @param {(geplant: object) => void} beiEinsetzen
 * @param {Pick<Storage, 'getItem'> | null} [speicher]
 * @returns {boolean}  angeboten
 */
export function bieteGeplantenVerteilerAn(geraete, meldungen, beiEinsetzen, speicher = undefined) {
  let sp = speicher;
  if (sp === undefined) {
    try { sp = window.localStorage; } catch { sp = null; }
  }
  const geplant = liesGeplantenVerteiler(sp);
  if (geplant === null) return false;
  const m = geplant.masse;
  if (geraete.some((g) => g.masse?.laenge_cm === m.laenge_cm && g.masse.breite_cm === m.breite_cm && g.masse.hoehe_cm === m.hoehe_cm)) return false;
  meldungen.zeige({ nr: 'M17', art: 'erfolg', text: TEXT.angebot }, { text: TEXT.angebotKnopf, beiKlick: () => beiEinsetzen(geplant) });
  return true;
}

/** „3,20 × 0,85 × 1,90 m“ */
export function verteilerMasseText(masse) {
  const m = (cm) => formatiereZahl(cm / 100, 2);
  return `${m(masse.laenge_cm)} × ${m(masse.breite_cm)} × ${m(masse.hoehe_cm)}${SCHMAL}m`;
}

/**
 * @param {{ holeKonfig: () => import('../logik/konfiguration.js').Konfiguration, speicher?: Storage | null, oeffne?: (adresse: string) => void,
 *   beiEinsetzen?: (geplant: { name: string, masse: object }) => void }} opt
 * @returns {{ element: HTMLElement, aktualisiere: () => void }}
 */
export function erzeugeVerteilerUebergabe({ holeKonfig, speicher = null, oeffne = null, beiEinsetzen = null }) {
  const sp = () => {
    if (speicher !== null) return speicher;
    try { return window.localStorage; } catch { return null; }
  };
  const geplantText = element('p', { class: 'hilfetext verteiler-geplant', 'data-test': 'verteiler-geplant' });
  const einsetzenKnopf = element('button', { type: 'button', class: 'knopf sekundaer breit verteiler-einsetzen', 'data-test': 'verteiler-einsetzen', text: TEXT.einsetzen });
  function aktualisiere() {
    const geplant = liesGeplantenVerteiler(sp());
    einsetzenKnopf.disabled = geplant === null || beiEinsetzen === null;
    geplantText.textContent = geplant === null ? TEXT.keinGeplanter : TEXT.geplant(geplant.name, verteilerMasseText(geplant.masse));
  }
  einsetzenKnopf.addEventListener('click', () => {
    const geplant = liesGeplantenVerteiler(sp());
    if (geplant !== null && beiEinsetzen !== null) beiEinsetzen(geplant);
    aktualisiere();
  });
  // Zurück aus dem Reiter „Verteiler“ (anderes Fenster oder dieselbe Seite neu im Blick): Stand neu lesen.
  window.addEventListener('focus', aktualisiere);
  window.addEventListener('storage', (ereignis) => { if (ereignis.key === VERTEILER_MASSE_SCHLUESSEL) aktualisiere(); });
  aktualisiere();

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
    einsetzenKnopf,
    geplantText,
    dateiKnopf,
    element('p', { class: 'hilfetext', text: TEXT.dateiHilfe }),
    hinweis,
  ]);
  return { element: abschnitt, aktualisiere };
}
