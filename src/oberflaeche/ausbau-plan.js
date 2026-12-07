// Innenausbau im Grundriss-Schema als reine Rechnung (DESIGN §22.2, §22.3; Bauplan A3-T3): Innenwände und
// Öffnungen in Schema-Pixeln, Zeigerpunkt → Welt-Dezimeter, Gummiband-Achse und der Feldweg „Wand über Maße“.
// Gleiche Draufsicht wie aufstellung-plan.js (hinten oben, links links); dessen Maßstab wird übernommen.
import { innenflaeche } from '../logik/aufstellung.js';
import { plattenQuader, rasterAbstand_m } from '../logik/geometrie.js';
import { kantenAbschnitte, istWand } from '../logik/konfiguration.js';
import { innenwaendeListe, oeffnungenListe, innenwandRechteck } from '../logik/ausbau-daten.js';
import { oeffnungLage } from '../logik/innenausbau.js';
import { planGeometrie } from './aufstellung-plan.js';
import {
  wandName, oeffnungKurz, feldAusserhalb, feldZuLang, feldMindestens, AUSBAU_TEXT,
} from './ausbau-texte.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/ausbau-daten.js').Innenwand} Innenwand */
/** @typedef {import('./aufstellung-plan.js').Flaeche} Flaeche */

const DM_JE_M = 10;
const { innenwandMin_m } = tokens.innenausbau3d;
const INNEN = /^innen-(0|[1-9]\d*)$/;

/** Plattenmitte und Maßstab des Schemas, abgeleitet aus planGeometrie (eine Stelle für die Umrechnung). */
function abbildung(konfig, breite_px) {
  const plan = planGeometrie(konfig, breite_px);
  const m = plan.massstab_px_je_m;
  const innen = innenflaeche(konfig);
  return { m, mitteX_px: plan.innen.links_px - innen.minX_m * m, mitteZ_px: plan.innen.oben_px - innen.minZ_m * m };
}

/** Welt-Rechteck (Meter) → Schema-Fläche (Pixel). */
function flaechenAbbildung(konfig, breite_px) {
  const { m, mitteX_px, mitteZ_px } = abbildung(konfig, breite_px);
  return (r) => ({
    links_px: mitteX_px + r.minX_m * m,
    oben_px: mitteZ_px + r.minZ_m * m,
    breite_px: (r.maxX_m - r.minX_m) * m,
    hoehe_px: (r.maxZ_m - r.minZ_m) * m,
  });
}

/**
 * Fläche einer (auch noch nicht eingefügten) Innenwand im Schema, z. B. für die Vorschau des Gummibands.
 * @param {Konfiguration} konfig
 * @param {number} breite_px
 * @param {Innenwand} wand  normiert
 * @returns {Flaeche}
 */
export function innenwandFlaeche(konfig, breite_px, wand) {
  return flaechenAbbildung(konfig, breite_px)(innenwandRechteck(wand));
}

/**
 * Innenwände und Öffnungen in Schema-Pixeln (Öffnung = Rechteck in der Wand, Wanddicke quer).
 * @param {Konfiguration} konfig
 * @param {number} breite_px  Gesamtbreite des Schemas
 * @returns {{ innenwaende: Array<{ index: number, flaeche: Flaeche }>, oeffnungen: Array<{ index: number, typ: string, kurz: string, flaeche: Flaeche }> }}
 * @throws {RangeError} wenn die Breite nicht reicht (planGeometrie)
 */
export function ausbauPlan(konfig, breite_px) {
  const alsFlaeche = flaechenAbbildung(konfig, breite_px);
  // Wanddicke aus der Logik: Abstand Plattenrand → Innenfläche (die Oberfläche liest masse.js nicht, R1).
  const wandDicke_m = innenflaeche(konfig).minX_m - plattenQuader(konfig).minX_m;
  return {
    innenwaende: innenwaendeListe(konfig).map((wand, index) => ({ index, flaeche: alsFlaeche(innenwandRechteck(wand)) })),
    oeffnungen: oeffnungenListe(konfig).map((_, index) => {
      const lage = oeffnungLage(konfig, index);
      const laengs = lage.achse === 'x' ? lage.breite_m / 2 : wandDicke_m / 2;
      const quer = lage.achse === 'x' ? wandDicke_m / 2 : lage.breite_m / 2;
      const rechteck = {
        minX_m: lage.x_m - laengs, maxX_m: lage.x_m + laengs, minZ_m: lage.z_m - quer, maxZ_m: lage.z_m + quer,
      };
      return {
        index, typ: lage.typ, kurz: oeffnungKurz(lage), flaeche: alsFlaeche(rechteck),
      };
    }),
  };
}

/**
 * Zeigerpunkt im Schema (Pixel ab linker oberer Ecke der Schema-Fläche) → Welt-Dezimeter im 10-cm-Raster.
 * @param {Konfiguration} konfig
 * @param {number} breite_px
 * @param {number} x_px
 * @param {number} y_px
 * @returns {{ x_dm: number, z_dm: number }}
 */
export function planPunktZuDm(konfig, breite_px, x_px, y_px) {
  const { m, mitteX_px, mitteZ_px } = abbildung(konfig, breite_px);
  return {
    x_dm: Math.round(((x_px - mitteX_px) / m) * DM_JE_M) + 0,
    z_dm: Math.round(((y_px - mitteZ_px) / m) * DM_JE_M) + 0,
  };
}

/**
 * Gummiband vom Startpunkt zum Zeiger: achsparallel, die Achse mit der größeren Bewegung gewinnt (gleich → x).
 * @param {{ x_dm: number, z_dm: number }} start
 * @param {{ x_dm: number, z_dm: number }} ende
 * @returns {Innenwand | null}  null, wenn sich der Zeiger nicht bewegt hat
 */
export function gummibandWand(start, ende) {
  const dx = Math.abs(ende.x_dm - start.x_dm);
  const dz = Math.abs(ende.z_dm - start.z_dm);
  if (dx === 0 && dz === 0) return null;
  return dx >= dz
    ? { x1_dm: start.x_dm, z1_dm: start.z_dm, x2_dm: ende.x_dm, z2_dm: start.z_dm }
    : { x1_dm: start.x_dm, z1_dm: start.z_dm, x2_dm: start.x_dm, z2_dm: ende.z_dm };
}

/** Deutsche Schreibweise (Komma, Tausenderpunkt nur zusammen mit Komma) oder Punkt als Dezimalzeichen. */
const MIT_KOMMA = /^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/;
const MIT_PUNKT = /^-?\d+(\.\d+)?$/;

/**
 * Liest ein Maßfeld in Metern: „2,4“, „2.4“ und „1.250,5“; alles andere (leer, Einheit, Exponent) → null.
 * @param {string} text
 * @returns {number | null}
 */
export function liesMeter(text) {
  const t = String(text).trim();
  if (MIT_PUNKT.test(t)) return Number(t);
  if (t.includes(',') && MIT_KOMMA.test(t)) return Number(t.replaceAll('.', '').replace(',', '.'));
  return null;
}

/**
 * Feldweg „Wand über Maße einfügen“ (§22.2): Start ab Innenecke vorne links, Werte auf 0,10 m gerundet.
 * Start x läuft nach rechts (+x), Start z nach hinten (−z); die Länge wächst in der gewählten Richtung.
 * @param {Konfiguration} konfig
 * @param {{ startX: string, startZ: string, laenge: string, richtung: 'rechts' | 'hinten' }} eingabe  Feldtexte
 * @returns {{ ok: true, wand: Innenwand } | { ok: false, feld: 'start-x' | 'start-z' | 'laenge', text: string }}
 * @throws {RangeError} bei unbekannter Richtung (Programmfehler, die Oberfläche bietet nur zwei an)
 */
export function wandAusMassen(konfig, eingabe) {
  if (eingabe.richtung !== 'rechts' && eingabe.richtung !== 'hinten') {
    throw new RangeError(`Unbekannte Richtung: ${String(eingabe.richtung)}`);
  }
  const werte = {};
  for (const [feld, schluessel] of [['start-x', 'startX'], ['start-z', 'startZ'], ['laenge', 'laenge']]) {
    const wert_m = liesMeter(eingabe[schluessel]);
    if (wert_m === null) return { ok: false, feld, text: AUSBAU_TEXT.feldZahl };
    werte[feld] = Math.round(wert_m * DM_JE_M) + 0;
  }
  const innen = innenflaeche(konfig);
  const laenge_m = innen.maxX_m - innen.minX_m;
  const breite_m = innen.maxZ_m - innen.minZ_m;
  const innenX_dm = Math.round(laenge_m * DM_JE_M);
  const innenZ_dm = Math.round(breite_m * DM_JE_M);
  for (const [feld, max_dm] of [['start-x', innenX_dm], ['start-z', innenZ_dm]]) {
    if (werte[feld] < 0 || werte[feld] > max_dm) return { ok: false, feld, text: feldAusserhalb(laenge_m, breite_m) };
  }
  const rest_dm = eingabe.richtung === 'rechts' ? innenX_dm - werte['start-x'] : innenZ_dm - werte['start-z'];
  if (werte.laenge > rest_dm) return { ok: false, feld: 'laenge', text: feldZuLang(rest_dm / DM_JE_M) };
  if (werte.laenge < Math.round(innenwandMin_m * DM_JE_M)) return { ok: false, feld: 'laenge', text: feldMindestens(innenwandMin_m) };
  const x1_dm = Math.round(innen.minX_m * DM_JE_M + werte['start-x']) + 0;
  const z1_dm = Math.round(innen.maxZ_m * DM_JE_M - werte['start-z']) + 0;
  const wand = eingabe.richtung === 'rechts'
    ? { x1_dm, z1_dm, x2_dm: x1_dm + werte.laenge, z2_dm: z1_dm }
    : { x1_dm, z1_dm, x2_dm: x1_dm, z2_dm: z1_dm - werte.laenge };
  return { ok: true, wand };
}

/**
 * Wände, an die eine Öffnung kann (Feld „Wand“, §22.3.3): stehende Außenwände je Seite nach Modul, dann Innenwände.
 * @param {Konfiguration} konfig
 * @returns {Array<{ id: string, text: string }>}
 */
export function wandWahl(konfig) {
  // Reihenfolge im Feld: vorne, hinten, links, rechts; je Seite nach Modul (kantenAbschnitte liefert aufsteigend).
  const stehend = kantenAbschnitte(konfig).filter((a) => istWand(konfig, a.id));
  const aussen = ['vorne', 'hinten', 'links', 'rechts'].flatMap((seite) => stehend.filter((a) => a.seite === seite).map((a) => a.id));
  const innen = innenwaendeListe(konfig).map((_, i) => `innen-${i}`);
  return [...aussen, ...innen].map((id) => ({ id, text: wandName(id) }));
}

/**
 * Mitte einer Wand in ganzen Dezimetern ab Wandanfang („Hier setzen“ setzt die Öffnung mittig).
 * @param {Konfiguration} konfig
 * @param {string} wandId
 * @returns {number}
 * @throws {RangeError} bei einer Innenwand, die es nicht gibt
 */
export function mitteAufWand_dm(konfig, wandId) {
  const innen = INNEN.exec(wandId);
  if (innen === null) return Math.round((rasterAbstand_m() * DM_JE_M) / 2);
  const wand = innenwaendeListe(konfig)[Number(innen[1])];
  if (wand === undefined) throw new RangeError(`Es gibt keine Wand ${String(wandId)}.`);
  return Math.round((wand.x2_dm - wand.x1_dm + wand.z2_dm - wand.z1_dm) / 2);
}

/**
 * Vorzeichen von „nach rechts schieben“ aus Sicht von innen (§22.3.4): Blick auf die Hinterwand → +x,
 * auf die rechte Wand → +z, auf Vorder- und linke Wand umgekehrt; Innenwände laufen in Richtung ihrer Achse.
 * @param {string} wandId
 * @returns {1 | -1}
 */
export function schiebeVorzeichen(wandId) {
  const seite = String(wandId).split('-')[0];
  return seite === 'vorne' || seite === 'links' ? -1 : 1;
}
