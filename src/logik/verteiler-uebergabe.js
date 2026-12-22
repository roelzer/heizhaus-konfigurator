// Übergabe an den Verteiler-Konfigurator (Ordner verteiler/, gleiche Adresse unter /verteiler/).
// Rechnet die Konfiguration in das Heizhaus-Format des Verteiler-Konfigurators um (verteiler/src/kern/heizhaus.ts):
// Grundriss in mm, x nach rechts, y nach oben; im 3D ist y = −z. So liegt das Heizhaus dort genauso wie hier.
// Reine Rechnung ohne Browser-Objekte; Speichern und Öffnen macht die Oberfläche.
import { wandDicke_m } from '../masse.js';
import { eintrag } from '../katalog/katalog.js';
import { kantenAbschnitte, istWand, innenwaendeListe, oeffnungenListe } from './konfiguration.js';
import { wandGrundriss } from './geometrie.js';
import {
  innenflaeche, geraetGrundflaeche, geraeteListe, lichteHoehe_m, lokalZuWelt, geraetMasse_mm,
} from './aufstellung.js';
import { oeffnungLage } from './innenausbau.js';
import { schreibeKonfiguration } from './adresse.js';

/** Kennung des Übergabe-Formats; der Verteiler-Konfigurator prüft sie beim Einlesen. */
export const UEBERGABE_ART = 'heizhaus-konfigurator';
export const UEBERGABE_VERSION = 1;

const MM = 1000;
const mm = (wert_m) => Math.round(wert_m * MM);
/** Punkt im Grundriss des Verteiler-Konfigurators (y = −z) */
const punkt = (x_m, z_m) => [mm(x_m), mm(-z_m) + 0];

const OEFFNUNG_ART = { rolltor: 'tor', sektionaltor: 'tor', tuer: 'tuer', zuluft: 'durchbruch' };
const OBJEKT_ART = { kessel: 'kessel', puffer: 'puffer' };

function waende(konfig) {
  const aussen = kantenAbschnitte(konfig).filter((a) => istWand(konfig, a.id)).map((a) => {
    const [aussenStart, aussenEnde, innenEnde, innenStart] = wandGrundriss(konfig, a.id);
    return {
      a: punkt((aussenStart.x_m + innenStart.x_m) / 2, (aussenStart.z_m + innenStart.z_m) / 2),
      b: punkt((aussenEnde.x_m + innenEnde.x_m) / 2, (aussenEnde.z_m + innenEnde.z_m) / 2),
      dicke_mm: mm(wandDicke_m),
    };
  });
  const innen = innenwaendeListe(konfig).map((w) => ({
    a: punkt(w.x1_dm / 10, w.z1_dm / 10), b: punkt(w.x2_dm / 10, w.z2_dm / 10), dicke_mm: mm(wandDicke_m),
  }));
  return [...aussen, ...innen];
}

function oeffnungen(konfig) {
  const aus = [];
  oeffnungenListe(konfig).forEach((_, i) => {
    const o = oeffnungLage(konfig, i);
    const art = OEFFNUNG_ART[o.typ];
    // Abluft sitzt unter der Decke und nimmt keinen Platz an der Wand weg
    if (art === undefined) return;
    aus.push({
      mitte: punkt(o.x_m, o.z_m),
      richtung: o.achse === 'x' ? [1, 0] : [0, 1],
      breite_mm: mm(o.breite_m),
      hoehe_mm: mm(o.unterkante_m + o.hoehe_m),
      dicke_mm: mm(wandDicke_m),
      art,
    });
  });
  return aus;
}

function objekte(konfig) {
  const aus = [];
  for (const g of geraeteListe(konfig)) {
    const e = eintrag(g.modell);
    if (e.typ === 'verteiler') continue;
    const f = geraetGrundflaeche(g);
    const breite_mm = mm(f.maxX_m - f.minX_m);
    const tiefe_mm = mm(f.maxZ_m - f.minZ_m);
    const art = OBJEKT_ART[e.typ] ?? 'sonstiges';
    const basis = { art, name: e.bezeichnung, mitte: punkt((f.minX_m + f.maxX_m) / 2, (f.minZ_m + f.maxZ_m) / 2), hoehe_mm: geraetMasse_mm(g).hoehe_mm };
    aus.push(art === 'puffer' ? { ...basis, durchmesser_mm: Math.min(breite_mm, tiefe_mm) } : { ...basis, breite_mm, tiefe_mm });
  }
  return aus;
}

/**
 * Platz des ersten Verteilers aus dem Heizhaus: Mitte im Grundriss (mm) und Drehung wie three.js rotation.y.
 * Der Verteiler-Konfigurator stellt die Wandseite seines Verteilers (+z) zur Wand: Von den beiden Möglichkeiten
 * gilt die, deren Wand näher an der Gerätemitte liegt.
 */
function verteilerPlatz(konfig) {
  const g = geraeteListe(konfig).find((x) => eintrag(x.modell).typ === 'verteiler');
  if (g === undefined) return null;
  const innen = innenflaeche(konfig);
  const mitte = lokalZuWelt(g, 0, 0);
  const richtung = (grad) => ({ x: Math.sin((grad * Math.PI) / 180), z: Math.cos((grad * Math.PI) / 180) });
  const abstandZurWand = (grad) => {
    const r = richtung(grad);
    const wege = [];
    if (r.x > 0.5) wege.push(innen.maxX_m - mitte.x_m);
    if (r.x < -0.5) wege.push(mitte.x_m - innen.minX_m);
    if (r.z > 0.5) wege.push(innen.maxZ_m - mitte.z_m);
    if (r.z < -0.5) wege.push(mitte.z_m - innen.minZ_m);
    return Math.min(...wege);
  };
  const a = g.drehung;
  const b = (g.drehung + 180) % 360;
  const drehung = abstandZurWand(a) <= abstandZurWand(b) ? a : b;
  return {
    mitte_mm: punkt(mitte.x_m, mitte.z_m),
    drehung_grad: drehung > 180 ? drehung - 360 : drehung,
    laenge_mm: geraetMasse_mm(g).laenge_mm,
  };
}

/**
 * Heizhaus für den Verteiler-Konfigurator.
 * @param {import('./konfiguration.js').Konfiguration} konfig
 * @returns {{ art: string, version: number, name: string, adresse: string, heizhaus: object, verteilerPlatz: object | null }}
 */
export function heizhausFuerVerteiler(konfig) {
  const innen = innenflaeche(konfig);
  const name = `Heizhaus ${konfig.rasterX} × ${konfig.rasterZ}`;
  const hinweise = ['Aus dem Heizhaus-Konfigurator übernommen. Änderungen am Heizhaus bitte dort machen und neu übergeben.'];
  const platz = verteilerPlatz(konfig);
  if (platz === null) hinweise.push('Im Heizhaus ist kein Verteiler gesetzt – er wird an die längste freie Wand gestellt.');
  return {
    art: UEBERGABE_ART,
    version: UEBERGABE_VERSION,
    name,
    adresse: schreibeKonfiguration(konfig),
    heizhaus: {
      version: 1,
      quelle: `${name} aus dem Heizhaus-Konfigurator`,
      lesewinkel_grad: 0,
      mm_je_pt: 1,
      hoehe_mm: mm(lichteHoehe_m(konfig)),
      waende: waende(konfig),
      oeffnungen: oeffnungen(konfig),
      raeume: [{ name: 'Heizraum', min: punkt(innen.minX_m, innen.maxZ_m), max: punkt(innen.maxX_m, innen.minZ_m) }],
      objekte: objekte(konfig),
      verteilerRaum: 0,
      hinweise,
    },
    verteilerPlatz: platz,
  };
}

/**
 * Dateiname für die Übergabe-Datei (lokal: Heizhaus speichern, im Verteiler-Konfigurator als Kundenplan laden).
 * @param {import('./konfiguration.js').Konfiguration} konfig
 */
export function uebergabeDateiname(konfig) {
  return `heizhaus-${konfig.rasterX}x${konfig.rasterZ}.heizhaus.json`;
}
