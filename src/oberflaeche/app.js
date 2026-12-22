// Oberfläche (ARCHITEKTUR.md §6, AE-2, AE-9, AE-13, AE-16): hält den einzigen Zustand
// (Konfiguration + Projektname), ändert die Konfiguration nur über logik/, schreibt sie still in die
// Adresszeile und zeigt jeden neuen Stand überall an. Die 3D-Ansicht kommt als Fabrik von main.js.
import {
  rasterGrenzen, schalteWand, setzeAlleWaende, aendereRaster, setzeDach, anzahlWaende, setzeLagen, wandLagen,
  geraeteListe, fuegeGeraetEin, fuegeGeraetHinzu, verschiebeGeraet, dreheGeraet, spiegleGeraet, entferneGeraet,
  setzeRauchrohr, kantenAbschnitte,
} from '../logik/konfiguration.js';
import { rauchrohre, kaminAbstand } from '../logik/rauchrohr.js';
import { innenwaendeListe, oeffnungenListe } from '../logik/ausbau-daten.js';
import { vorschlagMultizyklon, vorschlagAschebehaelter } from '../logik/aufstellung.js';
import { berechneStueckliste, stuecklistenZeilen, schriftfeldKopf } from '../logik/stueckliste.js';
import { formatiereLaenge } from '../logik/format.js';
import { exportiere } from '../export/export.js';
import { exportDateiname } from '../export/download.js';
import { exportAufnahmeVorgabe, inhaltAusZusatz } from '../export/layout.js';
import { ladePdfModulVor } from '../export/pdf.js';
import {
  statusAnzeige, meldungNachRasterwechsel, meldungNachWandwechsel, meldungNachExport,
  meldungNachLogikFehler, meldungNachAdresse, meldungMehrdeutig, normiereProjektname,
  ansichtBeschreibung, schildText, meldungNachGeraeteAktion, meldungGeraetEntfernt, meldungGeraeteEntfallen,
  pruefhinweisTexte,
} from './texte.js';
import {
  TEXT, untertitel, ansageWand, ansageAlleWaende, ansageRaster, projektZaehler, raumhoeheAussenText, ansageLagen,
  ansageGeraet, ansagePosition, geraeteSchild, auswahlLeisteText,
} from './oberflaechen-texte.js';
import { modellInfo, typName } from './geraete-auswahl.js';
import {
  geraeteNamen, ansageRauchrohrGewaehlt, ansageRohrhoehe, rauchrohrNeuGefuehrt, ansageKamin,
} from './ausbau-texte.js';
import { pfeilVerschiebung } from './aufstellung-plan.js';
import { erzeugeHeiztechnik } from './heiztechnik-dom.js';
import { erzeugeAusbauSteuerung } from './ausbau-steuerung.js';
import { element, symbol } from './dom.js';
import { liesAdresse, schreibeAdresse } from './adresszeile.js';
import { erzeugeProjektBereich } from './projekt-dom.js';
import { projektZeilen } from '../logik/projekt.js';
import { erzeugeSchema } from './schema-dom.js';
import { erzeugePvSteuerung } from './pv-dom.js';
import { baueStepper } from './stepper-dom.js';
import { erzeugeSchriftfeld } from './schriftfeld-dom.js';
import { exportZusatz } from './export-zusatz.js';
import { erzeugeVerteilerUebergabe, bieteGeplantenVerteilerAn } from './verteiler-knopf.js';
import { setzeVerteilerAusPlanung } from '../logik/verteiler-planung.js';
import { erzeugeAppReiter } from './reiter.js';
import { erzeugeProgrammkopf, erzeugePanelReiter, erzeugeStatusleiste, erzeugeSchriftfeldDock } from './programmrahmen.js';
import { erzeugeMeldungsplatz } from './meldung.js';
import { erzeugeHilfe } from './hilfe.js';
import { setzeTokenVariablen } from './tokens-css.js';
import { anordnungAus, verdeckungFuer } from './anordnung.js';
import './stil.css';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */
/** @typedef {import('./texte.js').Meldung} Meldung */
/** @typedef {import('./meldung.js').MeldungsAktion} MeldungsAktion */
/** @typedef {'laden'|'bereit'|'keinWebgl'|'verloren'} AnsichtZustand */

/** Abstand des Mauszeiger-Schilds zur Zeigerspitze (rechts unterhalb, damit der Zeiger frei bleibt). */
const SCHILD_ABSTAND_px = tokens.abstand.s;

/** Zählt gestartete Oberflächen, damit Kennungen für aria-Verweise im Dokument eindeutig sind. */
let appNummer = 0;

/**
 * Startet die Oberfläche in `wurzel`.
 * @param {HTMLElement} wurzel
 * @param {(container: HTMLElement) => object} erzeugeAnsicht  Fabrik der 3D-Ansicht (wirft ohne WebGL)
 * @returns {{ holeKonfiguration(): Konfiguration, holeProjektname(): string }}
 */
export function starteApp(wurzel, erzeugeAnsicht) {
  appNummer += 1;
  const idPraefix = `heizhaus-${appNummer}`;
  setzeTokenVariablen();

  const start = liesAdresse();
  /** @type {Konfiguration} */
  let konfig = start.konfig;
  let projektname = '';
  let ansicht = null;
  /** @type {AnsichtZustand} */
  let ansichtZustand = 'laden';
  /** Zählt Ansichten hoch, damit späte Rückrufe einer entsorgten Ansicht nichts mehr bewirken. */
  let ansichtNummer = 0;
  /** @type {'png'|'pdf'|null} */
  let exportLaeuft = null;
  /** Ausgewähltes Gerät (Index in der Geräteliste) und Schalter „Wartungsflächen zeigen“ – nur Anzeigezustand. */
  let ausgewaehlt = null;
  let wartungZeigen = true;
  /** Gewähltes Rauchrohr als Nummer seines Kessels in der Geräteliste (wie setzeRauchrohr), sonst null. */
  let rauchrohrGewaehlt = null;
  const grenzen = rasterGrenzen();

  // ---------- Aufbau ----------
  const hilfe = erzeugeHilfe(idPraefix);
  function hilfeKnopf(klasse) {
    const knopf = element('button', {
      type: 'button', class: `knopf symbol-knopf ${klasse}`, 'aria-label': TEXT.hilfeBedienung,
    }, [symbol('hilfe')]);
    knopf.addEventListener('click', () => hilfe.oeffne(knopf));
    return knopf;
  }

  // Programmkopf (DESIGN §23.2.1): Befehle lösen die vorhandenen Knöpfe aus, damit es je Befehl nur einen Weg gibt.
  const programmkopf = erzeugeProgrammkopf({
    titel: element('h1', { class: 'titel', text: TEXT.titel }), appReiter: erzeugeAppReiter({ holeKonfig: () => konfig }),
    hilfeKnopf: hilfeKnopf('kopf-hilfe'), beiProjekt: () => springeZuSpeichern(),
    beiOeffnen: () => projektBereich.oeffnen(), beiSpeichern: () => projektBereich.speichern(),
    ausgabe: { pdf: () => pdfKnopf.click(), png: () => pngKnopf.click(), datei: () => appEl.querySelector('[data-test="heizhaus-datei"]')?.click() },
  });
  const kopfleiste = programmkopf.element;

  const ansichtEl = element('div', { class: 'ansicht', 'data-test': 'ansicht' });
  const zuruecksetzenKnopf = element('button', {
    type: 'button', class: 'knopf symbol-knopf', 'aria-label': TEXT.ansichtZuruecksetzen, title: TEXT.ansichtZuruecksetzen,
  }, [symbol('haus')]);
  const draufsichtKnopf = element('button', {
    type: 'button', class: 'knopf symbol-knopf', 'aria-label': TEXT.draufsicht, title: TEXT.draufsicht,
  }, [symbol('draufsicht')]);
  const grobeZeiger = window.matchMedia('(pointer: coarse)').matches;
  const bedienhinweis = element('p', {
    class: 'bedienhinweis', text: grobeZeiger ? TEXT.bedienhinweisTouch : TEXT.bedienhinweisMaus,
  });
  const schild = element('div', { class: 'zeiger-schild', 'data-test': 'zeiger-schild', 'aria-hidden': 'true' });
  schild.hidden = true;
  const meldungen = erzeugeMeldungsplatz();
  // Nur am Handy sichtbar (stil.css): Auswahl in 3D scrollt die Bedienleiste nicht, die Leiste führt zu den Werkzeugen.
  const auswahlLeiste = element('button', { type: 'button', class: 'knopf auswahl-leiste', 'data-test': 'auswahl-leiste' });
  auswahlLeiste.hidden = true;
  const buehne = element('section', { class: 'buehne' }, [
    ansichtEl,
    element('div', { class: 'ansichts-knoepfe' }, [zuruecksetzenKnopf, draufsichtKnopf, hilfeKnopf('nur-desktop')]),
    bedienhinweis,
    schild,
    auswahlLeiste,
    meldungen.element,
  ]);

  const hinweis = element('p', { class: 'hinweis-text', 'data-test': 'naechster-schritt', 'aria-live': 'polite' });
  const dachKnopf = element('button', { type: 'button', class: 'knopf breit', 'data-test': 'dach-knopf' });
  const dachHinweis = element('p', { class: 'hilfetext', 'data-test': 'dach-hinweis' });
  const pvAuswahl = erzeugePvSteuerung(idPraefix, () => konfig, aendere);
  const statusleiste = element('section', { class: 'statusleiste' }, [
    element('div', { class: 'hinweisleiste' }, [
      element('h2', { class: 'hinweis-titel', text: TEXT.naechsterSchritt }), hinweis,
    ]),
    dachKnopf, dachHinweis, pvAuswahl.element,
  ]);

  const stepperX = baueStepper(idPraefix, grenzen.x, 'x', TEXT.stepperLaenge, TEXT.laengeVerringern, TEXT.laengeErhoehen);
  const stepperZ = baueStepper(idPraefix, grenzen.z, 'z', TEXT.stepperBreite, TEXT.breiteVerringern, TEXT.breiteErhoehen);
  const lagenLabelId = `${idPraefix}-lagen`;
  const lagenKnoepfe = [1, 2].map((anzahl) => element('button', {
    type: 'button',
    class: 'knopf stepper-knopf lagen-knopf',
    role: 'radio',
    'data-test': `wandlagen-${anzahl}`,
    'aria-label': anzahl === 1 ? TEXT.wandlageEine : TEXT.wandlagenZwei,
    text: String(anzahl),
  }));
  const lagenHilfe = element('p', { class: 'hilfetext' });
  const bodenplatte = element('section', { class: 'abschnitt' }, [
    element('h2', { class: 'abschnitt-titel', text: TEXT.abschnittBodenplatte }),
    element('div', { class: 'stepper-paar' }, [stepperX.el, stepperZ.el]),
    element('div', { class: 'stepper' }, [
      element('span', { id: lagenLabelId, class: 'stepper-beschriftung', text: TEXT.wandlagen }),
      element('div', { class: 'stepper-zeile', role: 'radiogroup', 'aria-labelledby': lagenLabelId }, lagenKnoepfe),
      lagenHilfe,
    ]),
  ]);

  const schema = erzeugeSchema({
    beiSchalten: (kantenId) => schalte(kantenId),
    beiFokus: (kantenId) => { if (ansichtNutzbar()) ansicht.zeigeFokus(kantenId); },
    beiGeraet: (index) => waehleGeraet(index),
    beiGeraetVerschieben: ({ index, x_dm, z_dm }) => verschiebeAuf(index, x_dm, z_dm),
    beiPlanPunkt: (punkt) => ausbau.planPunkt(punkt),
    beiInnenwand: (index) => ausbau.innenwandKlick(index),
    beiOeffnung: (index) => ausbau.oeffnungKlick(index),
  });
  const alleKnopf = element('button', { type: 'button', class: 'knopf sekundaer breit', 'data-test': 'alle-waende-knopf', text: TEXT.alleWaende });
  const alleHinweis = element('p', { class: 'hilfetext', 'data-test': 'alle-waende-hinweis' });
  const waendeAbschnitt = element('section', { class: 'abschnitt' }, [
    element('h2', { class: 'abschnitt-titel', text: TEXT.abschnittWaende }),
    schema.element,
    element('p', { class: 'hilfetext', text: TEXT.schemaHilfe }),
    alleKnopf,
    alleHinweis,
  ]);

  const projektHilfeId = `${idPraefix}-projekt-hilfe`;
  const projektZaehlerId = `${idPraefix}-projekt-zaehler`;
  // Kein name-Attribut, kein Formular: Rechtschreib- und Formulardienste sollen den Kundennamen nicht
  // sehen, und Enter löst nichts aus.
  const projektEingabe = element('input', {
    type: 'text',
    class: 'projekt-eingabe',
    'data-test': 'projekt-eingabe',
    maxlength: tokens.masse.projektMaxZeichen,
    spellcheck: 'false',
    autocomplete: 'off',
    'data-gramm': 'false',
    placeholder: TEXT.projektPlatzhalter,
    'aria-describedby': `${projektHilfeId} ${projektZaehlerId}`,
  });
  const projektZaehlerEl = element('span', { id: projektZaehlerId, class: 'projekt-zaehler' });
  const pngKnopf = element('button', { type: 'button', class: 'knopf primaer', 'data-test': 'png-knopf' });
  const pdfKnopf = element('button', { type: 'button', class: 'knopf primaer', 'data-test': 'pdf-knopf' });
  const exportHinweis = element('p', { class: 'hilfetext' });
  const verteilerUebergabe = erzeugeVerteilerUebergabe({ holeKonfig: () => konfig, beiEinsetzen: setzeGeplantenVerteiler });
  const projektBereich = erzeugeProjektBereich({
    idPraefix, holeKonfig: () => konfig, holeProjektname: () => projektname, beiOeffnen: (p) => oeffneProjekt(p),
    beiAenderung: () => zeigeRahmen(),
  });
  const speichernAbschnitt = element('section', { class: 'abschnitt' }, [
    element('h2', { class: 'abschnitt-titel', text: TEXT.abschnittSpeichern }),
    element('label', { class: 'feld-beschriftung' }, [
      element('span', { text: TEXT.projektBeschriftung }),
      projektEingabe,
    ]),
    element('div', { class: 'projekt-hilfe' }, [
      element('p', { id: projektHilfeId, class: 'hilfetext', text: TEXT.projektHilfe }),
      projektZaehlerEl,
    ]),
    element('div', { class: 'export-knoepfe' }, [pngKnopf, pdfKnopf]),
    exportHinweis,
    projektBereich.element,
    verteilerUebergabe.element,
  ]);

  const heiztechnik = erzeugeHeiztechnik(idPraefix, {
    beiEinsetzen: (modell) => setzeGeraetEin(modell),
    beiAuswahl: (index) => waehleGeraet(index),
    beiSchieben: (richtung, gross) => schiebeAuswahl(richtung, gross),
    beiDrehen: () => drehe(),
    beiSpiegeln: () => spiegle(),
    beiEntfernen: (index) => entferne(index),
    beiAktion: (aktion) => loeseHinweis(aktion),
    beiWartung: (zeigen) => schalteWartung(zeigen),
    beiRauchrohrWahl: (kessel) => waehleRauchrohr(kessel),
    beiRauchrohr: (kessel, rauchrohr, art) => aendereRauchrohr(kessel, rauchrohr, art),
  });

  const ausbau = erzeugeAusbauSteuerung(idPraefix, {
    holeKonfig: () => konfig,
    aendere: (aenderung, rueckmeldung) => aendere(aenderung, rueckmeldung),
    melde: (meldung) => meldungen.zeige(meldung),
    sage: (text) => { ansage.textContent = text; },
    zeigeNeu: () => zeigeAuswahl(),
    beiAuswahl: () => { ausgewaehlt = null; rauchrohrGewaehlt = null; panel.zeige('innenausbau'); },
    beiZuSpeichern: () => springeZuSpeichern(),
  });
  const schriftfeld = erzeugeSchriftfeld();
  const schriftDock = erzeugeSchriftfeldDock();
  const panel = erzeugePanelReiter([
    { schluessel: 'huelle', name: 'Hülle', inhalt: [bodenplatte, waendeAbschnitt, speichernAbschnitt] },
    { schluessel: 'heiztechnik', name: 'Heiztechnik', inhalt: [heiztechnik.element] },
    { schluessel: 'innenausbau', name: 'Innenausbau', inhalt: [ausbau.element] },
  ]);
  const bedienleiste = element('aside', { class: 'bedienleiste' }, [statusleiste, panel.leiste, panel.inhalt]);
  const programmStatus = erzeugeStatusleiste({ untertitel: untertitel(), beiPruefhinweisen: () => panel.zeige('heiztechnik') });
  const ansage = element('p', { class: 'ansage nur-vorleser', 'aria-live': 'polite' });
  const appEl = element('div', { class: 'app' }, [kopfleiste, buehne, bedienleiste, programmStatus.element, ansage, hilfe.element]);
  wurzel.replaceChildren(appEl);

  // ---------- Anordnung (DESIGN.md §3) ----------
  const breitBild = window.matchMedia(`(min-width: ${tokens.masse.umbruchHandy_px}px)`);
  // Niedrige Fenster (Handy quer, DESIGN.md §3.3): unter niedrigFensterHoehe_px nebeneinander.
  const niedrigBild = window.matchMedia(`(max-height: ${tokens.masse.niedrigFensterHoehe_px - 1}px)`);

  /** @type {import('./anordnung.js').Anordnung | null} */
  let aktuelleAnordnung = null;

  /**
   * Desktop: Schriftfeld schwebt in der Bühne; Handy: direkt unter der Statusleiste; niedrig: zuerst.
   * @returns {boolean} ob sich die Anordnung geändert hat
   */
  function ordneAn() {
    const neu = anordnungAus({ breit: breitBild.matches, niedrig: niedrigBild.matches });
    if (neu === aktuelleAnordnung) return false;
    aktuelleAnordnung = neu;
    appEl.dataset.layout = neu;
    // §23: am Desktop schwebt der nächste Schritt als Band in der 3D-Fläche, das Schriftfeld ist im Panel angedockt.
    if (neu === 'desktop') { buehne.append(statusleiste); bedienleiste.append(schriftDock.mit(schriftfeld.element)); return true; }
    schriftDock.element.remove();
    bedienleiste.prepend(statusleiste);
    if (neu === 'niedrig') bedienleiste.prepend(schriftfeld.element);
    else statusleiste.after(schriftfeld.element);
    return true;
  }

  // Bei einem echten Wechsel fragt die Ansicht die Verdeckung neu ab – auch wenn ihr Container dabei
  // zufällig gleich groß bleibt (dann käme kein ResizeObserver-Aufruf).
  function anordnungGeaendert() {
    if (ordneAn() && ansichtNutzbar()) ansicht.zeige(konfig);
  }
  breitBild.addEventListener('change', anordnungGeaendert);
  niedrigBild.addEventListener('change', anordnungGeaendert);

  // ---------- Anzeige ----------
  function ansichtNutzbar() {
    return ansicht !== null && ansichtZustand !== 'verloren';
  }

  function zeigeErsatz(art) {
    const alt = ansichtEl.querySelector('[data-test="ersatzflaeche"]');
    if (alt) alt.remove();
    // Mit Ersatzfläche ist die Fläche kein Bild mehr, sondern enthält Text und ggf. einen Knopf.
    ansichtEl.setAttribute('role', art === null ? 'img' : 'group');
    if (art === null) return;
    const texte = {
      laden: TEXT.laden,
      keinWebgl: window.innerWidth < tokens.masse.umbruchHandy_px ? TEXT.keinWebglHandy : TEXT.keinWebglDesktop,
      verloren: TEXT.verloren,
    };
    const ersatz = element('div', { class: 'ersatzflaeche', 'data-test': 'ersatzflaeche', 'data-art': art }, [
      ...(art === 'laden' ? [] : [symbol('warnung')]),
      element('p', { text: texte[art] }),
    ]);
    if (art === 'verloren') {
      const neustart = element('button', { type: 'button', class: 'knopf primaer', 'data-test': 'ansicht-neustart', text: TEXT.neustart });
      neustart.addEventListener('click', neuStarten);
      ersatz.append(neustart);
    }
    ansichtEl.append(ersatz);
  }

  /** Ohne nutzbare 3D-Ansicht sind Zurücksetzen und Draufsicht sinnlos: ausgeblendet (T3), „?“ bleibt. */
  function zeigeAnsichtsBedienung() {
    for (const knopf of [zuruecksetzenKnopf, draufsichtKnopf]) {
      knopf.disabled = !ansichtNutzbar();
      knopf.hidden = !ansichtNutzbar();
    }
    if (!ansichtNutzbar()) bedienhinweis.hidden = true;
  }

  function zeigeExport() {
    const moeglich = ansichtZustand === 'bereit';
    for (const [knopf, art] of [[pngKnopf, 'png'], [pdfKnopf, 'pdf']]) {
      const laeuft = exportLaeuft === art;
      knopf.disabled = !moeglich || exportLaeuft !== null;
      const texte = art === 'png' ? [TEXT.pngLaeuft, TEXT.pngSpeichern] : [TEXT.pdfLaeuft, TEXT.pdfSpeichern];
      knopf.textContent = laeuft ? texte[0] : texte[1];
      if (laeuft) knopf.setAttribute('aria-busy', 'true');
      else knopf.removeAttribute('aria-busy');
    }
    const grund = { laden: TEXT.exportLaden, keinWebgl: TEXT.exportOhne3d, verloren: TEXT.exportOhne3d, bereit: null };
    zeigeHinweis(exportHinweis, grund[ansichtZustand]);
    zeigeRahmen(); // Ausgabe-Menü im Kopf: PDF/PNG erst mit fertiger 3D-Ansicht
  }

  function zeigeHinweis(el, text) {
    el.textContent = text ?? '';
    el.hidden = text === null;
  }

  function zeigeStepper(stepper, wert, laenge_m) {
    stepper.wert.textContent = String(wert);
    stepper.wert.setAttribute('aria-valuenow', String(wert));
    stepper.minus.disabled = wert <= stepper.min;
    stepper.plus.disabled = wert >= stepper.max;
    stepper.mass.textContent = formatiereLaenge(laenge_m);
  }

  function zeigeStatus() {
    const status = statusAnzeige(konfig, { ohne3d: ansichtZustand === 'keinWebgl' || ansichtZustand === 'verloren' });
    hinweis.textContent = status.text;
    hinweis.dataset.art = status.art;
    dachKnopf.textContent = status.dachKnopf.beschriftung;
    dachKnopf.disabled = !status.dachKnopf.aktiv;
    dachKnopf.dataset.variante = status.dachKnopf.variante;
    zeigeHinweis(dachHinweis, status.dachKnopf.hinweis);
    pvAuswahl.zeige(konfig);
    alleKnopf.disabled = !status.alleWaende.aktiv;
    zeigeHinweis(alleHinweis, status.alleWaende.hinweis);
  }

  function zeigeLagen() {
    const lagen = wandLagen(konfig);
    lagenKnoepfe.forEach((knopf, i) => {
      const gewaehlt = i + 1 === lagen;
      knopf.setAttribute('aria-checked', String(gewaehlt));
      knopf.tabIndex = gewaehlt ? 0 : -1;
      knopf.classList.toggle('sekundaer', !gewaehlt);
    });
    lagenHilfe.textContent = raumhoeheAussenText(konfig);
  }

  /** Geräte, Auswahl und Wandlagen in Grundriss, Heiztechnik-Abschnitt und Auswahlleiste. */
  function zeigeGeraeteStand() {
    const stand = { ausgewaehlt, wartungZeigen };
    schema.zeige(konfig, { ...stand, innenausbau: ausbau.planStand() });
    heiztechnik.zeige(konfig, { ...stand, rauchrohr: rauchrohrGewaehlt });
    ausbau.zeige(konfig);
    zeigeLagen();
    auswahlLeiste.hidden = ausgewaehlt === null;
    if (ausgewaehlt !== null) auswahlLeiste.textContent = auswahlLeisteText(geraetTyp(konfig, ausgewaehlt));
  }

  /** Zeigt den aktuellen Stand überall an (3D, Schema, Schriftfeld, Statusleiste, Stepper, Export). */
  function zeigeAlles() {
    // Nach einer Änderung kann das ausgewählte Gerät fehlen (Adresse gewechselt, entfernt).
    if (ausgewaehlt !== null && ausgewaehlt >= geraeteListe(konfig).length) ausgewaehlt = null;
    if (rauchrohrGewaehlt !== null && !rauchrohre(konfig).some((r) => r.kessel === rauchrohrGewaehlt)) rauchrohrGewaehlt = null;
    if (ansichtNutzbar()) ansicht.zeige(konfig);
    ansichtEl.setAttribute('aria-label', ansichtBeschreibung(konfig));
    zeigeGeraeteStand();
    schriftfeld.zeige(konfig, projektname, new Date());
    zeigeStatus();
    const s = berechneStueckliste(konfig);
    zeigeStepper(stepperX, konfig.rasterX, s.plattenLaenge_m);
    zeigeStepper(stepperZ, konfig.rasterZ, s.plattenBreite_m);
    zeigeAnsichtsBedienung();
    zeigeExport();
    zeigeRahmen();
  }

  function zeigeRahmen() {
    panel.zaehler('heiztechnik', programmStatus.zeige(konfig));
    panel.punkt('huelle', anzahlWaende(konfig) < kantenAbschnitte(konfig).length);
    programmkopf.zeige({ projektname, kopf: projektBereich.holeKopf(), stand: projektBereich.stand(), exportMoeglich: ansichtZustand === 'bereit' });
  }

  // ---------- Änderungen ----------
  /** Ansagen für Prüfhinweise, die durch die Änderung neu entstanden sind (DESIGN.md §16.4). */
  function neuePruefhinweise(vorher, nachher) {
    if (geraeteListe(nachher).length === 0) return [];
    const bekannt = new Set(pruefhinweisTexte(vorher).map((h) => h.text));
    return pruefhinweisTexte(nachher).filter((h) => !bekannt.has(h.text)).map((h) => `Prüfhinweis: ${h.text}`);
  }

  /**
   * Führt eine Änderung über die Logik aus. Wirft die Logik, bleibt der alte Zustand und M13 erscheint.
   * @param {(k: Konfiguration) => Konfiguration} aenderung
   * @param {(vorher: Konfiguration, nachher: Konfiguration) => { meldung?: Meldung|null, ansage?: string, aktion?: MeldungsAktion|null }} [rueckmeldung]
   * @returns {boolean} ob die Änderung gelungen ist
   */
  function aendere(aenderung, rueckmeldung = () => ({})) {
    const vorher = konfig;
    let nachher;
    try {
      nachher = aenderung(vorher);
    } catch (fehler) {
      console.error('Konfiguration konnte nicht geändert werden:', fehler);
      meldungen.zeige(meldungNachLogikFehler(fehler));
      return false;
    }
    konfig = nachher;
    schreibeAdresse(konfig);
    zeigeAlles();
    const { meldung = null, ansage: text = '', aktion = null } = rueckmeldung(vorher, nachher);
    if (meldung !== null) meldungen.zeige(meldung, aktion);
    const saetze = [text, ...neuePruefhinweise(vorher, nachher)].filter((satz) => satz !== '');
    if (saetze.length > 0) ansage.textContent = saetze.join(' ');
    return true;
  }

  function schalte(kantenId) {
    if (ausbau.kanteKlick(kantenId)) return;
    aendere((k) => schalteWand(k, kantenId), (vorher, nachher) => ({
      meldung: meldungNachWandwechsel(vorher, nachher, kantenId),
      ansage: ansageWand(nachher, kantenId),
    }));
  }

  function gleichesGeraet(a, b) {
    return a.modell === b.modell && a.x_dm === b.x_dm && a.z_dm === b.z_dm && a.drehung === b.drehung && a.gespiegelt === b.gespiegelt;
  }

  /** Index des ausgewählten Geräts im neuen Stand; entfallen → keine Auswahl. */
  function folgeAuswahl(vorher, nachher) {
    if (ausgewaehlt === null) return null;
    const gesucht = geraeteListe(vorher)[ausgewaehlt];
    const index = geraeteListe(nachher).findIndex((g) => gleichesGeraet(g, gesucht));
    return index === -1 ? null : index;
  }

  function aendereGroesse(dx, dz) {
    aendere((k) => {
      const neu = aendereRaster(k, k.rasterX + dx, k.rasterZ + dz);
      ausgewaehlt = folgeAuswahl(k, neu);
      return neu;
    }, (vorher, nachher) => ({
      // Entfallene Geräte (M18) gehen vor; die Wandmeldungen der Größenänderung kommen sonst wie gewohnt.
      meldung: meldungGeraeteEntfallen(vorher, nachher) ?? ausbau.meldungNachRaster(vorher, nachher) ?? meldungNachRasterwechsel(vorher, nachher),
      ansage: ansageRaster(nachher),
    }));
  }

  // ---------- Wandlagen und Geräte ----------
  function setzeLagenAuf(anzahl) {
    if (wandLagen(konfig) === anzahl) return;
    aendere((k) => setzeLagen(k, anzahl), (vorher, nachher) => ({ ansage: ansageLagen(nachher) }));
  }

  lagenKnoepfe.forEach((knopf, i) => {
    knopf.addEventListener('click', () => setzeLagenAuf(i + 1));
    knopf.addEventListener('keydown', (ereignis) => {
      const ziel = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: 2, ArrowDown: 2 }[ereignis.key];
      if (ziel === undefined) return;
      ereignis.preventDefault();
      lagenKnoepfe[ziel - 1].focus();
      setzeLagenAuf(ziel);
    });
  });

  function geraetTyp(k, index) {
    return geraeteNamen(k)[index];
  }

  /** Aktualisiert, was nur von Auswahl und Schalter abhängt; die 3D-Ansicht liest `zustand()` beim Zeigen. */
  function zeigeAuswahl() {
    if (ansichtNutzbar() && geraeteListe(konfig).length + innenwaendeListe(konfig).length + oeffnungenListe(konfig).length > 0) ansicht.zeige(konfig);
    zeigeGeraeteStand();
  }

  function waehleRauchrohr(kessel) {
    ausgewaehlt = null;
    ausbau.hebeAuf();
    rauchrohrGewaehlt = kessel;
    zeigeAuswahl();
    ansage.textContent = ansageRauchrohrGewaehlt(geraetTyp(konfig, kessel));
  }

  /** Höhe, Kaminort oder „Automatisch führen“ (rauchrohr null, Meldung mit Rückgängig, DESIGN §22.4). */
  function aendereRauchrohr(kessel, rauchrohr, art) {
    if (art === 'automatisch') {
      aendere((k) => setzeRauchrohr(k, kessel, null), (vorher) => ({
        meldung: { nr: 'M17', art: 'erfolg', text: rauchrohrNeuGefuehrt(geraetTyp(vorher, kessel)) },
        aktion: { text: TEXT.rueckgaengig, beiKlick: () => aendere(() => vorher) },
      }));
      return;
    }
    aendere((k) => setzeRauchrohr(k, kessel, rauchrohr), (vorher, nachher) => ({
      ansage: art === 'hoehe'
        ? ansageRohrhoehe(rauchrohre(nachher).find((r) => r.kessel === kessel).hoehe_m)
        : ansageKamin(kaminAbstand(nachher, kessel)),
    }));
  }

  function waehleGeraet(index) {
    if (index === ausgewaehlt) return;
    ausgewaehlt = index;
    if (index !== null) rauchrohrGewaehlt = null;
    if (index !== null) { ausbau.hebeAuf(); panel.zeige('heiztechnik'); }
    zeigeAuswahl();
    if (index !== null) ansage.textContent = ansageGeraet('ausgewaehlt', geraetTyp(konfig, index));
  }

  function schalteWartung(zeigen) {
    wartungZeigen = zeigen;
    zeigeAuswahl();
  }

  /**
   * Führt eine Geräte-Aktion der Logik aus; abgewiesen → M15/M16, die Konfiguration bleibt.
   * @param {'verschieben'|'drehen'|'einsetzen'} art
   * @param {string} typ
   * @param {(k: Konfiguration) => { ok: boolean, konfig: Konfiguration }} logik
   * @param {(vorher: Konfiguration, nachher: Konfiguration) => { ansage?: string }} rueckmeldung
   * @returns {boolean} ob die Aktion gelungen ist
   */
  function geraeteAktion(art, typ, logik, rueckmeldung) {
    let ergebnis;
    try {
      ergebnis = logik(konfig);
    } catch (fehler) {
      console.error('Geräte-Aktion fehlgeschlagen:', fehler);
      meldungen.zeige(meldungNachLogikFehler(fehler));
      return false;
    }
    if (!ergebnis.ok) {
      meldungen.zeige(meldungNachGeraeteAktion(konfig, ergebnis, art, typ));
      return false;
    }
    if (ergebnis.konfig === konfig) return true;
    return aendere(() => ergebnis.konfig, rueckmeldung);
  }

  /** Verteiler aus dem Reiter „Verteiler“ mit seinen echten Maßen ins Heizhaus (Simon, 21.12.2026). */
  function setzeGeplantenVerteiler(geplant) {
    const typ = 'Verteiler';
    geraeteAktion('einsetzen', typ, (k) => {
      const ergebnis = setzeVerteilerAusPlanung(k, geplant.masse);
      if (ergebnis.ok) ausgewaehlt = ergebnis.index;
      return ergebnis;
    }, (vorher) => ({
      meldung: { nr: 'M17', art: 'erfolg', text: 'Verteiler aus der Planung steht im Heizhaus. Ziehen Sie ihn an seinen Platz.' },
      aktion: { text: TEXT.rueckgaengig, beiKlick: () => aendere(() => vorher) },
      ansage: ansageGeraet('eingesetzt', typ),
    }));
  }

  function setzeGeraetEin(modell) {
    const typ = typName(modellInfo(modell).zeile);
    const neuerIndex = geraeteListe(konfig).length;
    geraeteAktion('einsetzen', typ, (k) => {
      const ergebnis = fuegeGeraetHinzu(k, modell);
      if (ergebnis.ok) ausgewaehlt = neuerIndex;
      return ergebnis;
    }, () => ({ ansage: ansageGeraet('eingesetzt', typ) }));
  }

  function verschiebeAuf(index, x_dm, z_dm) {
    ausgewaehlt = index;
    geraeteAktion('verschieben', geraetTyp(konfig, index), (k) => verschiebeGeraet(k, index, x_dm, z_dm), (vorher, nachher) => ({
      ansage: ansagePosition(nachher, index),
    }));
    // Auch bei einer abgewiesenen Verschiebung ist das Gerät jetzt ausgewählt.
    zeigeAuswahl();
  }

  function schiebeAuswahl(richtung, gross) {
    if (ausgewaehlt === null) return;
    const geraet = geraeteListe(konfig)[ausgewaehlt];
    const { dx_dm, dz_dm } = pfeilVerschiebung(richtung, gross);
    verschiebeAuf(ausgewaehlt, geraet.x_dm + dx_dm, geraet.z_dm + dz_dm);
  }

  function drehe() {
    if (ausgewaehlt === null) return;
    const index = ausgewaehlt;
    const typ = geraetTyp(konfig, index);
    geraeteAktion('drehen', typ, (k) => dreheGeraet(k, index), () => ({ ansage: ansageGeraet('gedreht', typ) }));
  }

  function spiegle() {
    if (ausgewaehlt === null) return;
    const index = ausgewaehlt;
    const typ = geraetTyp(konfig, index);
    // Spiegeln wird nie abgewiesen; die Art zählt nur für die Meldung einer Abweisung.
    geraeteAktion('drehen', typ, (k) => spiegleGeraet(k, index), () => ({ ansage: ansageGeraet('gespiegelt', typ) }));
  }

  /** Rückgängig (M17): unverändert seitdem → alter Stand; sonst das Gerät an der alten Stelle der Liste einfügen. */
  function stelleGeraetWiederHer({ vorher, nachher, geraet, index, typ }) {
    let gelungen;
    if (konfig === nachher) {
      ausgewaehlt = index;
      gelungen = aendere(() => vorher, () => ({ ansage: ansageGeraet('eingesetzt', typ) }));
    } else {
      const stelle = Math.min(index, geraeteListe(konfig).length);
      gelungen = geraeteAktion('einsetzen', typ, (k) => {
        const ergebnis = fuegeGeraetEin(k, geraet, stelle);
        if (ergebnis.ok) ausgewaehlt = stelle;
        return ergebnis;
      }, () => ({ ansage: ansageGeraet('eingesetzt', typ) }));
    }
    // Die Meldung mit dem Knopf verschwindet; der Fokus soll auf der wiederhergestellten Zeile landen (DESIGN.md §21.4).
    if (gelungen && ausgewaehlt !== null) heiztechnik.fokusiereZeile(ausgewaehlt);
  }

  /**
   * Entfernt ein Gerät. Ohne Index das ausgewählte (Knopf „Entfernen“, Entf), mit Index genau diese Zeile (×):
   * ein anderes ausgewähltes Gerät bleibt dann ausgewählt, auch wenn sein Index nachrückt (DESIGN.md §21.4).
   * @param {number} [zeile]
   */
  function entferne(zeile) {
    const ueberKreuz = zeile !== undefined;
    const index = ueberKreuz ? zeile : ausgewaehlt;
    if (index === null) return;
    const anzahl = geraeteListe(konfig).length;
    if (!Number.isInteger(index) || index < 0 || index >= anzahl) {
      throw new RangeError(`Gerät ${String(index)} gibt es nicht, im Haus sind ${anzahl}.`);
    }
    const geraet = geraeteListe(konfig)[index];
    const typ = geraetTyp(konfig, index);
    const vorherAusgewaehlt = ausgewaehlt;
    rauchrohrGewaehlt = null;
    if (vorherAusgewaehlt === index) ausgewaehlt = null;
    else if (vorherAusgewaehlt !== null && vorherAusgewaehlt > index) ausgewaehlt = vorherAusgewaehlt - 1;
    const gelungen = aendere((k) => entferneGeraet(k, index), (vorher, nachher) => ({
      meldung: meldungGeraetEntfernt(typ),
      ansage: ansageGeraet('entfernt', typ),
      aktion: { text: TEXT.rueckgaengig, beiKlick: () => stelleGeraetWiederHer({ vorher, nachher, geraet, index, typ }) },
    }));
    if (!gelungen) {
      ausgewaehlt = vorherAusgewaehlt;
      return;
    }
    // Fokus auf das nachrückende Gerät, sonst auf das davor, sonst auf „Gerät wählen“ (DESIGN.md §21.4).
    const rest = anzahl - 1;
    if (rest === 0) heiztechnik.fokusiereAuswahl();
    else if (ueberKreuz) heiztechnik.fokusiereKreuz(Math.min(index, rest - 1));
    else heiztechnik.fokusiereZeile(Math.min(index, rest - 1));
  }

  /** Lösungsknöpfe der Prüfhinweise (P2, P3, P4). */
  function loeseHinweis({ art, index }) {
    if (art === 'zwei-lagen') {
      setzeLagenAuf(2);
    } else {
      let vorschlag;
      let typ;
      try {
        const kessel = modellInfo(geraeteListe(konfig)[index].modell);
        const modell = art === 'multizyklon' ? kessel.multizyklon : kessel.aschebehaelter;
        typ = typName(modellInfo(modell).zeile);
        vorschlag = art === 'multizyklon' ? vorschlagMultizyklon(konfig, index) : vorschlagAschebehaelter(konfig, index);
      } catch (fehler) {
        console.error('Vorschlag für den Prüfhinweis fehlgeschlagen:', fehler);
        meldungen.zeige(meldungNachLogikFehler(fehler));
        return;
      }
      if (vorschlag === null) {
        meldungen.zeige(meldungNachGeraeteAktion(konfig, { ok: false, grund: 'kein-platz', mit: null }, 'einsetzen', typ));
      } else {
        const stelle = geraeteListe(konfig).length;
        geraeteAktion('einsetzen', typ, (k) => fuegeGeraetEin(k, vorschlag, stelle), () => ({ ansage: ansageGeraet('eingesetzt', typ) }));
      }
    }
    // Der Lösungsknopf ist verschwunden; der Fokus soll nicht verloren gehen.
    heiztechnik.fokusiereAuswahl();
  }

  function springeZuSpeichern() {
    panel.zeige('huelle');
    // scrollIntoView gibt es nicht in jedem Umfeld (Test-DOM); focus() scrollt im Browser ohnehin.
    if (typeof speichernAbschnitt.scrollIntoView === 'function') speichernAbschnitt.scrollIntoView({ block: 'start' });
    projektEingabe.focus();
  }

  auswahlLeiste.addEventListener('click', () => heiztechnik.fokusiereWerkzeuge());

  for (const [stepper, dx, dz] of [[stepperX, 1, 0], [stepperZ, 0, 1]]) {
    stepper.minus.addEventListener('click', () => aendereGroesse(-dx, -dz));
    stepper.plus.addEventListener('click', () => aendereGroesse(dx, dz));
    stepper.wert.addEventListener('keydown', (ereignis) => {
      const richtung = { ArrowUp: 1, ArrowDown: -1 }[ereignis.key];
      if (richtung === undefined) return;
      ereignis.preventDefault();
      // An der Grenze passiert nichts (wie beim gesperrten Knopf), statt eine Fehlermeldung zu zeigen.
      const knopf = richtung === 1 ? stepper.plus : stepper.minus;
      if (!knopf.disabled) aendereGroesse(richtung * dx, richtung * dz);
    });
  }

  alleKnopf.addEventListener('click', () => {
    const gelungen = aendere(setzeAlleWaende, (vorher, nachher) => ({
      ansage: ansageAlleWaende(anzahlWaende(nachher) - anzahlWaende(vorher), nachher),
    }));
    // Danach ist der Knopf gesperrt; der Fokus geht zum nächsten Schritt statt verloren (DESIGN.md §4 A10).
    if (gelungen) dachKnopf.focus();
  });

  dachKnopf.addEventListener('click', () => {
    aendere((k) => setzeDach(k, !k.dach), (vorher, nachher) => ({
      ansage: nachher.dach ? TEXT.dachAufgesetzt : TEXT.dachAbgenommen,
    }));
  });

  projektEingabe.addEventListener('input', () => {
    projektname = normiereProjektname(projektEingabe.value);
    projektZaehlerEl.textContent = projektZaehler(projektEingabe.value.length);
    schriftfeld.zeige(konfig, projektname, new Date());
    zeigeRahmen();
  });

  async function exportieren(art) {
    if (exportLaeuft !== null || ansichtZustand !== 'bereit') return;
    exportLaeuft = art;
    zeigeExport();
    const datum = new Date();
    try {
      const dateiname = exportDateiname(art, konfig.rasterX, konfig.rasterZ, datum);
      const zusatz = exportZusatz(konfig, TEXT.pruefgrenzen, projektZeilen(projektBereich.holeKopf()));
      await exportiere(
        art,
        ansicht.bildAufnehmen(exportAufnahmeVorgabe(inhaltAusZusatz(zusatz))),
        schriftfeldKopf(konfig, datum, projektname),
        stuecklistenZeilen(berechneStueckliste(konfig)),
        dateiname,
        undefined,
        zusatz,
      );
      meldungen.zeige(meldungNachExport({ ok: true, art, dateiname }));
    } catch (fehler) {
      console.error(`Export ${art.toUpperCase()} fehlgeschlagen:`, fehler);
      meldungen.zeige(meldungNachExport({ ok: false, art, code: fehler?.code }));
    } finally {
      exportLaeuft = null;
      zeigeExport();
    }
  }
  pngKnopf.addEventListener('click', () => { exportieren('png'); });
  pdfKnopf.addEventListener('click', () => { exportieren('pdf'); });

  zuruecksetzenKnopf.addEventListener('click', () => { if (ansichtNutzbar()) ansicht.kameraZuruecksetzen(); });
  draufsichtKnopf.addEventListener('click', () => { if (ansichtNutzbar()) ansicht.draufsicht(); });

  // ---------- 3D-Ansicht ----------
  function zeigeVorschau(vorschau) {
    if (vorschau === null) {
      schild.hidden = true;
      return;
    }
    schild.textContent = schildText(konfig, vorschau.kantenId, vorschau.art);
    schild.style.left = `${vorschau.x_px + SCHILD_ABSTAND_px}px`;
    schild.style.top = `${vorschau.y_px + SCHILD_ABSTAND_px}px`;
    schild.hidden = false;
  }

  function zeigeGeraeteVorschau(vorschau) {
    if (vorschau === null || vorschau.index >= geraeteListe(konfig).length) {
      schild.hidden = true;
      return;
    }
    schild.textContent = geraeteSchild(konfig, vorschau.index);
    schild.style.left = `${vorschau.x_px + SCHILD_ABSTAND_px}px`;
    schild.style.top = `${vorschau.y_px + SCHILD_ABSTAND_px}px`;
    schild.hidden = false;
  }

  function starteAnsicht() {
    ansichtNummer += 1;
    const nummer = ansichtNummer;
    const aktuell = () => nummer === ansichtNummer;
    ansichtZustand = 'laden';
    zeigeErsatz('laden');
    let neu;
    try {
      neu = erzeugeAnsicht(ansichtEl, {
        verdeckung: () => verdeckungFuer(aktuelleAnordnung),
        aufstellung: {
          zustand: () => ({
            ausgewaehlt, wartungZeigen, ausbau: rauchrohrGewaehlt === null ? ausbau.auswahl() : { art: 'rauchrohr', index: rauchrohrGewaehlt },
          }),
          beiAuswahl: (index) => { if (aktuell()) waehleGeraet(index); },
          beiVerschieben: ({ index, x_dm, z_dm }) => { if (aktuell()) verschiebeAuf(index, x_dm, z_dm); },
          beiGeraetVorschau: (vorschau) => { if (aktuell()) zeigeGeraeteVorschau(vorschau); },
        },
      });
    } catch (fehler) {
      console.error('3D-Ansicht nicht verfügbar:', fehler);
      ansicht = null;
      ansichtZustand = 'keinWebgl';
      zeigeErsatz('keinWebgl');
      return;
    }
    ansicht = neu;
    bedienhinweis.hidden = false;
    neu.beiKantenKlick((kantenId) => { if (aktuell()) schalte(kantenId); });
    neu.beiMehrdeutig(() => { if (aktuell()) meldungen.zeige(meldungMehrdeutig()); });
    neu.beiVorschau((vorschau) => { if (aktuell()) zeigeVorschau(vorschau); });
    neu.beiKameraBewegung(() => { if (aktuell()) bedienhinweis.hidden = true; });
    neu.beiVerloren(() => {
      if (!aktuell()) return;
      ansichtZustand = 'verloren';
      zeigeVorschau(null);
      zeigeErsatz('verloren');
      zeigeStatus();
      zeigeAnsichtsBedienung();
      zeigeExport();
    });
    // `bereit` bleibt offen, wenn die Ansicht vor dem ersten Bild entsorgt wird oder den Kontext verliert;
    // daran hängt nur die Freigabe des Exports, alles andere läuft, ohne darauf zu warten.
    neu.bereit.then(() => {
      if (!aktuell() || ansichtZustand !== 'laden') return;
      ansichtZustand = 'bereit';
      zeigeErsatz(null);
      zeigeStatus();
      zeigeExport();
      // Wird laut Schnittstelle nie abgelehnt; ein Fehlschlag wird dort nur gewarnt (ARCHITEKTUR.md §5).
      ladePdfModulVor();
    });
  }

  function neuStarten() {
    if (ansicht !== null) ansicht.entsorge();
    ansicht = null;
    starteAnsicht();
    zeigeAlles();
  }

  /** Übernimmt einen gelesenen Adress-Stand wie beim Start (AE-16). */
  function uebernimmAdresse({ konfig: gelesen, status, entfallen = [] }) {
    konfig = gelesen;
    ausgewaehlt = null;
    rauchrohrGewaehlt = null;
    ausbau.hebeAuf();
    // Ungültig → bereinigen; gültig → kanonische Schreibweise. Leer bleibt leer bis zur ersten Änderung.
    if (status !== 'leer') schreibeAdresse(konfig);
    zeigeAlles();
    const meldung = meldungNachAdresse(status, entfallen);
    if (meldung !== null) meldungen.zeige(meldung);
  }

  /** Projektdatei geöffnet: Projektname setzen, Heizhaus wie einen Link übernehmen (gleiche Prüfung, gleiche Meldung). */
  function oeffneProjekt({ projektname: name, adresse }) {
    projektEingabe.value = name;
    projektname = normiereProjektname(name);
    projektZaehlerEl.textContent = projektZaehler(name.length);
    uebernimmAdresse(adresse);
  }

  // Eine Oberfläche, deren Wurzel nicht mehr im Dokument hängt, darf die Adresse nicht mehr umschreiben.
  window.addEventListener('hashchange', () => {
    if (wurzel.isConnected) uebernimmAdresse(liesAdresse());
  });
  window.addEventListener('resize', () => {
    if (!wurzel.isConnected) return;
    schema.neuVermessen();
    if (ansichtZustand === 'keinWebgl') zeigeErsatz('keinWebgl');
  });

  // ---------- Start ----------
  ordneAn();
  starteAnsicht();
  uebernimmAdresse(start);
  projektBereich.merkeStand();
  zeigeRahmen();
  bieteGeplantenVerteilerAn(geraeteListe(konfig), meldungen, setzeGeplantenVerteiler);

  return {
    holeKonfiguration: () => konfig,
    holeProjektname: () => projektname,
  };
}
