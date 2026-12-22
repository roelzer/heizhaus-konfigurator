// Konfiguration in der Adresszeile (A11, A30, AE-16, AE-22, AE-46, docs/ARCHITEKTUR.md §6).
// Der Text kommt von außen (Link, Lesezeichen, Hand-Eingabe) und ist deshalb streng zu prüfen:
// erst Typ und Länge, dann Zeichen, erst dann zerlegen. Jeder Verstoß führt zur Startkonfiguration.
// Das Ergebnis entsteht nur über die Logik-Funktionen, damit es kanonisch und eingefroren ist.
import { rasterMin, rasterMax, wandLagenMax, geraeteMax, innenwaendeMax, oeffnungenMax } from '../masse.js';
import { modelle, eintrag, oeffnungsModelle } from '../katalog/katalog.js';
import {
  erzeugeKonfiguration,
  startKonfiguration,
  kantenAbschnitte,
  schalteWand,
  setzeDach,
  setzeLagen,
  dachMoeglich,
  wandLagen,
  geraeteListe,
  fuegeGeraetEin,
  innenwaendeListe,
  oeffnungenListe,
  fuegeInnenwandHinzu,
  fuegeOeffnungHinzu,
} from './konfiguration.js';
import { setzePv, pvArt } from './pv-daten.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ konfig: Konfiguration, status: 'leer' | 'ok' | 'ungueltig', entfallen?: string[] }} Leseergebnis */

/** v=1/v=2 waren auf 400 Zeichen begrenzt (AE-39); v=3 darf bis 2000 (Höchstfall ≈ 1500, AE-46). */
const MAX_ZEICHEN_ALT = 400;
const MAX_ZEICHEN = 2000;
/** v=2 kannte höchstens 8 Geräte; die Grenze bleibt für diese Version fest, auch wenn `geraeteMax` wächst (AE-46). */
const V2_GERAETE_MAX = 8;
/** Schlüssel je Version: v=1 kennt vier, v=2 sechs (Lagen `l`, Geräte `g`), v=3 acht (Innenwände `i`, Öffnungen `o`). */
const SCHLUESSEL = {
  1: ['v', 'r', 'w', 'd'],
  2: ['v', 'r', 'w', 'd', 'l', 'g'],
  3: ['v', 'r', 'w', 'd', 'l', 'g', 'i', 'o'],
};
const ALLE_SCHLUESSEL = SCHLUESSEL[3];
/** Dach-Angabe `d`: 0 kein Dach, 1 Dach, 2 mit PV dachparallel, 3 mit PV Ost-West (2026-12-21, alle Versionen). */
const DACH_WERTE = Object.freeze({ 0: null, 1: 'dach', 2: 'parallel', 3: 'ostwest' });

function dachText(konfig) {
  if (!konfig.dach) return '0';
  const pv = pvArt(konfig);
  return pv === null ? '1' : pv === 'parallel' ? '2' : '3';
}

const ERLAUBTE_ZEICHEN = /^[a-z0-9=&,x.-]+$/;
const RASTER = /^(\d)x(\d)$/;
/** Dezimeter-Zahl: bis 4 Stellen, keine führende Null; „-0“ wird gesondert abgelehnt. */
const ZAHL = /^-?(0|[1-9]\d{0,3})$/;
const DREHUNGEN = ['0', '90', '180', '270'];
/** Platzhalter für „automatisch“ in der Rauchrohr-Angabe eines Geräts (v=3). */
const AUTO = 'a';
/** Wand einer Öffnung: Kanten-Id oder Innenwand; ob es sie gibt, prüft erst fuegeOeffnungHinzu. */
const WAND_ID = /^(hinten|rechts|vorne|links|innen)-(0|[1-9]\d?)$/;

function zahlText(text) {
  return ZAHL.test(text) && text !== '-0';
}

function geraetText(g) {
  const basis = `${g.modell}.${g.x_dm}.${g.z_dm}.${g.drehung}.${g.gespiegelt ? 1 : 0}`;
  // Verteiler aus der Verteiler-Planung: eigene Maße in ganzen Zentimetern (nur v=3, Kessel haben dort das Rauchrohr).
  if (g.masse !== undefined) return `${basis}.${g.masse.laenge_cm}.${g.masse.breite_cm}.${g.masse.hoehe_cm}`;
  if (g.rauchrohr === undefined) return basis;
  const kamin = g.rauchrohr.kamin;
  return `${basis}.${g.rauchrohr.hoehe_dm ?? AUTO}.${kamin ? kamin.lx_dm : AUTO}.${kamin ? kamin.lz_dm : AUTO}`;
}

/** Braucht der Stand v=3? Nur bei Innenausbau, Rauchrohr-Anpassung oder mehr Geräten, als v=2 kennt (AE-46). */
function brauchtV3(konfig) {
  const geraete = geraeteListe(konfig);
  return innenwaendeListe(konfig).length > 0
    || oeffnungenListe(konfig).length > 0
    || geraete.length > V2_GERAETE_MAX
    || geraete.some((g) => g.rauchrohr !== undefined || g.masse !== undefined);
}

/**
 * Schreibt immer die kleinste Version, die den Stand ausdrückt (AE-22, AE-46): v=1 bei 1 Lage ohne Geräte,
 * v=3 nur, wenn v=2 den Stand nicht fassen kann.
 * @param {Konfiguration} konfig
 * @returns {string}  z. B. 'v=1&r=2x1&w=hinten-0,vorne-1&d=0' (ohne führendes „#“)
 */
export function schreibeKonfiguration(konfig) {
  const basis = `r=${konfig.rasterX}x${konfig.rasterZ}&w=${konfig.waende.join(',')}&d=${dachText(konfig)}`;
  const lagen = wandLagen(konfig);
  const geraete = geraeteListe(konfig);
  if (lagen === 1 && geraete.length === 0 && !brauchtV3(konfig)) return `v=1&${basis}`;
  const g = geraete.map(geraetText).join(',');
  if (!brauchtV3(konfig)) return `v=2&${basis}&l=${lagen}&g=${g}`;
  const i = innenwaendeListe(konfig).map((w) => `${w.x1_dm}.${w.z1_dm}.${w.x2_dm}.${w.z2_dm}`).join(',');
  const o = oeffnungenListe(konfig).map((x) => `${x.modell}.${x.wand}.${x.pos_dm}`).join(',');
  return `v=3&${basis}&l=${lagen}&g=${g}&i=${i}&o=${o}`;
}

function ergebnis(konfig, status, entfallen = []) {
  return Object.freeze(entfallen.length > 0
    ? { konfig, status, entfallen: Object.freeze(entfallen) }
    : { konfig, status });
}

function ungueltig() {
  return ergebnis(startKonfiguration(), 'ungueltig');
}

/** Zerlegt `a=b&c=d` in eine Map; null bei fremdem oder doppeltem Schlüssel. */
function zerlege(inhalt) {
  const werte = new Map();
  for (const teil of inhalt.split('&')) {
    const gleich = teil.indexOf('=');
    if (gleich < 0) return null;
    const schluessel = teil.slice(0, gleich);
    // Erst gegen die feste Liste prüfen, dann speichern: so landen Namen wie „constructor“ nie im Speicher.
    if (!ALLE_SCHLUESSEL.includes(schluessel) || werte.has(schluessel)) return null;
    werte.set(schluessel, teil.slice(gleich + 1));
  }
  return werte;
}

/** Hat die Map genau die Schlüssel der Version? Jede Version verlangt alle ihre Schlüssel und keine weiteren. */
function passtZurVersion(werte, version) {
  const erwartet = SCHLUESSEL[version];
  return werte.size === erwartet.length && erwartet.every((k) => werte.has(k));
}

function liesRaster(text) {
  const treffer = RASTER.exec(text);
  if (!treffer) return null;
  const rasterX = Number(treffer[1]);
  const rasterZ = Number(treffer[2]);
  const imBereich = (r) => r >= rasterMin && r <= rasterMax;
  return imBereich(rasterX) && imBereich(rasterZ) ? { rasterX, rasterZ } : null;
}

/** Zerlegt eine Liste; null, wenn sie mehr als `max` Einträge hätte (gezählt vor dem Zerlegen, AE-24). */
function liste(text, max) {
  if (text === '') return [];
  // Kommas zählen kostet nichts; erst danach wird zerlegt.
  let kommas = 0;
  for (const zeichen of text) if (zeichen === ',') kommas += 1;
  return kommas + 1 > max ? null : text.split(',');
}

/**
 * Rauchrohr-Teil `h.kx.kz` (v=3); `a` = automatisch, `kx`/`kz` beide Zahl oder beide `a`.
 * Ganz automatisch (`a.a.a`) wird nie geschrieben und ist darum nicht kanonisch → null. Werte prüft setzeRauchrohr.
 */
function liesRauchrohr(h, kx, kz) {
  const rauchrohr = {};
  if (h !== AUTO) {
    if (!zahlText(h)) return null;
    rauchrohr.hoehe_dm = Number(h);
  }
  if ((kx === AUTO) !== (kz === AUTO)) return null;
  if (kx !== AUTO) {
    if (!zahlText(kx) || !zahlText(kz)) return null;
    rauchrohr.kamin = { lx_dm: Number(kx), lz_dm: Number(kz) };
  }
  return Object.keys(rauchrohr).length === 0 ? null : rauchrohr;
}

/**
 * Liest `modell.x.z.drehung.gespiegelt` (v=3 auch mit `.h.kx.kz`); null bei jeder Abweichung. Der Modellname
 * wird gegen die eigene Liste geprüft, bevor ihn eine andere Funktion nachschlägt (AE-24).
 */
function liesGeraet(text, mitRauchrohr) {
  const teile = text.split('.');
  if (teile.length !== 5 && !(mitRauchrohr && teile.length === 8)) return null;
  const [modell, x, z, drehung, gespiegelt] = teile;
  if (!modelle().includes(modell)) return null;
  if (!zahlText(x) || !zahlText(z)) return null;
  if (!DREHUNGEN.includes(drehung) || (gespiegelt !== '0' && gespiegelt !== '1')) return null;
  const geraet = { modell, x_dm: Number(x), z_dm: Number(z), drehung: Number(drehung), gespiegelt: gespiegelt === '1' };
  if (teile.length === 8 && eintrag(modell).typ === 'verteiler') {
    if (!teile.slice(5).every(zahlText)) return null;
    geraet.masse = { laenge_cm: Number(teile[5]), breite_cm: Number(teile[6]), hoehe_cm: Number(teile[7]) };
  } else if (teile.length === 8) {
    const rauchrohr = liesRauchrohr(teile[5], teile[6], teile[7]);
    if (rauchrohr === null) return null;
    geraet.rauchrohr = rauchrohr;
  }
  return geraet;
}

/**
 * Baut die Geräte über fuegeGeraetEin auf, damit eine Adresse nie einen ungültigen Stand erzeugt; null bei Verstoß.
 * Ausgemusterte Modelle (ra*, AE-41) entfallen in v=1/v=2 und landen in `entfallen`; v=3 nimmt sie nicht an.
 */
function setzeGeraete(konfig, text, version, entfallen) {
  const eintraege = liste(text, version === 2 ? V2_GERAETE_MAX : geraeteMax);
  if (eintraege === null) return null;
  let aktuell = konfig;
  for (const eintragText of eintraege) {
    const geraet = liesGeraet(eintragText, version === 3);
    if (geraet === null) return null;
    if (eintrag(geraet.modell).ausgemustert === true) {
      if (version === 3) return null;
      entfallen.push(geraet.modell);
      continue;
    }
    const neu = fuegeGeraetEin(aktuell, geraet, geraeteListe(aktuell).length);
    if (!neu.ok) return null;
    aktuell = neu.konfig;
  }
  return aktuell;
}

/** Innenwände `x1.z1.x2.z2`, nur in Normform (x1 ≤ x2, z1 ≤ z2), sonst wäre der Text nicht kanonisch. */
function setzeInnenwaende(konfig, text) {
  const eintraege = liste(text, innenwaendeMax);
  if (eintraege === null) return null;
  let aktuell = konfig;
  for (const eintragText of eintraege) {
    const teile = eintragText.split('.');
    if (teile.length !== 4 || !teile.every(zahlText)) return null;
    const [x1_dm, z1_dm, x2_dm, z2_dm] = teile.map(Number);
    if (x1_dm > x2_dm || z1_dm > z2_dm) return null;
    const neu = fuegeInnenwandHinzu(aktuell, { x1_dm, z1_dm, x2_dm, z2_dm });
    if (!neu.ok) return null;
    aktuell = neu.konfig;
  }
  return aktuell;
}

/** Öffnungen `modell.wand.pos`; Modell gegen die eigene Liste, bevor ein Katalog-Nachschlag passiert. */
function setzeOeffnungen(konfig, text) {
  const eintraege = liste(text, oeffnungenMax);
  if (eintraege === null) return null;
  let aktuell = konfig;
  for (const eintragText of eintraege) {
    const teile = eintragText.split('.');
    if (teile.length !== 3) return null;
    const [modell, wand, pos] = teile;
    if (!oeffnungsModelle().includes(modell) || !WAND_ID.test(wand) || !zahlText(pos) || pos.startsWith('-')) return null;
    const neu = fuegeOeffnungHinzu(aktuell, { modell, wand, pos_dm: Number(pos) });
    if (!neu.ok) return null;
    aktuell = neu.konfig;
  }
  return aktuell;
}

/** Version aus dem Text; null bei unbekannter Version. */
function liesVersion(werte) {
  const v = werte.get('v');
  return v === '1' || v === '2' || v === '3' ? Number(v) : null;
}

/** Baut den Stand aus den geprüften Teilen; null bei jedem Verstoß. */
function baueAus(werte, version, entfallen) {
  const raster = liesRaster(werte.get('r'));
  if (raster === null) return null;
  let konfig = erzeugeKonfiguration(raster.rasterX, raster.rasterZ);

  const ids = werte.get('w') === '' ? [] : werte.get('w').split(',');
  const gueltigeIds = new Set(kantenAbschnitte(konfig).map((a) => a.id));
  if (new Set(ids).size !== ids.length || !ids.every((id) => gueltigeIds.has(id))) return null;
  for (const id of ids) konfig = schalteWand(konfig, id);

  const dach = werte.get('d');
  if (!['0', '1', '2', '3'].includes(dach)) return null;
  if (dach !== '0') {
    if (!dachMoeglich(konfig)) return null;
    konfig = setzeDach(konfig, true);
    if (dach !== '1') konfig = setzePv(konfig, DACH_WERTE[dach]);
  }
  if (version === 1) return konfig;
  const lagen = werte.get('l');
  if (!/^[1-9]$/.test(lagen) || Number(lagen) > wandLagenMax) return null;
  konfig = setzeLagen(konfig, Number(lagen));
  konfig = setzeGeraete(konfig, werte.get('g'), version, entfallen);
  if (konfig === null || version === 2) return konfig;
  konfig = setzeInnenwaende(konfig, werte.get('i'));
  return konfig === null ? null : setzeOeffnungen(konfig, werte.get('o'));
}

/**
 * Liest eine Konfiguration aus dem Hash-Teil der Adresse. Wirft nie.
 * @param {unknown} text  Hash-Teil mit oder ohne führendes „#“
 * @returns {Leseergebnis}  leer → Start ohne Meldung; jeder Verstoß → ungueltig + Start;
 *   `entfallen` (nur wenn nicht leer): ausgemusterte Modelle aus einem v=1/v=2-Link (Meldung M23)
 */
export function liesKonfiguration(text) {
  // Prüfreihenfolge fest (AE-46): Typ, Länge vor jeder Verarbeitung, Zeichen, zerlegen, Version.
  if (typeof text !== 'string') return ungueltig();
  if (text.length > MAX_ZEICHEN) return ungueltig();
  const inhalt = text.startsWith('#') ? text.slice(1) : text;
  if (inhalt === '') return ergebnis(startKonfiguration(), 'leer');
  if (!ERLAUBTE_ZEICHEN.test(inhalt)) return ungueltig();

  const werte = zerlege(inhalt);
  if (werte === null) return ungueltig();
  const version = liesVersion(werte);
  if (version === null || !passtZurVersion(werte, version)) return ungueltig();
  if (version < 3 && text.length > MAX_ZEICHEN_ALT) return ungueltig();

  const entfallen = [];
  try {
    const konfig = baueAus(werte, version, entfallen);
    return konfig === null ? ungueltig() : ergebnis(konfig, 'ok', entfallen);
  } catch (fehler) {
    // Die Logik-Funktionen melden unzulässige Werte (z. B. Rauchrohr an einem Nicht-Kessel, schräge Innenwand)
    // als RangeError/TypeError; für eine Adresse heißt das „ungültig“. Andere Fehler sind Programmfehler.
    if (fehler instanceof RangeError || fehler instanceof TypeError) return ungueltig();
    throw fehler;
  }
}
