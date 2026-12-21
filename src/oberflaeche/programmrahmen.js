// Profi-Oberfläche (DESIGN.md §23, Simon 21.12.2026): Programmkopf mit Projekt und Datei-Befehlen, Reiter im
// Eigenschaften-Panel und Statusleiste. Die Bausteine bekommen die vorhandenen Elemente und Knöpfe der App und
// ordnen sie nur neu: Bedienwege, Kennungen und Texte der Abschnitte bleiben, wie sie sind.
import { berechneStueckliste, stuecklistenZeilen } from '../logik/stueckliste.js';
import { geraeteListe } from '../logik/konfiguration.js';
import { pruefhinweise } from '../logik/aufstellung.js';
import { formatiereKennung, SCHMAL } from '../logik/format.js';
import { datumDeutsch } from '../logik/projekt.js';
import { element, symbol } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Linien-Symbole 24er-Raster (Lucide-Formen, 1,5 px), nur für Kopf und Menü. */
const PFADE = Object.freeze({
  marke: 'M2 20h20M4 20V10h6v10M10 20V13h6v7M16 20V8h4v12M18 8V3',
  ordner: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  speichern: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h10v7',
  ausgabe: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  pfeil: 'M6 9l6 6 6-6',
  haken: 'M5 12l5 5 9-10',
});

function linie(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `linien-symbol symbol-${name}`);
  const pfad = document.createElementNS(SVG_NS, 'path');
  pfad.setAttribute('d', PFADE[name]);
  svg.append(pfad);
  return svg;
}

const TEXT = Object.freeze({
  unbenannt: 'Unbenanntes Projekt',
  ergaenzen: 'Projektangaben ergänzen',
  projektKnopf: 'Projektangaben bearbeiten',
  oeffnen: 'Projekt öffnen',
  speichern: 'Projekt speichern',
  ausgabe: 'Ausgabe',
  pdf: 'Plan als PDF speichern',
  png: 'Ansicht als PNG speichern',
  datei: 'Heizhaus-Datei für den Verteiler',
  ungespeichert: 'Nicht gespeicherte Änderungen',
  gespeichert: (zeit) => `Gespeichert ${zeit}`,
  reiter: 'Eigenschaften',
});

/**
 * Programmkopf: Marke, App-Reiter, Projektknopf mit Planstand, Sicherungsstand, Öffnen, Speichern, Ausgabe-Menü, Hilfe.
 * @param {{ titel: HTMLElement, appReiter: HTMLElement, hilfeKnopf: HTMLElement,
 *   beiProjekt: () => void, beiOeffnen: () => void, beiSpeichern: () => void,
 *   ausgabe: { pdf: () => void, png: () => void, datei: () => void } }} opt
 */
export function erzeugeProgrammkopf({ titel, appReiter, hilfeKnopf, beiProjekt, beiOeffnen, beiSpeichern, ausgabe }) {
  const name = element('span', { class: 'kopf-projektname', dir: 'auto' });
  const planstand = element('span', { class: 'kopf-planstand' });
  const meta = element('span', { class: 'kopf-projektmeta' });
  const projektKnopf = element('button', {
    type: 'button', class: 'kopf-projekt', 'data-test': 'kopf-projekt', title: TEXT.projektKnopf,
  }, [name, planstand, meta, linie('pfeil')]);
  projektKnopf.addEventListener('click', beiProjekt);

  const stand = element('span', { class: 'kopf-stand', 'data-test': 'kopf-stand', role: 'status' });

  const befehl = (text, symbolName, test, aktion, zusatz = {}) => {
    const knopf = element('button', { type: 'button', class: 'kopf-befehl', 'data-test': test, ...zusatz }, [linie(symbolName), element('span', { text })]);
    knopf.addEventListener('click', aktion);
    return knopf;
  };
  const oeffnen = befehl(TEXT.oeffnen, 'ordner', 'kopf-oeffnen', beiOeffnen, { title: 'Strg+O' });
  const speichern = befehl(TEXT.speichern, 'speichern', 'kopf-speichern', beiSpeichern, { title: 'Strg+S' });

  const menuEintraege = [[TEXT.pdf, 'A4 quer', 'pdf'], [TEXT.png, '1600 × 1000', 'png'], [TEXT.datei, '.json', 'datei']].map(([text, kbd, art]) => {
    const eintrag = element('button', { type: 'button', role: 'menuitem', class: 'menue-eintrag', tabindex: '-1', 'data-test': `ausgabe-${art}` }, [
      element('span', { text }), element('kbd', { text: kbd }),
    ]);
    eintrag.addEventListener('click', () => {
      if (eintrag.getAttribute('aria-disabled') === 'true') return;
      schliesse(true);
      ausgabe[art]();
    });
    return eintrag;
  });
  const menue = element('div', { class: 'ausgabe-menue', role: 'menu', 'aria-label': TEXT.ausgabe }, menuEintraege);
  menue.hidden = true;
  const ausgabeKnopf = element('button', {
    type: 'button', class: 'kopf-befehl kopf-ausgabe', 'data-test': 'kopf-ausgabe', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
  }, [linie('ausgabe'), element('span', { text: TEXT.ausgabe }), linie('pfeil')]);
  function schliesse(fokusZurueck) {
    if (menue.hidden) return;
    menue.hidden = true;
    ausgabeKnopf.setAttribute('aria-expanded', 'false');
    if (fokusZurueck) ausgabeKnopf.focus();
  }
  function oeffne() {
    menue.hidden = false;
    ausgabeKnopf.setAttribute('aria-expanded', 'true');
    menuEintraege.find((e) => e.getAttribute('aria-disabled') !== 'true')?.focus();
  }
  ausgabeKnopf.addEventListener('click', () => (menue.hidden ? oeffne() : schliesse(false)));
  menue.addEventListener('keydown', (ereignis) => {
    const i = menuEintraege.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (ereignis.key === 'Escape') { ereignis.preventDefault(); ereignis.stopPropagation(); schliesse(true); }
    else if (ereignis.key === 'ArrowDown' || ereignis.key === 'ArrowUp') {
      ereignis.preventDefault();
      const n = menuEintraege.length;
      menuEintraege.at((i + (ereignis.key === 'ArrowDown' ? 1 : n - 1)) % n)?.focus();
    }
  });
  // Fokus verlässt das Menü (Tab) → zu, wie in jedem Programm-Menü
  menue.addEventListener('focusout', (ereignis) => {
    if (!menue.contains(/** @type {Node} */ (ereignis.relatedTarget))) schliesse(false);
  });
  document.addEventListener('pointerdown', (ereignis) => {
    if (!kopf.isConnected) return;
    if (!menue.hidden && !menue.contains(/** @type {Node} */ (ereignis.target)) && !ausgabeKnopf.contains(/** @type {Node} */ (ereignis.target))) schliesse(false);
  });

  // Strg+S / Strg+O wie in jedem Programm; der Browser-Standard (Seite speichern, Datei öffnen) wird abgefangen.
  document.addEventListener('keydown', (ereignis) => {
    if (!kopf.isConnected || ereignis.repeat || !(ereignis.ctrlKey || ereignis.metaKey) || ereignis.altKey) return;
    const taste = ereignis.key.toLowerCase();
    if (taste !== 's' && taste !== 'o') return;
    ereignis.preventDefault();
    (taste === 's' ? beiSpeichern : beiOeffnen)();
  });
  const kopf = element('header', { class: 'kopfleiste programmkopf' }, [
    element('div', { class: 'kopf-marke' }, [linie('marke'), titel]),
    appReiter,
    element('span', { class: 'kopf-trenner', 'aria-hidden': 'true' }),
    projektKnopf,
    stand,
    element('div', { class: 'kopf-befehle' }, [oeffnen, speichern, element('div', { class: 'ausgabe-huelle' }, [ausgabeKnopf, menue]), element('span', { class: 'kopf-trenner', 'aria-hidden': 'true' }), hilfeKnopf]),
  ]);

  return {
    element: kopf,
    /**
     * @param {{ projektname: string, kopf: import('../logik/projekt.js').ProjektKopf, stand: null | { gespeichert: boolean, zeit?: string }, exportMoeglich: boolean }} z
     */
    zeige({ projektname, kopf: k, stand: s, exportMoeglich }) {
      name.textContent = projektname || TEXT.unbenannt;
      name.classList.toggle('leise', !projektname);
      planstand.textContent = k.planstand;
      planstand.hidden = !k.planstand;
      const teile = [k.projektNr, datumDeutsch(k.datum)].filter(Boolean);
      meta.textContent = teile.length > 0 ? teile.join(' · ') : (projektname ? '' : TEXT.ergaenzen);
      projektKnopf.title = projektname || TEXT.projektKnopf;
      stand.hidden = s === null;
      if (s !== null) {
        stand.replaceChildren(s.gespeichert ? linie('haken') : element('span', { class: 'kopf-stand-punkt' }), element('span', { text: s.gespeichert ? TEXT.gespeichert(s.zeit) : TEXT.ungespeichert }));
        stand.dataset.gespeichert = String(s.gespeichert);
      }
      for (const e of menuEintraege.slice(0, 2)) e.setAttribute('aria-disabled', String(!exportMoeglich));
    },
  };
}

/**
 * Reiter im Eigenschaften-Panel. Inaktive Inhalte bleiben im DOM und werden nur per CSS ausgeblendet
 * (`data-aktiv`), damit Tastatur-, Vorleser- und Testwege sie weiter finden.
 * @param {Array<{ schluessel: string, name: string, inhalt: HTMLElement[] }>} gruppen
 */
export function erzeugePanelReiter(gruppen) {
  const knoepfe = new Map();
  const flaechen = new Map();
  const leiste = element('div', { class: 'panel-reiter', role: 'tablist', 'aria-label': TEXT.reiter });
  const inhalt = element('div', { class: 'panel-inhalt' });
  for (const { schluessel, name, inhalt: kinder } of gruppen) {
    const knopf = element('button', {
      type: 'button', role: 'tab', class: 'panel-reiter-knopf', id: `panel-reiter-${schluessel}`,
      'aria-controls': `panel-flaeche-${schluessel}`, 'data-test': `panel-${schluessel}`,
    }, [element('span', { text: name }), element('span', { class: 'panel-reiter-zaehler' })]);
    const flaeche = element('div', { class: 'panel-flaeche', role: 'tabpanel', id: `panel-flaeche-${schluessel}`, 'aria-labelledby': `panel-reiter-${schluessel}` }, kinder);
    knopf.addEventListener('click', () => zeige(schluessel));
    // Wer mit der Tastatur in einen ausgeblendeten Bereich springt (z. B. Lösungsknopf), holt ihn nach vorn.
    flaeche.addEventListener('focusin', () => zeige(schluessel, false));
    knoepfe.set(schluessel, knopf);
    flaechen.set(schluessel, flaeche);
    leiste.append(knopf);
    inhalt.append(flaeche);
  }
  leiste.addEventListener('keydown', (ereignis) => {
    if (ereignis.key !== 'ArrowRight' && ereignis.key !== 'ArrowLeft') return;
    const reihe = [...knoepfe.keys()];
    const i = reihe.indexOf(aktiv);
    const naechster = reihe.at((i + (ereignis.key === 'ArrowRight' ? 1 : -1)) % reihe.length);
    zeige(naechster);
    knoepfe.get(naechster).focus();
  });
  let aktiv = gruppen[0].schluessel;
  function zeige(schluessel, nachOben = true) {
    if (!knoepfe.has(schluessel)) return;
    const wechsel = schluessel !== aktiv;
    aktiv = schluessel;
    for (const [s, knopf] of knoepfe) {
      knopf.setAttribute('aria-selected', String(s === aktiv));
      knopf.tabIndex = s === aktiv ? 0 : -1;
      flaechen.get(s).dataset.aktiv = String(s === aktiv);
    }
    if (wechsel && nachOben) inhalt.scrollTop = 0;
  }
  zeige(aktiv);
  return {
    leiste,
    inhalt,
    zeige,
    /** Kleiner Zähler am Reiter (z. B. offene Prüfhinweise); 0 → keiner. */
    zaehler(schluessel, anzahl) {
      const z = knoepfe.get(schluessel)?.querySelector('.panel-reiter-zaehler');
      if (z) { z.textContent = anzahl > 0 ? String(anzahl) : ''; z.hidden = anzahl === 0; }
    },
    /** Punkt am Reiter (offene Kanten). */
    punkt(schluessel, an) { knoepfe.get(schluessel)?.classList.toggle('mit-punkt', an); },
  };
}

/**
 * Statusleiste unten (DESIGN §23.2.4): Kennwerte links, Untertitel (Container-Maße) rechts.
 * @param {{ untertitel: string, beiPruefhinweisen: () => void }} opt
 */
export function erzeugeStatusleiste({ untertitel, beiPruefhinweisen }) {
  const feld = (beschriftung) => {
    const wert = element('span', { class: 'status-wert' });
    const el = element('span', { class: 'status-feld' }, beschriftung ? [element('span', { text: beschriftung }), wert] : [wert]);
    return { el, wert };
  };
  const mass = feld('');
  const wandFeld = feld('Wände');
  const dach = feld('Dach');
  const flaeche = feld('Grundfläche');
  const geraete = feld('Geräte');
  const hinweise = element('button', { type: 'button', class: 'status-hinweise', 'data-test': 'status-pruefhinweise' });
  hinweise.addEventListener('click', beiPruefhinweisen);
  const leiste = element('footer', { class: 'programm-statusleiste', 'data-test': 'programm-statusleiste' }, [
    element('div', { class: 'status-links' }, [mass.el, wandFeld.el, dach.el, flaeche.el, geraete.el, hinweise]),
    element('p', { class: 'untertitel status-rechts', text: untertitel }),
  ]);
  return {
    element: leiste,
    /** @param {import('../logik/konfiguration.js').Konfiguration} konfig */
    zeige(konfig) {
      // Feste Reihenfolge der 7 Zeilen (stuecklistenZeilen): Plattenmaß, Wände, Grundfläche, …, Flachdach.
      const [plattenmass, wandZeile, grundflaeche, , , , flachdach] = stuecklistenZeilen(berechneStueckliste(konfig));
      mass.wert.textContent = `${formatiereKennung(konfig.rasterX, konfig.rasterZ)}  ${plattenmass.zahl}${SCHMAL}m`;
      wandFeld.wert.textContent = wandZeile.zahl;
      dach.wert.textContent = flachdach.zahl;
      flaeche.wert.textContent = `${grundflaeche.zahl}${SCHMAL}m²`;
      geraete.wert.textContent = String(geraeteListe(konfig).length);
      const offen = pruefhinweise(konfig).length;
      hinweise.hidden = offen === 0;
      hinweise.replaceChildren(symbol('warnung'), element('span', { text: `${offen} ${offen === 1 ? 'Prüfhinweis' : 'Prüfhinweise'}` }));
      return offen;
    },
  };
}

/**
 * Schriftfeld-Dock unten im Panel (Desktop, §23.2.3): Das Schriftfeld lässt sich bis auf den Kopf einklappen,
 * damit der Panel-Inhalt Platz hat. Der Zustand gilt für die Sitzung (nur im Speicher, nichts wird abgelegt).
 */
export function erzeugeSchriftfeldDock() {
  const knopf = element('button', {
    type: 'button', class: 'dock-knopf', 'data-test': 'schriftfeld-einklappen', 'aria-expanded': 'true', title: 'Schriftfeld einklappen',
  }, [linie('pfeil')]);
  const dock = element('div', { class: 'schriftfeld-dock', 'data-test': 'schriftfeld-dock' }, [knopf]);
  knopf.addEventListener('click', () => {
    const offen = knopf.getAttribute('aria-expanded') !== 'true';
    knopf.setAttribute('aria-expanded', String(offen));
    knopf.title = offen ? 'Schriftfeld einklappen' : 'Schriftfeld aufklappen';
    dock.dataset.eingeklappt = String(!offen);
  });
  return {
    element: dock,
    /** Setzt das Schriftfeld in das Dock und gibt das Dock zurück. @param {HTMLElement} tabelle */
    mit(tabelle) { dock.append(tabelle); return dock; },
  };
}
