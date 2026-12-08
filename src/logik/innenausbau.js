// Prüfungen und Lage für Innenwände und Öffnungen (docs/ARCHITEKTUR.md §6.3, AE-43).
// Reine Rechnung; importiert konfiguration.js nicht (die Mutatoren dort rufen diese Prüfungen auf).
// Innenwände untereinander: nur gleich ausgerichtete dürfen sich nicht längs überlappen; T-Stoß und Kreuzung sind
// gewollt (AE-51). Bewusst ungeprüft (AE-43): Innenwand oder Gerät vor einer Öffnung.
import { wandLaenge_m, wandDicke_m, zuluftUnterkante_m, abluftAbstandDecke_m } from '../masse.js';
import { oeffnungEintrag, oeffnungsModelle } from '../katalog/katalog.js';
import { innenflaeche, geraetGrundflaeche, geraeteListe, lichteHoehe_m } from './aufstellung.js';
import {
  innenwaendeListe, oeffnungenListe, innenwandRechteck, innenwandLaenge_m, rechteckeUeberlappen,
} from './ausbau-daten.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./ausbau-daten.js').Innenwand} Innenwand */
/** @typedef {import('./ausbau-daten.js').Oeffnung} Oeffnung */
/** @typedef {{ ok: true } | { ok: false, grund: string, mit: number | null }} Pruefung */

/** Rechenreserve für Vergleiche von Metern, die aus Dezimetern und Millimetern entstehen. */
const RUNDUNG_M = 1e-6;
const INNEN_ID = /^innen-(0|[1-9]\d*)$/;
const OK = Object.freeze({ ok: true });

function abgelehnt(grund, mit = null) {
  return Object.freeze({ ok: false, grund, mit });
}

function liegtIn(aussen, innen) {
  return innen.minX_m >= aussen.minX_m - RUNDUNG_M && innen.maxX_m <= aussen.maxX_m + RUNDUNG_M
    && innen.minZ_m >= aussen.minZ_m - RUNDUNG_M && innen.maxZ_m <= aussen.maxZ_m + RUNDUNG_M;
}

function halbePlatte(konfig) {
  return { halbX_m: (konfig.rasterX * wandLaenge_m) / 2, halbZ_m: (konfig.rasterZ * wandLaenge_m) / 2 };
}

/**
 * Darf die (normierte) Innenwand so stehen?
 * @param {Konfiguration} konfig
 * @param {number | null} index  Wand, die ersetzt wird; null = neue Wand
 * @param {Innenwand} wand
 * @returns {Pruefung}  in dieser Reihenfolge: 'aussen' | 'geraet' (mit Geräte-Index) | 'innenwand' (mit kleinstem Index
 *   einer gleich ausgerichteten Innenwand, die sie längs überlappt, AE-51) | 'oeffnung' (mit Öffnungs-Index)
 */
export function pruefeInnenwand(konfig, index, wand) {
  const { halbX_m, halbZ_m } = halbePlatte(konfig);
  const koerper = innenwandRechteck(wand);
  const mitteX_m = (wand.x1_dm + wand.x2_dm) / 20;
  const mitteZ_m = (wand.z1_dm + wand.z2_dm) / 20;
  const mitte = { minX_m: mitteX_m, maxX_m: mitteX_m, minZ_m: mitteZ_m, maxZ_m: mitteZ_m };
  const platte = { minX_m: -halbX_m, maxX_m: halbX_m, minZ_m: -halbZ_m, maxZ_m: halbZ_m };
  if (!liegtIn(platte, koerper) || !liegtIn(innenflaeche(konfig), mitte)) return abgelehnt('aussen');
  const geraete = geraeteListe(konfig);
  for (let j = 0; j < geraete.length; j += 1) {
    if (rechteckeUeberlappen(koerper, geraetGrundflaeche(geraete[j]))) return abgelehnt('geraet', j);
  }
  const inX = wand.z1_dm === wand.z2_dm;
  const waende = innenwaendeListe(konfig);
  for (let j = 0; j < waende.length; j += 1) {
    const gleichAusgerichtet = (waende[j].z1_dm === waende[j].z2_dm) === inX;
    if (j !== index && gleichAusgerichtet && rechteckeUeberlappen(koerper, innenwandRechteck(waende[j]))) return abgelehnt('innenwand', j);
  }
  if (index !== null) {
    const probe = { ...konfig, innenwaende: innenwaendeListe(konfig).map((w, i) => (i === index ? wand : w)) };
    const oeffnungen = oeffnungenListe(konfig);
    for (let j = 0; j < oeffnungen.length; j += 1) {
      if (oeffnungen[j].wand === `innen-${index}` && !pruefeOeffnung(probe, j, oeffnungen[j]).ok) return abgelehnt('oeffnung', j);
    }
  }
  return OK;
}

function pruefeGanzzahl(wert, name) {
  if (!Number.isInteger(wert)) throw new RangeError(`${name} muss eine ganze Zahl (Dezimeter) sein (erhalten: ${String(wert)}).`);
}

/**
 * Prüft eine Innenwand aus fremder Hand und bringt sie in die Normform x1 ≤ x2, z1 ≤ z2.
 * @param {unknown} wand
 * @returns {Innenwand}  eingefroren
 * @throws {TypeError} ohne Objekt; {RangeError} bei nicht ganzzahligen Werten, schräger Wand oder Länge 0
 */
export function normiereInnenwand(wand) {
  if (wand === null || typeof wand !== 'object') throw new TypeError('Eine Innenwand muss ein Objekt sein.');
  for (const name of ['x1_dm', 'z1_dm', 'x2_dm', 'z2_dm']) pruefeGanzzahl(wand[name], name);
  const x1_dm = Math.min(wand.x1_dm, wand.x2_dm) + 0;
  const x2_dm = Math.max(wand.x1_dm, wand.x2_dm) + 0;
  const z1_dm = Math.min(wand.z1_dm, wand.z2_dm) + 0;
  const z2_dm = Math.max(wand.z1_dm, wand.z2_dm) + 0;
  if ((x1_dm === x2_dm) === (z1_dm === z2_dm)) {
    throw new RangeError('Eine Innenwand läuft genau in x- oder z-Richtung und ist länger als 0.');
  }
  return Object.freeze({ x1_dm, z1_dm, x2_dm, z2_dm });
}

/**
 * Prüft eine Öffnung aus fremder Hand; ob die Wand steht, prüft erst pruefeOeffnung (→ 'keine-wand').
 * @param {unknown} oeffnung
 * @returns {Oeffnung}  eingefroren
 * @throws {TypeError} ohne Objekt; {Error} bei unbekanntem Modell; {RangeError} wenn pos_dm keine ganze Zahl ab 0 ist
 */
export function normiereOeffnung(oeffnung) {
  if (oeffnung === null || typeof oeffnung !== 'object') throw new TypeError('Eine Öffnung muss ein Objekt sein.');
  oeffnungEintrag(oeffnung.modell); // wirft bei unbekanntem Modell
  if (!Number.isInteger(oeffnung.pos_dm) || oeffnung.pos_dm < 0) {
    throw new RangeError(`pos_dm muss eine ganze Zahl ab 0 (Dezimeter) sein (erhalten: ${String(oeffnung.pos_dm)}).`);
  }
  return Object.freeze({ modell: oeffnung.modell, wand: oeffnung.wand, pos_dm: oeffnung.pos_dm + 0 });
}

/** Nutzbarer Bereich der Wand für Öffnungsmitten (in Metern ab Wandanfang); null, wenn es die Wand nicht gibt. */
function wandBereich(konfig, wand) {
  if (typeof wand !== 'string') return null;
  const treffer = INNEN_ID.exec(wand);
  if (treffer !== null) {
    const innen = innenwaendeListe(konfig)[Number(treffer[1])];
    return innen === undefined ? null : { von_m: 0, bis_m: innenwandLaenge_m(innen) };
  }
  // In der Außenwand bleibt an beiden Enden die Wanddicke frei (dort steht die Eckausbildung).
  return konfig.waende.includes(wand) ? { von_m: wandDicke_m, bis_m: wandLaenge_m - wandDicke_m } : null;
}

/**
 * Darf die Öffnung so sitzen? Das Modell ist schon geprüft (oeffnungEintrag).
 * @param {Konfiguration} konfig
 * @param {number | null} index  Öffnung, die ersetzt wird; null = neue Öffnung
 * @param {Oeffnung} oeffnung
 * @returns {Pruefung}  'keine-wand' | 'aussen' | 'oeffnung' (mit Öffnungs-Index)
 */
export function pruefeOeffnung(konfig, index, oeffnung) {
  const bereich = wandBereich(konfig, oeffnung.wand);
  if (bereich === null) return abgelehnt('keine-wand');
  const halb_m = oeffnungEintrag(oeffnung.modell).breite_mm.wert / 2000;
  const mitte_m = oeffnung.pos_dm / 10;
  if (mitte_m - halb_m < bereich.von_m - RUNDUNG_M || mitte_m + halb_m > bereich.bis_m + RUNDUNG_M) return abgelehnt('aussen');
  const andere = oeffnungenListe(konfig);
  for (let j = 0; j < andere.length; j += 1) {
    if (j === index || andere[j].wand !== oeffnung.wand) continue;
    const halbAndere_m = oeffnungEintrag(andere[j].modell).breite_mm.wert / 2000;
    if (Math.abs(andere[j].pos_dm / 10 - mitte_m) < halb_m + halbAndere_m - RUNDUNG_M) return abgelehnt('oeffnung', j);
  }
  return OK;
}

/**
 * Öffnungen nach dem Umnummerieren der Innenwände: Öffnungen in Außenwänden bleiben, Öffnungen in Innenwänden
 * bekommen die neue Nummer aus `neueNummer` ('innen-<alt>' → 'innen-<neu>') und entfallen, wenn ihre Wand fehlt.
 * @param {ReadonlyArray<Oeffnung>} oeffnungen
 * @param {Map<string, string>} neueNummer
 * @returns {Oeffnung[]}
 */
export function oeffnungenUmnummeriert(oeffnungen, neueNummer) {
  const ergebnis = [];
  for (const o of oeffnungen) {
    if (!INNEN_ID.test(o.wand)) ergebnis.push(o);
    else if (neueNummer.has(o.wand)) ergebnis.push(neueNummer.get(o.wand) === o.wand ? o : Object.freeze({ ...o, wand: neueNummer.get(o.wand) }));
  }
  return ergebnis;
}

/** Wandanfang und Richtung einer Außenwand auf ihrer Mittellinie (Wandkörper liegt innen an der Plattenkante). */
function aussenwandStart(konfig, kantenId) {
  const [seite, nummer] = kantenId.split('-');
  const { halbX_m, halbZ_m } = halbePlatte(konfig);
  const versatz_m = Number(nummer) * wandLaenge_m;
  const mitteDicke_m = wandDicke_m / 2;
  if (seite === 'hinten' || seite === 'vorne') {
    const z_m = seite === 'hinten' ? -halbZ_m + mitteDicke_m : halbZ_m - mitteDicke_m;
    return { x_m: -halbX_m + versatz_m, z_m, achse: 'x' };
  }
  const x_m = seite === 'links' ? -halbX_m + mitteDicke_m : halbX_m - mitteDicke_m;
  return { x_m, z_m: -halbZ_m + versatz_m, achse: 'z' };
}

/**
 * Lage einer Öffnung für 3D, Grundriss und Hinweise.
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {{ typ: string, bezeichnung: string, x_m: number, z_m: number, achse: 'x' | 'z', breite_m: number, hoehe_m: number, unterkante_m: number, innen: boolean }}
 * @throws {RangeError} bei unbekanntem Index
 */
export function oeffnungLage(konfig, index) {
  const liste = oeffnungenListe(konfig);
  if (!Number.isInteger(index) || index < 0 || index >= liste.length) {
    throw new RangeError(`Es gibt keine Öffnung mit der Nummer ${String(index)} (vorhanden: ${liste.length}).`);
  }
  const o = liste[index];
  const e = oeffnungEintrag(o.modell);
  const treffer = INNEN_ID.exec(o.wand);
  let start;
  if (treffer !== null) {
    const w = innenwaendeListe(konfig)[Number(treffer[1])];
    start = { x_m: w.x1_dm / 10, z_m: w.z1_dm / 10, achse: w.z1_dm === w.z2_dm ? 'x' : 'z' };
  } else {
    start = aussenwandStart(konfig, o.wand);
  }
  const pos_m = o.pos_dm / 10;
  const hoehe_m = e.hoehe_mm.wert / 1000;
  let unterkante_m = 0;
  if (e.typ === 'zuluft') unterkante_m = zuluftUnterkante_m;
  if (e.typ === 'abluft') unterkante_m = lichteHoehe_m(konfig) - abluftAbstandDecke_m - hoehe_m;
  return Object.freeze({
    typ: e.typ,
    bezeichnung: e.bezeichnung,
    x_m: start.x_m + (start.achse === 'x' ? pos_m : 0),
    z_m: start.z_m + (start.achse === 'z' ? pos_m : 0),
    achse: start.achse,
    breite_m: e.breite_mm.wert / 1000,
    hoehe_m,
    unterkante_m,
    innen: treffer !== null,
  });
}

/** Einmal gebaut: Der Katalog ändert sich zur Laufzeit nicht. */
let ANGEBOT = null;

/**
 * Öffnungsmodelle für die Auswahl in der Oberfläche (AE-17: die Oberfläche liest den Katalog nur über die Logik).
 * @returns {ReadonlyArray<{ modell: string, typ: string, bezeichnung: string, breite_m: number, hoehe_m: number }>}
 *   eingefroren, in der Reihenfolge des Katalogs
 */
export function oeffnungsAngebot() {
  if (ANGEBOT === null) {
    ANGEBOT = Object.freeze(oeffnungsModelle().map((modell) => {
      const e = oeffnungEintrag(modell);
      return Object.freeze({
        modell, typ: e.typ, bezeichnung: e.bezeichnung, breite_m: e.breite_mm.wert / 1000, hoehe_m: e.hoehe_mm.wert / 1000,
      });
    }));
  }
  return ANGEBOT;
}

/** Innenwand als Linie: `quer_dm` = Lage quer zur Achse, `von_dm` ≤ `bis_dm` längs. */
function achsenLage(wand) {
  const inX = wand.z1_dm === wand.z2_dm;
  return inX
    ? { inX, quer_dm: wand.z1_dm, von_dm: wand.x1_dm, bis_dm: wand.x2_dm }
    : { inX, quer_dm: wand.x1_dm, von_dm: wand.z1_dm, bis_dm: wand.z2_dm };
}

/**
 * Enden bis an die nächste Wandfläche auf jeder Seite der Wandmitte: Innenseite der Außenwand oder Fläche einer
 * querenden Innenwand. Das Ende rundet auf das Raster hinter die Fläche, damit keine Fuge bleibt (es steckt
 * weniger als 10 cm in der Wand dahinter; an einer Innenwand liegt es so auf deren Mittellinie).
 * Eine Wand, die nur mit ihrem Ende innerhalb der Länge anstößt (T-Stoß an diese Wand), begrenzt nichts – sonst
 * würde eine durchgehende Wand an jedem Abzweig gekürzt. Eine gleich ausgerichtete Wand, deren Körper die Linie
 * berührt (Achsabstand unter einer Wanddicke), begrenzt Stoß an Stoß an ihrem Ende; ihre Enden liegen schon im
 * Raster. Sie liegt ganz auf einer Seite der Wandmitte, weil sich solche Wände nicht längs überlappen (AE-51).
 */
function buendigeEnden(konfig, index, lage) {
  const innen = innenflaeche(konfig);
  const halb_m = wandDicke_m / 2;
  const mitte_m = (lage.von_dm + lage.bis_dm) / 20;
  let minus_m = lage.inX ? innen.minX_m : innen.minZ_m;
  let plus_m = lage.inX ? innen.maxX_m : innen.maxZ_m;
  // Wandkörper auf der ganzen Linie: Eine gleichlaufende Wand begrenzt genau dann, wenn pruefeInnenwand sie bei
  // Längsüberlappung abweisen würde (gleiche Toleranz über rechteckeUeberlappen).
  const quer_m = lage.quer_dm / 10;
  const linie = lage.inX
    ? { minX_m: -Infinity, maxX_m: Infinity, minZ_m: quer_m - halb_m, maxZ_m: quer_m + halb_m }
    : { minX_m: quer_m - halb_m, maxX_m: quer_m + halb_m, minZ_m: -Infinity, maxZ_m: Infinity };
  innenwaendeListe(konfig).forEach((w, i) => {
    const andere = achsenLage(w);
    if (i === index) return;
    if (andere.inX === lage.inX) {
      if (!rechteckeUeberlappen(linie, innenwandRechteck(w))) return;
      if (2 * andere.bis_dm <= lage.von_dm + lage.bis_dm) minus_m = Math.max(minus_m, andere.bis_dm / 10);
      else plus_m = Math.min(plus_m, andere.von_dm / 10);
      return;
    }
    if (lage.quer_dm < andere.von_dm || lage.quer_dm > andere.bis_dm) return;
    const stoesstAn = lage.quer_dm === andere.von_dm || lage.quer_dm === andere.bis_dm;
    if (stoesstAn && andere.quer_dm > lage.von_dm && andere.quer_dm < lage.bis_dm) return;
    const linie_m = andere.quer_dm / 10;
    // Liegt die Wandmitte in der querenden Wand selbst, begrenzt diese keine Seite.
    if (linie_m + halb_m <= mitte_m + RUNDUNG_M) minus_m = Math.max(minus_m, linie_m + halb_m);
    else if (linie_m - halb_m >= mitte_m - RUNDUNG_M) plus_m = Math.min(plus_m, linie_m - halb_m);
  });
  return { von_dm: Math.floor(minus_m * 10 + RUNDUNG_M) + 0, bis_dm: Math.ceil(plus_m * 10 - RUNDUNG_M) + 0 };
}

/**
 * Innenwand bündig eingepasst (drehen = false) oder um 90° um ihre Mitte gedreht (drehen = true; Entscheidung
 * 2026-12-08: Länge bleibt, kein Einpassen). Die Mitte rundet auf das Raster ab und der Wandanfang wird zum
 * Wandanfang; so ergibt zweimal Drehen auch bei ungerader Länge wieder die Ausgangslage. Öffnungen behalten beim
 * Einpassen ihre Lage im Raum, beim Drehen ihren Abstand vom Wandanfang. Ob die Wand so stehen darf, entscheidet
 * erst pruefeInnenwand (Aufrufer: konfiguration.js).
 * @param {Konfiguration} konfig
 * @param {number} index  vorhandene Innenwand (vom Aufrufer geprüft)
 * @param {boolean} drehen
 * @returns {{ wand: Innenwand, oeffnungen: ReadonlyArray<Oeffnung> }}  ohne Änderung: die bisherige Wand selbst
 */
export function eingepassteInnenwand(konfig, index, drehen) {
  const alt = innenwaendeListe(konfig)[index];
  const lage = achsenLage(alt);
  let neu;
  if (drehen) {
    const laenge_dm = lage.bis_dm - lage.von_dm;
    const von_dm = lage.quer_dm - Math.floor(laenge_dm / 2);
    neu = { inX: !lage.inX, quer_dm: Math.floor((lage.von_dm + lage.bis_dm) / 2) + 0, von_dm, bis_dm: von_dm + laenge_dm };
  } else {
    const enden = buendigeEnden(konfig, index, lage);
    if (enden.von_dm === lage.von_dm && enden.bis_dm === lage.bis_dm) return { wand: alt, oeffnungen: oeffnungenListe(konfig) };
    neu = { ...lage, ...enden };
  }
  const versatz_dm = drehen ? 0 : lage.von_dm - neu.von_dm;
  const wandId = `innen-${index}`;
  return {
    wand: Object.freeze(neu.inX
      ? { x1_dm: neu.von_dm, z1_dm: neu.quer_dm, x2_dm: neu.bis_dm, z2_dm: neu.quer_dm }
      : { x1_dm: neu.quer_dm, z1_dm: neu.von_dm, x2_dm: neu.quer_dm, z2_dm: neu.bis_dm }),
    oeffnungen: oeffnungenListe(konfig).map((o) => (o.wand === wandId && versatz_dm !== 0 ? Object.freeze({ ...o, pos_dm: o.pos_dm + versatz_dm }) : o)),
  };
}

/**
 * Fangpunkt für „Wand ziehen“: Liegt der Punkt höchstens eine Wanddicke (15 cm) vor einer Wandfläche, rastet die
 * Koordinate quer zu ihr so ein, dass ein Wandende dort bündig anliegt – an der Außenwand auf das Raster hinter der
 * Innenseite, an einer Innenwand (nur in ihrem Bereich) auf deren Mittellinie, bei mehreren auf die nächste.
 * Sonst der nächste Rasterpunkt.
 * @param {Konfiguration} konfig
 * @param {number} x_m
 * @param {number} z_m
 * @returns {{ x_dm: number, z_dm: number }}
 * @throws {RangeError} wenn eine Koordinate keine endliche Zahl ist
 */
export function fangeWandpunkt(konfig, x_m, z_m) {
  if (!Number.isFinite(x_m) || !Number.isFinite(z_m)) {
    throw new RangeError(`Der Punkt braucht endliche Zahlen in Metern (erhalten: ${String(x_m)}, ${String(z_m)}).`);
  }
  const innen = innenflaeche(konfig);
  const waende = innenwaendeListe(konfig).map(achsenLage);
  const fange = (wert_m, min_m, max_m, inX, laengs_m) => {
    if (wert_m <= min_m + wandDicke_m + RUNDUNG_M) return Math.floor(min_m * 10 + RUNDUNG_M) + 0;
    if (wert_m >= max_m - wandDicke_m - RUNDUNG_M) return Math.ceil(max_m * 10 - RUNDUNG_M) + 0;
    let naechste = null;
    for (const w of waende) {
      if (w.inX !== inX || laengs_m < w.von_dm / 10 - RUNDUNG_M || laengs_m > w.bis_dm / 10 + RUNDUNG_M) continue;
      const abstand_m = Math.abs(wert_m - w.quer_dm / 10);
      if (abstand_m <= wandDicke_m / 2 + wandDicke_m + RUNDUNG_M && (naechste === null || abstand_m < naechste.abstand_m)) naechste = { abstand_m, quer_dm: w.quer_dm };
    }
    return naechste === null ? Math.round(wert_m * 10) + 0 : naechste.quer_dm;
  };
  // x rastet an quer laufenden Wänden (Linie in z), z an längs laufenden (Linie in x).
  return { x_dm: fange(x_m, innen.minX_m, innen.maxX_m, false, z_m), z_dm: fange(z_m, innen.minZ_m, innen.maxZ_m, true, x_m) };
}
