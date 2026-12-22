// Auswahl der PV-Module auf dem Dach (2026-12-21): drei Knöpfe als Optionsgruppe (keine / Parallel / Ost-West)
// mit Hilfetext. Nur sichtbar, wenn das Dach drauf ist; geändert wird über den Rückruf der Oberfläche.
import { pvArt, setzePv } from '../logik/pv-daten.js';
import { TEXT, PV_WAHL, pvHilfeText } from './oberflaechen-texte.js';
import { element } from './dom.js';

/**
 * @param {string} idPraefix  für eindeutige Ids
 * @param {(wert: import('../logik/pv-daten.js').PvArt | null) => void} beiWahl
 * @returns {{ element: HTMLElement, zeige: (konfig: import('../logik/konfiguration.js').Konfiguration) => void }}
 */
export function erzeugePvAuswahl(idPraefix, beiWahl) {
  const labelId = `${idPraefix}-pv`;
  const knoepfe = PV_WAHL.map((wahl) => element('button', {
    type: 'button', class: 'knopf stepper-knopf pv-knopf', role: 'radio', 'data-test': `pv-${wahl.wert ?? 'keine'}`, text: wahl.text,
  }));
  const hilfe = element('p', { class: 'hilfetext', 'data-test': 'pv-hilfe' });
  const block = element('div', { class: 'stepper pv-block', 'data-test': 'pv-block' }, [
    element('span', { id: labelId, class: 'stepper-beschriftung', text: TEXT.pvTitel }),
    element('div', { class: 'stepper-zeile', role: 'radiogroup', 'aria-labelledby': labelId }, knoepfe),
    hilfe,
  ]);

  knoepfe.forEach((knopf, i) => {
    knopf.addEventListener('click', () => beiWahl(PV_WAHL[i].wert));
    knopf.addEventListener('keydown', (ereignis) => {
      const schritt = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[ereignis.key];
      if (schritt === undefined) return;
      ereignis.preventDefault();
      const ziel = (i + schritt + PV_WAHL.length) % PV_WAHL.length;
      knoepfe[ziel].focus();
      beiWahl(PV_WAHL[ziel].wert);
    });
  });

  function zeige(konfig) {
    block.hidden = !konfig.dach;
    const art = pvArt(konfig);
    knoepfe.forEach((knopf, i) => {
      const gewaehlt = PV_WAHL[i].wert === art;
      knopf.setAttribute('aria-checked', String(gewaehlt));
      knopf.tabIndex = gewaehlt ? 0 : -1;
      knopf.classList.toggle('sekundaer', !gewaehlt);
    });
    hilfe.textContent = pvHilfeText(konfig);
  }

  return { element: block, zeige };
}

/**
 * PV-Auswahl samt Änderung des Modells: wählt der Nutzer eine andere Art, ändert `aendere` die Konfiguration und
 * sagt den Hilfetext an (ausgelagert aus app.js wegen deren Zeilengrenze).
 * @param {string} idPraefix
 * @param {() => import('../logik/konfiguration.js').Konfiguration} gibKonfig
 * @param {(aenderung: Function, ansage: Function) => void} aendere  `aendere` der Oberfläche
 */
export function erzeugePvSteuerung(idPraefix, gibKonfig, aendere) {
  return erzeugePvAuswahl(idPraefix, (wert) => {
    if (pvArt(gibKonfig()) === wert) return;
    aendere((k) => setzePv(k, wert), (vorher, nachher) => ({ ansage: pvHilfeText(nachher) }));
  });
}
