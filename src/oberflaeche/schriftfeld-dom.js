// Schriftfeld am Bildschirm (design/vorgabe.md §6 „Schriftfeld“): echte Tabelle mit Kopf
// (Projektzeile, Datum, Kennung) und den 7 Zeilen der Stückliste aus der Logik. Auftrag 2 (DESIGN.md §16.5, §20.6)
// fügt die Zeile „Wandlagen“, den Geräteblock, die Prüfhinweis-Zeile und den festen Prüfgrenzen-Hinweis hinzu.
import {
  berechneStueckliste, stuecklistenZeilen, schriftfeldKopf, wandlagenZeile, geraeteZeilen,
} from '../logik/stueckliste.js';
import { pruefhinweise } from '../logik/aufstellung.js';
import { innenwaendeListe, oeffnungenListe } from '../logik/ausbau-daten.js';
import { geraeteTitel, typName } from '../export/schriftfeld.js';
import {
  geraeteNamen, nummerierterTitel, innenausbauZeile,
} from './ausbau-texte.js';
import { TEXT, weitereText, offenText } from './oberflaechen-texte.js';
import { element } from './dom.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

/** Wie lange eine geänderte Zeile hell hinterlegt bleibt (design/vorgabe.md §6, tokens.bewegung). */
const HERVORHEBUNG_ms = tokens.bewegung.hervorhebung_ms;
/** Mehr Geräte als hier kommen als „und n weitere“ (tokens.masse.schriftfeldGeraeteMaxBildschirm). */
const GERAETE_MAX = tokens.masse.schriftfeldGeraeteMaxBildschirm;

/**
 * Baut das Schriftfeld; `zeige` füllt es neu und hebt geänderte Zeilen kurz hervor.
 * @returns {{ element: HTMLElement, zeige(konfig: Konfiguration, projektname: string, datum: Date): void }}
 */
export function erzeugeSchriftfeld() {
  const projekt = element('th', { colspan: 2, scope: 'col', 'data-test': 'schriftfeld-projekt', dir: 'auto', class: 'schriftfeld-projekt' });
  const datum = element('span', { class: 'schriftfeld-datum' });
  const kennung = element('span', { class: 'schriftfeld-kennung' });
  const kopf = element('thead', {}, [
    element('tr', {}, [projekt]),
    // Zelle über beide Spalten, darin die Zeile: so läuft die Linie unter dem Kopf über die ganze Breite (T5).
    element('tr', {}, [element('td', { colspan: 2, class: 'schriftfeld-meta' }, [
      element('div', { class: 'schriftfeld-meta-zeile' }, [datum, kennung]),
    ])]),
  ]);
  const koerper = element('tbody');
  // Geräteblock und Prüfhinweis-Zeile gibt es nur, wenn sie etwas zu sagen haben; der Prüfgrenzen-Hinweis immer.
  const geraeteBlock = element('tbody', { 'data-test': 'schriftfeld-geraete' });
  const hinweisWert = element('td', { class: 'schriftfeld-wert schriftfeld-warnung' });
  const hinweisBlock = element('tbody', {}, [element('tr', { 'data-test': 'schriftfeld-pruefhinweise' }, [
    element('th', { scope: 'row', text: TEXT.wartungPruefhinweise }),
    hinweisWert,
  ])]);
  // Innenausbau am Bildschirm als eine zusammengefasste Zeile (§22.6), eigene Kennung neben den 7 „zeile-…“.
  // Eine Zelle über beide Spalten wie bei den Geräten: in der Wertspalte passte der Text nicht in die Breite.
  const innenausbauZelle = element('td', { colspan: 2, class: 'schriftfeld-geraet' });
  const innenausbauBlock = element('tbody', {}, [element('tr', { 'data-test': 'schriftfeld-innenausbau' }, [innenausbauZelle])]);
  const grenzenBlock = element('tbody', {}, [element('tr', {}, [
    element('td', { colspan: 2, class: 'schriftfeld-grenzen', 'data-test': 'pruefgrenzen', text: TEXT.pruefgrenzen }),
  ])]);
  const tabelle = element('table', { 'data-test': 'schriftfeld', class: 'schriftfeld' }, [kopf, koerper, grenzenBlock]);
  let mitGeraeten = false;
  let mitHinweisen = false;
  let mitInnenausbau = false;

  /** @type {Map<string, { zeile: HTMLElement, wert: HTMLElement, timer: number }>} */
  const zeilen = new Map();

  function zeileFuer(schluessel, bezeichnung, kennung = `zeile-${schluessel}`) {
    let eintrag = zeilen.get(schluessel);
    if (!eintrag) {
      const wert = element('td', { class: 'schriftfeld-wert' });
      const zeile = element('tr', { 'data-test': kennung }, [
        element('th', { scope: 'row', text: bezeichnung }),
        wert,
      ]);
      koerper.append(zeile);
      eintrag = { zeile, wert, timer: 0 };
      zeilen.set(schluessel, eintrag);
    }
    return eintrag;
  }

  function hebeHervor(eintrag) {
    clearTimeout(eintrag.timer);
    eintrag.zeile.classList.add('hervorgehoben');
    eintrag.timer = setTimeout(() => eintrag.zeile.classList.remove('hervorgehoben'), HERVORHEBUNG_ms);
  }

  function setzeWert(z, kennung) {
    const istNeu = !zeilen.has(z.schluessel);
    const eintrag = zeileFuer(z.schluessel, z.bezeichnung, kennung);
    if (eintrag.wert.textContent !== z.wert) {
      eintrag.wert.textContent = z.wert;
      if (!istNeu) hebeHervor(eintrag);
    }
    return eintrag;
  }

  function zeigeGeraeteBlock(konfig) {
    const liste = geraeteZeilen(konfig);
    const namen = geraeteNamen(konfig);
    const sichtbar = liste.slice(0, GERAETE_MAX);
    const zeile = (text, klasse) => element('tr', {}, [element('td', { colspan: 2, class: klasse, text })]);
    geraeteBlock.replaceChildren(
      zeile(TEXT.heiztechnikKopf, 'schriftfeld-block-kopf'),
      ...sichtbar.map((z, i) => zeile(nummerierterTitel(geraeteTitel(z), namen[i], typName(z)), 'schriftfeld-geraet')),
      ...(liste.length > sichtbar.length ? [zeile(weitereText(liste.length - sichtbar.length), 'schriftfeld-geraet schriftfeld-weitere')] : []),
    );
  }

  return {
    element: tabelle,
    zeige(konfig, projektname, jetzt) {
      const k = schriftfeldKopf(konfig, jetzt, projektname);
      projekt.textContent = k.projekt;
      projekt.title = k.projekt;
      datum.textContent = k.datum;
      kennung.textContent = k.kennung;
      const stueckliste = berechneStueckliste(konfig);
      for (const z of stuecklistenZeilen(stueckliste)) setzeWert(z);
      // „Wandlagen“ gehört direkt unter das Plattenmaß; eine eigene Kennung, damit genau 7 „zeile-…“ bleiben.
      const neu = !zeilen.has('wandlagen');
      const lagen = setzeWert(wandlagenZeile(stueckliste), 'schriftfeld-wandlagen');
      if (neu) zeilen.get('plattenmass').zeile.after(lagen.zeile);

      const hatGeraete = geraeteZeilen(konfig).length > 0;
      if (hatGeraete) zeigeGeraeteBlock(konfig);
      const offen = hatGeraete ? pruefhinweise(konfig).length : 0;
      hinweisWert.textContent = offen > 0 ? offenText(offen) : '';
      const anzahlInnenwaende = innenwaendeListe(konfig).length;
      const oeffnungen = oeffnungenListe(konfig).length;
      const hatInnenausbau = anzahlInnenwaende + oeffnungen > 0;
      innenausbauZelle.textContent = hatInnenausbau ? innenausbauZeile(anzahlInnenwaende, oeffnungen) : '';
      if (hatGeraete !== mitGeraeten || (offen > 0) !== mitHinweisen || hatInnenausbau !== mitInnenausbau) {
        mitGeraeten = hatGeraete;
        mitHinweisen = offen > 0;
        mitInnenausbau = hatInnenausbau;
        tabelle.replaceChildren(
          kopf, koerper, ...(mitInnenausbau ? [innenausbauBlock] : []), ...(mitGeraeten ? [geraeteBlock] : []),
          ...(mitHinweisen ? [hinweisBlock] : []), grenzenBlock,
        );
      }
    },
  };
}
