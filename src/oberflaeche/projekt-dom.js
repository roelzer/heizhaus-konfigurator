// Bereich „Projekt“ in „3 Speichern“ (Stufe 1 Profiprogramm, Simon 21.12.2026): Projektkopf (Kunde, Ort,
// Projekt-Nr., Bearbeiter, Planstand, Datum) und die Projektdatei mit Heizhaus und Verteiler zum Speichern und Öffnen.
// Alles bleibt im Browser: Speichern ist ein Download, Öffnen liest eine Datei, die der Planer auswählt.
import {
  KOPF_FELDER, normiereKopf, erzeugeProjektDatei, liesProjektDatei, projektDateiname, ProjektDateiFehler,
  PROJEKT_DATEI_MAX_BYTES,
} from '../logik/projekt.js';
import { dateiHerunterladen } from '../export/download.js';
import { element } from './dom.js';
import { letztesVerteilerProjekt, legeVerteilerAb } from './projekt-speicher.js';

const TEXT = Object.freeze({
  titel: 'Projektangaben',
  hilfe: 'Erscheinen im Schriftfeld von PNG und PDF und werden mit der Projektdatei gespeichert.',
  felder: { kunde: 'Kunde', ort: 'Ort', projektNr: 'Projekt-Nr.', bearbeiter: 'Bearbeiter', planstand: 'Planstand', datum: 'Datum' },
  platzhalter: { kunde: 'Bauherr oder Betreiber', ort: 'Baustelle', projektNr: 'z. B. 26-104', bearbeiter: 'Kürzel oder Name', planstand: 'z. B. A' },
  speichern: 'Projekt speichern',
  oeffnen: 'Projekt öffnen …',
  dateiHilfe: 'Die Projektdatei enthält Heizhaus, Projektangaben und den zuletzt geöffneten Verteiler.',
  gespeichert: (name, mitVerteiler) => `Gespeichert als „${name}“${mitVerteiler ? ' (mit Verteiler)' : ''}.`,
  geoeffnet: 'Projekt geöffnet.',
  heizhausKaputt: 'Projekt geöffnet, aber das Heizhaus in der Datei war beschädigt: Es wurde die Startkonfiguration geladen.',
  verteilerDa: ' Der Verteiler liegt im Reiter „Verteiler“ bereit.',
  verteilerKopie: ' Im Reiter „Verteiler“ gab es dieses Projekt schon mit anderem Stand; die Datei liegt dort als Kopie „(aus Datei)“.',
  verteilerFehler: ' Der Verteiler konnte nicht abgelegt werden (Browser-Speicher gesperrt, voll oder beschädigt).',
  zuGross: 'Die Datei ist zu groß für eine Projektdatei.',
  lesefehler: 'Die Datei konnte nicht gelesen werden.',
});

function browserSpeicher() {
  try { return window.localStorage; } catch { return null; }
}

/**
 * @param {{
 *   idPraefix: string,
 *   holeKonfig: () => import('../logik/konfiguration.js').Konfiguration,
 *   holeProjektname: () => string,
 *   beiOeffnen: (projekt: import('../logik/projekt.js').GeoeffnetesProjekt) => void,
 *   speicher?: Storage | null,
 *   jetzt?: () => Date,
 * }} opt
 * @returns {{ element: HTMLElement, holeKopf: () => import('../logik/projekt.js').ProjektKopf }}
 */
export function erzeugeProjektBereich({ idPraefix, holeKonfig, holeProjektname, beiOeffnen, speicher = undefined, jetzt = () => new Date() }) {
  const sp = () => (speicher === undefined ? browserSpeicher() : speicher);
  /** @type {Record<string, HTMLInputElement>} */
  const eingaben = {};
  const felder = [...KOPF_FELDER, { schluessel: 'datum', max: 10 }].map(({ schluessel, max }) => {
    const id = `${idPraefix}-kopf-${schluessel}`;
    const eingabe = /** @type {HTMLInputElement} */ (element('input', {
      id,
      type: schluessel === 'datum' ? 'date' : 'text',
      class: 'projekt-eingabe',
      'data-test': `kopf-${schluessel}`,
      maxlength: schluessel === 'datum' ? false : max,
      spellcheck: 'false',
      autocomplete: 'off',
      'data-gramm': 'false',
      placeholder: TEXT.platzhalter[schluessel] ?? false,
    }));
    eingaben[schluessel] = eingabe;
    return element('label', { class: 'kopf-feld', for: id }, [element('span', { class: 'feld-beschriftung', text: TEXT.felder[schluessel] }), eingabe]);
  });

  const hinweis = element('p', { class: 'hilfetext', role: 'status', 'data-test': 'projekt-hinweis' });
  const speichernKnopf = element('button', { type: 'button', class: 'knopf sekundaer breit', 'data-test': 'projekt-speichern', text: TEXT.speichern });
  const oeffnenKnopf = element('button', { type: 'button', class: 'knopf sekundaer breit', 'data-test': 'projekt-oeffnen', text: TEXT.oeffnen });
  const dateiwahl = /** @type {HTMLInputElement} */ (element('input', {
    type: 'file', accept: '.json,application/json', hidden: true, 'data-test': 'projekt-datei', tabindex: '-1', 'aria-hidden': 'true',
  }));

  const holeKopf = () => {
    const roh = {};
    for (const [schluessel, eingabe] of Object.entries(eingaben)) roh[schluessel] = eingabe.value;
    return normiereKopf(roh);
  };
  const setzeKopf = (kopf) => {
    for (const [schluessel, eingabe] of Object.entries(eingaben)) eingabe.value = kopf[schluessel] ?? '';
  };

  speichernKnopf.addEventListener('click', () => {
    const datum = jetzt();
    const verteiler = letztesVerteilerProjekt(sp());
    let inhalt;
    try {
      inhalt = erzeugeProjektDatei({ projektname: holeProjektname(), kopf: holeKopf(), konfig: holeKonfig(), verteiler, jetzt: datum });
    } catch {
      // Ein beschädigter Verteiler im Browser verhindert nicht das Speichern des Heizhauses.
      inhalt = erzeugeProjektDatei({ projektname: holeProjektname(), kopf: holeKopf(), konfig: holeKonfig(), jetzt: datum });
    }
    const name = projektDateiname(holeKopf(), holeKonfig(), datum);
    dateiHerunterladen(new Blob([JSON.stringify(inhalt, null, 2)], { type: 'application/json' }), name);
    hinweis.textContent = TEXT.gespeichert(name, inhalt.verteiler !== null);
  });

  oeffnenKnopf.addEventListener('click', () => dateiwahl.click());
  dateiwahl.addEventListener('change', async () => {
    const datei = dateiwahl.files?.[0];
    dateiwahl.value = '';
    if (!datei) return;
    if (datei.size > PROJEKT_DATEI_MAX_BYTES) { hinweis.textContent = TEXT.zuGross; return; }
    let projekt;
    try {
      projekt = liesProjektDatei(await datei.text());
    } catch (fehler) {
      hinweis.textContent = fehler instanceof ProjektDateiFehler ? fehler.message : TEXT.lesefehler;
      return;
    }
    setzeKopf(projekt.kopf);
    let text = projekt.adresse.status === 'ungueltig' ? TEXT.heizhausKaputt : TEXT.geoeffnet;
    if (projekt.verteiler !== null) {
      const ablage = legeVerteilerAb(projekt.verteiler, sp(), jetzt());
      if (!ablage.ok) text += TEXT.verteilerFehler;
      else text += ablage.kopie ? TEXT.verteilerKopie : TEXT.verteilerDa;
    }
    beiOeffnen(projekt);
    hinweis.textContent = text;
  });

  const bereich = element('div', { class: 'projekt-bereich', 'data-test': 'projekt-bereich' }, [
    element('h3', { class: 'feld-beschriftung', text: TEXT.titel }),
    element('p', { class: 'hilfetext', text: TEXT.hilfe }),
    element('div', { class: 'kopf-felder' }, felder),
    speichernKnopf,
    oeffnenKnopf,
    dateiwahl,
    element('p', { class: 'hilfetext', text: TEXT.dateiHilfe }),
    hinweis,
  ]);
  return { element: bereich, holeKopf };
}
