/**
 * Heizhaus aus dem Heizhaus-Konfigurator (Repo-Wurzel, src/logik/verteiler-uebergabe.js).
 * Kommt auf zwei Wegen: über den Browser-Speicher derselben Adresse (Knopf „Zum Verteiler-Konfigurator“)
 * oder als Datei *.heizhaus.json, die als Kundenplan hochgeladen wird. Beides ist fremder Text: abwehrend lesen.
 */
import { liesHeizhaus, type Heizhaus, type Punkt } from './heizhaus';

export const UEBERGABE_ART = 'heizhaus-konfigurator';
/** Schlüssel im Browser-Speicher (gleich wie im Heizhaus-Konfigurator); wird nach dem Lesen gelöscht */
export const UEBERGABE_SCHLUESSEL = 'heizhaus-konfigurator:uebergabe';
/** größte Übergabe (Text); ein volles Heizhaus hat wenige kB */
export const UEBERGABE_MAX_ZEICHEN = 500_000;

export interface VerteilerPlatz {
  /** Mitte des Verteilers im Grundriss des Heizhauses (mm) */
  mitte_mm: Punkt;
  /** Drehung um die Hochachse wie three.js rotation.y; die Wandseite (+z) des Verteilers zeigt zur Wand */
  drehung_grad: number;
  /** Länge des Platzhalters im Heizhaus */
  laenge_mm: number;
}

export interface HeizhausUebergabe {
  name: string;
  /** Zustand des Heizhaus-Konfigurators (Adresszeile ohne „#“), für den Weg zurück */
  adresse: string;
  heizhaus: Heizhaus;
  verteilerPlatz: VerteilerPlatz | null;
}

const istObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const zahl = (x: unknown, grenze: number): number | null => (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= grenze ? x : null);
/** Nur Zeichen, die die Adresszeile des Heizhaus-Konfigurators benutzt (v=3&r=2x1&w=hinten-0,…) */
const ADRESSE = /^[A-Za-z0-9=&,.\-_]{1,2500}$/;

export function liesUebergabe(roh: unknown): HeizhausUebergabe | null {
  if (!istObj(roh) || roh.art !== UEBERGABE_ART || roh.version !== 1) return null;
  const hh = liesHeizhaus(roh.heizhaus);
  if (!hh || hh.waende.length === 0 || hh.raeume.length === 0) return null;
  let verteilerPlatz: VerteilerPlatz | null = null;
  const p = roh.verteilerPlatz;
  if (istObj(p) && Array.isArray(p.mitte_mm) && p.mitte_mm.length === 2) {
    const x = zahl(p.mitte_mm[0], 1_000_000), y = zahl(p.mitte_mm[1], 1_000_000);
    const d = zahl(p.drehung_grad, 360), l = zahl(p.laenge_mm, 100_000);
    if (x != null && y != null && d != null && l != null && l > 0) verteilerPlatz = { mitte_mm: [x, y], drehung_grad: d, laenge_mm: l };
  }
  const name = typeof roh.name === 'string' ? roh.name.slice(0, 120) : '';
  const adresse = typeof roh.adresse === 'string' && ADRESSE.test(roh.adresse) ? roh.adresse : '';
  return { name: name || 'Heizhaus', adresse, heizhaus: hh, verteilerPlatz };
}

/** Text (Datei oder Browser-Speicher) → Übergabe; null bei fremdem oder kaputtem Inhalt */
export function liesUebergabeText(text: string): HeizhausUebergabe | null {
  if (text.length > UEBERGABE_MAX_ZEICHEN) return null;
  try { return liesUebergabe(JSON.parse(text)); } catch { return null; }
}

/** Liest die Übergabe aus dem Browser-Speicher und löscht sie (einmalig, auch wenn sie unbrauchbar ist) */
export function nimmUebergabe(speicher: Pick<Storage, 'getItem' | 'removeItem'>): { text: string; uebergabe: HeizhausUebergabe } | null {
  let text: string | null = null;
  try {
    text = speicher.getItem(UEBERGABE_SCHLUESSEL);
    if (text !== null) speicher.removeItem(UEBERGABE_SCHLUESSEL);
  } catch { return null; }
  if (text === null) return null;
  const uebergabe = liesUebergabeText(text);
  return uebergabe ? { text, uebergabe } : null;
}

/** Dateiname, unter dem die Übergabe als Kundenplan im Projekt liegt */
export function uebergabeDateiname(u: HeizhausUebergabe): string {
  const stamm = u.name.normalize('NFKD').replace(/[^\w ×x-]/g, '').replace(/[ ×]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return `${stamm || 'heizhaus'}.heizhaus.json`;
}

/**
 * Link zurück zum Heizhaus-Konfigurator. Er liegt nur beim Ausliefern eine Ebene höher auf derselben Adresse
 * (…/verteiler/ → …/); lokal laufen beide getrennt, dann gibt es keinen Link.
 */
export function rueckweg(u: Pick<HeizhausUebergabe, 'adresse'>, pfad: string): string | null {
  return u.adresse && /\/verteiler\/(index\.html)?$/.test(pfad) ? `../#${u.adresse}` : null;
}

/** Reiter, mit dem der Editor nach dem Anlegen aus einer Übergabe startet (einmalig, Sitzungsspeicher) */
export const START_REITER_SCHLUESSEL = 'verteiler-konfigurator:start-reiter';
