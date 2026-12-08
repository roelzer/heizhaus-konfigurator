// Bedienzustand des Innenausbaus (DESIGN §22.2, §22.3, §22.7): Modi „Wand ziehen“ und „An Wand setzen“, Esc,
// Auswahl von Innenwand/Öffnung und alle Änderungen über die Logik (§6.3). Änderungen laufen über `aendere`
// der App (Adresse, Anzeige, Fehler M13); Rückgängig = vorige Konfiguration.
import { innenwaendeListe, oeffnungenListe, innenwandLaenge_m } from '../logik/ausbau-daten.js';
import { normiereInnenwand } from '../logik/innenausbau.js';
import {
  fuegeInnenwandHinzu, verschiebeInnenwand, aendereInnenwandLaenge, entferneInnenwand,
  fuegeOeffnungHinzu, verschiebeOeffnung, entferneOeffnung, innenwaendeMaxAnzahl, oeffnungenMaxAnzahl,
  wandBisWand, dreheInnenwand,
} from '../logik/konfiguration.js';
import { pfeilVerschiebung } from './aufstellung-plan.js';
import { gummibandWand, mitteAufWand_dm, schiebeVorzeichen } from './ausbau-plan.js';
import { erzeugeAusbauAbschnitt, oeffnungDaten } from './ausbau-dom.js';
import { TEXT } from './oberflaechen-texte.js';
import {
  AUSBAU_TEXT, geraeteNamen, meldungInnenwand, meldungOeffnung, meldungInnenwandEntfernt, meldungOeffnungEntfernt,
  meldungAusbauEntfallen, ansageInnenwandEingefuegt, ansageOeffnungGesetzt, meldungInnenwandEingepasst,
} from './ausbau-texte.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./ausbau-dom.js').AusbauAuswahl} AusbauAuswahl */
/** @typedef {import('./ausbau-dom.js').AusbauStand} AusbauStand */

const DM_JE_M = 10;
const { innenwandMin_m } = tokens.innenausbau3d;
const bezeichnung = (modell) => oeffnungDaten(modell).bezeichnung;
const anzahlAusbau = (k) => innenwaendeListe(k).length + oeffnungenListe(k).length;

/**
 * @param {string} idPraefix
 * @param {{
 *   holeKonfig(): Konfiguration,
 *   aendere(aenderung: (k: Konfiguration) => Konfiguration, rueckmeldung?: Function): boolean,
 *   melde(meldung: { nr: string, art: string, text: string }): void,
 *   sage(text: string): void,
 *   zeigeNeu(): void,
 *   beiAuswahl(): void,
 *   beiZuSpeichern(): void
 * }} app  `beiAuswahl` hebt Geräte- und Rauchrohr-Auswahl auf (nur eine Auswahl gleichzeitig)
 */
export function erzeugeAusbauSteuerung(idPraefix, app) {
  /** @type {'wand' | 'oeffnung' | null} */
  let modus = null;
  /** @type {AusbauAuswahl | null} */
  let gewaehlt = null;
  let zugStart = null;
  let modell = null;

  /**
   * Führt eine Logik-Änderung mit AusbauErgebnis aus; abgewiesen → Meldung, Stand bleibt.
   * `beiErfolg` setzt den Bedienzustand vor dem Neuzeichnen (aendere zeichnet gleich danach).
   */
  function fuehreAus(logik, beiAbgewiesen, beiErfolg = () => {}, rueckmeldung = () => ({})) {
    let abgewiesen = null;
    let vorher = null;
    const gelungen = app.aendere((k) => {
      vorher = k;
      const e = logik(k);
      if (!e.ok) {
        abgewiesen = e;
        return k;
      }
      beiErfolg(e.konfig);
      return e.konfig;
    }, (v, n) => (abgewiesen === null ? rueckmeldung(v, n) : {}));
    if (abgewiesen !== null) app.melde(beiAbgewiesen(abgewiesen, vorher));
    return gelungen && abgewiesen === null;
  }

  const meldeWand = (e, k) => meldungInnenwand(e, geraeteNamen(k), innenwaendeMaxAnzahl(), innenwandMin_m);
  const meldeOeffnung = (name) => (e, k) => meldungOeffnung(e, name, oeffnungenListe(k).map((o) => bezeichnung(o.modell)), oeffnungenMaxAnzahl());

  function beendeWandZiehen() {
    modus = null;
    zugStart = null;
    app.zeigeNeu();
    abschnitt.fokusiereWandZiehen();
    app.sage(AUSBAU_TEXT.wandZiehenBeendet);
  }

  function starteModus(neu) {
    modus = neu;
    zugStart = null;
    gewaehlt = null;
    app.beiAuswahl();
    app.zeigeNeu();
  }

  function setzeOeffnung(wandId) {
    const name = bezeichnung(modell);
    fuehreAus(
      (k) => fuegeOeffnungHinzu(k, { modell, wand: wandId, pos_dm: mitteAufWand_dm(k, wandId) }),
      meldeOeffnung(name),
      (neu) => {
        modus = null;
        gewaehlt = { art: 'oeffnung', index: oeffnungenListe(neu).length - 1 };
      },
      () => ({ ansage: ansageOeffnungGesetzt(name) }),
    );
  }

  function waehle(auswahl) {
    modus = null;
    zugStart = null;
    gewaehlt = auswahl;
    app.beiAuswahl();
    app.zeigeNeu();
  }

  function schiebeOeffnungAuf(index, pos_dm) {
    const name = bezeichnung(oeffnungenListe(app.holeKonfig())[index].modell);
    // Vor dem Wandanfang kann die Mitte nicht liegen; die Logik würde das als Programmfehler ablehnen.
    if (pos_dm < 0) {
      app.melde(meldungOeffnung({ grund: 'aussen' }, name, [], oeffnungenMaxAnzahl()));
      return;
    }
    fuehreAus((k) => verschiebeOeffnung(k, index, pos_dm), meldeOeffnung(name));
  }

  const abschnitt = erzeugeAusbauAbschnitt(idPraefix, {
    beiWandZiehen: () => (modus === 'wand' ? beendeWandZiehen() : starteModus('wand')),
    beiWandEinfuegen: (wand) => fuehreAus((k) => fuegeInnenwandHinzu(k, wand), meldeWand, () => {}, (v, n) => ({
      ansage: ansageInnenwandEingefuegt(innenwaendeListe(n).length - 1, innenwandLaenge_m(normiereInnenwand(wand))),
    })),
    beiWahl: (auswahl) => waehle(auswahl),
    beiInnenwandSchieben: (richtung, gross) => {
      const { dx_dm, dz_dm } = pfeilVerschiebung(richtung, gross);
      const { index } = gewaehlt;
      fuehreAus((k) => {
        const w = innenwaendeListe(k)[index];
        return verschiebeInnenwand(k, index, w.x1_dm + dx_dm, w.z1_dm + dz_dm);
      }, meldeWand);
    },
    beiInnenwandEinpassen: (drehen) => {
      const { index } = gewaehlt;
      fuehreAus((k) => (drehen ? dreheInnenwand(k, index) : wandBisWand(k, index)), meldeWand, () => {}, (vorher, nachher) => ({
        meldung: meldungInnenwandEingepasst(index, innenwandLaenge_m(innenwaendeListe(nachher)[index]), drehen, nachher !== vorher),
        aktion: nachher === vorher ? null : { text: TEXT.rueckgaengig, beiKlick: () => app.aendere(() => vorher) },
      }));
    },
    beiInnenwandLaenge: (laenge_dm) => fuehreAus((k) => aendereInnenwandLaenge(k, gewaehlt.index, laenge_dm), meldeWand),
    beiInnenwandEntfernen: (index) => {
      const mitOeffnungen = oeffnungenListe(app.holeKonfig()).filter((o) => o.wand === `innen-${index}`).length;
      app.aendere((k) => {
        gewaehlt = null;
        return entferneInnenwand(k, index);
      }, (vorher) => ({
        meldung: meldungInnenwandEntfernt(index, mitOeffnungen),
        aktion: { text: TEXT.rueckgaengig, beiKlick: () => app.aendere(() => vorher) },
      }));
    },
    beiAnWandSetzen: (neuesModell) => {
      modell = neuesModell;
      starteModus('oeffnung');
    },
    beiHierSetzen: (neuesModell, wandId) => {
      modell = neuesModell;
      setzeOeffnung(wandId);
    },
    beiOeffnungSchieben: (rechts, gross) => {
      const o = oeffnungenListe(app.holeKonfig())[gewaehlt.index];
      const schritt = (gross ? 10 : 1) * (rechts ? 1 : -1) * schiebeVorzeichen(o.wand);
      schiebeOeffnungAuf(gewaehlt.index, o.pos_dm + schritt);
    },
    beiOeffnungAbstand: (abstand_m) => {
      const o = oeffnungenListe(app.holeKonfig())[gewaehlt.index];
      schiebeOeffnungAuf(gewaehlt.index, Math.round((abstand_m + oeffnungDaten(o.modell).breite_m / 2) * DM_JE_M));
    },
    beiOeffnungEntfernen: (index) => {
      const name = bezeichnung(oeffnungenListe(app.holeKonfig())[index].modell);
      app.aendere((k) => {
        gewaehlt = null;
        return entferneOeffnung(k, index);
      }, (vorher) => ({
        meldung: meldungOeffnungEntfernt(name),
        aktion: { text: TEXT.rueckgaengig, beiKlick: () => app.aendere(() => vorher) },
      }));
    },
    beiZuSpeichern: () => app.beiZuSpeichern(),
  });

  // Esc gilt im ganzen Dokument, solange diese Oberfläche angezeigt wird (§22.2 „Abbrechen“).
  document.addEventListener('keydown', (ereignis) => {
    if (ereignis.key !== 'Escape' || modus === null || !abschnitt.element.isConnected) return;
    ereignis.preventDefault();
    if (zugStart !== null) {
      zugStart = null;
      app.zeigeNeu();
    } else if (modus === 'wand') {
      beendeWandZiehen();
    } else {
      modus = null;
      app.zeigeNeu();
    }
  });

  return {
    element: abschnitt.element,
    /** @param {Konfiguration} konfig */
    zeige(konfig) {
      // Nach Änderungen (Größe, Adresse, Entfernen) kann die Auswahl fehlen.
      const liste = gewaehlt?.art === 'innenwand' ? innenwaendeListe(konfig) : oeffnungenListe(konfig);
      if (gewaehlt !== null && gewaehlt.index >= liste.length) gewaehlt = null;
      abschnitt.zeige(konfig, { modus, gewaehlt, zugStart });
    },
    /** @returns {AusbauStand} für den Grundriss */
    planStand: () => ({ modus, gewaehlt, zugStart }),
    /** @returns {AusbauAuswahl | null} für `zustand().ausbau` */
    auswahl: () => gewaehlt,
    /** Eine andere Auswahl (Gerät, Rauchrohr) beginnt: Modus und Auswahl hier enden, ohne Neuzeichnen. */
    hebeAuf() {
      modus = null;
      zugStart = null;
      gewaehlt = null;
    },
    /** Klick/Tipp im Grundriss im Modus „Wand ziehen“: erst Start, dann Ende (§22.2). */
    planPunkt(punkt) {
      if (modus !== 'wand') return;
      if (zugStart === null) {
        zugStart = punkt;
        app.zeigeNeu();
        return;
      }
      const wand = gummibandWand(zugStart, punkt);
      if (wand === null) return;
      if (innenwandLaenge_m(normiereInnenwand(wand)) < innenwandMin_m) {
        app.melde(meldeWand({ grund: 'kurz' }, app.holeKonfig()));
        return;
      }
      fuehreAus((k) => fuegeInnenwandHinzu(k, wand), meldeWand, () => { zugStart = null; }, (v, n) => ({
        ansage: ansageInnenwandEingefuegt(innenwaendeListe(n).length - 1, innenwandLaenge_m(normiereInnenwand(wand))),
      }));
    },
    /** Klick auf eine Innenwand im Grundriss: im Platziermodus dorthin setzen, sonst auswählen. */
    innenwandKlick(index) {
      if (modus === 'oeffnung') setzeOeffnung(`innen-${index}`);
      else if (modus === null) waehle({ art: 'innenwand', index });
    },
    oeffnungKlick(index) {
      if (modus === null) waehle({ art: 'oeffnung', index });
    },
    /**
     * Klick auf eine Außenwand-Kante: im Platziermodus setzt er die Öffnung, im Modus „Wand ziehen“ zählt nur
     * der Punkt im Grundriss. @returns {boolean} ob der Klick hier verbraucht wurde (dann kein Umschalten)
     */
    kanteKlick(kantenId) {
      const verbraucht = modus !== null;
      if (modus === 'oeffnung') setzeOeffnung(kantenId);
      return verbraucht;
    },
    /** M22: Innenwände/Öffnungen, die eine Größenänderung entfernt hat. */
    meldungNachRaster: (vorher, nachher) => meldungAusbauEntfallen(anzahlAusbau(vorher) - anzahlAusbau(nachher)),
  };
}
