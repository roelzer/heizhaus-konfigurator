// Aufstellung der Geräte: Grundfläche, Lage, Wartungsflächen, Höhen, Zuordnung, Prüfhinweise und
// Vorschläge (docs/ARCHITEKTUR.md §6.2, AE-18, AE-26, AE-30 bis AE-37).
// Reine Rechnung auf der Konfiguration; der Katalog wird nur hier gelesen. Diese Datei importiert
// konfiguration.js nicht (sonst entstünde ein Kreis): Lagen und Geräte liest sie über wandLagen/geraeteListe.
import { wandLaenge_m, wandDicke_m, lichteHoeheEineLage_m, achsToleranz_m } from '../masse.js';
import { eintrag, modelle } from '../katalog/katalog.js';
import { innenwaendeListe, innenwandRechteck, rechteckeUeberlappen } from './ausbau-daten.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./konfiguration.js').Geraet} Geraet */
/** @typedef {{ minX_m: number, maxX_m: number, minZ_m: number, maxZ_m: number }} Rechteck  Grundriss, Welt-Koordinaten */

/** Toleranz für Überlappung und „liegt innen“ in Metern; Berühren ist erlaubt. */
const TOLERANZ_M = 1e-9;
/** Rundungsreserve beim Umrechnen von Metern in ganze Dezimeter (AE-26). */
const RUNDUNG = 1e-6;
const COS = [1, 0, -1, 0];
const SIN = [0, 1, 0, -1];
const NR_REIHENFOLGE = { P1: 1, P2: 2, P3: 3, P4: 4, P5: 5, P6: 6 };

const KEINE_GERAETE = Object.freeze([]);

/**
 * Wandlagen des Hauses. Ältere Konfigurationen ohne das Feld haben 1 Lage.
 * @param {Konfiguration} konfig
 * @returns {1 | 2}
 */
export function wandLagen(konfig) {
  return konfig.lagen ?? 1;
}

/**
 * Geräte in der Reihenfolge des Einsetzens. Konfigurationen ohne das Feld haben keine Geräte.
 * @param {Konfiguration} konfig
 * @returns {ReadonlyArray<Geraet>}
 */
export function geraeteListe(konfig) {
  return konfig.geraete ?? KEINE_GERAETE;
}

/**
 * Lichte Höhe des Hauses für die Höhenprüfung und die Innenraum-Zeile (AE-21, AE-34).
 * @param {Konfiguration} konfig
 * @returns {number}  Lagen · lichte Höhe je Lage, in Metern
 */
export function lichteHoehe_m(konfig) {
  return wandLagen(konfig) * lichteHoeheEineLage_m;
}

// ---------------------------------------------------------------- Grundbausteine

const mm = (feld) => feld.wert / 1000;
/** Vermeidet −0 (sonst unterscheiden sich 0 und −0 in Vergleichen und Adressen). */
const ganz = (zahl) => zahl + 0;

function rechteck(minX_m, maxX_m, minZ_m, maxZ_m) {
  return Object.freeze({ minX_m, maxX_m, minZ_m, maxZ_m });
}

function pruefeIndex(liste, index) {
  if (!Number.isInteger(index) || index < 0 || index >= liste.length) {
    throw new RangeError(`Es gibt kein Gerät mit der Nummer ${String(index)} (vorhanden: ${liste.length}).`);
  }
}

function plattenflaeche(konfig) {
  const halbX_m = (konfig.rasterX * wandLaenge_m) / 2;
  const halbZ_m = (konfig.rasterZ * wandLaenge_m) / 2;
  return rechteck(-halbX_m, halbX_m, -halbZ_m, halbZ_m);
}

/**
 * Innenfläche: Platte minus Wanddicke ringsum, unabhängig davon, ob dort eine Wand steht.
 * @param {Konfiguration} konfig
 * @returns {Rechteck}
 */
export function innenflaeche(konfig) {
  const platte = plattenflaeche(konfig);
  return rechteck(platte.minX_m + wandDicke_m, platte.maxX_m - wandDicke_m, platte.minZ_m + wandDicke_m, platte.maxZ_m - wandDicke_m);
}

const HALBMASSE = new Map();

/** Lokale Halbmaße der Grundfläche: x entlang der Gerätelänge, z entlang der Breite (AE-30, AE-36). */
function halbMasse(modell) {
  let masse = HALBMASSE.get(modell);
  if (masse === undefined) {
    const e = eintrag(modell);
    masse = e.typ === 'kessel'
      ? { hx_m: Math.max(mm(e.aufstellLaenge_mm), mm(e.laenge_mm)) / 2, hz_m: mm(e.aufstellBreite_mm) / 2 }
      : { hx_m: mm(e.laenge_mm) / 2, hz_m: mm(e.breite_mm) / 2 };
    HALBMASSE.set(modell, masse);
  }
  return masse;
}

/**
 * Lokaler Punkt des Geräts → Welt (three.js rotation.y; gespiegelt kehrt lokal z um).
 * @param {Geraet} g
 * @param {number} lx_m  entlang der Gerätelänge, +x = Gebläse-Ende
 * @param {number} lz_m  quer
 * @returns {{ x_m: number, z_m: number }}
 */
export function lokalZuWelt(g, lx_m, lz_m) {
  const i = g.drehung / 90;
  const z_m = g.gespiegelt ? -lz_m : lz_m;
  return { x_m: g.x_dm / 10 + lx_m * COS[i] + z_m * SIN[i], z_m: g.z_dm / 10 - lx_m * SIN[i] + z_m * COS[i] };
}

/**
 * Welt → lokaler Punkt des Geräts (Umkehrung von lokalZuWelt).
 * @param {Geraet} g
 * @param {number} x_m
 * @param {number} z_m
 * @returns {{ x_m: number, z_m: number }}
 */
export function weltZuLokal(g, x_m, z_m) {
  const i = g.drehung / 90;
  const dx_m = x_m - g.x_dm / 10;
  const dz_m = z_m - g.z_dm / 10;
  const lz_m = dx_m * SIN[i] + dz_m * COS[i];
  return { x_m: dx_m * COS[i] - dz_m * SIN[i], z_m: g.gespiegelt ? -lz_m : lz_m };
}

/** Lokales Rechteck des Geräts als Rechteck in Welt-Koordinaten (Drehungen in 90°-Schritten bleiben Rechtecke). */
function lokalesRechteck(g, x0_m, x1_m, z0_m, z1_m) {
  const ecken = [[x0_m, z0_m], [x0_m, z1_m], [x1_m, z0_m], [x1_m, z1_m]].map(([x, z]) => lokalZuWelt(g, x, z));
  const xs = ecken.map((p) => p.x_m);
  const zs = ecken.map((p) => p.z_m);
  return rechteck(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs));
}

/**
 * Grundfläche eines Geräts in Welt-Koordinaten (Kessel: Aufstellmaß, AE-30/AE-36).
 * @param {Geraet} geraet
 * @returns {Rechteck}
 */
export function geraetGrundflaeche(geraet) {
  const { hx_m, hz_m } = halbMasse(geraet.modell);
  return lokalesRechteck(geraet, -hx_m, hx_m, -hz_m, hz_m);
}

/** Überschneidung zweier Rechtecke (mehr als die Toleranz tief), sonst null. */
function schneide(a, b) {
  const minX_m = Math.max(a.minX_m, b.minX_m);
  const maxX_m = Math.min(a.maxX_m, b.maxX_m);
  const minZ_m = Math.max(a.minZ_m, b.minZ_m);
  const maxZ_m = Math.min(a.maxZ_m, b.maxZ_m);
  return maxX_m - minX_m > TOLERANZ_M && maxZ_m - minZ_m > TOLERANZ_M ? rechteck(minX_m, maxX_m, minZ_m, maxZ_m) : null;
}

function liegtIn(aussen, innen) {
  return innen.minX_m >= aussen.minX_m - TOLERANZ_M && innen.maxX_m <= aussen.maxX_m + TOLERANZ_M
    && innen.minZ_m >= aussen.minZ_m - TOLERANZ_M && innen.maxZ_m <= aussen.maxZ_m + TOLERANZ_M;
}

/**
 * Dezimeter-Raster (A17).
 * @param {number} wert_m
 * @returns {number}  ganze Dezimeter
 */
export function aufRaster_dm(wert_m) {
  return ganz(Math.round(wert_m * 10));
}

// ---------------------------------------------------------------- Lage prüfen und finden

/**
 * Darf das Gerät so stehen? Abgewiesen wird nur Herausragen oder Überlappen (AE-18); eine Innenwand meldet
 * `grund: 'wand'` mit ihrem Index, die Außenwand `mit: null` (§6.3).
 * @param {Konfiguration} konfig
 * @param {number | null} index  Eintrag, der ersetzt wird (wird nicht mitgeprüft); null = neues Gerät
 * @param {Geraet} geraet
 * @returns {{ ok: true } | { ok: false, grund: 'wand' | 'aussen' | 'geraet', mit: number | null }}
 */
export function pruefeLage(konfig, index, geraet) {
  const flaeche = geraetGrundflaeche(geraet);
  if (!liegtIn(plattenflaeche(konfig), flaeche)) return { ok: false, grund: 'aussen', mit: null };
  if (!liegtIn(innenflaeche(konfig), flaeche)) return { ok: false, grund: 'wand', mit: null };
  const innenwaende = innenwaendeListe(konfig);
  for (let w = 0; w < innenwaende.length; w += 1) {
    if (rechteckeUeberlappen(flaeche, innenwandRechteck(innenwaende[w]))) return { ok: false, grund: 'wand', mit: w };
  }
  const liste = geraeteListe(konfig);
  for (let j = 0; j < liste.length; j += 1) {
    if (j !== index && schneide(flaeche, geraetGrundflaeche(liste[j])) !== null) return { ok: false, grund: 'geraet', mit: j };
  }
  return { ok: true };
}

function neuesGeraet(modell, x_dm, z_dm, drehung) {
  return Object.freeze({ modell, x_dm: ganz(x_dm), z_dm: ganz(z_dm), drehung, gespiegelt: false });
}

/** Kleinstes Rechteck um alle Wartungsflächen eines Kessels, der bei (0, 0) steht (Versatz zur Kesselmitte). */
function wartungsHuelle(kesselBeiNull) {
  const e = eintrag(kesselBeiNull.modell);
  const { hx_m, hz_m } = halbMasse(kesselBeiNull.modell);
  const flaechen = lokaleWartung(e, hx_m * 2, hz_m * 2).map((l) => lokalesRechteck(kesselBeiNull, l.x[0], l.x[1], l.z[0], l.z[1]));
  return rechteck(
    Math.min(...flaechen.map((f) => f.minX_m)),
    Math.max(...flaechen.map((f) => f.maxX_m)),
    Math.min(...flaechen.map((f) => f.minZ_m)),
    Math.max(...flaechen.map((f) => f.maxZ_m)),
  );
}

/**
 * Entsteht für diesen Kessel sicher ein neuer Hinweis? Das ist der Fall, wenn eine seiner Wartungsflächen über die
 * Innenfläche ragt, wenn irgendein Gerät in seiner Einschubfläche steht (dort gibt es keine Ausnahme) oder wenn ein
 * anderer Kessel in seiner Gebläse- oder Aschetür-Fläche steht.
 */
function wartungSicherGestoert(kessel, innen, bestehende) {
  const e = eintrag(kessel.modell);
  const { hx_m, hz_m } = halbMasse(kessel.modell);
  return lokaleWartung(e, hx_m * 2, hz_m * 2).some((l) => {
    const flaeche = lokalesRechteck(kessel, l.x[0], l.x[1], l.z[0], l.z[1]);
    if (!liegtIn(innen, flaeche)) return true;
    return bestehende.some((b) => (l.art === 'einschub' || b.typ === 'kessel') && schneide(flaeche, b.flaeche) !== null);
  });
}

/**
 * Schneller Vorfilter für Durchgang 1 von freieLage: Kann dieser Kandidat eine Wartungsfläche stören?
 * `false` heißt „sicher nicht“ (ein Behälter weit weg von allen Wartungsflächen); `true` heißt
 * „genau nachrechnen“. Spart die volle Prüfung bei den vielen Kandidaten, die offensichtlich passen.
 */
function koennteWartungStoeren(kandidat, istKessel, bestehendeBereiche) {
  if (!istKessel) {
    const flaeche = geraetGrundflaeche(kandidat);
    return bestehendeBereiche.some((b) => schneide(flaeche, b) !== null);
  }
  return true;
}

/**
 * Erste freie Lage im 10-cm-Raster ab der Innenecke vorne links (AE-32): erst eine Lage ohne neue
 * Warnung P1/P6, sonst die erste kollisionsfreie.
 * @param {Konfiguration} konfig
 * @param {string} modell
 * @returns {{ x_dm: number, z_dm: number, drehung: number } | null}
 */
export function freieLage(konfig, modell) {
  const innen = innenflaeche(konfig);
  const liste = geraeteListe(konfig);
  const bekannt = new Set(wartungsHinweise(konfig).map(hinweisSchluessel));
  const bestehendeBereiche = berechneWartung(konfig).map((f) => f.rechteck);
  const istKessel = eintrag(modell).typ === 'kessel';
  const bestehende = liste.map((g) => ({ flaeche: geraetGrundflaeche(g), typ: eintrag(g.modell).typ }));
  for (const strenger of [true, false]) {
    for (const drehung of [0, 270]) {
      const nullLage = geraetGrundflaeche(neuesGeraet(modell, 0, 0, drehung));
      const hx_m = nullLage.maxX_m;
      const hz_m = nullLage.maxZ_m;
      const huelle = strenger && istKessel ? wartungsHuelle(neuesGeraet(modell, 0, 0, drehung)) : null;
      const minX = Math.ceil((innen.minX_m + hx_m) * 10 - RUNDUNG);
      const maxX = Math.floor((innen.maxX_m - hx_m) * 10 + RUNDUNG);
      const minZ = Math.ceil((innen.minZ_m + hz_m) * 10 - RUNDUNG);
      const maxZ = Math.floor((innen.maxZ_m - hz_m) * 10 + RUNDUNG);
      for (let z = maxZ; z >= minZ; z -= 1) {
        for (let x = minX; x <= maxX; x += 1) {
          // Billige Kollisionsprüfung zuerst; die volle Prüfung nur für die wenigen, die übrig bleiben.
          const mitteX_m = x / 10;
          const mitteZ_m = z / 10;
          if (huelle !== null && (mitteX_m + huelle.minX_m < innen.minX_m - TOLERANZ_M || mitteX_m + huelle.maxX_m > innen.maxX_m + TOLERANZ_M
            || mitteZ_m + huelle.minZ_m < innen.minZ_m - TOLERANZ_M || mitteZ_m + huelle.maxZ_m > innen.maxZ_m + TOLERANZ_M)) continue;
          const kollidiert = bestehende.some((b) => mitteX_m + hx_m - b.flaeche.minX_m > TOLERANZ_M && b.flaeche.maxX_m - (mitteX_m - hx_m) > TOLERANZ_M
            && mitteZ_m + hz_m - b.flaeche.minZ_m > TOLERANZ_M && b.flaeche.maxZ_m - (mitteZ_m - hz_m) > TOLERANZ_M);
          if (kollidiert) continue;
          const kandidat = neuesGeraet(modell, x, z, drehung);
          if (!pruefeLage(konfig, null, kandidat).ok) continue;
          if (strenger) {
            if (istKessel && wartungSicherGestoert(kandidat, innen, bestehende)) continue;
            if (koennteWartungStoeren(kandidat, istKessel, bestehendeBereiche)) {
              const probe = { ...konfig, geraete: [...liste, kandidat] };
              if (wartungsHinweise(probe).some((h) => !bekannt.has(hinweisSchluessel(h)))) continue;
            }
          }
          return { x_dm: ganz(x), z_dm: ganz(z), drehung };
        }
      }
    }
  }
  return null;
}

/**
 * Abstände der Grundfläche zu den vier Innenkanten (hinten = −z, vorne = +z).
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {{ links_m: number, rechts_m: number, hinten_m: number, vorne_m: number }}
 * @throws {RangeError} bei unbekanntem Index
 */
export function abstandZumInnenrand(konfig, index) {
  const liste = geraeteListe(konfig);
  pruefeIndex(liste, index);
  const f = geraetGrundflaeche(liste[index]);
  const innen = innenflaeche(konfig);
  return Object.freeze({
    links_m: f.minX_m - innen.minX_m,
    rechts_m: innen.maxX_m - f.maxX_m,
    hinten_m: f.minZ_m - innen.minZ_m,
    vorne_m: innen.maxZ_m - f.maxZ_m,
  });
}

// ---------------------------------------------------------------- Zuordnung

/**
 * Je Kessel (in Listenreihenfolge) der erste noch freie passende Multizyklon und Aschebehälter (F3, F5).
 * @param {Konfiguration} konfig
 * @returns {Array<{ kessel: number, multizyklon: number | null, aschebehaelter: number | null }>}
 */
export function zuordnung(konfig) {
  const liste = geraeteListe(konfig);
  const vergeben = new Set();
  const ergebnis = [];
  liste.forEach((g, i) => {
    const e = eintrag(g.modell);
    if (e.typ !== 'kessel') return;
    const nimm = (passt) => {
      const j = liste.findIndex((h, k) => !vergeben.has(k) && passt(eintrag(h.modell), h));
      if (j >= 0) vergeben.add(j);
      return j >= 0 ? j : null;
    };
    const multizyklon = e.multizyklon === null ? null : nimm((_, h) => h.modell === e.multizyklon);
    const aschebehaelter = nimm((he) => he.typ === 'aschebehaelter' && he.volumen_l.wert >= e.ascheVolumen_l.wert);
    ergebnis.push({ kessel: i, multizyklon, aschebehaelter });
  });
  return ergebnis;
}

// ---------------------------------------------------------------- Wartungsflächen

/** Lokale Wartungsflächen eines Kessels (AE-31); A = Grundflächen-Länge, B = Aufstellbreite. */
function lokaleWartung(e, A_m, B_m) {
  const w = e.wartung;
  const einschub_m = mm(w.einschubAbstand_mm);
  const flaechen = [
    { art: 'einschub', x: [-A_m / 2 - einschub_m, -A_m / 2], z: [-B_m / 2, B_m / 2], streifen_m: mm(w.wandstreifenTiefe_mm) },
    { art: 'geblaese', x: [A_m / 2, A_m / 2 + mm(w.geblaese_mm)], z: [-B_m / 2, B_m / 2] },
    { art: 'aschetuer', x: [A_m / 2 - mm(w.aschetuerLaenge_mm), A_m / 2], z: [B_m / 2, B_m / 2 + mm(w.aschetuerTiefe_mm)] },
  ];
  if (w.mindestmassAscheseite_mm !== null) {
    flaechen.push({ art: 'mindestmass', x: [A_m / 2 - mm(w.aschetuerLaenge_mm), A_m / 2], z: [B_m / 2, B_m / 2 + mm(w.mindestmassAscheseite_mm)] });
  }
  return flaechen;
}

/** Darf dieses Gerät in der Fläche stehen, ohne sie zu verstellen? (Zugeordneter Behälter/Multizyklon, AE-31, AE-37) */
function istAusnahme(art, kesselEintrag, zugeordnet, j) {
  if (zugeordnet.aschebehaelter === j) {
    if (art === 'aschetuer' || art === 'mindestmass') return true;
    if (art === 'geblaese' && kesselEintrag.aschebehaelterLage === 'hinten') return true;
  }
  return zugeordnet.multizyklon === j && art === 'geblaese';
}

/** Teile einer Fläche außerhalb der Innenfläche, je Seite ein Rechteck. */
function wandTeile(flaeche, innen) {
  const teile = [];
  if (flaeche.minX_m < innen.minX_m - TOLERANZ_M) teile.push(rechteck(flaeche.minX_m, Math.min(flaeche.maxX_m, innen.minX_m), flaeche.minZ_m, flaeche.maxZ_m));
  if (flaeche.maxX_m > innen.maxX_m + TOLERANZ_M) teile.push(rechteck(Math.max(flaeche.minX_m, innen.maxX_m), flaeche.maxX_m, flaeche.minZ_m, flaeche.maxZ_m));
  if (flaeche.minZ_m < innen.minZ_m - TOLERANZ_M) teile.push(rechteck(flaeche.minX_m, flaeche.maxX_m, flaeche.minZ_m, Math.min(flaeche.maxZ_m, innen.minZ_m)));
  if (flaeche.maxZ_m > innen.maxZ_m + TOLERANZ_M) teile.push(rechteck(flaeche.minX_m, flaeche.maxX_m, Math.max(flaeche.minZ_m, innen.maxZ_m), flaeche.maxZ_m));
  return teile;
}

/** Wartungsflächen aller Kessel mit Verstellungen; intern, damit Prüfhinweise nur einmal rechnen. */
function berechneWartung(konfig) {
  const liste = geraeteListe(konfig);
  const innen = innenflaeche(konfig);
  const zuord = zuordnung(konfig);
  const grundflaechen = liste.map(geraetGrundflaeche);
  const aus = [];
  for (const z of zuord) {
    const g = liste[z.kessel];
    const e = eintrag(g.modell);
    const { hx_m, hz_m } = halbMasse(g.modell);
    for (const lokal of lokaleWartung(e, hx_m * 2, hz_m * 2)) {
      const flaeche = lokalesRechteck(g, lokal.x[0], lokal.x[1], lokal.z[0], lokal.z[1]);
      const verstellt = wandTeile(flaeche, innen).map((r) => Object.freeze({ rechteck: r, durch: 'wand' }));
      grundflaechen.forEach((f, j) => {
        if (j === z.kessel || istAusnahme(lokal.art, e, z, j)) return;
        const schnitt = schneide(flaeche, f);
        if (schnitt !== null) verstellt.push(Object.freeze({ rechteck: schnitt, durch: j }));
      });
      const eintragsfeld = { index: z.kessel, art: lokal.art, rechteck: flaeche, verstellt: Object.freeze(verstellt) };
      if (lokal.streifen_m !== undefined) {
        eintragsfeld.wandstreifen = lokalesRechteck(g, lokal.x[0], lokal.x[0] + lokal.streifen_m, lokal.z[0], lokal.z[1]);
      }
      aus.push(Object.freeze(eintragsfeld));
    }
  }
  return aus;
}

/**
 * Wartungsflächen aller Kessel (F4 neu, AE-31) und was sie verstellt.
 * @param {Konfiguration} konfig
 * @returns {Array<{ index: number, art: 'einschub' | 'geblaese' | 'aschetuer' | 'mindestmass', rechteck: Rechteck, wandstreifen?: Rechteck, verstellt: Array<{ rechteck: Rechteck, durch: 'wand' | number }> }>}
 */
export function wartungsflaechen(konfig) {
  return berechneWartung(konfig);
}

/** P1 (verstellte Fläche) und P6 (Mindestmaß unterschritten) – die beiden Hinweise, die Wartungsflächen betreffen. */
function wartungsHinweise(konfig) {
  const liste = geraeteListe(konfig);
  const flaechen = berechneWartung(konfig);
  const hinweise = [];
  for (const f of flaechen) {
    if (f.art !== 'mindestmass' && f.verstellt.length > 0) {
      hinweise.push({ nr: 'P1', index: f.index, art: f.art, durch: f.verstellt[0].durch });
    }
  }
  for (const f of flaechen) {
    if (f.art !== 'mindestmass' || f.verstellt.length === 0) continue;
    const tuer = flaechen.find((x) => x.index === f.index && x.art === 'aschetuer');
    if (tuer.verstellt.length > 0) continue; // dann meldet schon P1
    const g = liste[f.index];
    const e = eintrag(g.modell);
    const rand_m = halbMasse(g.modell).hz_m;
    let bester = null;
    for (const v of f.verstellt) {
      const ecken = [[v.rechteck.minX_m, v.rechteck.minZ_m], [v.rechteck.minX_m, v.rechteck.maxZ_m], [v.rechteck.maxX_m, v.rechteck.minZ_m], [v.rechteck.maxX_m, v.rechteck.maxZ_m]];
      const frei_m = Math.max(0, Math.min(...ecken.map(([x, z]) => weltZuLokal(g, x, z).z_m)) - rand_m);
      if (bester === null || frei_m < bester.frei_m) bester = { frei_m, durch: v.durch };
    }
    hinweise.push({ nr: 'P6', index: f.index, noetig_m: mm(e.wartung.mindestmassAscheseite_mm), frei_m: bester.frei_m, durch: bester.durch });
  }
  return hinweise;
}

function hinweisSchluessel(h) {
  return `${h.nr}|${h.index}|${h.art ?? ''}`;
}

// ---------------------------------------------------------------- Höhen und Prüfhinweise

/**
 * Raumhöhe je Gerät gegen die lichte Höhe (F2, F7).
 * @param {Konfiguration} konfig
 * @returns {Array<{ index: number, noetig_m: number, lichteHoehe_m: number, ok: boolean, mitZweiLagenOk: boolean }>}
 */
export function hoehenPruefung(konfig) {
  const lichte_m = lichteHoehe_m(konfig);
  return geraeteListe(konfig).map((g, index) => {
    const e = eintrag(g.modell);
    // Ohne Raumhöhe im Katalog (Aschebehälter, neue Bauteile) zählt die Gerätehöhe.
    const noetig_m = mm(e.raumhoeheMin_mm ?? e.hoehe_mm);
    return Object.freeze({
      index,
      noetig_m,
      lichteHoehe_m: lichte_m,
      ok: noetig_m <= lichte_m + TOLERANZ_M,
      mitZweiLagenOk: noetig_m <= 2 * lichteHoeheEineLage_m + TOLERANZ_M,
    });
  });
}

/**
 * Prüfhinweise P1 bis P6 (Warnungen, nie Invarianten), nach Gerät und Nummer sortiert.
 * @param {Konfiguration} konfig
 * @returns {Array<{ nr: 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6', index: number }>}
 */
export function pruefhinweise(konfig) {
  const liste = geraeteListe(konfig);
  const hinweise = wartungsHinweise(konfig);
  for (const h of hoehenPruefung(konfig)) {
    if (!h.ok) hinweise.push({ nr: 'P2', index: h.index, noetig_m: h.noetig_m, lichteHoehe_m: h.lichteHoehe_m, mitZweiLagenOk: h.mitZweiLagenOk });
  }
  for (const z of zuordnung(konfig)) {
    const g = liste[z.kessel];
    const e = eintrag(g.modell);
    if (e.multizyklon !== null && z.multizyklon === null) hinweise.push({ nr: 'P3', index: z.kessel });
    if (z.aschebehaelter === null) hinweise.push({ nr: 'P4', index: z.kessel });
    if (z.multizyklon !== null) {
      const lokal = weltZuLokal(g, liste[z.multizyklon].x_dm / 10, liste[z.multizyklon].z_dm / 10);
      const hinterKessel = lokal.x_m > halbMasse(g.modell).hx_m;
      if (!hinterKessel || Math.abs(lokal.z_m) > achsToleranz_m + TOLERANZ_M) {
        hinweise.push({ nr: 'P5', index: z.kessel, multizyklon: z.multizyklon });
      }
    }
  }
  return hinweise
    .map((h, reihe) => ({ h, reihe }))
    .sort((a, b) => a.h.index - b.h.index || NR_REIHENFOLGE[a.h.nr] - NR_REIHENFOLGE[b.h.nr] || a.reihe - b.reihe)
    .map(({ h }) => Object.freeze(h));
}

// ---------------------------------------------------------------- Vorschläge (AE-26)

function pruefeKessel(konfig, index) {
  const liste = geraeteListe(konfig);
  pruefeIndex(liste, index);
  const e = eintrag(liste[index].modell);
  if (e.typ !== 'kessel') throw new Error(`Das Gerät ${index} ist kein Kessel.`);
  return { kessel: liste[index], e };
}

/** Lokale Lage in Dezimetern → Gerät in Welt-Dezimetern, gleiche Drehung wie der Kessel. */
function ausLokalerLage(konfig, kessel, modell, lx_dm, lz_dm) {
  const i = kessel.drehung / 90;
  const z_dm = kessel.gespiegelt ? -lz_dm : lz_dm;
  const kandidat = neuesGeraet(
    modell,
    kessel.x_dm + lx_dm * COS[i] + z_dm * SIN[i],
    kessel.z_dm - lx_dm * SIN[i] + z_dm * COS[i],
    kessel.drehung,
  );
  if (pruefeLage(konfig, null, kandidat).ok) return kandidat;
  const frei = freieLage(konfig, modell);
  return frei === null ? null : neuesGeraet(modell, frei.x_dm, frei.z_dm, frei.drehung);
}

/**
 * Multizyklon in Verlängerung der Kesselachse hinter der Gebläse-Fläche; nicht frei → erste freie Stelle.
 * @param {Konfiguration} konfig
 * @param {number} kesselIndex
 * @returns {Geraet | null}  null, wenn der Kessel keinen Multizyklon braucht oder nichts frei ist
 * @throws {RangeError | Error} bei unbekanntem Index oder wenn das Gerät kein Kessel ist
 */
export function vorschlagMultizyklon(konfig, kesselIndex) {
  const { kessel, e } = pruefeKessel(konfig, kesselIndex);
  if (e.multizyklon === null) return null;
  const mz = eintrag(e.multizyklon);
  const A_m = halbMasse(kessel.modell).hx_m * 2;
  const lx_dm = Math.ceil((A_m / 2 + mm(e.wartung.geblaese_mm) + mm(mz.laenge_mm) / 2) * 10 - RUNDUNG);
  return ausLokalerLage(konfig, kessel, e.multizyklon, lx_dm, 0);
}

/**
 * Kleinster Aschebehälter, der das Aschevolumen des Kessels fasst – die Wahl für Vorschlag und Asche-Stutzen.
 * @param {object} e  Katalogeintrag eines Kessels
 * @returns {string | null}  Katalog-Schlüssel der Tonne; null, wenn keine groß genug ist
 */
function vorgeseheneTonne(e) {
  const noetig_l = e.ascheVolumen_l.wert;
  return modelle()
    .filter((m) => eintrag(m).typ === 'aschebehaelter' && eintrag(m).volumen_l.wert >= noetig_l)
    .sort((a, b) => eintrag(a).volumen_l.wert - eintrag(b).volumen_l.wert)[0] ?? null;
}

/**
 * Aschebehälter an der Aschetür-Fläche (seitlich) bzw. hinter dem Kessel (HSK-RA); nicht frei → erste freie Stelle.
 * @param {Konfiguration} konfig
 * @param {number} kesselIndex
 * @returns {Geraet | null}
 * @throws {RangeError | Error} bei unbekanntem Index oder wenn das Gerät kein Kessel ist
 */
export function vorschlagAschebehaelter(konfig, kesselIndex) {
  const { kessel, e } = pruefeKessel(konfig, kesselIndex);
  const modell = vorgeseheneTonne(e);
  if (modell === null) return null;
  const tonne = eintrag(modell);
  const { hx_m: halbA_m, hz_m: halbB_m } = halbMasse(kessel.modell);
  if (e.aschebehaelterLage === 'hinten') {
    const lx_dm = Math.floor((halbA_m + mm(e.ascheUeberstandHinten_mm) - mm(tonne.laenge_mm) / 2) * 10 + RUNDUNG);
    return ausLokalerLage(konfig, kessel, modell, lx_dm, 0);
  }
  const lx_dm = Math.floor((halbA_m - mm(tonne.laenge_mm) / 2) * 10 + RUNDUNG);
  const lz_dm = Math.ceil((halbB_m + mm(tonne.breite_mm) / 2) * 10 - RUNDUNG);
  return ausLokalerLage(konfig, kessel, modell, lx_dm, lz_dm);
}

// ---------------------------------------------------------------- Angaben für die 3D-Ansicht

/**
 * Länge des Rohrs zwischen Kessel und Aschetonne bei HSK-RA (Tonne hinten): Überstand hinten minus Tonnenlänge.
 * @param {object} e  Katalogeintrag eines Kessels
 * @returns {number | null}  Meter; null bei seitlicher Tonne oder wenn keine Tonne passt
 */
function ascheStutzenLaenge_m(e) {
  if (e.aschebehaelterLage !== 'hinten') return null;
  const tonne = vorgeseheneTonne(e);
  if (tonne === null) return null;
  // In ganzen Millimetern rechnen und erst dann umrechnen: 0,7 − 0,4 ergäbe 0,29999999999999993.
  return (e.ascheUeberstandHinten_mm.wert - eintrag(tonne).laenge_mm.wert) / 1000;
}

/**
 * Alles, was die 3D-Ansicht für die Gerätemodelle braucht, in Metern.
 * @param {Konfiguration} konfig
 * @returns {Array<object>}
 */
export function geraeteTeile(konfig) {
  return geraeteListe(konfig).map((g, index) => {
    const e = eintrag(g.modell);
    const { hx_m, hz_m } = halbMasse(g.modell);
    const teil = {
      index,
      modell: g.modell,
      typ: e.typ,
      bezeichnung: e.bezeichnung,
      mitte: Object.freeze({ x_m: g.x_dm / 10, z_m: g.z_dm / 10 }),
      drehung: g.drehung,
      gespiegelt: g.gespiegelt,
      breite_m: hz_m * 2,
      laenge_m: hx_m * 2,
      hoehe_m: mm(e.hoehe_mm),
    };
    let felder = [e.breite_mm, e.laenge_mm, e.hoehe_mm];
    if (e.typ === 'kessel') {
      teil.korpusBreite_m = mm(e.breite_mm);
      teil.hoeheGeblaese_m = mm(e.hoeheGeblaese_mm);
      teil.abgasrohr_m = mm(e.abgasrohr_mm);
      teil.einschubAbstand_m = mm(e.wartung.einschubAbstand_mm);
      teil.wandstreifenTiefe_m = mm(e.wartung.wandstreifenTiefe_mm);
      teil.einschubGeschaetzt = e.wartung.einschubAbstand_mm.geschaetzt;
      teil.aschebehaelterLage = e.aschebehaelterLage;
      teil.ascheStutzenLaenge_m = ascheStutzenLaenge_m(e);
      felder = [...felder, e.aufstellLaenge_mm, e.aufstellBreite_mm];
    }
    if (e.typ === 'aschebehaelter') teil.form = e.form;
    teil.geschaetzt = felder.some((f) => f.geschaetzt);
    return Object.freeze(teil);
  });
}
