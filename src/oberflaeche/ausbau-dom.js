// Abschnitt „5 Innenausbau“ (DESIGN §22.1–22.3, §22.7, §22.8): Innenwände (Modus „Wand ziehen“, Feldweg, Liste,
// Werkzeuge) und Öffnungen (Auswahl, Platziermodus mit Feld „Wand“, Liste, Werkzeuge). Nur Anzeige und Eingabe;
// Zustand und Logik-Aufrufe liegen in ausbau-steuerung.js. Text kommt nur über textContent ins DOM.
import { innenflaeche, geraeteListe, lichteHoehe_m } from '../logik/aufstellung.js';
import { innenwaendeListe, oeffnungenListe } from '../logik/ausbau-daten.js';
import { oeffnungsAngebot } from '../logik/innenausbau.js';
import { formatiereZahl } from '../logik/format.js';
import { element, symbol, ersetzeKinderMitFokus } from './dom.js';
import { TEXT } from './oberflaechen-texte.js';
import { PFEIL_SYMBOL, RICHTUNGEN } from './aufstellung-plan.js';
import { liesMeter, wandAusMassen, wandWahl } from './ausbau-plan.js';
import {
  AUSBAU_TEXT, innenwandTitel, innenwandMasse, oeffnungMasse, wandName, feldMindestens,
} from './ausbau-texte.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ art: 'innenwand' | 'oeffnung', index: number }} AusbauAuswahl */
/** @typedef {{ modus: 'wand' | 'oeffnung' | null, gewaehlt: AusbauAuswahl | null, zugStart: { x_dm: number, z_dm: number } | null }} AusbauStand */

const DM_JE_M = 10;
const { innenwandMin_m } = tokens.innenausbau3d;
/**
 * Daten eines Öffnungsmodells aus dem Angebot der Logik.
 * @param {string} modell
 * @returns {{ modell: string, typ: string, bezeichnung: string, breite_m: number, hoehe_m: number }}
 * @throws {Error} bei unbekanntem Modell (Bruch der Schnittstelle, nie still übergangen)
 */
export function oeffnungDaten(modell) {
  const daten = oeffnungsAngebot().find((o) => o.modell === modell);
  if (daten === undefined) throw new Error(`Unbekannte Öffnung: ${String(modell)}`);
  return daten;
}

const GRUPPE = Object.freeze({
  rolltor: 'tore', sektionaltor: 'tore', tuer: 'tueren', zuluft: 'lueftung', abluft: 'lueftung',
});
const SCHIEBEN_ARIA = Object.freeze({
  links: 'Innenwand nach links', hinten: 'Innenwand nach hinten', rechts: 'Innenwand nach rechts', vorne: 'Innenwand nach vorne',
});

/** Ein Feld mit Beschriftung und Fehlerzeile darunter (§22.2: Fehler unter dem Feld, aria-describedby). */
function massFeld(id, kennung, beschriftung, wert, hilfe = null) {
  const fehler = element('p', { id: `${id}-fehler`, class: 'fehler', 'aria-live': 'polite' });
  const hilfeEl = hilfe === null ? null : element('p', { id: `${id}-hilfe`, class: 'hilfetext', text: hilfe });
  const feld = element('input', {
    id, type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'mass-eingabe', 'data-test': kennung, value: wert,
    'aria-describedby': hilfeEl === null ? fehler.id : `${hilfeEl.id} ${fehler.id}`,
  });
  // Rundung auf 0,10 m beim Verlassen (§22.2); Unlesbares bleibt stehen, damit der Fehler sichtbar wird.
  feld.addEventListener('blur', () => {
    const wert_m = liesMeter(feld.value);
    if (wert_m !== null) feld.value = formatiereZahl(Math.round(wert_m * DM_JE_M) / DM_JE_M, 2);
  });
  const block = element('div', { class: 'mass-feld' }, [
    element('label', { class: 'feld-beschriftung', for: id, text: `${beschriftung} (m)` }), feld, ...(hilfeEl === null ? [] : [hilfeEl]), fehler,
  ]);
  return {
    block,
    feld,
    zeigeFehler(text) {
      fehler.textContent = text ?? '';
      if (text === null) feld.removeAttribute('aria-invalid');
      else feld.setAttribute('aria-invalid', 'true');
    },
  };
}

function knopf(kennung, text, klasse, beiKlick, aria = null) {
  const k = element('button', { type: 'button', class: klasse, 'data-test': kennung, text, ...(aria === null ? {} : { 'aria-label': aria }) });
  k.addEventListener('click', beiKlick);
  return k;
}

/**
 * Liste mit ×-Spalte wie §21 (Optionen ohne Knöpfe, × in eigener Gruppe). Wird die Liste leer, während der
 * Fokus in ihr stand, geht er an `fokusBeiLeer` (§21.4 „Liste leer → Auswahlfeld“) statt an den Seitenanfang.
 */
function erzeugeListe(kennung, titel, beiWahl, beiEntfernen, fokusBeiLeer) {
  const liste = element('div', { class: 'geraete-liste', role: 'listbox', 'aria-label': titel, 'data-test': `${kennung}-liste` });
  const kreuze = element('div', { class: 'geraete-kreuze', role: 'group', 'aria-label': `${titel} – ${TEXT.entfernen}` });
  const tabelle = element('div', { class: 'geraete-tabelle' }, [liste, kreuze]);
  return {
    tabelle,
    /** Fokus auf Zeile `index` oder, wenn es sie nicht mehr gibt, auf die letzte; bei leerer Liste auf `fokusBeiLeer`. */
    fokusiereZeile(index) {
      const zeilen = liste.children;
      if (zeilen.length === 0) fokusBeiLeer();
      else zeilen[Math.min(index, zeilen.length - 1)].focus();
    },
    zeige(eintraege, gewaehlt) {
      const hatteFokus = tabelle.contains(document.activeElement);
      tabelle.hidden = eintraege.length === 0;
      tabelle.style.gridTemplateRows = eintraege.length > 0 ? `repeat(${eintraege.length}, auto)` : '';
      ersetzeKinderMitFokus(liste, eintraege.map((e, i) => {
        const zeile = element('div', {
          class: 'geraete-zeile', role: 'option', tabindex: i === (gewaehlt ?? 0) ? '0' : '-1', 'aria-selected': String(gewaehlt === i), 'data-test': `${kennung}-zeile-${i}`,
        }, [element('span', { class: 'zeile-titel', text: e.titel }), element('span', { class: 'zeile-masse', text: e.masse })]);
        zeile.addEventListener('click', () => beiWahl(i));
        zeile.addEventListener('keydown', (ereignis) => {
          if (ereignis.key !== 'Enter' && ereignis.key !== ' ') return;
          ereignis.preventDefault();
          beiWahl(i);
        });
        return zeile;
      }));
      ersetzeKinderMitFokus(kreuze, eintraege.map((e, i) => {
        const k = element('button', {
          type: 'button', class: 'zeile-entfernen', 'data-test': `${kennung}-entfernen-${i}`, 'aria-label': `${e.titel} ${TEXT.entfernen.toLowerCase()}`, 'data-gewaehlt': gewaehlt === i ? 'ja' : 'nein',
        }, [symbol('kreuz')]);
        k.addEventListener('click', () => beiEntfernen(i));
        return k;
      }));
      if (hatteFokus && eintraege.length === 0) fokusBeiLeer();
    },
  };
}

/**
 * @param {string} idPraefix  für eindeutige Feld-Ids
 * @param {{
 *   beiWandZiehen(): void, beiWandEinfuegen(wand: import('../logik/ausbau-daten.js').Innenwand): void,
 *   beiWahl(auswahl: AusbauAuswahl): void, beiInnenwandSchieben(richtung: string, gross: boolean): void,
 *   beiInnenwandLaenge(laenge_dm: number): void, beiInnenwandEntfernen(index: number): void,
 *   beiInnenwandEinpassen(drehen: boolean): void,
 *   beiAnWandSetzen(modell: string): void, beiHierSetzen(modell: string, wandId: string): void,
 *   beiOeffnungSchieben(rechts: boolean, gross: boolean): void, beiOeffnungAbstand(abstand_m: number): void,
 *   beiOeffnungEntfernen(index: number): void, beiZuSpeichern(): void
 * }} rueckrufe
 * @returns {{ element: HTMLElement, zeige(konfig: Konfiguration, stand: AusbauStand): void, fokusiereWandZiehen(): void }}
 */
export function erzeugeAusbauAbschnitt(idPraefix, rueckrufe) {
  let konfig = null;

  // ---------- Innenwände ----------
  const wandZiehen = knopf('werkzeug-wand-ziehen', AUSBAU_TEXT.wandZiehen, 'knopf sekundaer breit modus-knopf', () => rueckrufe.beiWandZiehen());
  const hilfe = element('p', { class: 'hilfetext', 'data-test': 'ausbau-hilfe', 'aria-live': 'polite' });
  const startX = massFeld(`${idPraefix}-iw-x`, 'innenwand-start-x', AUSBAU_TEXT.startX, '0,00', AUSBAU_TEXT.vonInnenecke);
  const startZ = massFeld(`${idPraefix}-iw-z`, 'innenwand-start-z', AUSBAU_TEXT.startZ, '0,00');
  const laenge = massFeld(`${idPraefix}-iw-l`, 'innenwand-laenge', AUSBAU_TEXT.laenge, '3,00');
  const radio = (wert, text) => element('label', { class: 'schalter' }, [
    element('input', { type: 'radio', name: `${idPraefix}-iw-richtung`, value: wert, ...(wert === 'rechts' ? { checked: true } : {}) }),
    element('span', { text }),
  ]);
  const richtung = element('div', { role: 'radiogroup', class: 'richtung', 'aria-label': AUSBAU_TEXT.richtung, 'data-test': 'innenwand-richtung' }, [
    element('span', { class: 'feld-beschriftung', text: AUSBAU_TEXT.richtung }), radio('rechts', AUSBAU_TEXT.nachRechts), radio('hinten', AUSBAU_TEXT.nachHinten),
  ]);
  const felder = { 'start-x': startX, 'start-z': startZ, laenge };
  const einfuegen = knopf('innenwand-einfuegen', AUSBAU_TEXT.wandEinfuegen, 'knopf sekundaer', () => {
    const ergebnis = wandAusMassen(konfig, {
      startX: startX.feld.value, startZ: startZ.feld.value, laenge: laenge.feld.value, richtung: richtung.querySelector('input:checked').value,
    });
    for (const [name, f] of Object.entries(felder)) f.zeigeFehler(!ergebnis.ok && ergebnis.feld === name ? ergebnis.text : null);
    if (ergebnis.ok) rueckrufe.beiWandEinfuegen(ergebnis.wand);
    else felder[ergebnis.feld].feld.focus();
  });
  const form = element('details', { class: 'innenwand-form', 'data-test': 'innenwand-form' }, [
    element('summary', { text: AUSBAU_TEXT.wandUeberMasse }),
    element('div', { class: 'mass-felder' }, [startX.block, startZ.block, laenge.block]),
    richtung,
    einfuegen,
  ]);
  const wandLeer = element('p', { class: 'hilfetext', text: AUSBAU_TEXT.leerInnenwaende });
  const wandListe = erzeugeListe('innenwand', AUSBAU_TEXT.titelInnenwaende, (i) => rueckrufe.beiWahl({ art: 'innenwand', index: i }), (i) => rueckrufe.beiInnenwandEntfernen(i), () => wandZiehen.focus());
  const wandLaenge = massFeld(`${idPraefix}-iw-wl`, 'innenwand-werkzeug-laenge', AUSBAU_TEXT.laenge, '');
  wandLaenge.feld.addEventListener('change', () => {
    const wert_m = liesMeter(wandLaenge.feld.value);
    if (wert_m === null) return wandLaenge.zeigeFehler(AUSBAU_TEXT.feldZahl);
    const laenge_dm = Math.round(wert_m * DM_JE_M);
    if (laenge_dm < Math.round(innenwandMin_m * DM_JE_M)) return wandLaenge.zeigeFehler(feldMindestens(innenwandMin_m));
    wandLaenge.zeigeFehler(null);
    return rueckrufe.beiInnenwandLaenge(laenge_dm);
  });
  const kreuz = element('div', { class: 'steuerkreuz', role: 'group', 'aria-label': AUSBAU_TEXT.titelInnenwaende }, RICHTUNGEN.map((r) => {
    const k = knopf(`innenwand-${r}`, PFEIL_SYMBOL[r], `knopf sekundaer steuerkreuz-knopf steuerkreuz-${r}`, () => {}, SCHIEBEN_ARIA[r]);
    k.addEventListener('click', (ereignis) => rueckrufe.beiInnenwandSchieben(r, ereignis.shiftKey));
    return k;
  }));
  const wandWerkzeuge = element('div', { class: 'werkzeuge' }, [
    element('div', { class: 'steuerkreuz-zeile' }, [kreuz]),
    wandLaenge.block,
    element('div', { class: 'werkzeug-knoepfe' }, [
      knopf('innenwand-bis-wand', AUSBAU_TEXT.bisZurWand, 'knopf sekundaer', () => rueckrufe.beiInnenwandEinpassen(false)),
      knopf('innenwand-drehen', AUSBAU_TEXT.drehen90, 'knopf sekundaer', () => rueckrufe.beiInnenwandEinpassen(true)),
    ]),
    knopf('innenwand-entfernen', TEXT.entfernen, 'knopf sekundaer gefahr', () => rueckrufe.beiInnenwandEntfernen(stand.gewaehlt.index)),
  ]);

  // ---------- Öffnungen ----------
  const auswahl = element('select', { class: 'auswahl', id: `${idPraefix}-oe`, 'data-test': 'oeffnung-auswahl' });
  const gruppen = new Map(Object.entries(AUSBAU_TEXT.gruppen).map(([schluessel, label]) => [schluessel, element('optgroup', { label })]));
  for (const o of oeffnungsAngebot()) {
    gruppen.get(GRUPPE[o.typ]).append(element('option', { value: o.modell, text: o.bezeichnung }));
  }
  auswahl.append(...gruppen.values());
  const setzen = knopf('oeffnung-setzen', AUSBAU_TEXT.anWandSetzen, 'knopf primaer', () => rueckrufe.beiAnWandSetzen(auswahl.value));
  const wandFeld = element('select', { class: 'auswahl', id: `${idPraefix}-oe-wand`, 'data-test': 'oeffnung-wand' });
  const platzieren = element('div', { class: 'platzieren' }, [
    element('label', { class: 'feld-beschriftung', for: wandFeld.id, text: AUSBAU_TEXT.wand }),
    wandFeld,
    knopf('oeffnung-hier-setzen', AUSBAU_TEXT.hierSetzen, 'knopf sekundaer', () => rueckrufe.beiHierSetzen(auswahl.value, wandFeld.value)),
  ]);
  const oeLeer = element('p', { class: 'hilfetext', text: AUSBAU_TEXT.leerOeffnungen });
  const oeListe = erzeugeListe('oeffnung', AUSBAU_TEXT.titelOeffnungen, (i) => rueckrufe.beiWahl({ art: 'oeffnung', index: i }), (i) => rueckrufe.beiOeffnungEntfernen(i), () => auswahl.focus());
  const abstand = massFeld(`${idPraefix}-oe-ab`, 'oeffnung-abstand', AUSBAU_TEXT.abstandVomModulrand, '');
  abstand.feld.addEventListener('change', () => {
    const wert_m = liesMeter(abstand.feld.value);
    if (wert_m === null) {
      abstand.zeigeFehler(AUSBAU_TEXT.feldZahl);
      return;
    }
    if (wert_m < 0) {
      abstand.zeigeFehler(feldMindestens(0));
      return;
    }
    abstand.zeigeFehler(null);
    rueckrufe.beiOeffnungAbstand(wert_m);
    // Die App zeichnet synchron neu, überspringt das Feld aber, solange es den Fokus hat. Darum hier den wirklich
    // gesetzten Wert zeigen: aufs 10-cm-Raster gerundet bzw. nach einer Abweisung den alten.
    if (stand.gewaehlt?.art === 'oeffnung') abstand.feld.value = formatiereZahl(gezeigt.abstaende[stand.gewaehlt.index], 2);
  });
  const pfeil = (kennung, text, rechts, aria) => {
    const k = knopf(kennung, text, 'knopf sekundaer', () => {}, aria);
    k.addEventListener('click', (ereignis) => rueckrufe.beiOeffnungSchieben(rechts, ereignis.shiftKey));
    return k;
  };
  const oeWerkzeuge = element('div', { class: 'werkzeuge' }, [
    element('div', { class: 'rauchrohr-feld', role: 'group', 'aria-label': AUSBAU_TEXT.entlangDerWand }, [
      element('span', { class: 'feld-beschriftung', text: AUSBAU_TEXT.entlangDerWand }),
      pfeil('oeffnung-links', PFEIL_SYMBOL.links, false, AUSBAU_TEXT.nachLinksSchieben),
      pfeil('oeffnung-rechts', PFEIL_SYMBOL.rechts, true, AUSBAU_TEXT.nachRechtsSchieben),
    ]),
    abstand.block,
    knopf('oeffnung-entfernen', TEXT.entfernen, 'knopf sekundaer gefahr', () => rueckrufe.beiOeffnungEntfernen(stand.gewaehlt.index)),
  ]);

  const zuSpeichern = knopf('zu-speichern', TEXT.zuSpeichern, 'knopf still', () => rueckrufe.beiZuSpeichern(), TEXT.zuSpeichernAria);
  const abschnitt = element('section', { class: 'abschnitt', 'data-test': 'abschnitt-innenausbau' }, [
    element('h2', { class: 'abschnitt-titel', text: AUSBAU_TEXT.abschnittInnenausbau }),
    element('h3', { class: 'feld-beschriftung', text: AUSBAU_TEXT.titelInnenwaende }),
    wandZiehen, hilfe, form, wandLeer, wandListe.tabelle, wandWerkzeuge,
    element('h3', { class: 'feld-beschriftung', text: AUSBAU_TEXT.titelOeffnungen }),
    element('label', { class: 'feld-beschriftung', for: auswahl.id, text: AUSBAU_TEXT.oeffnungWaehlen }),
    auswahl, setzen, platzieren, oeLeer, oeListe.tabelle, oeWerkzeuge,
  ]);

  /** @type {AusbauStand} */
  let stand = { modus: null, gewaehlt: null, zugStart: null };
  /** Zuletzt gezeigte Wandlisten (Innenwände, Abstände der Öffnungen vom Modulrand) für das Feld „Abstand“. */
  let gezeigt = null;

  /** Tore höher als die lichte Höhe sind bei 1 Lage gesperrt (F16); ein gesperrter Eintrag bleibt nicht gewählt. */
  function zeigeAuswahl() {
    const lichte_m = lichteHoehe_m(konfig);
    for (const option of auswahl.options) {
      const e = oeffnungDaten(option.value);
      const gesperrt = GRUPPE[e.typ] === 'tore' && e.hoehe_m > lichte_m;
      option.disabled = gesperrt;
      option.textContent = gesperrt ? `${e.bezeichnung} ${AUSBAU_TEXT.zweiLagenNoetig}` : e.bezeichnung;
    }
    if (auswahl.selectedOptions[0]?.disabled !== false) auswahl.value = [...auswahl.options].find((o) => !o.disabled).value;
  }

  function zeigeWerkzeuge(wandlisten) {
    gezeigt = wandlisten;
    const { gewaehlt } = stand;
    wandWerkzeuge.hidden = gewaehlt?.art !== 'innenwand';
    oeWerkzeuge.hidden = gewaehlt?.art !== 'oeffnung';
    if (gewaehlt?.art === 'innenwand' && document.activeElement !== wandLaenge.feld) {
      const w = wandlisten.innen[gewaehlt.index];
      wandLaenge.feld.value = formatiereZahl((w.x2_dm - w.x1_dm + w.z2_dm - w.z1_dm) / DM_JE_M, 2);
      wandLaenge.zeigeFehler(null);
    }
    if (gewaehlt?.art === 'oeffnung' && document.activeElement !== abstand.feld) {
      abstand.feld.value = formatiereZahl(wandlisten.abstaende[gewaehlt.index], 2);
      abstand.zeigeFehler(null);
    }
  }

  return {
    element: abschnitt,
    zeige(neueKonfig, neuerStand) {
      // Werden die Werkzeuge mit dem Fokus darin ausgeblendet („Entfernen“), geht er an die Liste (Zeile i bzw.
      // i − 1, leer → Auswahlfeld); ein Fokus in ausgeblendeten Knöpfen spränge im Browser an den Seitenanfang.
      const fokusWerkzeuge = [[wandWerkzeuge, wandListe], [oeWerkzeuge, oeListe]].find(([w]) => w.contains(document.activeElement));
      const vorherIndex = stand.gewaehlt?.index;
      konfig = neueKonfig;
      stand = neuerStand;
      wandZiehen.setAttribute('aria-pressed', String(stand.modus === 'wand'));
      wandZiehen.classList.toggle('aktiv', stand.modus === 'wand');
      const hilfeText = {
        wand: stand.zugStart === null ? AUSBAU_TEXT.hilfeStart : AUSBAU_TEXT.hilfeEnde, oeffnung: AUSBAU_TEXT.hilfeWand,
      }[stand.modus] ?? '';
      hilfe.textContent = hilfeText;
      hilfe.hidden = hilfeText === '';
      const innen = innenwaendeListe(konfig);
      const oeffnungen = oeffnungenListe(konfig);
      const flaeche = innenflaeche(konfig);
      wandLeer.hidden = innen.length > 0;
      wandListe.zeige(innen.map((w, i) => ({ titel: innenwandTitel(i), masse: innenwandMasse(w, flaeche) })), stand.gewaehlt?.art === 'innenwand' ? stand.gewaehlt.index : null);
      const abstaende = oeffnungen.map((o) => o.pos_dm / DM_JE_M - oeffnungDaten(o.modell).breite_m / 2);
      oeLeer.hidden = oeffnungen.length > 0;
      oeListe.zeige(oeffnungen.map((o, i) => ({
        titel: oeffnungDaten(o.modell).bezeichnung, masse: oeffnungMasse(wandName(o.wand), abstaende[i]),
      })), stand.gewaehlt?.art === 'oeffnung' ? stand.gewaehlt.index : null);
      zeigeAuswahl();
      const wahl = wandWahl(konfig);
      setzen.disabled = wahl.length === 0;
      platzieren.hidden = stand.modus !== 'oeffnung';
      const vorher = wandFeld.value;
      wandFeld.replaceChildren(...wahl.map((w) => element('option', { value: w.id, text: w.text })));
      if (wahl.some((w) => w.id === vorher)) wandFeld.value = vorher;
      zeigeWerkzeuge({ innen, abstaende });
      if (fokusWerkzeuge !== undefined && fokusWerkzeuge[0].hidden) fokusWerkzeuge[1].fokusiereZeile(vorherIndex);
      if (geraeteListe(konfig).length + innen.length + oeffnungen.length > 0) abschnitt.append(zuSpeichern);
      else zuSpeichern.remove();
    },
    fokusiereWandZiehen() {
      wandZiehen.focus();
    },
  };
}
