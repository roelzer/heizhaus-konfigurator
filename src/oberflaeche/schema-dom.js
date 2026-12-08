// Grundriss-Schema im DOM (design/vorgabe.md §6, DESIGN.md §4 „A3“): jeder Kantenabschnitt ist ein
// echter Knopf. Ein Tab-Halt (Roving Tabindex), Pfeiltasten über naechsteKante, Enter/Leertaste schaltet
// (native Knopf-Bedienung). Lage und Reihenfolge kommen aus schema.js.
// Auftrag 2 (DESIGN.md §12.3): Geräte und ihre Wartungsflächen liegen als Rechtecke im Grundriss; Tippen wählt
// ein Gerät, Ziehen verschiebt es im 10-cm-Raster (Lage aus aufstellung-plan.js, Rasterung aus der Logik).
import { istWand } from '../logik/konfiguration.js';
import { geraeteListe, aufRaster_dm } from '../logik/aufstellung.js';
import {
  schemaGeometrie, schemaMindestBreite_px, schemaReihenfolge, naechsteKante,
} from './schema.js';
import { planGeometrie } from './aufstellung-plan.js';
import {
  ausbauPlan, innenwandFlaeche, planPunktZuDm, gummibandWand,
} from './ausbau-plan.js';
import { pruefeInnenwand, normiereInnenwand, fangeWandpunkt } from '../logik/innenausbau.js';
import { innenwandLaenge_m } from '../logik/ausbau-daten.js';
import { schemaKurzname, schemaKnopfName, plattenMassText, TEXT } from './oberflaechen-texte.js';
import { element } from './dom.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

const {
  schemaSegmentDicke_px, fokusRing_px, fokusAbstand_px, tippBewegungMax_px,
} = tokens.masse;
const { innenwandMin_m } = tokens.innenausbau3d;
const DM_JE_M = 10;
/** Innenabstand des Schema-Behälters (stil.css), damit der Fokusring nicht abgeschnitten wird (T8). */
const INNENABSTAND_px = fokusRing_px + fokusAbstand_px;

const px = (wert) => `${wert}px`;

/**
 * `innenausbau` (Auftrag 3, §22.2/§22.3): Modus, gewählte Innenwand/Öffnung und Startpunkt des Gummibands.
 * @typedef {{ ausgewaehlt: number | null, wartungZeigen: boolean, innenausbau?: import('./ausbau-dom.js').AusbauStand }} PlanAuswahl
 */

/**
 * @param {{
 *   beiSchalten: (kantenId: KantenId) => void,
 *   beiFokus: (kantenId: KantenId | null) => void,
 *   beiGeraet?: (index: number) => void,
 *   beiGeraetVerschieben?: (verschiebung: { index: number, x_dm: number, z_dm: number }) => void,
 *   beiPlanPunkt?: (punkt: { x_dm: number, z_dm: number }) => void,
 *   beiInnenwand?: (index: number) => void,
 *   beiOeffnung?: (index: number) => void
 * }} rueckrufe
 * @returns {{ element: HTMLElement, zeige(konfig: Konfiguration, auswahl?: PlanAuswahl): void, neuVermessen(): void }}
 */
export function erzeugeSchema({
  beiSchalten, beiFokus, beiGeraet = () => {}, beiGeraetVerschieben = () => {},
  beiPlanPunkt = () => {}, beiInnenwand = () => {}, beiOeffnung = () => {},
}) {
  const innen = element('div', { class: 'schema-innen', 'aria-hidden': 'true' });
  // Die Geräte liegen über der Platte, die Kanten-Knöpfe außen herum bleiben frei.
  const geraeteEbene = element('div', { class: 'schema-geraete', 'aria-hidden': 'true' });
  // Innenwände und Öffnungen liegen über den Geräten; die Liste in „5 Innenausbau“ ist der barrierefreie Weg.
  const ausbauEbene = element('div', { class: 'schema-ausbau', 'aria-hidden': 'true' });
  const flaeche = element('div', { class: 'schema-flaeche' }, [innen, geraeteEbene, ausbauEbene]);
  // Plattenmaß unter der Zeichnung: In der Platte läge es unter Innenwänden, Öffnungen und Geräten.
  const massText = element('p', { class: 'schema-mass', 'aria-hidden': 'true', 'data-test': 'schema-masstext' });
  const huelle = element('div', { class: 'schema' }, [flaeche, massText]);

  /** @type {Konfiguration | null} */
  let konfig = null;
  /** @type {Map<KantenId, HTMLButtonElement>} */
  let knoepfe = new Map();
  /** Abschnitt mit tabindex 0: das Schema ist ein einziger Tab-Halt (Roving Tabindex). */
  let aktiv = null;
  /** @type {PlanAuswahl} */
  let auswahlStand = { ausgewaehlt: null, wartungZeigen: true };
  let breiteStand_px = 0;
  /** Ein Ziehen wurde gerade beendet: der Klick danach soll nicht auswählen. */
  let gezogen = false;
  /** Letzter Zeigerpunkt im Modus „Wand ziehen“ (für die Vorschau des Gummibands). */
  let zeiger = null;

  const ausbauStand = () => auswahlStand.innenausbau ?? { modus: null, gewaehlt: null, zugStart: null };

  function setzeAktiv(kantenId) {
    aktiv = kantenId;
    for (const [id, knopf] of knoepfe) knopf.tabIndex = id === kantenId ? 0 : -1;
  }

  function baueKnoepfe() {
    for (const knopf of knoepfe.values()) knopf.remove();
    knoepfe = new Map();
    for (const kantenId of schemaReihenfolge(konfig)) {
      const knopf = element('button', { type: 'button', class: 'schema-kante', 'data-test': `kante-${kantenId}` });
      knopf.addEventListener('click', () => beiSchalten(kantenId));
      knopf.addEventListener('focus', () => {
        setzeAktiv(kantenId);
        beiFokus(kantenId);
      });
      knopf.addEventListener('blur', (ereignis) => {
        if (!flaeche.contains(ereignis.relatedTarget)) beiFokus(null);
      });
      flaeche.append(knopf);
      knoepfe.set(kantenId, knopf);
    }
    const reihenfolge = schemaReihenfolge(konfig);
    setzeAktiv(reihenfolge.includes(aktiv) ? aktiv : reihenfolge[0]);
  }

  function vermessen() {
    // Schmalere Behälter scrollen waagrecht; in jsdom (gemessene Breite 0) entsteht das Schema so trotzdem.
    const breite_px = Math.max(huelle.clientWidth - 2 * INNENABSTAND_px, schemaMindestBreite_px(konfig));
    const geometrie = schemaGeometrie(konfig, breite_px);
    flaeche.style.width = px(breite_px);
    flaeche.style.height = px(geometrie.hoehe_px);
    for (const a of geometrie.abschnitte) {
      const knopf = knoepfe.get(a.kantenId);
      knopf.style.left = px(a.links_px);
      knopf.style.top = px(a.oben_px);
      knopf.style.width = px(a.breite_px);
      knopf.style.height = px(a.hoehe_px);
    }
    innen.style.left = px(schemaSegmentDicke_px);
    innen.style.top = px(schemaSegmentDicke_px);
    innen.style.width = px(breite_px - 2 * schemaSegmentDicke_px);
    innen.style.height = px(geometrie.hoehe_px - 2 * schemaSegmentDicke_px);
    breiteStand_px = breite_px;
    zeichneGeraete();
    zeichneAusbau();
  }

  /** Zeigerpunkt für „Wand ziehen“; nahe einer Wandfläche rastet er bündig ein (Klick und Vorschau gleich). */
  function punktAus(ereignis) {
    const rahmen = flaeche.getBoundingClientRect();
    const p = planPunktZuDm(konfig, breiteStand_px, ereignis.clientX - rahmen.left, ereignis.clientY - rahmen.top);
    return fangeWandpunkt(konfig, p.x_dm / DM_JE_M, p.z_dm / DM_JE_M);
  }

  /** Gummiband: orange, rot wenn die Logik die Wand abweist oder sie kürzer als die Mindestlänge ist (I2/I3). */
  function vorschauElement() {
    const { zugStart } = ausbauStand();
    if (zugStart === null || zeiger === null) return [];
    const wand = gummibandWand(zugStart, zeiger);
    if (wand === null) return [];
    const normiert = normiereInnenwand(wand);
    const gueltig = innenwandLaenge_m(normiert) >= innenwandMin_m && pruefeInnenwand(konfig, null, normiert).ok;
    const el = element('div', { class: `plan-vorschau${gueltig ? '' : ' abgewiesen'}`, 'data-test': 'plan-vorschau' });
    setzeFlaeche(el, innenwandFlaeche(konfig, breiteStand_px, normiert));
    return [el];
  }

  function zeichneAusbau() {
    if (konfig === null || breiteStand_px === 0) return;
    const { innenwaende: wandPlan, oeffnungen: oeffnungPlan } = ausbauPlan(konfig, breiteStand_px);
    const { gewaehlt, modus } = ausbauStand();
    const istGewaehlt = (art, index) => gewaehlt !== null && gewaehlt.art === art && gewaehlt.index === index;
    const wandFelder = wandPlan.map(({ index, flaeche: f }) => {
      const el = element('div', { class: `plan-innenwand${istGewaehlt('innenwand', index) ? ' ausgewaehlt' : ''}`, 'data-test': `plan-innenwand-${index}` });
      setzeFlaeche(el, f);
      el.addEventListener('click', () => beiInnenwand(index));
      return el;
    });
    const oeffnungFelder = oeffnungPlan.map(({ index, typ, kurz, flaeche: f }) => {
      const el = element('div', {
        class: `plan-oeffnung${istGewaehlt('oeffnung', index) ? ' ausgewaehlt' : ''}`, 'data-typ': typ, 'data-test': `plan-oeffnung-${index}`,
      }, kurz === '' ? [] : [element('span', { class: 'plan-oeffnung-text', text: kurz })]);
      setzeFlaeche(el, f);
      el.addEventListener('click', () => beiOeffnung(index));
      return el;
    });
    flaeche.classList.toggle('modus-wand', modus === 'wand');
    ausbauEbene.replaceChildren(...wandFelder, ...oeffnungFelder, ...vorschauElement());
  }

  flaeche.addEventListener('click', (ereignis) => {
    if (konfig === null || ausbauStand().modus !== 'wand') return;
    beiPlanPunkt(punktAus(ereignis));
  });
  flaeche.addEventListener('pointermove', (ereignis) => {
    if (konfig === null || ausbauStand().zugStart === null) return;
    zeiger = punktAus(ereignis);
    zeichneAusbau();
  });

  function setzeFlaeche(el, f) {
    el.style.left = px(f.links_px);
    el.style.top = px(f.oben_px);
    el.style.width = px(f.breite_px);
    el.style.height = px(f.hoehe_px);
  }

  /** Verschiebung in Dezimetern aus der Zeigerbewegung (Pixel → Meter → gerastet). */
  function ziehe(plan, index, start, ereignis) {
    const geraet = geraeteListe(konfig)[index];
    const dx_m = (ereignis.clientX - start.x_px) / plan.massstab_px_je_m;
    const dz_m = (ereignis.clientY - start.y_px) / plan.massstab_px_je_m;
    return {
      x_dm: aufRaster_dm(geraet.x_dm / DM_JE_M + dx_m),
      z_dm: aufRaster_dm(geraet.z_dm / DM_JE_M + dz_m),
    };
  }

  function baueGeraet(plan, eintrag) {
    const { index, flaeche: f } = eintrag;
    const el = element('div', {
      class: 'plan-geraet',
      'data-test': `plan-geraet-${index}`,
      role: 'option',
      'aria-selected': String(auswahlStand.ausgewaehlt === index),
      'aria-label': geraeteBezeichnung(index),
    });
    setzeFlaeche(el, f);
    let start = null;
    el.addEventListener('pointerdown', (ereignis) => {
      // Ein früheres Ziehen, auf das kein Klick folgte (Rechteck wurde neu gezeichnet), darf diesen Tipp nicht schlucken.
      gezogen = false;
      start = { x_px: ereignis.clientX, y_px: ereignis.clientY, gezogen: false };
      if (typeof el.setPointerCapture === 'function' && ereignis.pointerId !== undefined) el.setPointerCapture(ereignis.pointerId);
    });
    el.addEventListener('pointermove', (ereignis) => {
      if (start === null) return;
      const weite_px = Math.hypot(ereignis.clientX - start.x_px, ereignis.clientY - start.y_px);
      if (!start.gezogen && weite_px < tippBewegungMax_px) return;
      start.gezogen = true;
      el.style.left = px(f.links_px + ereignis.clientX - start.x_px);
      el.style.top = px(f.oben_px + ereignis.clientY - start.y_px);
    });
    el.addEventListener('pointerup', (ereignis) => {
      const war = start;
      start = null;
      if (war === null || !war.gezogen) return;
      gezogen = true;
      const ziel = ziehe(plan, index, war, ereignis);
      beiGeraetVerschieben({ index, ...ziel });
      // Wurde die Verschiebung abgewiesen, ändert sich nichts und das Rechteck springt auf die alte Lage zurück.
      zeichneGeraete();
    });
    el.addEventListener('pointercancel', () => {
      start = null;
      zeichneGeraete();
    });
    el.addEventListener('click', () => {
      // In einem Werkzeug-Modus zählt der Klick als Punkt im Grundriss, nicht als Auswahl.
      if (ausbauStand().modus !== null) return;
      if (gezogen) {
        gezogen = false;
        return;
      }
      beiGeraet(index);
    });
    return el;
  }

  /** Bezeichnung für Bildschirmleser; die Liste in „4 Heiztechnik“ ist der barrierefreie Weg. */
  function geraeteBezeichnung(index) {
    return `${TEXT.geraeteGrundriss} ${index + 1}`;
  }

  function zeichneGeraete() {
    if (konfig === null || breiteStand_px === 0) return;
    const plan = planGeometrie(konfig, breiteStand_px);
    const wartung = auswahlStand.wartungZeigen ? plan.wartung.flatMap((w) => {
      const gewaehlt = auswahlStand.ausgewaehlt === w.index;
      const klassen = `plan-wartung${gewaehlt ? ' ausgewaehlt' : ''}`;
      const teile = [element('div', { class: klassen, 'data-art': w.art })];
      setzeFlaeche(teile[0], w.flaeche);
      for (const v of w.verstellt) {
        const rot = element('div', { class: 'plan-verstellt' });
        setzeFlaeche(rot, v.flaeche);
        teile.push(rot);
      }
      return teile;
    }) : [];
    const { geraete: geraetePlan } = plan;
    const rechtecke = geraetePlan.map((g) => {
      const el = baueGeraet(plan, g);
      el.classList.toggle('ausgewaehlt', auswahlStand.ausgewaehlt === g.index);
      return el;
    });
    geraeteEbene.replaceChildren(...wartung, ...rechtecke);
  }

  flaeche.addEventListener('keydown', (ereignis) => {
    if (konfig === null || aktiv === null) return;
    const reihenfolge = schemaReihenfolge(konfig);
    const ziele = {
      ArrowRight: () => naechsteKante(konfig, aktiv, 1),
      ArrowDown: () => naechsteKante(konfig, aktiv, 1),
      ArrowLeft: () => naechsteKante(konfig, aktiv, -1),
      ArrowUp: () => naechsteKante(konfig, aktiv, -1),
      Home: () => reihenfolge[0],
      End: () => reihenfolge[reihenfolge.length - 1],
    };
    const ziel = ziele[ereignis.key];
    if (!ziel) return;
    ereignis.preventDefault();
    knoepfe.get(ziel()).focus();
  });

  return {
    element: huelle,
    zeige(neueKonfig, auswahl = { ausgewaehlt: null, wartungZeigen: true }) {
      auswahlStand = auswahl;
      const groesseNeu = konfig === null
        || konfig.rasterX !== neueKonfig.rasterX
        || konfig.rasterZ !== neueKonfig.rasterZ;
      konfig = neueKonfig;
      if (groesseNeu) {
        baueKnoepfe();
        vermessen();
      }
      for (const [kantenId, knopf] of knoepfe) {
        const wand = istWand(konfig, kantenId);
        knopf.setAttribute('aria-pressed', String(wand));
        knopf.setAttribute('aria-label', schemaKnopfName(konfig, kantenId));
        knopf.classList.toggle('ist-wand', wand);
        knopf.textContent = schemaKurzname(konfig, kantenId);
      }
      massText.textContent = plattenMassText(konfig);
      // Ohne Geräte (Auftrag-1-Abläufe) bleibt die Ebene leer und wird nicht neu gezeichnet.
      if (geraeteListe(konfig).length > 0 || geraeteEbene.childElementCount > 0) zeichneGeraete();
      if (ausbauStand().zugStart === null) zeiger = null;
      zeichneAusbau();
    },
    neuVermessen() {
      if (konfig !== null) vermessen();
    },
  };
}
