/**
 * Aufbau: rechnet aus dem Verteiler-Modell die Lage aller Teile (reine Zahlen, kein three.js).
 * Koordinaten in mm: x entlang des Sammlers (links → rechts), y nach oben (0 = Fußboden),
 * z quer zur Wand (Vorlauf hinten = negativ, Rücklauf vorne = positiv).
 */
import type { Abgang, Nennweite, Verteiler } from './modell';
import {
  BAULAENGE_mm, DRUCKHALTUNG_ROHR_mm, FUSSPLATTE_mm, MAG_ABSTAND_mm, MAG_DURCHMESSER_mm, MAG_HOEHE_mm, KASTEN_KANTE_mm, MAX_FUSSABSTAND_mm, MISCHER_HOEHE_ANTEIL,
  KONSOLE_PROFIL_mm, KONSOLE_WANDABSTAND_mm, MONTAGEFREIHEIT_mm, PUMPE_BREITE_mm, RAHMEN_PROFIL_mm, ROHR, STUETZE_KANTE_mm,
} from './masse';
import { abgangDn, sammlerDn } from './hydraulik';

export type Rolle =
  | 'vorlauf' | 'ruecklauf' | 'flansch' | 'armatur' | 'pumpe' | 'motor' | 'messgeraet'
  | 'gestell' | 'daemmung' | 'weiche';

export type Vec3 = [number, number, number];

/**
 * Gestalt-Hinweis für die 3D-Ansicht: Dort wird der Körper als detailliertes Teil in derselben Hülle gezeichnet
 * (Schraubenkreis, Hebel, Kühlrippen …). Exporte, 2D-Ansichten und Kollision arbeiten weiter mit der einfachen Hülle.
 */
export type Form =
  | 'flansch' | 'endboden' | 'klappe' | 'kugelhahn' | 'hebel' | 'pumpengehaeuse' | 'motor-nass' | 'motor-trocken'
  | 'schmutzfaenger' | 'sieb' | 'wmz' | 'rechenwerk' | 'mischer' | 'stellantrieb' | 'zeiger' | 'kfe' | 'entluefter'
  | 'fussplatte' | 'profil' | 'mag';

/**
 * Bezug zur Bauteilbibliothek: Hat der Bibliotheksartikel (gleicher Schlüssel, passende DN) ein 3D-Modell, zeigt die
 * 3D-Ansicht dieses statt der eigenen Form. `neben` = Anbauteil (Hebel, Motor …), das im Herstellermodell schon enthalten ist.
 */
export interface TeilBezug { schluessel: string; dn: number; neben?: boolean }

export type Koerper =
  | { art: 'zylinder'; bauteil: string; rolle: Rolle; mitte: Vec3; achse: 'x' | 'y' | 'z'; durchmesser_mm: number; laenge_mm: number; form?: Form; richtung?: 1 | -1; teil?: TeilBezug }
  | { art: 'quader'; bauteil: string; rolle: Rolle; mitte: Vec3; groesse: Vec3; form?: Form; richtung?: 1 | -1; teil?: TeilBezug };

export interface Beschriftung { bauteil: string; text: string; pos: Vec3 }

export interface AbgangLage {
  id: string;
  x_mm: number;
  dn: Nennweite;
  /** Abstand zum vorigen Abgang (0 beim ersten) */
  abstand_mm: number;
  /** nötiger Mindestabstand zum vorigen (Flansche, Pumpen, Montagefreiheit) */
  mindestabstand_mm: number;
  /** Länge, die die Einbauten entlang des Stutzens brauchen */
  einbaulaenge_mm: number;
  /** y der Anschlussflansch-Oberkante (oben) bzw. -Unterkante (unten) */
  ende_y_mm: number;
}

export interface Aufbau {
  koerper: Koerper[];
  beschriftungen: Beschriftung[];
  abgaenge: AbgangLage[];
  sammlerDn: Nennweite;
  /** Außenmaß des Sammlers quer (Rohr-Ø oder Kastenkante) */
  sammlerQuer_mm: number;
  sammlerLaenge_mm: number;
  fuesse_x_mm: number[];
  /** Hüllquader über alle Teile */
  min: Vec3;
  max: Vec3;
}

/** halbe Breite eines Abgangs entlang x (Flansch oder Pumpe) */
export function halbeBreite_mm(a: Abgang): number {
  const flansch = ROHR[abgangDn(a)].flansch_mm / 2;
  if (!a.pumpe) return flansch;
  const pumpe = (PUMPE_BREITE_mm[a.pumpe.bauart] * (a.pumpe.doppelpumpe ? 2 : 1)) / 2;
  return Math.max(flansch, pumpe);
}

export function mindestabstand_mm(vorher: Abgang, a: Abgang): number {
  return Math.ceil(halbeBreite_mm(vorher) + halbeBreite_mm(a) + MONTAGEFREIHEIT_mm);
}

export function sammlerQuer_mm(v: Verteiler): number {
  const aussen = ROHR[sammlerDn(v)].aussen_mm;
  if (v.sammler.profil === 'rund') return aussen;
  return KASTEN_KANTE_mm.find((k) => k >= aussen) ?? KASTEN_KANTE_mm[KASTEN_KANTE_mm.length - 1];
}

/** Länge, die die Einbauten eines Abgangs auf dem Stutzen belegen (ohne Rohrstücke dazwischen). */
export function einbaulaenge_mm(a: Abgang): number {
  const sp = 40; // Rohrstück zwischen zwei Einbauten
  const absperr = a.armaturen.absperrung === 'keine' ? 0 : BAULAENGE_mm[a.armaturen.absperrung];
  const vl = [absperr, a.pumpe ? a.pumpe.baulaenge_mm : 0, hatMischer(a) ? BAULAENGE_mm.mischer : 0, absperr];
  const rl = [absperr, a.armaturen.schmutzfaenger ? BAULAENGE_mm.schmutzfaenger : 0,
    a.armaturen.waermemengenzaehler ? BAULAENGE_mm.waermemengenzaehler : 0, absperr];
  const summe = (l: number[]) => l.filter((x) => x > 0).reduce((s, x) => s + x + sp, 0);
  return Math.max(summe(vl), summe(rl)) + BAULAENGE_mm.flanschpaar + 60;
}

export function hatMischer(a: Abgang): boolean {
  return !!a.pumpe && (a.pumpe.mischer !== 'keiner' || a.pumpe.ruecklaufanhebung);
}

export function berechneAufbau(v: Verteiler): Aufbau {
  const k: Koerper[] = [];
  const b: Beschriftung[] = [];
  const s = v.sammler;
  const dnS = sammlerDn(v);
  const quer = sammlerQuer_mm(v);
  const y0 = s.achshoehe_mm;
  const zVL = -s.achsabstand_mm / 2;
  const zRL = s.achsabstand_mm / 2;

  // 1. Lage der Abgänge entlang x
  const lagen: AbgangLage[] = [];
  let x = s.ueberstand_mm;
  v.abgaenge.forEach((a, i) => {
    const min = i === 0 ? 0 : mindestabstand_mm(v.abgaenge[i - 1], a);
    const abstand = i === 0 ? 0 : (a.abstand_mm ?? min);
    x += abstand;
    const richtung = a.seite === 'oben' ? 1 : -1;
    lagen.push({
      id: a.id, x_mm: x, dn: abgangDn(a), abstand_mm: abstand, mindestabstand_mm: min,
      einbaulaenge_mm: einbaulaenge_mm(a), ende_y_mm: y0 + richtung * a.stutzenhoehe_mm,
    });
  });
  const laenge = x + s.ueberstand_mm;

  // 2. Sammler
  for (const [z, rolle, id] of [[zVL, 'vorlauf', 'sammler-vl'], [zRL, 'ruecklauf', 'sammler-rl']] as const) {
    if (s.profil === 'rund') {
      k.push({ art: 'zylinder', bauteil: id, rolle, mitte: [laenge / 2, y0, z], achse: 'x', durchmesser_mm: quer, laenge_mm: laenge });
    } else {
      k.push({ art: 'quader', bauteil: id, rolle, mitte: [laenge / 2, y0, z], groesse: [laenge, quer, quer] });
    }
    // Endböden
    for (const xe of [-5, laenge + 5]) {
      k.push({ art: 'quader', bauteil: id, rolle: 'flansch', mitte: [xe, y0, z], groesse: [10, quer + 10, quer + 10], form: s.profil === 'rund' ? 'endboden' : undefined, richtung: xe < 0 ? -1 : 1 });
    }
    if (v.daemmung.aktiv && v.daemmung.dicke_mm > 0) {
      const d = quer + 2 * v.daemmung.dicke_mm;
      k.push({ art: 'quader', bauteil: id, rolle: 'daemmung', mitte: [laenge / 2, y0, z], groesse: [laenge, d, d] });
    }
  }

  // 3. Gestell
  const nFuesse = Math.max(2, Math.ceil(laenge / MAX_FUSSABSTAND_mm) + 1);
  const rand = Math.min(s.ueberstand_mm / 2, laenge / 4);
  const fuesse: number[] = [];
  for (let i = 0; i < nFuesse; i++) fuesse.push(rand + ((laenge - 2 * rand) * i) / (nFuesse - 1));
  const stuetzeH = Math.max(0, y0 - quer / 2);
  const g = (mitte: Vec3, groesse: Vec3, form: Form = 'profil') => k.push({ art: 'quader', bauteil: 'gestell', rolle: 'gestell', mitte, groesse, form });
  if (s.befestigung === 'wandkonsole') {
    // Konsolen unter den Sammlern, Wand hinter dem Rücklauf
    const zWand = zRL + quer / 2 + KONSOLE_WANDABSTAND_mm;
    const zVorn = zVL - quer / 2;
    const yK = y0 - quer / 2 - KONSOLE_PROFIL_mm / 2;
    for (const xf of fuesse) {
      g([xf, yK, (zVorn + zWand) / 2], [KONSOLE_PROFIL_mm, KONSOLE_PROFIL_mm, zWand - zVorn]);
      g([xf, yK - 60, zWand - 6], [160, 250, 12], 'fussplatte');
    }
  } else {
    const rahmen = s.befestigung === 'rahmen';
    const fussH = rahmen ? RAHMEN_PROFIL_mm : 0;
    const hS = Math.max(0, stuetzeH - fussH);
    for (const xf of fuesse) {
      for (const z of [zVL, zRL]) {
        g([xf, fussH + hS / 2, z], [STUETZE_KANTE_mm, hS, STUETZE_KANTE_mm]);
        if (!rahmen) g([xf, 6, z], [FUSSPLATTE_mm, 12, FUSSPLATTE_mm], 'fussplatte');
      }
      if (rahmen) g([xf, RAHMEN_PROFIL_mm / 2, 0], [RAHMEN_PROFIL_mm, RAHMEN_PROFIL_mm, zRL - zVL + RAHMEN_PROFIL_mm]);
    }
    if (rahmen) for (const z of [zVL, zRL]) g([laenge / 2, RAHMEN_PROFIL_mm / 2, z], [laenge, RAHMEN_PROFIL_mm, RAHMEN_PROFIL_mm]);
  }

  // 4. Abgänge
  v.abgaenge.forEach((a, i) => abgangKoerper(a, lagen[i], v, quer, k, b, i));

  // 5. Zubehör am Sammler
  const z = v.zubehoer;
  if (z.entluefter) {
    k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'armatur', mitte: [laenge - 60, y0 + quer / 2 + 60, zVL], achse: 'y', durchmesser_mm: 60, laenge_mm: 120, form: 'entluefter' });
  }
  if (z.entleerung) {
    for (const zz of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'armatur', mitte: [60, y0 - quer / 2 - 50, zz], achse: 'y', durchmesser_mm: 40, laenge_mm: 100, form: 'kfe', richtung: -1 });
    }
  }
  if (z.thermometerSammler) {
    for (const zz of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'messgeraet', mitte: [laenge - 150, y0, zz + Math.sign(zz) * (quer / 2 + 40)], achse: 'z', durchmesser_mm: 70, laenge_mm: 30, form: 'zeiger', richtung: Math.sign(zz) as 1 | -1 });
    }
  }
  if (z.manometerSammler) {
    k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'messgeraet', mitte: [laenge - 260, y0 + quer / 2 + 80, zVL], achse: 'z', durchmesser_mm: 80, laenge_mm: 30, form: 'zeiger', richtung: -1 });
  }
  if (z.hydraulischeWeiche) {
    const dW = ROHR[dnS].aussen_mm * 1.6;
    const xW = -250 - dW / 2;
    const hW = s.achsabstand_mm + 600;
    k.push({ art: 'zylinder', bauteil: 'weiche', rolle: 'weiche', mitte: [xW, y0 + 150, 0], achse: 'y', durchmesser_mm: dW, laenge_mm: hW });
    for (const [zz, rolle] of [[zVL, 'vorlauf'], [zRL, 'ruecklauf']] as const) {
      k.push({ art: 'zylinder', bauteil: 'weiche', rolle, mitte: [(xW + 0) / 2, y0, zz], achse: 'x', durchmesser_mm: ROHR[dnS].aussen_mm, laenge_mm: -xW });
    }
    k.push({ art: 'quader', bauteil: 'weiche', rolle: 'gestell', mitte: [xW, (y0 + 150 - hW / 2) / 2, 0], groesse: [STUETZE_KANTE_mm, Math.max(10, y0 + 150 - hW / 2), STUETZE_KANTE_mm] });
    b.push({ bauteil: 'weiche', text: 'Hydraulische Weiche', pos: [xW, y0 + 150 + hW / 2 + 120, 0] });
  }

  if (z.druckhaltung) {
    // Anschluss am Rücklaufsammler, waagerecht zum Ausdehnungsgefäß, dann hinunter. Normalerweise vor dem Sammler
    // nahe dem Anfang; bei Wandkonsole steht hinter dem Rücklauf die Wand – dann neben dem Sammlerende.
    const hMag = Math.max(300, Math.min(MAG_HOEHE_mm, y0 - 150));
    const r = DRUCKHALTUNG_ROHR_mm;
    const wand = s.befestigung === 'wandkonsole';
    // Wandkonsole: Gefäß so weit von der Wand, dass es frei steht; die Leitung trifft es trotzdem von oben
    const zWandFrei = zRL + quer / 2 + KONSOLE_WANDABSTAND_mm - MAG_DURCHMESSER_mm / 2 - 30;
    const pos: Vec3 = wand ? [laenge + MAG_ABSTAND_mm, 0, Math.min(zRL, zWandFrei)] : [150, 0, zRL + quer / 2 + MAG_ABSTAND_mm];
    const zSenk = wand ? zRL : pos[2];
    if (wand) k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'ruecklauf', mitte: [laenge + MAG_ABSTAND_mm / 2, y0, zRL], achse: 'x', durchmesser_mm: r, laenge_mm: MAG_ABSTAND_mm });
    else k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'ruecklauf', mitte: [150, y0, zRL + quer / 2 + MAG_ABSTAND_mm / 2], achse: 'z', durchmesser_mm: r, laenge_mm: MAG_ABSTAND_mm });
    if (y0 > hMag) k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'ruecklauf', mitte: [pos[0], (y0 + hMag) / 2, zSenk], achse: 'y', durchmesser_mm: r, laenge_mm: y0 - hMag });
    k.push({ art: 'zylinder', bauteil: 'zubehoer', rolle: 'armatur', mitte: [pos[0], hMag / 2, pos[2]], achse: 'y', durchmesser_mm: MAG_DURCHMESSER_mm, laenge_mm: hMag, form: 'mag' });
    b.push({ bauteil: 'zubehoer', text: 'Druckhaltung', pos: [pos[0], Math.max(hMag, y0) + 150, pos[2]] });
  }

  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const kk of k) {
    const g = huelle(kk);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], kk.mitte[i] - g[i] / 2);
      max[i] = Math.max(max[i], kk.mitte[i] + g[i] / 2);
    }
  }
  return { koerper: k, beschriftungen: b, abgaenge: lagen, sammlerDn: dnS, sammlerQuer_mm: quer, sammlerLaenge_mm: laenge, fuesse_x_mm: fuesse, min, max };
}

/** Ausdehnung eines Körpers in x, y, z */
export function huelle(kk: Koerper): Vec3 {
  if (kk.art === 'quader') return kk.groesse;
  const d = kk.durchmesser_mm;
  const l = kk.laenge_mm;
  return kk.achse === 'x' ? [l, d, d] : kk.achse === 'y' ? [d, l, d] : [d, d, l];
}

function abgangKoerper(a: Abgang, lage: AbgangLage, v: Verteiler, quer: number, k: Koerper[], b: Beschriftung[], index: number) {
  const y0 = v.sammler.achshoehe_mm;
  const r = a.seite === 'oben' ? 1 : -1;
  const x = lage.x_mm;
  const rohr = ROHR[lage.dn];
  const zVL = -v.sammler.achsabstand_mm / 2;
  const zRL = v.sammler.achsabstand_mm / 2;
  const start = y0 + (r * quer) / 2;
  const ende = lage.ende_y_mm;
  const stutzenL = Math.abs(ende - start);
  const id = a.id;

  for (const [z, rolle] of [[zVL, 'vorlauf'], [zRL, 'ruecklauf']] as const) {
    k.push({ art: 'zylinder', bauteil: id, rolle, mitte: [x, (start + ende) / 2, z], achse: 'y', durchmesser_mm: rohr.aussen_mm, laenge_mm: stutzenL });
    k.push({ art: 'zylinder', bauteil: id, rolle: 'flansch', mitte: [x, ende - (r * 10), z], achse: 'y', durchmesser_mm: rohr.flansch_mm, laenge_mm: 20, form: 'flansch' });
  }

  // Einbauten der Reihe nach entlang des Stutzens (cursor = Abstand vom Sammler)
  const setze = (_z: number, cursor: number, laenge: number) => start + r * (cursor + laenge / 2);
  const absperr = a.armaturen.absperrung;
  for (const z of [zVL, zRL]) {
    let c = 40;
    const istVL = z === zVL;
    if (absperr !== 'keine') {
      const l = BAULAENGE_mm[absperr];
      k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [x, setze(z, c, l), z], achse: 'y', durchmesser_mm: absperr === 'klappe' ? rohr.flansch_mm : rohr.aussen_mm * 1.25, laenge_mm: l, form: absperr === 'klappe' ? 'klappe' : 'kugelhahn', teil: { schluessel: absperr, dn: lage.dn } });
      // Hebel
      k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [x - rohr.flansch_mm / 2 - 60, setze(z, c, l), z], groesse: [160, 20, 30], form: 'hebel', richtung: 1, teil: { schluessel: absperr, dn: lage.dn, neben: true } });
      c += l + 40;
    }
    if (istVL && a.pumpe) {
      const p = a.pumpe;
      const l = p.baulaenge_mm;
      const yP = setze(z, c, l);
      const breite = PUMPE_BREITE_mm[p.bauart];
      const pumpeTeil: TeilBezug = { schluessel: `pumpe:${`${p.hersteller} ${p.modell}`.trim() || 'Pumpe'}`, dn: lage.dn };
      k.push({ art: 'zylinder', bauteil: id, rolle: 'pumpe', mitte: [x, yP, z], achse: 'y', durchmesser_mm: Math.max(rohr.flansch_mm, breite * 0.6), laenge_mm: l, form: 'pumpengehaeuse', teil: pumpeTeil });
      const koepfe = p.doppelpumpe ? [-breite / 2, breite / 2] : [0];
      for (const dx of koepfe) {
        if (p.bauart === 'nasslaeufer') {
          k.push({ art: 'quader', bauteil: id, rolle: 'motor', mitte: [x + dx, yP, z - breite * 0.45], groesse: [breite * 0.7, breite * 0.7, breite * 0.5], form: 'motor-nass', richtung: -1, teil: { ...pumpeTeil, neben: true } });
        } else {
          k.push({ art: 'zylinder', bauteil: id, rolle: 'motor', mitte: [x + dx, yP, z - breite * 0.55], achse: 'z', durchmesser_mm: breite * 0.75, laenge_mm: breite * 0.8, form: 'motor-trocken', richtung: -1, teil: { ...pumpeTeil, neben: true } });
        }
      }
      c += l + 40;
    }
    if (!istVL && a.armaturen.schmutzfaenger) {
      const l = BAULAENGE_mm.schmutzfaenger;
      k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [x, setze(z, c, l), z], achse: 'y', durchmesser_mm: rohr.aussen_mm * 1.6, laenge_mm: l, form: 'schmutzfaenger', teil: { schluessel: 'schmutzfaenger', dn: lage.dn } });
      k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [x, setze(z, c, l), z + rohr.aussen_mm], achse: 'z', durchmesser_mm: rohr.aussen_mm, laenge_mm: rohr.aussen_mm * 1.2, form: 'sieb', richtung: 1, teil: { schluessel: 'schmutzfaenger', dn: lage.dn, neben: true } });
      c += l + 40;
    }
    if (!istVL && a.armaturen.waermemengenzaehler) {
      const l = BAULAENGE_mm.waermemengenzaehler;
      const yW = setze(z, c, l);
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x, yW, z], achse: 'y', durchmesser_mm: rohr.aussen_mm * 1.3, laenge_mm: l, form: 'wmz', teil: { schluessel: 'wmz', dn: lage.dn } });
      k.push({ art: 'quader', bauteil: id, rolle: 'messgeraet', mitte: [x, yW, z + rohr.aussen_mm], groesse: [110, 120, 50], form: 'rechenwerk', richtung: 1, teil: { schluessel: 'wmz', dn: lage.dn, neben: true } });
      c += l + 40;
    }
  }

  // Mischer / Rücklaufanhebung: Ventil im Vorlauf + Querverbindung zum Rücklauf
  if (hatMischer(a)) {
    const yM = start + r * Math.max(120, stutzenL * MISCHER_HOEHE_ANTEIL);
    k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [x, yM, zVL], groesse: [rohr.flansch_mm * 0.9, BAULAENGE_mm.mischer, rohr.flansch_mm * 0.9], form: 'mischer' });
    k.push({ art: 'quader', bauteil: id, rolle: 'motor', mitte: [x, yM, zVL - rohr.flansch_mm * 0.7], groesse: [90, 110, 80], form: 'stellantrieb', richtung: -1 });
    k.push({ art: 'zylinder', bauteil: id, rolle: 'ruecklauf', mitte: [x, yM, 0], achse: 'z', durchmesser_mm: rohr.aussen_mm, laenge_mm: zRL - zVL });
    if (a.pumpe?.mischer === '4-wege') {
      k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [x, yM, zRL], groesse: [rohr.flansch_mm * 0.9, BAULAENGE_mm.mischer, rohr.flansch_mm * 0.9], form: 'mischer', richtung: -1 });
    }
  }

  // Messgeräte oben am Stutzen (vor dem Anschlussflansch)
  const yMess = ende - r * 120;
  if (a.armaturen.thermometer) {
    for (const z of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x + rohr.aussen_mm / 2 + 40, yMess, z], achse: 'x', durchmesser_mm: 70, laenge_mm: 30, form: 'zeiger', richtung: 1 });
    }
  }
  if (a.armaturen.manometer) {
    k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x - rohr.aussen_mm / 2 - 40, yMess - r * 90, zVL], achse: 'x', durchmesser_mm: 80, laenge_mm: 30, form: 'zeiger', richtung: -1 });
  }
  if (a.armaturen.entleerung) {
    for (const z of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [x, start + r * 20, z + Math.sign(z) * (rohr.aussen_mm / 2 + 40)], achse: 'z', durchmesser_mm: 30, laenge_mm: 80, form: 'kfe', richtung: Math.sign(z) as 1 | -1 });
    }
  }

  if (v.daemmung.aktiv && v.daemmung.dicke_mm > 0) {
    for (const z of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'daemmung', mitte: [x, (start + ende) / 2, z], achse: 'y', durchmesser_mm: rohr.aussen_mm + 2 * v.daemmung.dicke_mm, laenge_mm: stutzenL });
    }
  }

  // Beschriftungen abwechselnd hoch, damit sich Nachbarn nicht überdecken
  b.push({ bauteil: id, text: a.name, pos: [x, ende + r * (140 + (index % 2) * 190), 0] });
}
