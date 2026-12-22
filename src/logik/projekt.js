// Projektdatei und Projektkopf (Stufe 1 „Profiprogramm“, Simon 21.12.2026).
// Eine Datei hält ein ganzes Projekt: Projektkopf, Heizhaus (in der Schreibweise der Adresszeile, damit dieselbe
// strenge Prüfung wie bei Links greift) und, falls vorhanden, das zugehörige Verteiler-Projekt.
// Die Datei kommt beim Öffnen von außen: erst Größe und Form prüfen, fremder Text wird gekürzt und bereinigt.
// Reine Rechnung ohne Browser-Objekte; Lesen der Datei und Speichern macht die Oberfläche.
import { schreibeKonfiguration, liesKonfiguration } from './adresse.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */

export const PROJEKT_ART = 'heizhaus-projekt';
export const PROJEKT_VERSION = 1;
/** Größer wird eine echte Projektdatei nicht (Verteiler mit vielen Abgängen ≈ 200 kB). */
export const PROJEKT_DATEI_MAX_BYTES = 5 * 1024 * 1024;
/** Ein echter Verteiler braucht weit unter 1 MB; mehr würde nur den Browser-Speicher füllen (Sicherheit S-001). */
const VERTEILER_MAX_ZEICHEN = 1024 * 1024;

/** Felder des Projektkopfs mit Höchstlänge in Zeichen; die Reihenfolge ist die der Oberfläche. */
export const KOPF_FELDER = Object.freeze([
  Object.freeze({ schluessel: 'kunde', max: 80 }),
  Object.freeze({ schluessel: 'ort', max: 80 }),
  Object.freeze({ schluessel: 'projektNr', max: 30 }),
  Object.freeze({ schluessel: 'bearbeiter', max: 60 }),
  Object.freeze({ schluessel: 'planstand', max: 12 }),
]);
const PROJEKTNAME_MAX = 60;
const VERTEILER_TEXT_MAX = { name: 120, kunde: 120, ort: 120, notiz: 2000 };
const VERTEILER_ID = /^(?!__)[\w-]{1,64}$/;
const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Steuer- und Formatzeichen (auch Zeilen-/Absatztrenner) werden zu Leerzeichen: kein Zeilenumbruch, keine Richtungstricks. */
const STEUERZEICHEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/** Fehler beim Öffnen einer Projektdatei; `message` ist für den Planer geschrieben. */
export class ProjektDateiFehler extends Error {}

/**
 * Bereinigt fremden Text: Steuerzeichen raus, Leerraum zusammenfassen, auf `max` Zeichen kürzen.
 * @param {unknown} wert
 * @param {number} max
 * @returns {string}
 */
export function bereinigeText(wert, max) {
  if (typeof wert !== 'string') return '';
  const sauber = wert.replace(STEUERZEICHEN, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(sauber).slice(0, max).join('').trim();
}

/**
 * Prüft ein Datum „JJJJ-MM-TT“ (wie es ein Datumsfeld liefert); ungültig → ''.
 * @param {unknown} wert
 * @returns {string}
 */
export function bereinigeDatum(wert) {
  if (typeof wert !== 'string') return '';
  const t = DATUM.exec(wert);
  if (t === null) return '';
  const [jahr, monat, tag] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const d = new Date(Date.UTC(jahr, monat - 1, tag));
  const echt = d.getUTCFullYear() === jahr && d.getUTCMonth() === monat - 1 && d.getUTCDate() === tag;
  return echt && jahr >= 2000 && jahr <= 2200 ? wert : '';
}

/**
 * @typedef {{ kunde: string, ort: string, projektNr: string, bearbeiter: string, planstand: string, datum: string }} ProjektKopf
 */

/**
 * Projektkopf aus beliebiger Eingabe: fehlende oder falsche Felder werden leer.
 * @param {unknown} roh
 * @returns {Readonly<ProjektKopf>}
 */
export function normiereKopf(roh) {
  const quelle = roh !== null && typeof roh === 'object' ? /** @type {Record<string, unknown>} */ (roh) : {};
  const kopf = {};
  for (const { schluessel, max } of KOPF_FELDER) kopf[schluessel] = bereinigeText(quelle[schluessel], max);
  kopf.datum = bereinigeDatum(quelle.datum);
  return Object.freeze(/** @type {ProjektKopf} */ (kopf));
}

/** „2026-12-21“ → „21.12.2026“ */
export function datumDeutsch(iso) {
  const t = DATUM.exec(iso);
  return t === null ? '' : `${t[3]}.${t[2]}.${t[1]}`;
}

/**
 * Zeilen „Projektangaben“ fürs Schriftfeld: nur ausgefüllte Angaben, höchstens zwei Zeilen; alles leer → [].
 * @param {ProjektKopf} kopf
 * @returns {string[]}
 */
export function projektZeilen(kopf) {
  const k = normiereKopf(kopf);
  const zeile1 = [k.kunde && `Kunde: ${k.kunde}`, k.ort && `Ort: ${k.ort}`].filter(Boolean).join(' · ');
  const stand = k.planstand
    ? `Planstand ${k.planstand}${k.datum ? ` vom ${datumDeutsch(k.datum)}` : ''}`
    : (k.datum ? `Stand ${datumDeutsch(k.datum)}` : '');
  const zeile2 = [k.projektNr && `Projekt-Nr. ${k.projektNr}`, stand, k.bearbeiter && `Bearbeiter: ${k.bearbeiter}`]
    .filter(Boolean).join(' · ');
  return [zeile1, zeile2].filter((z) => z !== '');
}

function verteilerAusRoh(roh) {
  if (roh === null || roh === undefined) return null;
  if (typeof roh !== 'object' || Array.isArray(roh)) throw new ProjektDateiFehler('Der Verteiler-Teil der Projektdatei ist beschädigt.');
  const v = /** @type {Record<string, unknown>} */ (roh);
  if (v.verteiler === null || typeof v.verteiler !== 'object' || Array.isArray(v.verteiler)) {
    throw new ProjektDateiFehler('Der Verteiler-Teil der Projektdatei ist beschädigt.');
  }
  // Gleiche Vorbedingung wie liesVerteiler im Verteiler-Konfigurator: sonst läge er dort nur als „unlesbar“.
  if (/** @type {Record<string, unknown>} */ (v.verteiler).version !== 1) {
    throw new ProjektDateiFehler('Der Verteiler in der Projektdatei hat ein unbekanntes Format.');
  }
  if (JSON.stringify(v.verteiler).length > VERTEILER_MAX_ZEICHEN) {
    throw new ProjektDateiFehler('Der Verteiler in der Projektdatei ist zu groß.');
  }
  const id = typeof v.id === 'string' && VERTEILER_ID.test(v.id) ? v.id : null;
  const texte = {};
  for (const [feld, max] of Object.entries(VERTEILER_TEXT_MAX)) texte[feld] = bereinigeText(v[feld], max);
  // Der Verteiler selbst wird erst im Verteiler-Konfigurator streng gelesen (liesVerteiler); was der nicht
  // lesen kann, legt er beiseite, ohne es zu löschen.
  return { id, ...texte, version: Number.isInteger(v.version) && v.version > 0 ? v.version : 1, verteiler: v.verteiler };
}

/**
 * Inhalt einer Projektdatei (als Objekt; die Oberfläche macht JSON daraus).
 * @param {{ projektname: string, kopf: ProjektKopf, konfig: Konfiguration, verteiler?: unknown, jetzt: Date }} angaben
 * @returns {object}
 */
export function erzeugeProjektDatei({ projektname, kopf, konfig, verteiler = null, jetzt }) {
  return {
    art: PROJEKT_ART,
    version: PROJEKT_VERSION,
    gespeichert_am: jetzt.toISOString(),
    projekt: bereinigeText(projektname, PROJEKTNAME_MAX),
    kopf: { ...normiereKopf(kopf) },
    heizhaus: schreibeKonfiguration(konfig),
    verteiler: verteilerAusRoh(verteiler),
  };
}

/**
 * @typedef {{ projektname: string, kopf: Readonly<ProjektKopf>, adresse: import('./adresse.js').Leseergebnis,
 *   verteiler: null | { id: string | null, name: string, kunde: string, ort: string, notiz: string, version: number, verteiler: object } }} GeoeffnetesProjekt
 */

/**
 * Liest eine Projektdatei. Das Heizhaus geht durch dieselbe Prüfung wie ein Link (ungültig → Startkonfiguration
 * mit Meldung, wie bei einem kaputten Link).
 * @param {string} text  Dateiinhalt
 * @returns {GeoeffnetesProjekt}
 * @throws {ProjektDateiFehler} wenn es keine (lesbare) Projektdatei ist
 */
export function liesProjektDatei(text) {
  if (typeof text !== 'string' || text.length === 0) throw new ProjektDateiFehler('Die Datei ist leer.');
  if (text.length > PROJEKT_DATEI_MAX_BYTES) throw new ProjektDateiFehler('Die Datei ist zu groß für eine Projektdatei.');
  let roh;
  try { roh = JSON.parse(text); } catch {
    throw new ProjektDateiFehler('Das ist keine Projektdatei (kein lesbarer Inhalt).');
  }
  if (roh === null || typeof roh !== 'object' || Array.isArray(roh) || roh.art !== PROJEKT_ART) {
    throw new ProjektDateiFehler('Das ist keine Projektdatei des Heizhaus-Konfigurators.');
  }
  if (!Number.isInteger(roh.version) || roh.version < 1) throw new ProjektDateiFehler('Die Projektdatei hat keine gültige Version.');
  if (roh.version > PROJEKT_VERSION) {
    throw new ProjektDateiFehler('Die Projektdatei stammt aus einer neueren Version des Konfigurators. Bitte die Seite neu laden.');
  }
  if (typeof roh.heizhaus !== 'string') throw new ProjektDateiFehler('In der Projektdatei fehlt das Heizhaus.');
  return {
    projektname: bereinigeText(roh.projekt, PROJEKTNAME_MAX),
    kopf: normiereKopf(roh.kopf),
    adresse: liesKonfiguration(roh.heizhaus),
    verteiler: verteilerAusRoh(roh.verteiler),
  };
}

const zweistellig = (zahl) => String(zahl).padStart(2, '0');

/**
 * Dateiname `heizhausprojekt_<Projekt-Nr. oder Raster>_<Planstand>_JJJJ-MM-TT.json`. Aus der Projekt-Nr. und dem
 * Planstand bleiben nur Buchstaben A–Z, Ziffern und Bindestrich (fremder Text gehört sonst nicht in Dateinamen).
 * @param {ProjektKopf} kopf
 * @param {Konfiguration} konfig
 * @param {Date} datum
 * @returns {string}
 */
export function projektDateiname(kopf, konfig, datum) {
  const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
  const sicher = (t, max) => t.replace(/[äöüÄÖÜß]/g, (z) => UMLAUTE[z]).normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max);
  const k = normiereKopf(kopf);
  const nummer = sicher(k.projektNr, 30) || `${konfig.rasterX}x${konfig.rasterZ}`;
  const stand = sicher(k.planstand, 12);
  const tag = `${datum.getFullYear()}-${zweistellig(datum.getMonth() + 1)}-${zweistellig(datum.getDate())}`;
  return `heizhausprojekt_${nummer}${stand ? `_${stand}` : ''}_${tag}.json`;
}
