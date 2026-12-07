// Konfiguration in der Adresszeile (A11, AE-16, AE-22, docs/ARCHITEKTUR.md §6).
// Der Text kommt von außen (Link, Lesezeichen, Hand-Eingabe) und ist deshalb streng zu prüfen:
// erst Typ und Länge, dann Zeichen, erst dann zerlegen. Jeder Verstoß führt zur Startkonfiguration.
// Das Ergebnis entsteht nur über die Logik-Funktionen, damit es kanonisch und eingefroren ist.
import { rasterMin, rasterMax, geraeteMax, wandLagenMax } from '../masse.js';
import { modelle } from '../katalog/katalog.js';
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
} from './konfiguration.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ konfig: Konfiguration, status: 'leer' | 'ok' | 'ungueltig' }} Leseergebnis */

const MAX_ZEICHEN = 400;
/** Schlüssel je Version: v=1 kennt vier, v=2 sechs (Lagen `l`, Geräte `g`). */
const SCHLUESSEL = { 1: ['v', 'r', 'w', 'd'], 2: ['v', 'r', 'w', 'd', 'l', 'g'] };
const ALLE_SCHLUESSEL = SCHLUESSEL[2];
const ERLAUBTE_ZEICHEN = /^[a-z0-9=&,x.-]+$/;
const RASTER = /^(\d)x(\d)$/;
/** Dezimeter-Zahl: bis 4 Stellen, keine führende Null; „-0“ prüft liesGeraet gesondert. */
const ZAHL = /^-?(0|[1-9]\d{0,3})$/;
const DREHUNGEN = ['0', '90', '180', '270'];

/**
 * Schreibt immer die kleinste Version, die den Stand ausdrückt (AE-22): v=1 bei 1 Lage ohne Geräte.
 * @param {Konfiguration} konfig
 * @returns {string}  z. B. 'v=1&r=2x1&w=hinten-0,vorne-1&d=0' (ohne führendes „#“)
 */
export function schreibeKonfiguration(konfig) {
  const basis = `r=${konfig.rasterX}x${konfig.rasterZ}&w=${konfig.waende.join(',')}&d=${konfig.dach ? 1 : 0}`;
  const lagen = wandLagen(konfig);
  const geraete = geraeteListe(konfig);
  if (lagen === 1 && geraete.length === 0) return `v=1&${basis}`;
  const eintraege = geraete.map((g) => `${g.modell}.${g.x_dm}.${g.z_dm}.${g.drehung}.${g.gespiegelt ? 1 : 0}`);
  return `v=2&${basis}&l=${lagen}&g=${eintraege.join(',')}`;
}

function ergebnis(konfig, status) {
  return Object.freeze({ konfig, status });
}

function ungueltig() {
  return ergebnis(startKonfiguration(), 'ungueltig');
}

/** Zerlegt `a=b&c=d` in eine Map; null bei fremdem, doppeltem oder fehlendem Schlüssel. */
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

/** Hat die Map genau die Schlüssel der Version? v=1 darf kein `l`/`g` haben, v=2 muss beide haben. */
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

/**
 * Liest `modell.x.z.drehung.gespiegelt`; null bei jeder Abweichung. Der Modellname wird gegen die eigene
 * Liste geprüft, bevor ihn eine andere Funktion nachschlägt (AE-24).
 */
function liesGeraet(text) {
  const teile = text.split('.');
  if (teile.length !== 5) return null;
  const [modell, x, z, drehung, gespiegelt] = teile;
  if (!modelle().includes(modell)) return null;
  for (const zahl of [x, z]) {
    if (!ZAHL.test(zahl) || zahl === '-0') return null;
  }
  if (!DREHUNGEN.includes(drehung) || (gespiegelt !== '0' && gespiegelt !== '1')) return null;
  return { modell, x_dm: Number(x), z_dm: Number(z), drehung: Number(drehung), gespiegelt: gespiegelt === '1' };
}

/** Baut die Geräte über fuegeGeraetEin auf, damit eine Adresse nie einen ungültigen Stand erzeugt; null bei Verstoß. */
function setzeGeraete(konfig, text) {
  if (text === '') return konfig;
  // Erst zählen, dann zerlegen: eine lange Liste kostet keine Arbeit (AE-24).
  if (text.split(',').length > geraeteMax) return null;
  let aktuell = konfig;
  for (const eintragText of text.split(',')) {
    const geraet = liesGeraet(eintragText);
    if (geraet === null) return null;
    const ergebnis = fuegeGeraetEin(aktuell, geraet, geraeteListe(aktuell).length);
    if (!ergebnis.ok) return null;
    aktuell = ergebnis.konfig;
  }
  return aktuell;
}

/**
 * Liest eine Konfiguration aus dem Hash-Teil der Adresse. Wirft nie.
 * @param {unknown} text  Hash-Teil mit oder ohne führendes „#“
 * @returns {Leseergebnis}  leer → Start ohne Meldung; jeder Verstoß → ungueltig + Start
 */
export function liesKonfiguration(text) {
  // Prüfreihenfolge fest (Sicherheitsprüfer B2): Typ, Länge vor jeder Verarbeitung, Zeichen, dann zerlegen.
  if (typeof text !== 'string') return ungueltig();
  if (text.length > MAX_ZEICHEN) return ungueltig();
  const inhalt = text.startsWith('#') ? text.slice(1) : text;
  if (inhalt === '') return ergebnis(startKonfiguration(), 'leer');
  if (!ERLAUBTE_ZEICHEN.test(inhalt)) return ungueltig();

  const werte = zerlege(inhalt);
  if (werte === null) return ungueltig();
  const version = werte.get('v') === '1' ? 1 : werte.get('v') === '2' ? 2 : null;
  if (version === null || !passtZurVersion(werte, version)) return ungueltig();

  const raster = liesRaster(werte.get('r'));
  if (raster === null) return ungueltig();
  let konfig = erzeugeKonfiguration(raster.rasterX, raster.rasterZ);

  const ids = werte.get('w') === '' ? [] : werte.get('w').split(',');
  const gueltigeIds = new Set(kantenAbschnitte(konfig).map((a) => a.id));
  if (new Set(ids).size !== ids.length || !ids.every((id) => gueltigeIds.has(id))) return ungueltig();
  for (const id of ids) konfig = schalteWand(konfig, id);

  const dach = werte.get('d');
  if (dach !== '0' && dach !== '1') return ungueltig();
  if (dach === '1') {
    if (!dachMoeglich(konfig)) return ungueltig();
    konfig = setzeDach(konfig, true);
  }
  if (version === 2) {
    const lagen = werte.get('l');
    if (!/^[1-9]$/.test(lagen) || Number(lagen) > wandLagenMax) return ungueltig();
    konfig = setzeLagen(konfig, Number(lagen));
    konfig = setzeGeraete(konfig, werte.get('g'));
    if (konfig === null) return ungueltig();
  }
  return ergebnis(konfig, 'ok');
}
