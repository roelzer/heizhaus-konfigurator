/** Reine Änderungsfunktionen: jede gibt einen neuen Verteiler zurück, der alte bleibt unverändert (für Rückgängig). */
import {
  ARMATUREN_STANDARD, type Abgang, type AbgangArt, type Armaturen, type Daemmung, type HydraulikAngaben, type Pumpengruppe, type Raum,
  type Sammler, type Verteiler, type Zubehoer,
} from './modell';
import { GRENZEN } from './masse';
import { abgangDn } from './hydraulik';

const klemme = (x: number, g: { min: number; max: number }) => Math.min(g.max, Math.max(g.min, Number.isFinite(x) ? x : g.min));

export function neueId(v: Verteiler): string {
  let n = v.abgaenge.length + 1;
  const ids = new Set(v.abgaenge.map((a) => a.id));
  while (ids.has(`a${n}`)) n++;
  return `a${n}`;
}

export const ART_NAME: Record<AbgangArt, string> = { erzeuger: 'Erzeuger', verbraucher: 'Heizkreis', puffer: 'Puffer', reserve: 'Reserve' };

export function standardPumpe(a: Abgang): Pumpengruppe {
  const dn = abgangDn(a);
  const gross = dn >= 65;
  return {
    bauart: gross ? 'inline' : 'nasslaeufer',
    hersteller: 'Grundfos',
    modell: gross ? 'TP (Platzhalter)' : 'MAGNA3 (Platzhalter)',
    baulaenge_mm: gross ? 400 : 280,
    anschluss_dn: dn,
    foerderhoehe_m: gross ? 12 : 8,
    leistung_W: gross ? 1500 : 400,
    doppelpumpe: false,
    mischer: 'keiner',
    ruecklaufanhebung: a.art === 'erzeuger',
  };
}

export function neuerAbgang(v: Verteiler, art: AbgangArt = 'verbraucher'): Verteiler {
  if (v.abgaenge.length >= GRENZEN.abgaenge_max) return v;
  const nr = v.abgaenge.filter((a) => a.art === art).length + 1;
  const a: Abgang = {
    id: neueId(v), name: `${ART_NAME[art]} ${nr}`, art,
    leistung_kW: art === 'reserve' ? 0 : 100, spreizung_K: 20, dn: art === 'reserve' ? 50 : null, seite: 'oben',
    stutzenhoehe_mm: 1100, abstand_mm: null, armaturen: { ...ARMATUREN_STANDARD }, pumpe: null,
  };
  if (art === 'verbraucher') a.pumpe = standardPumpe(a);
  return { ...v, abgaenge: [...v.abgaenge, a] };
}

export function entferneAbgang(v: Verteiler, id: string): Verteiler {
  return { ...v, abgaenge: v.abgaenge.filter((a) => a.id !== id) };
}

export function dupliziereAbgang(v: Verteiler, id: string): Verteiler {
  const i = v.abgaenge.findIndex((a) => a.id === id);
  if (i < 0 || v.abgaenge.length >= GRENZEN.abgaenge_max) return v;
  const orig = v.abgaenge[i];
  const kopie: Abgang = structuredClone({ ...orig, id: neueId(v), name: `${orig.name} (Kopie)` });
  const liste = [...v.abgaenge];
  liste.splice(i + 1, 0, kopie);
  return { ...v, abgaenge: liste };
}

export function verschiebeAbgang(v: Verteiler, id: string, richtung: -1 | 1): Verteiler {
  const i = v.abgaenge.findIndex((a) => a.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= v.abgaenge.length) return v;
  const liste = [...v.abgaenge];
  [liste[i], liste[j]] = [liste[j], liste[i]];
  return { ...v, abgaenge: liste };
}

/** Abgang ändern; Zahlen werden auf sinnvolle Grenzen geklemmt. */
export function aendereAbgang(v: Verteiler, id: string, patch: Partial<Omit<Abgang, 'id' | 'armaturen' | 'pumpe'>>): Verteiler {
  return {
    ...v,
    abgaenge: v.abgaenge.map((a) => {
      if (a.id !== id) return a;
      const n = { ...a, ...patch };
      n.leistung_kW = klemme(n.leistung_kW, GRENZEN.leistung_kW);
      n.spreizung_K = klemme(n.spreizung_K, GRENZEN.spreizung_K);
      n.stutzenhoehe_mm = klemme(n.stutzenhoehe_mm, GRENZEN.stutzenhoehe_mm);
      if (n.abstand_mm !== null) n.abstand_mm = klemme(n.abstand_mm, GRENZEN.abstand_mm);
      n.name = String(n.name).slice(0, 60);
      return n;
    }),
  };
}

/** Angaben zur Hydraulik ändern; null nimmt eine Angabe zurück (wieder „nicht bekannt“ bzw. automatisch). */
export function aendereHydraulik(v: Verteiler, id: string, patch: { [K in keyof HydraulikAngaben]: number | null }): Verteiler {
  return {
    ...v,
    abgaenge: v.abgaenge.map((a) => {
      if (a.id !== id) return a;
      const h: HydraulikAngaben = { ...a.hydraulik };
      for (const [k, x] of Object.entries(patch) as [keyof HydraulikAngaben, number | null | undefined][]) {
        if (x === null || x === undefined || !Number.isFinite(x)) delete h[k];
        else h[k] = klemme(x, k === 'kvs' ? GRENZEN.kvs : GRENZEN.druck_kPa);
      }
      const { hydraulik: _alt, ...rest } = a;
      return Object.keys(h).length ? { ...rest, hydraulik: h } : rest;
    }),
  };
}

export function aendereArmaturen(v: Verteiler, id: string, patch: Partial<Armaturen>): Verteiler {
  return { ...v, abgaenge: v.abgaenge.map((a) => (a.id === id ? { ...a, armaturen: { ...a.armaturen, ...patch } } : a)) };
}

export function setzePumpe(v: Verteiler, id: string, an: boolean): Verteiler {
  return { ...v, abgaenge: v.abgaenge.map((a) => (a.id === id ? { ...a, pumpe: an ? (a.pumpe ?? standardPumpe(a)) : null } : a)) };
}

export function aenderePumpe(v: Verteiler, id: string, patch: Partial<Pumpengruppe>): Verteiler {
  return {
    ...v,
    abgaenge: v.abgaenge.map((a) => {
      if (a.id !== id || !a.pumpe) return a;
      const p = { ...a.pumpe, ...patch };
      p.baulaenge_mm = klemme(p.baulaenge_mm, { min: 100, max: 1500 });
      p.foerderhoehe_m = klemme(p.foerderhoehe_m, { min: 0, max: 200 });
      p.leistung_W = klemme(p.leistung_W, { min: 0, max: 100000 });
      p.hersteller = String(p.hersteller).slice(0, 40);
      p.modell = String(p.modell).slice(0, 60);
      return { ...a, pumpe: p };
    }),
  };
}

export function aendereSammler(v: Verteiler, patch: Partial<Sammler>): Verteiler {
  const s = { ...v.sammler, ...patch };
  s.achsabstand_mm = klemme(s.achsabstand_mm, GRENZEN.achsabstand_mm);
  s.achshoehe_mm = klemme(s.achshoehe_mm, GRENZEN.achshoehe_mm);
  s.ueberstand_mm = klemme(s.ueberstand_mm, GRENZEN.ueberstand_mm);
  return { ...v, sammler: s };
}

export function aendereZubehoer(v: Verteiler, patch: Partial<Zubehoer>): Verteiler {
  return { ...v, zubehoer: { ...v.zubehoer, ...patch } };
}

export function aendereDaemmung(v: Verteiler, patch: Partial<Daemmung>): Verteiler {
  const d = { ...v.daemmung, ...patch };
  d.dicke_mm = klemme(d.dicke_mm, GRENZEN.daemmung_mm);
  return { ...v, daemmung: d };
}

export function aendereRaum(v: Verteiler, patch: Partial<Raum>): Verteiler {
  const r = { ...v.raum, ...patch };
  r.hoehe_mm = klemme(r.hoehe_mm, GRENZEN.raumhoehe_mm);
  r.wandlaenge_mm = klemme(r.wandlaenge_mm, GRENZEN.wandlaenge_mm);
  return { ...v, raum: r };
}

export function aendereKopf(v: Verteiler, patch: Partial<Pick<Verteiler, 'name' | 'medium' | 'vorlauf_C'>>): Verteiler {
  const n = { ...v, ...patch };
  n.name = String(n.name).slice(0, 80);
  n.vorlauf_C = klemme(n.vorlauf_C, { min: -10, max: 130 });
  return n;
}
