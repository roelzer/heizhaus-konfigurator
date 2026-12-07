// Abschnitt „4 Heiztechnik“ (A14, A17–A20; docs/DESIGN.md §12.2, §12.3, §16, §19): Gerät wählen und ins Haus
// setzen, Geräteliste, Werkzeuge für das ausgewählte Gerät, Prüfhinweise mit Lösungsknöpfen, Schalter für die
// Wartungsflächen, Puffer-Empfehlung und der Verweis „Zu Speichern ↑“. Der Abschnitt hält keinen Zustand der
// Konfiguration; er zeigt, was `zeige` bekommt, und meldet Eingaben über Rückrufe an app.js.
import { geraeteListe } from '../logik/konfiguration.js';
import { geraeteZeilen } from '../logik/stueckliste.js';
import { GRUPPEN, modellInfo, typName } from './geraete-auswahl.js';
import { einsetzenKnopf, pruefhinweisTexte } from './texte.js';
import { bauhinweisTexte, AUSBAU_TEXT } from './ausbau-texte.js';
import {
  TEXT, vorschauZeilen, listenEintraege, positionText, ascheseiteText, pufferText, spiegelnName, entfernenName,
} from './oberflaechen-texte.js';
import { element, symbol } from './dom.js';
import { PFEIL_SYMBOL, RICHTUNGEN } from './aufstellung-plan.js';
import { erzeugeRauchrohrListe } from './rauchrohr-dom.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {'links'|'hinten'|'rechts'|'vorne'} Richtung */

/** Pfeiltasten → Richtung in der Draufsicht (↑ = nach hinten). */
const PFEIL_RICHTUNG = Object.freeze({
  ArrowLeft: 'links', ArrowUp: 'hinten', ArrowRight: 'rechts', ArrowDown: 'vorne',
});

/**
 * @param {string} idPraefix  macht die Kennungen für aria-Verweise im Dokument eindeutig
 * @param {{
 *   beiEinsetzen: (modell: string) => void,
 *   beiAuswahl: (index: number | null) => void,
 *   beiSchieben: (richtung: Richtung, gross: boolean) => void,
 *   beiDrehen: () => void,
 *   beiSpiegeln: () => void,
 *   beiEntfernen: (index?: number) => void,
 *   beiAktion: (aktion: { art: 'zwei-lagen'|'multizyklon'|'aschebehaelter', index: number }) => void,
 *   beiWartung: (zeigen: boolean) => void,
 *   beiZuSpeichern?: () => void,
 *   beiRauchrohrWahl?: (kessel: number) => void,
 *   beiRauchrohr?: (kessel: number, rauchrohr: object | null, art: 'hoehe' | 'kamin' | 'automatisch') => void
 * }} rueckrufe
 * @returns {{
 *   element: HTMLElement,
 *   zeige(konfig: Konfiguration, stand: { ausgewaehlt: number | null, wartungZeigen: boolean, rauchrohr?: number | null }): void,
 *   fokusiereWerkzeuge(): void, fokusiereZeile(index: number): void, fokusiereKreuz(index: number): void,
 *   fokusiereAuswahl(): void
 * }}
 */
export function erzeugeHeiztechnik(idPraefix, rueckrufe) {
  // ---------- Gerät wählen ----------
  const vorschauId = `${idPraefix}-geraet-vorschau`;
  const aufstellmassId = `${idPraefix}-geraet-aufstellmass`;
  const auswahl = element('select', {
    class: 'geraet-auswahl', 'data-test': 'geraet-auswahl', 'aria-describedby': `${vorschauId} ${aufstellmassId}`,
  }, GRUPPEN.map((gruppe) => element('optgroup', { label: gruppe.titel }, gruppe.modelle.map((modell) => (
    element('option', { value: modell, text: modellInfo(modell).titel })
  )))));
  const vorschau = element('p', { id: vorschauId, class: 'hilfetext', 'data-test': 'geraet-vorschau' });
  const aufstellmass = element('p', { id: aufstellmassId, class: 'hilfetext', 'data-test': 'geraet-aufstellmass' });
  const einsetzen = element('button', {
    type: 'button', class: 'knopf primaer breit', 'data-test': 'geraet-einsetzen', text: TEXT.insHausSetzen,
  });
  const hoechstzahl = element('p', { class: 'hilfetext', 'data-test': 'geraete-hoechstzahl' });
  const leer = element('p', { class: 'hilfetext', text: TEXT.geraeteLeer });

  function zeigeVorschau() {
    const v = vorschauZeilen(modellInfo(auswahl.value));
    vorschau.replaceChildren(v.zeile1);
    if (v.geschaetzt) {
      vorschau.append(' ', element('span', { class: 'kennzeichen', title: TEXT.geschaetztHinweis, text: TEXT.geschaetzt }));
    }
    if (v.zeile2 === null) {
      aufstellmass.remove();
    } else {
      aufstellmass.textContent = v.zeile2;
      vorschau.after(aufstellmass);
    }
  }
  auswahl.addEventListener('change', zeigeVorschau);
  einsetzen.addEventListener('click', () => rueckrufe.beiEinsetzen(auswahl.value));

  // ---------- Liste ----------
  // Ein Option darf keinen Knopf enthalten und ein listbox nur Optionen (DESIGN.md §21.1): die ×-Knöpfe stehen
  // darum in einer eigenen Gruppe neben der Liste; beide teilen sich die Rasterzeilen der Tabelle.
  const liste = element('div', {
    class: 'geraete-liste', role: 'listbox', 'aria-label': TEXT.geraeteListe, 'data-test': 'geraete-liste',
  });
  const kreuze = element('div', {
    class: 'geraete-kreuze', role: 'group', 'aria-label': TEXT.geraeteEntfernen, 'data-test': 'geraete-kreuze',
  });
  const tabelle = element('div', { class: 'geraete-tabelle' }, [liste, kreuze]);
  /** @type {HTMLElement[]} */
  const zeilen = [];
  /** @type {HTMLElement[]} */
  const kreuzKnoepfe = [];

  function baueZeile(index) {
    const zeile = element('div', { class: 'geraete-zeile', role: 'option', tabindex: '-1', 'data-test': `geraetezeile-${index}` });
    zeile.addEventListener('click', () => rueckrufe.beiAuswahl(index));
    return zeile;
  }

  function fuelleZeile(zeile, eintrag, gewaehlt, tabStopp) {
    zeile.setAttribute('aria-selected', String(gewaehlt));
    zeile.dataset.warnung = eintrag.warnung ? 'ja' : 'nein';
    zeile.setAttribute('aria-label', eintrag.name);
    zeile.tabIndex = tabStopp ? 0 : -1;
    const masse = eintrag.gehoertZu === null ? eintrag.masse : `${eintrag.masse} · gehört zu ${eintrag.gehoertZu}`;
    zeile.title = masse;
    zeile.replaceChildren(
      element('span', { class: 'zeile-titel', text: eintrag.titel }),
      ...(eintrag.geschaetzt ? [element('span', { class: 'kennzeichen', title: TEXT.geschaetztHinweis, text: TEXT.geschaetzt })] : []),
      ...(eintrag.warnung ? [element('span', { class: 'zeile-warnung' }, [symbol('warnung')])] : []),
      element('span', { class: 'zeile-masse', text: masse }),
    );
  }

  function baueKreuz(index) {
    const knopf = element('button', { type: 'button', class: 'zeile-entfernen', 'data-test': `geraet-entfernen-${index}` }, [symbol('kreuz')]);
    knopf.addEventListener('click', () => rueckrufe.beiEntfernen(index));
    return knopf;
  }

  function zeigeListe(konfig, ausgewaehlt) {
    const eintraege = listenEintraege(konfig);
    const geraete = geraeteZeilen(konfig);
    while (zeilen.length > eintraege.length) zeilen.pop().remove();
    while (kreuzKnoepfe.length > eintraege.length) kreuzKnoepfe.pop().remove();
    tabelle.style.gridTemplateRows = eintraege.length > 0 ? `repeat(${eintraege.length}, auto)` : '';
    // Ein Tab-Halt in der Liste: das ausgewählte Gerät, sonst das erste.
    const tabStopp = ausgewaehlt ?? 0;
    eintraege.forEach((eintrag, index) => {
      if (zeilen.length <= index) {
        zeilen.push(baueZeile(index));
        liste.append(zeilen[index]);
      }
      fuelleZeile(zeilen[index], eintrag, ausgewaehlt === index, tabStopp === index);
      if (kreuzKnoepfe.length <= index) {
        kreuzKnoepfe.push(baueKreuz(index));
        kreuze.append(kreuzKnoepfe[index]);
      }
      const name = entfernenName(typName(geraete[index]));
      kreuzKnoepfe[index].setAttribute('aria-label', name);
      kreuzKnoepfe[index].title = name;
      kreuzKnoepfe[index].dataset.gewaehlt = ausgewaehlt === index ? 'ja' : 'nein';
    });
  }

  // ---------- Werkzeuge ----------
  const knoepfe = Object.fromEntries(RICHTUNGEN.map((richtung) => {
    const knopf = element('button', {
      type: 'button',
      class: `knopf sekundaer steuerkreuz-knopf steuerkreuz-${richtung}`,
      'data-test': `geraet-${richtung}`,
      'aria-label': TEXT.schieben[richtung],
      text: PFEIL_SYMBOL[richtung],
    });
    knopf.addEventListener('click', () => rueckrufe.beiSchieben(richtung, false));
    return [richtung, knopf];
  }));
  const steuerkreuz = element('div', { class: 'steuerkreuz', role: 'group', 'aria-label': 'Verschieben' }, RICHTUNGEN.map((r) => knoepfe[r]));
  const position = element('p', { class: 'hilfetext', 'data-test': 'geraet-position' });
  const ascheseite = element('p', { class: 'hilfetext', 'data-test': 'geraet-ascheseite', title: TEXT.ascheseiteTooltip });
  const drehen = element('button', { type: 'button', class: 'knopf sekundaer', 'data-test': 'geraet-drehen', text: TEXT.drehen });
  const spiegeln = element('button', {
    type: 'button', class: 'knopf sekundaer', 'data-test': 'geraet-spiegeln', text: TEXT.spiegeln, title: TEXT.spiegelnTooltip,
  });
  const entfernen = element('button', { type: 'button', class: 'knopf sekundaer gefahr', 'data-test': 'geraet-entfernen', text: TEXT.entfernen });
  drehen.addEventListener('click', () => rueckrufe.beiDrehen());
  spiegeln.addEventListener('click', () => rueckrufe.beiSpiegeln());
  entfernen.addEventListener('click', () => rueckrufe.beiEntfernen());
  const werkzeugKnoepfe = element('div', { class: 'werkzeug-knoepfe' }, [drehen, entfernen]);
  const werkzeuge = element('div', { class: 'werkzeuge' }, [
    element('div', { class: 'steuerkreuz-zeile' }, [steuerkreuz, element('div', { class: 'position' }, [position])]),
    werkzeugKnoepfe,
  ]);
  werkzeuge.hidden = true;

  function zeigeWerkzeuge(konfig, index) {
    werkzeuge.hidden = index === null;
    if (index === null) return;
    position.textContent = positionText(konfig, index);
    entfernen.setAttribute('aria-label', entfernenName(typName(geraeteZeilen(konfig)[index])));
    const seite = ascheseiteText(konfig, index);
    if (seite === null) {
      ascheseite.remove();
      spiegeln.remove();
      return;
    }
    ascheseite.textContent = `${TEXT.ascheseite} ${seite}`;
    ascheseite.dataset.seite = seite;
    position.after(ascheseite);
    spiegeln.setAttribute('aria-label', spiegelnName(typName(geraeteZeilen(konfig)[index])));
    drehen.after(spiegeln);
  }

  // ---------- Prüfhinweise, Schalter, Puffer, Verweis ----------
  const pruefListe = element('ul', { class: 'pruefhinweise', 'aria-label': TEXT.wartungPruefhinweise, 'data-test': 'pruefhinweise' });
  const wartung = element('input', { type: 'checkbox', 'data-test': 'wartung-zeigen' });
  wartung.checked = true;
  wartung.addEventListener('change', () => rueckrufe.beiWartung(wartung.checked));
  const wartungSchalter = element('label', { class: 'schalter' }, [wartung, element('span', { text: TEXT.wartungZeigen })]);
  const puffer = element('p', { class: 'hilfetext', 'data-test': 'puffer-hinweis' });
  const zuSpeichern = element('button', {
    type: 'button', class: 'knopf still', 'data-test': 'zu-speichern', 'aria-label': TEXT.zuSpeichernAria, text: TEXT.zuSpeichern,
  });
  zuSpeichern.addEventListener('click', () => rueckrufe.beiZuSpeichern());

  // Bauhinweise zum ganzen Haus und zu Rauchrohren stehen getrennt von den Prüfhinweisen der Geräte (AE-45).
  const bauListe = element('ul', { class: 'pruefhinweise', 'aria-label': AUSBAU_TEXT.bauhinweise, 'data-test': 'bauhinweise' });
  const bauGrenze = element('p', { class: 'hilfetext', 'data-test': 'bauhinweise-grenze', text: AUSBAU_TEXT.bauhinweiseGrenze });

  function hinweisZeile(h, attribute) {
    return element('li', { class: 'pruefhinweis', 'data-nr': h.nr, 'data-art': h.art, ...attribute }, [
      h.art === 'warnung'
        ? element('span', { class: 'pruefhinweis-symbol warnung' }, [symbol('warnung')])
        : element('span', { class: 'pruefhinweis-symbol hinweis', 'aria-hidden': 'true', text: 'i' }),
      element('span', { class: 'pruefhinweis-text', text: h.text }),
    ]);
  }

  function zeigeBauhinweise(konfig) {
    const hinweise = bauhinweisTexte(konfig);
    bauListe.hidden = hinweise.length === 0;
    bauGrenze.hidden = bauListe.hidden;
    bauListe.replaceChildren(...hinweise.map((h) => hinweisZeile(h, { 'data-test': 'bauhinweiszeile' })));
  }

  function zeigePruefhinweise(konfig) {
    const hinweise = pruefhinweisTexte(konfig);
    pruefListe.hidden = hinweise.length === 0;
    pruefListe.replaceChildren(...hinweise.map((h) => {
      const zeile = hinweisZeile(h, { 'data-test': 'pruefhinweiszeile', 'data-geraet': h.index });
      if (h.aktion !== null) {
        const knopf = element('button', {
          type: 'button', class: 'knopf sekundaer pruefhinweis-knopf', 'data-test': 'pruefhinweis-aktion', text: h.aktion.text,
        });
        knopf.addEventListener('click', () => rueckrufe.beiAktion({ art: h.aktion.art, index: h.index }));
        zeile.append(knopf);
      }
      return zeile;
    }));
  }

  const rauchrohrListe = erzeugeRauchrohrListe({
    beiWahl: (kessel) => rueckrufe.beiRauchrohrWahl(kessel),
    beiAnpassung: (kessel, rauchrohr, art) => rueckrufe.beiRauchrohr(kessel, rauchrohr, art),
    beiAutomatisch: (kessel) => rueckrufe.beiRauchrohr(kessel, null, 'automatisch'),
  });

  const abschnitt = element('section', { class: 'abschnitt heiztechnik' }, [
    element('h2', { class: 'abschnitt-titel', text: TEXT.abschnittHeiztechnik }),
    element('label', { class: 'feld-beschriftung' }, [element('span', { text: TEXT.geraetWaehlen }), auswahl]),
    vorschau,
    einsetzen,
    hoechstzahl,
    leer,
    tabelle,
    werkzeuge,
    rauchrohrListe.element,
    pruefListe,
    bauListe,
    bauGrenze,
    wartungSchalter,
    puffer,
  ]);

  /** Stand des letzten `zeige` für die Tastatur. */
  let stand = { konfig: null, ausgewaehlt: null };

  function zeileVon(ziel) {
    const zeile = ziel.closest('.geraete-zeile');
    return zeile === null ? -1 : zeilen.indexOf(zeile);
  }

  // Tastatur (DESIGN.md §12.3): nur mit Fokus in der Liste oder in den Werkzeugen, nie in Eingabefeldern.
  abschnitt.addEventListener('keydown', (ereignis) => {
    const ziel = ereignis.target;
    if (ereignis.altKey || ereignis.ctrlKey || ereignis.metaKey) return;
    const inListe = liste.contains(ziel);
    if (!inListe && !werkzeuge.contains(ziel)) return;
    const taste = ereignis.key;
    const gewaehlt = stand.ausgewaehlt;

    if (inListe && (taste === 'ArrowDown' || taste === 'ArrowUp')) {
      const aktuell = zeileVon(ziel);
      const naechste = Math.min(Math.max(aktuell + (taste === 'ArrowDown' ? 1 : -1), 0), zeilen.length - 1);
      ereignis.preventDefault();
      zeilen[naechste].focus();
      rueckrufe.beiAuswahl(naechste);
      return;
    }
    if (inListe && (taste === 'Enter' || taste === ' ')) {
      ereignis.preventDefault();
      rueckrufe.beiAuswahl(zeileVon(ziel));
      return;
    }
    const steuerRichtung = PFEIL_RICHTUNG[taste];
    if (steuerRichtung !== undefined && steuerkreuz.contains(ziel)) {
      ereignis.preventDefault();
      rueckrufe.beiSchieben(steuerRichtung, ereignis.shiftKey);
      return;
    }
    if (gewaehlt === null) return;
    if (taste === 'Escape') {
      rueckrufe.beiAuswahl(null);
    } else if (taste === 'Delete') {
      rueckrufe.beiEntfernen();
    } else if (taste.toLowerCase() === 'r') {
      rueckrufe.beiDrehen();
    } else if (taste.toLowerCase() === 's' && ascheseiteText(stand.konfig, gewaehlt) !== null) {
      rueckrufe.beiSpiegeln();
    } else {
      return;
    }
    ereignis.preventDefault();
  });

  zeigeVorschau();

  return {
    element: abschnitt,
    zeige(konfig, { ausgewaehlt, wartungZeigen, rauchrohr = null }) {
      const anzahl = geraeteListe(konfig).length;
      if (ausgewaehlt !== null && !(Number.isInteger(ausgewaehlt) && ausgewaehlt >= 0 && ausgewaehlt < anzahl)) {
        throw new RangeError(`Ausgewählt ist Gerät ${String(ausgewaehlt)}, im Haus sind ${anzahl}.`);
      }
      stand = { konfig, ausgewaehlt };
      const knopf = einsetzenKnopf(konfig);
      einsetzen.disabled = !knopf.aktiv;
      hoechstzahl.textContent = knopf.hinweis ?? '';
      hoechstzahl.hidden = knopf.hinweis === null;
      leer.hidden = anzahl > 0;
      tabelle.hidden = anzahl === 0;
      liste.hidden = anzahl === 0;
      kreuze.hidden = anzahl === 0;
      zeigeListe(konfig, ausgewaehlt);
      zeigeWerkzeuge(konfig, ausgewaehlt);
      zeigePruefhinweise(konfig);
      rauchrohrListe.zeige(konfig, rauchrohr);
      zeigeBauhinweise(konfig);
      wartung.checked = wartungZeigen;
      const pufferInhalt = pufferText(konfig);
      puffer.textContent = pufferInhalt ?? '';
      puffer.hidden = pufferInhalt === null;
      // Ohne Rückruf zeigt ein anderer Abschnitt den Verweis (in der App: Ende von „5 Innenausbau“, §22.1).
      if (anzahl > 0 && rueckrufe.beiZuSpeichern !== undefined) abschnitt.append(zuSpeichern);
      else zuSpeichern.remove();
    },
    fokusiereWerkzeuge() {
      if (werkzeuge.hidden) return;
      // scrollIntoView gibt es nicht in jedem Umfeld (Test-DOM); der Fokus allein genügt dann.
      if (typeof werkzeuge.scrollIntoView === 'function') werkzeuge.scrollIntoView({ block: 'nearest' });
      knoepfe.links.focus();
    },
    fokusiereZeile(index) {
      if (zeilen[index] !== undefined) zeilen[index].focus();
    },
    fokusiereKreuz(index) {
      if (kreuzKnoepfe[index] !== undefined) kreuzKnoepfe[index].focus();
    },
    fokusiereAuswahl() {
      auswahl.focus();
    },
  };
}
