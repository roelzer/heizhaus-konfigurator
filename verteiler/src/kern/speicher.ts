/**
 * Einlesen gespeicherter oder importierter Verteiler (JSON aus Browser-Speicher, Datei oder Server).
 * Fremde Daten werden nie direkt übernommen: jedes Feld wird geprüft, Unbekanntes verworfen.
 */
import {
  ARMATUREN_STANDARD, DN_REIHE, type Abgang, type Armaturen, type HydraulikAngaben, type Nennweite, type Pumpengruppe, type Verteiler,
} from './modell';
import { GRENZEN, WEICHE_REIHE } from './masse';
import { VORLAGEN } from './vorlagen';

type Obj = Record<string, unknown>;
const istObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const zahl = (x: unknown, std: number, min = -Infinity, max = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : std);
const text = (x: unknown, std: string, max = 80) => (typeof x === 'string' ? x.slice(0, max) : std);
const bool = (x: unknown, std: boolean) => (typeof x === 'boolean' ? x : std);
const wahl = <T extends string>(x: unknown, erlaubt: readonly T[], std: T): T => (erlaubt.includes(x as T) ? (x as T) : std);
const dn = (x: unknown): Nennweite | null => (DN_REIHE.includes(x as Nennweite) ? (x as Nennweite) : null);

export class EinleseFehler extends Error {}

export function liesVerteiler(roh: unknown): Verteiler {
  if (!istObj(roh) || roh.version !== 1) throw new EinleseFehler('Keine gültige Verteiler-Datei (Version 1 erwartet).');
  const std = VORLAGEN.find((v) => v.id === 'leer')!.erzeuge();
  const s = istObj(roh.sammler) ? roh.sammler : {};
  const z = istObj(roh.zubehoer) ? roh.zubehoer : {};
  const d = istObj(roh.daemmung) ? roh.daemmung : {};
  const r = istObj(roh.raum) ? roh.raum : {};
  const abgaengeRoh = Array.isArray(roh.abgaenge) ? roh.abgaenge.slice(0, GRENZEN.abgaenge_max) : [];
  const ids = new Set<string>();
  const abgaenge: Abgang[] = abgaengeRoh.filter(istObj).map((a, i) => {
    let id = text(a.id, `a${i + 1}`, 20).replace(/[^A-Za-z0-9_-]/g, '') || `a${i + 1}`;
    while (ids.has(id)) id += 'x';
    ids.add(id);
    return liesAbgang(a, id);
  });
  return {
    version: 1,
    name: text(roh.name, std.name),
    medium: wahl(roh.medium, ['heizung', 'kaelte'] as const, 'heizung'),
    vorlauf_C: zahl(roh.vorlauf_C, 80, -10, 130),
    sammler: {
      profil: wahl(s.profil, ['rund', 'kasten'] as const, std.sammler.profil),
      dn: dn(s.dn),
      material: wahl(s.material, ['stahl', 'edelstahl'] as const, 'stahl'),
      achsabstand_mm: zahl(s.achsabstand_mm, std.sammler.achsabstand_mm, GRENZEN.achsabstand_mm.min, GRENZEN.achsabstand_mm.max),
      achshoehe_mm: zahl(s.achshoehe_mm, std.sammler.achshoehe_mm, GRENZEN.achshoehe_mm.min, GRENZEN.achshoehe_mm.max),
      ueberstand_mm: zahl(s.ueberstand_mm, std.sammler.ueberstand_mm, GRENZEN.ueberstand_mm.min, GRENZEN.ueberstand_mm.max),
      befestigung: wahl(s.befestigung, ['stuetzen', 'rahmen', 'wandkonsole'] as const, 'stuetzen'),
    },
    abgaenge,
    zubehoer: {
      entluefter: bool(z.entluefter, true), entleerung: bool(z.entleerung, true), hydraulischeWeiche: bool(z.hydraulischeWeiche, false), ...(z.weicheBauart === 'notweiche' ? { weicheBauart: 'notweiche' as const } : {}),
      ...(WEICHE_REIHE.some((m) => m.dn === z.weicheDn) ? { weicheDn: z.weicheDn as number } : {}), druckhaltung: bool(z.druckhaltung, false),
      manometerSammler: bool(z.manometerSammler, true), thermometerSammler: bool(z.thermometerSammler, true),
    },
    daemmung: { aktiv: bool(d.aktiv, false), dicke_mm: zahl(d.dicke_mm, 40, GRENZEN.daemmung_mm.min, GRENZEN.daemmung_mm.max) },
    raum: {
      hoehe_mm: zahl(r.hoehe_mm, std.raum.hoehe_mm, GRENZEN.raumhoehe_mm.min, GRENZEN.raumhoehe_mm.max),
      wandlaenge_mm: zahl(r.wandlaenge_mm, std.raum.wandlaenge_mm, GRENZEN.wandlaenge_mm.min, GRENZEN.wandlaenge_mm.max),
    },
  };
}

/** Fehlende oder ungültige Angaben bleiben weg, damit „nicht bekannt“ nicht zu 0 wird. */
function liesHydraulik(roh: unknown): { hydraulik?: HydraulikAngaben } {
  if (!istObj(roh)) return {};
  const h: HydraulikAngaben = {};
  for (const k of ['netz_kPa', 'zaehler_kPa', 'kvs', 'strecke_kPa'] as const) {
    const g = k === 'kvs' ? GRENZEN.kvs : GRENZEN.druck_kPa;
    if (typeof roh[k] === 'number' && Number.isFinite(roh[k]) && roh[k] >= g.min) h[k] = zahl(roh[k], 0, g.min, g.max);
  }
  return Object.keys(h).length ? { hydraulik: h } : {};
}

function liesAbgang(a: Obj, id: string): Abgang {
  const ar = istObj(a.armaturen) ? a.armaturen : {};
  const armaturen: Armaturen = {
    absperrung: wahl(ar.absperrung, ['klappe', 'kugelhahn', 'keine'] as const, ARMATUREN_STANDARD.absperrung),
    waermemengenzaehler: bool(ar.waermemengenzaehler, false), thermometer: bool(ar.thermometer, true),
    manometer: bool(ar.manometer, false), schmutzfaenger: bool(ar.schmutzfaenger, false), entleerung: bool(ar.entleerung, true),
  };
  let pumpe: Pumpengruppe | null = null;
  if (istObj(a.pumpe)) {
    const p = a.pumpe;
    pumpe = {
      bauart: wahl(p.bauart, ['nasslaeufer', 'inline'] as const, 'nasslaeufer'),
      hersteller: text(p.hersteller, '', 40), modell: text(p.modell, '', 60),
      baulaenge_mm: zahl(p.baulaenge_mm, 280, 100, 1500), anschluss_dn: dn(p.anschluss_dn) ?? 50,
      foerderhoehe_m: zahl(p.foerderhoehe_m, 8, 0, 200), leistung_W: zahl(p.leistung_W, 400, 0, 100000),
      doppelpumpe: bool(p.doppelpumpe, false), mischer: wahl(p.mischer, ['keiner', '3-wege', '4-wege'] as const, 'keiner'),
      ruecklaufanhebung: bool(p.ruecklaufanhebung, false),
      ...(p.aufstellung === 'boden' ? { aufstellung: 'boden' as const } : {}),
    };
  }
  return {
    id, name: text(a.name, 'Abgang', 60), art: wahl(a.art, ['erzeuger', 'verbraucher', 'puffer', 'reserve'] as const, 'verbraucher'),
    leistung_kW: zahl(a.leistung_kW, 0, GRENZEN.leistung_kW.min, GRENZEN.leistung_kW.max),
    spreizung_K: zahl(a.spreizung_K, 20, GRENZEN.spreizung_K.min, GRENZEN.spreizung_K.max),
    dn: dn(a.dn), seite: wahl(a.seite, ['oben', 'unten'] as const, 'oben'),
    stutzenhoehe_mm: zahl(a.stutzenhoehe_mm, 1100, GRENZEN.stutzenhoehe_mm.min, GRENZEN.stutzenhoehe_mm.max),
    abstand_mm: a.abstand_mm === null || a.abstand_mm === undefined ? null : zahl(a.abstand_mm, 500, GRENZEN.abstand_mm.min, GRENZEN.abstand_mm.max),
    armaturen, pumpe, ...liesHydraulik(a.hydraulik),
  };
}
