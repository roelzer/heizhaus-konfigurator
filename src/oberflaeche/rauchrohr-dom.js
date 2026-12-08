// Liste „Rauchrohre“ in Abschnitt 4 mit den Werkzeugen des gewählten Rohrs (DESIGN §22.4, §22.8;
// Bauplan A3-T3 „Regeln“). Rohre entstehen automatisch je Kessel: kein Entfernen, nur Höhe, Kaminort
// (nur ohne Multizyklon) und „Automatisch führen“. Alle Werte kommen aus der Logik (rauchrohre, R1).
import { geraeteListe, setzeRauchrohr } from '../logik/konfiguration.js';
import {
  rauchrohre, kaminMuendung_m, firstHoehe_m, normiereRauchrohr, kaminAbstand,
} from '../logik/rauchrohr.js';
import { weltZuLokal } from '../logik/aufstellung.js';
import { element, ersetzeKinderMitFokus } from './dom.js';
import { PFEIL_SYMBOL, RICHTUNGEN, pfeilVerschiebung } from './aufstellung-plan.js';
import {
  AUSBAU_TEXT, geraeteNamen, rauchrohrMasse, rauchrohrTitel, meterText, kaminAbstandText,
} from './ausbau-texte.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/rauchrohr.js').Rauchrohr} Rauchrohr */

const DM_JE_M = 10;

/**
 * Ob die Logik diese Anpassung annimmt. Die Grenzen (Achse unten, Höchsthöhe oben) stehen nur in der Logik;
 * die Oberfläche fragt sie hier ab, statt sie zu wiederholen. Nur RangeError heißt „außerhalb der Grenze“.
 */
function gueltig(modell, rauchrohr) {
  try {
    normiereRauchrohr(modell, rauchrohr);
    return true;
  } catch (fehler) {
    if (fehler instanceof RangeError) return false;
    throw fehler;
  }
}

const gleich_m = (a, b) => Math.abs(a - b) < 1e-9;

/**
 * Die eigenen Angaben des Rohrs, abgelesen aus der Führung: Höhe bzw. Kaminort zählen nur, wenn sie von der
 * automatischen Führung abweichen. Die Oberfläche liest das Gerät nicht direkt (R9/AE-43); so bleibt beim Ändern
 * der Höhe ein eigener Kaminort erhalten (und umgekehrt), ohne einen automatischen Wert festzuschreiben.
 */
function eigeneAnpassung(konfig, kessel, fuehrung, geraet) {
  const auto = rauchrohre(setzeRauchrohr(konfig, kessel, null)).find((f) => f.kessel === kessel);
  const anpassung = {};
  if (!gleich_m(fuehrung.hoehe_m, auto.hoehe_m)) anpassung.hoehe_dm = Math.round(fuehrung.hoehe_m * DM_JE_M);
  if (!gleich_m(fuehrung.kamin.x_m, auto.kamin.x_m) || !gleich_m(fuehrung.kamin.z_m, auto.kamin.z_m)) {
    const lokal = weltZuLokal(geraet, fuehrung.kamin.x_m, fuehrung.kamin.z_m);
    anpassung.kamin = { lx_dm: Math.round(lokal.x_m * DM_JE_M), lz_dm: Math.round(lokal.z_m * DM_JE_M) };
  }
  return anpassung;
}

/**
 * @param {{
 *   beiWahl: (kessel: number) => void,
 *   beiAnpassung: (kessel: number, rauchrohr: Rauchrohr, art: 'hoehe' | 'kamin') => void,
 *   beiAutomatisch: (kessel: number) => void
 * }} rueckrufe  `kessel` ist die Nummer des Kessels in der Geräteliste
 * @returns {{ element: HTMLElement, zeige(konfig: Konfiguration, gewaehlt: number | null): void }}
 */
export function erzeugeRauchrohrListe(rueckrufe) {
  const liste = element('ul', { class: 'rauchrohr-liste', role: 'listbox', 'aria-label': AUSBAU_TEXT.rauchrohre, 'data-test': 'rauchrohr-liste' });
  const werkzeuge = element('div', { class: 'werkzeuge rauchrohr-werkzeuge' });
  const block = element('div', { class: 'rauchrohre' }, [
    element('h3', { class: 'feld-beschriftung', text: AUSBAU_TEXT.rauchrohre }),
    liste,
    werkzeuge,
  ]);

  /** Stand des letzten `zeige`, damit die Knöpfe vom aktuellen Rohr aus rechnen. */
  let stand = null;

  const knopf = (kennung, text, beiKlick, aria = null) => {
    const k = element('button', { type: 'button', class: 'knopf sekundaer', 'data-test': kennung, text, ...(aria === null ? {} : { 'aria-label': aria }) });
    k.addEventListener('click', beiKlick);
    return k;
  };

  function hoeheAendern(schritt_dm) {
    const { kessel, anpassung, hoehe_dm } = stand;
    rueckrufe.beiAnpassung(kessel, { ...anpassung, hoehe_dm: hoehe_dm + schritt_dm }, 'hoehe');
  }

  function kaminSchieben(richtung) {
    const { kessel, geraet, fuehrung, anpassung } = stand;
    const { dx_dm, dz_dm } = pfeilVerschiebung(richtung, false);
    const lokal = weltZuLokal(geraet, fuehrung.kamin.x_m + dx_dm / DM_JE_M, fuehrung.kamin.z_m + dz_dm / DM_JE_M);
    const kamin = { lx_dm: Math.round(lokal.x_m * DM_JE_M), lz_dm: Math.round(lokal.z_m * DM_JE_M) };
    rueckrufe.beiAnpassung(kessel, { ...anpassung, kamin }, 'kamin');
  }

  // Die Werkzeuge entstehen einmal und werden bei jeder Anzeige nur aktualisiert: Ein neu gebauter Knopf
  // nähme dem gedrückten den Tastaturfokus weg (er spränge an den Seitenanfang).
  const tiefer = knopf('rauchrohr-tiefer', '−', () => hoeheAendern(-1), AUSBAU_TEXT.tiefer);
  const hoeher = knopf('rauchrohr-hoeher', '+', () => hoeheAendern(1), AUSBAU_TEXT.hoeher);
  const hoeheAusgabe = element('output', { 'data-test': 'rauchrohr-hoehe' });
  const hoeheFeld = element('div', { class: 'rauchrohr-feld' }, [
    element('span', { class: 'feld-beschriftung', text: AUSBAU_TEXT.rohrhoehe }), tiefer, hoeheAusgabe, hoeher,
  ]);
  const kaminKreuz = element('div', { class: 'steuerkreuz', role: 'group', 'aria-label': AUSBAU_TEXT.kamin }, RICHTUNGEN.map((richtung) => {
    const k = knopf(`kamin-${richtung}`, PFEIL_SYMBOL[richtung], () => kaminSchieben(richtung), AUSBAU_TEXT.kaminSchieben[richtung]);
    k.classList.add('steuerkreuz-knopf', `steuerkreuz-${richtung}`);
    return k;
  }));
  const kaminAbstandAusgabe = element('output', { 'data-test': 'kamin-abstand' });
  const ueberDachAusgabe = element('output', { 'data-test': 'kamin-ueber-dach' });
  const ueberDachFeld = element('div', { class: 'rauchrohr-feld' }, [
    element('span', { class: 'feld-beschriftung', text: AUSBAU_TEXT.kaminUeberDach }), ueberDachAusgabe,
  ]);
  const automatisch = knopf('rauchrohr-automatisch', AUSBAU_TEXT.automatischFuehren, () => rueckrufe.beiAutomatisch(stand.kessel));

  /** Sperrt einen Knopf; hatte er den Fokus, geht dieser an den Gegenknopf statt verloren (DESIGN: „der Fokus geht nicht
   * an einem gesperrten Knopf verloren“). */
  function sperre(k, gesperrt, gegenknopf) {
    const hatteFokus = document.activeElement === k;
    k.disabled = gesperrt;
    if (gesperrt && hatteFokus) gegenknopf.focus();
  }

  function zeigeWerkzeuge(konfig) {
    const {
      kessel, geraet, fuehrung, hoehe_dm, anpassung,
    } = stand;
    sperre(tiefer, !gueltig(geraet.modell, { ...anpassung, hoehe_dm: hoehe_dm - 1 }), hoeher);
    sperre(hoeher, !gueltig(geraet.modell, { ...anpassung, hoehe_dm: hoehe_dm + 1 }), tiefer);
    hoeheAusgabe.textContent = meterText(fuehrung.hoehe_m);
    ueberDachAusgabe.textContent = meterText(kaminMuendung_m(konfig) - firstHoehe_m(konfig));
    // Mit Multizyklon steht der Kamin auf dem Zyklon; nur ohne ihn lässt sich der Kaminort wählen (§22.4).
    if (fuehrung.ziel === 'kamin') kaminAbstandAusgabe.textContent = kaminAbstandText(kaminAbstand(konfig, kessel));
    const teile = fuehrung.ziel === 'kamin'
      ? [hoeheFeld, kaminKreuz, kaminAbstandAusgabe, ueberDachFeld, automatisch]
      : [hoeheFeld, ueberDachFeld, automatisch];
    // Nur bei geänderter Zusammensetzung neu einhängen; auch das Wiedereinhängen derselben Knöpfe nähme den Fokus.
    if (werkzeuge.children.length !== teile.length || teile.some((teil, i) => werkzeuge.children[i] !== teil)) {
      werkzeuge.replaceChildren(...teile);
    }
  }

  return {
    element: block,
    zeige(konfig, gewaehlt) {
      const fuehrungen = rauchrohre(konfig);
      const namen = geraeteNamen(konfig);
      block.hidden = fuehrungen.length === 0;
      liste.hidden = block.hidden;
      ersetzeKinderMitFokus(liste, fuehrungen.map((f) => {
        const zeile = element('li', {
          class: 'rauchrohr-zeile', role: 'option', tabindex: '0', 'aria-selected': String(f.kessel === gewaehlt),
        }, [
          element('span', { class: 'rauchrohr-titel', text: rauchrohrTitel(namen[f.kessel]) }),
          element('span', { class: 'rauchrohr-masse', text: rauchrohrMasse(f) }),
        ]);
        zeile.addEventListener('click', () => rueckrufe.beiWahl(f.kessel));
        zeile.addEventListener('keydown', (ereignis) => {
          if (ereignis.key !== 'Enter' && ereignis.key !== ' ') return;
          ereignis.preventDefault();
          rueckrufe.beiWahl(f.kessel);
        });
        return zeile;
      }));
      const fuehrung = fuehrungen.find((f) => f.kessel === gewaehlt) ?? null;
      if (gewaehlt !== null && fuehrung === null) {
        throw new RangeError(`Gewählt ist das Rauchrohr von Gerät ${String(gewaehlt)}, das kein Kessel mit Rauchrohr ist.`);
      }
      werkzeuge.hidden = fuehrung === null;
      if (fuehrung === null) {
        stand = null;
        werkzeuge.replaceChildren();
        return;
      }
      const geraet = geraeteListe(konfig)[gewaehlt];
      stand = {
        kessel: gewaehlt,
        geraet,
        fuehrung,
        hoehe_dm: Math.round(fuehrung.hoehe_m * DM_JE_M),
        anpassung: eigeneAnpassung(konfig, gewaehlt, fuehrung, geraet),
      };
      zeigeWerkzeuge(konfig);
    },
  };
}
