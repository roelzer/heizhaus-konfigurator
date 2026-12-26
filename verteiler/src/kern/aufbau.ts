/**
 * Aufbau: rechnet aus dem Verteiler-Modell die Lage aller Teile (reine Zahlen, kein three.js).
 * Koordinaten in mm: x entlang des Sammlers (links → rechts), y nach oben (0 = Fußboden),
 * z quer zur Wand (Vorlauf hinten = negativ, Rücklauf vorne = positiv).
 */
import { berechneWeiche } from './weiche';
import type { Abgang, Nennweite, Verteiler } from './modell';
import {
  ABSCHEIDER, BOGEN_RADIUS_FAKTOR, PUMPENGRUPPE, BAULAENGE_mm, DRUCKHALTUNG_ROHR_mm, FUSSPLATTE_mm, MAG_ABSTAND_mm, MAG_DURCHMESSER_mm, MAG_HOEHE_mm, KASTEN_KANTE_mm, MAX_FUSSABSTAND_mm, MISCHER_HOEHE_ANTEIL,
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
  | 'fussplatte' | 'profil' | 'mag' | 'bogen' | 'pumpe-stehend' | 'grundrahmen' | 'abscheider';

/** Rohrbogen 90°: Ecke der beiden Rohrachsen, Richtungen der beiden Schenkel (Einheitsachsen), Radius und Rohr-Ø */
export interface BogenLage { ecke: Vec3; d1: Vec3; d2: Vec3; radius_mm: number; rohr_mm: number }

/**
 * Bezug zur Bauteilbibliothek: Hat der Bibliotheksartikel (gleicher Schlüssel, passende DN) ein 3D-Modell, zeigt die
 * 3D-Ansicht dieses statt der eigenen Form. `neben` = Anbauteil (Hebel, Motor …), das im Herstellermodell schon enthalten ist.
 */
export interface TeilBezug { schluessel: string; dn: number; neben?: boolean }

export type Koerper =
  | { art: 'zylinder'; bauteil: string; rolle: Rolle; mitte: Vec3; achse: 'x' | 'y' | 'z'; durchmesser_mm: number; laenge_mm: number; form?: Form; richtung?: 1 | -1; teil?: TeilBezug }
  | { art: 'quader'; bauteil: string; rolle: Rolle; mitte: Vec3; groesse: Vec3; form?: Form; richtung?: 1 | -1; teil?: TeilBezug; bogen?: BogenLage };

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
export function einbaulaenge_mm(a: Abgang, pumpeImStutzen = true): number {
  const sp = 40; // Rohrstück zwischen zwei Einbauten
  const absperr = a.armaturen.absperrung === 'keine' ? 0 : BAULAENGE_mm[a.armaturen.absperrung];
  const vl = [absperr, a.pumpe && pumpeImStutzen ? a.pumpe.baulaenge_mm : 0, hatMischer(a) ? BAULAENGE_mm.mischer : 0, absperr];
  const rl = [absperr, a.armaturen.schmutzfaenger ? BAULAENGE_mm.schmutzfaenger : 0,
    a.armaturen.waermemengenzaehler ? BAULAENGE_mm.waermemengenzaehler : 0, absperr];
  const summe = (l: number[]) => l.filter((x) => x > 0).reduce((s, x) => s + x + sp, 0);
  return Math.max(summe(vl), summe(rl)) + BAULAENGE_mm.flanschpaar + 60;
}

export function hatMischer(a: Abgang): boolean {
  return !!a.pumpe && (a.pumpe.mischer !== 'keiner' || a.pumpe.ruecklaufanhebung);
}

/**
 * Pumpengruppe am Boden: nur am ersten Abgang (Gruppe links) oder, wenn dort keine ist, am letzten (Gruppe rechts),
 * damit die Leitungen am Sammlerende frei hinausführen. Bei jedem anderen Abgang bleibt die Pumpe im Stutzen.
 */
export function bodenGruppeIndex(v: Verteiler): number {
  const n = v.abgaenge.length;
  const passt = (a: Abgang | undefined) => !!a?.pumpe && a.pumpe.aufstellung === 'boden' && a.seite === 'oben';
  if (passt(v.abgaenge[0])) return 0;
  if (n > 1 && passt(v.abgaenge[n - 1])) return n - 1;
  return -1;
}

/** Nennweite der Notweiche: wie der größte Abgang (in den Plänen so groß wie der Netzanschluss), sonst Sammler-DN */
export function notweicheDn(v: Verteiler): Nennweite {
  const dns = v.abgaenge.map((a) => abgangDn(a));
  return dns.length ? (Math.max(...dns) as Nennweite) : sammlerDn(v);
}

export function hatBodenGruppe(v: Verteiler, index: number): boolean {
  return index >= 0 && bodenGruppeIndex(v) === index;
}

/** Seite der Bodengruppe: −1 links vom Sammleranfang, +1 rechts vom Sammlerende, 0 keine */
export function bodenGruppeSeite(v: Verteiler): -1 | 0 | 1 {
  const i = bodenGruppeIndex(v);
  return i < 0 ? 0 : i === 0 ? -1 : 1;
}

/**
 * Körper für Exporte und 2D-Zeichnungen: ein Rohrbogen wird dort als zwei kurze Rohrstücke bis zur Ecke ausgegeben
 * (Gehrung) statt als Hüllquader. Alle anderen Körper bleiben, wie sie sind.
 */
export function exportKoerper(koerper: Koerper[]): Koerper[] {
  return koerper.flatMap((k): Koerper[] => {
    if (k.form !== 'bogen' || k.art !== 'quader' || !k.bogen) return [k];
    const { ecke, d1, d2, radius_mm, rohr_mm } = k.bogen;
    return [d1, d2].map((d): Koerper => {
      const achse = d[0] !== 0 ? 'x' : d[1] !== 0 ? 'y' : 'z';
      const l = radius_mm + rohr_mm / 2;
      const mitte: Vec3 = [0, 1, 2].map((i) => ecke[i] + d[i] * (radius_mm - l / 2)) as Vec3;
      return { art: 'zylinder', bauteil: k.bauteil, rolle: k.rolle, mitte, achse, durchmesser_mm: rohr_mm, laenge_mm: l };
    });
  });
}

/** Bogenkörper an einer Ecke (Hülle: Quader über beide Schenkel) */
export function bogenKoerper(bauteil: string, rolle: Rolle, ecke: Vec3, d1: Vec3, d2: Vec3, radius_mm: number, rohr_mm: number): Koerper {
  const rho = rohr_mm / 2;
  const mitte: Vec3 = [0, 1, 2].map((i) => ecke[i] + (radius_mm / 2) * (d1[i] + d2[i])) as Vec3;
  const groesse: Vec3 = [0, 1, 2].map((i) => (d1[i] !== 0 || d2[i] !== 0 ? radius_mm + 2 * rho : 2 * rho)) as Vec3;
  return { art: 'quader', bauteil, rolle, mitte, groesse, form: 'bogen', bogen: { ecke, d1, d2, radius_mm, rohr_mm } };
}

/**
 * Rohrleitung durch achsparallele Punkte: gerade Rohre, an jeder inneren Ecke ein 90°-Bogen (Radius 1,5 × Ø,
 * bei kurzen Schenkeln kleiner). Liefert die Körper der Leitung.
 */
export function leitung(bauteil: string, rolle: Rolle, punkte: Vec3[], rohr_mm: number): Koerper[] {
  const out: Koerper[] = [];
  const n = punkte.length;
  const laenge = (a: Vec3, b: Vec3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const richtung = (a: Vec3, b: Vec3): Vec3 => {
    const l = laenge(a, b) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
  };
  // Radius je innerer Ecke: höchstens die Hälfte der angrenzenden Schenkel
  const radien: number[] = punkte.map((p, i) => {
    if (i === 0 || i === n - 1) return 0;
    return Math.max(0, Math.min(BOGEN_RADIUS_FAKTOR * rohr_mm, laenge(punkte[i - 1], p) / 2, laenge(p, punkte[i + 1]) / 2));
  });
  for (let i = 0; i < n - 1; i++) {
    const a = punkte[i];
    const b = punkte[i + 1];
    const d = richtung(a, b);
    const l = laenge(a, b);
    const ra = radien[i];
    const rb = radien[i + 1];
    const rest = l - ra - rb;
    if (rest > 0.5) {
      const achse = d[0] !== 0 ? 'x' : d[1] !== 0 ? 'y' : 'z';
      const mitte: Vec3 = [0, 1, 2].map((k) => a[k] + d[k] * (ra + rest / 2)) as Vec3;
      out.push({ art: 'zylinder', bauteil, rolle, mitte, achse, durchmesser_mm: rohr_mm, laenge_mm: rest });
    }
  }
  for (let i = 1; i < n - 1; i++) {
    if (radien[i] <= 0) continue;
    const d1 = richtung(punkte[i], punkte[i - 1]);
    const d2 = richtung(punkte[i], punkte[i + 1]);
    if (d1.every((x, k) => x === -d2[k])) continue; // gerade durch
    out.push(bogenKoerper(bauteil, rolle, punkte[i], d1, d2, radien[i], rohr_mm));
  }
  return out;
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
      einbaulaenge_mm: einbaulaenge_mm(a, !hatBodenGruppe(v, i)), ende_y_mm: y0 + richtung * a.stutzenhoehe_mm,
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
  v.abgaenge.forEach((a, i) => abgangKoerper(a, lagen[i], v, quer, k, b, i, laenge));

  // 5. Zubehör am Sammler
  const z = v.zubehoer;
  const gruppenSeite = bodenGruppeSeite(v);
  if (z.entluefter && gruppenSeite === 0) {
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
  // Belegung neben den Sammlerenden auf der Rücklauf-Linie (y0, zRL): bis wohin dort schon eine Leitung reicht.
  // Die Druckhaltung an der Wandkonsole setzt dort an und steht weiter außen.
  const belegt = { links: 0, rechts: laenge, weicheAussen: 0 };
  if (z.hydraulischeWeiche && z.weicheBauart === 'notweiche') {
    // Notweiche: kurzer Bypass zwischen den Sammlern mit Absperrklappe (normal zu), am Ende ohne Pumpengruppe
    const dnN = notweicheDn(v);
    const rN = ROHR[dnN];
    const rechts = gruppenSeite !== 1;
    const zA = zVL + quer / 2;
    const zB = zRL - quer / 2;
    const klappeQuer = (zN: number, xN: number) => {
      k.push({ art: 'zylinder', bauteil: 'weiche', rolle: 'armatur', mitte: [xN, y0, zN], achse: 'z', durchmesser_mm: rN.flansch_mm, laenge_mm: BAULAENGE_mm.klappe, form: 'klappe', richtung: 1, teil: { schluessel: 'klappe', dn: dnN } });
      k.push({ art: 'quader', bauteil: 'weiche', rolle: 'armatur', mitte: [xN, y0 + rN.flansch_mm / 2 + 30, zN], groesse: [160, 20, 30], form: 'hebel', richtung: 1, teil: { schluessel: 'klappe', dn: dnN, neben: true } });
    };
    let xText: number;
    if (zB - zA > BAULAENGE_mm.klappe + 20) {
      const xN = rechts ? laenge - s.ueberstand_mm / 2 : s.ueberstand_mm / 2;
      k.push({ art: 'zylinder', bauteil: 'weiche', rolle: 'weiche', mitte: [xN, y0, (zA + zB) / 2], achse: 'z', durchmesser_mm: rN.aussen_mm, laenge_mm: zB - zA });
      klappeQuer((zA + zB) / 2, xN);
      xText = xN;
    } else {
      // Sammler zu eng beieinander: Bypass als Bügel neben dem Sammlerende
      const aus = Math.max(250, rN.flansch_mm + 100);
      const xU = rechts ? laenge + aus : -aus;
      const xE = rechts ? laenge : 0;
      k.push(...leitung('weiche', 'weiche', [[xE, y0, zVL], [xU, y0, zVL], [xU, y0, zRL], [xE, y0, zRL]], rN.aussen_mm));
      klappeQuer(0, xU);
      if (rechts) belegt.rechts = xU; else belegt.links = xU;
      xText = xU;
    }
    b.push({ bauteil: 'weiche', text: 'Notweiche (normal zu)', pos: [xText, y0 + quer / 2 + 380, 0] });
  } else if (z.hydraulischeWeiche) {
    const dW = berechneWeiche(v).gewaehlt.aussen_mm;
    // Links vom Sammler; steht dort die Pumpengruppe am Boden, rechts neben dem Sammlerende
    const rechts = gruppenSeite === -1;
    const xW = rechts ? laenge + 250 + dW / 2 : -250 - dW / 2;
    const hW = s.achsabstand_mm + 600;
    k.push({ art: 'zylinder', bauteil: 'weiche', rolle: 'weiche', mitte: [xW, y0 + 150, 0], achse: 'y', durchmesser_mm: dW, laenge_mm: hW });
    for (const [zz, rolle] of [[zVL, 'vorlauf'], [zRL, 'ruecklauf']] as const) {
      const xa = rechts ? laenge : 0;
      k.push({ art: 'zylinder', bauteil: 'weiche', rolle, mitte: [(xW + xa) / 2, y0, zz], achse: 'x', durchmesser_mm: ROHR[dnS].aussen_mm, laenge_mm: Math.abs(xW - xa) });
    }
    if (rechts) belegt.rechts = xW; else belegt.links = xW;
    belegt.weicheAussen = dW / 2;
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
    // steht rechts die Pumpengruppe, kommt das Gefäß bei Wandkonsole an den Sammleranfang
    const links = wand && gruppenSeite === 1;
    // außerhalb von Weiche bzw. Notweiche-Bügel auf derselben Seite
    const xAnsatz = links ? belegt.links : belegt.rechts;
    const weiter = (links ? -belegt.links : belegt.rechts - laenge) > 0 ? Math.max(belegt.weicheAussen, 100) + MAG_DURCHMESSER_mm / 2 + 150 : MAG_ABSTAND_mm;
    const xWand = links ? xAnsatz - weiter : xAnsatz + weiter;
    const pos: Vec3 = wand ? [xWand, 0, Math.min(zRL, zWandFrei)] : [150, 0, zRL + quer / 2 + MAG_ABSTAND_mm];
    const zSenk = wand ? zRL : pos[2];
    // Leitung mit Bogen: waagerecht vom Rücklaufsammler weg, dann hinunter auf das Gefäß
    const von: Vec3 = wand ? [xAnsatz, y0, zRL] : [150, y0, zRL + quer / 2];
    const knick: Vec3 = [pos[0], y0, zSenk];
    k.push(...leitung('zubehoer', 'ruecklauf', y0 > hMag ? [von, knick, [pos[0], hMag, zSenk]] : [von, knick], r));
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

function abgangKoerper(a: Abgang, lage: AbgangLage, v: Verteiler, quer: number, k: Koerper[], b: Beschriftung[], index: number, laenge: number) {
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
  const boden = hatBodenGruppe(v, index);
  const wand = v.sammler.befestigung === 'wandkonsole';
  const absperr = a.armaturen.absperrung;
  const lAbsperr = absperr === 'keine' ? 0 : BAULAENGE_mm[absperr];
  const mischer = hatMischer(a);
  const yMischer = start + r * Math.max(120, stutzenL * MISCHER_HOEHE_ANTEIL);
  // Pumpengruppe am Boden: der Vorlauf-Stutzen endet kurz über dem Sammler (über dem Mischer) und biegt zur Gruppe ab
  // über dem Mischer bleibt Platz für halbe Mischerhöhe, den Bogen (1,5 × Ø) und etwas Luft
  const yVLBoden = start + (mischer ? Math.abs(yMischer - start) + BAULAENGE_mm.mischer / 2 + BOGEN_RADIUS_FAKTOR * rohr.aussen_mm + rohr.aussen_mm / 2 + 40 : 40 + lAbsperr + 220);
  const endeVL = boden ? yVLBoden : ende;

  // Stutzen und Anschlussflansch oben (bei der Bodengruppe führen die Leitungen weiter, Flansche am Gruppenende)
  for (const [z, rolle] of [[zVL, 'vorlauf'], [zRL, 'ruecklauf']] as const) {
    const e = z === zVL ? endeVL : ende;
    if (boden) continue; // Leitungen samt Bögen setzt bodenGruppe()
    k.push({ art: 'zylinder', bauteil: id, rolle, mitte: [x, (start + e) / 2, z], achse: 'y', durchmesser_mm: rohr.aussen_mm, laenge_mm: Math.abs(e - start) });
    k.push({ art: 'zylinder', bauteil: id, rolle: 'flansch', mitte: [x, e - (r * 10), z], achse: 'y', durchmesser_mm: rohr.flansch_mm, laenge_mm: 20, form: 'flansch' });
  }

  // Einbauten der Reihe nach entlang des Stutzens (cursor = Abstand vom Sammler)
  const setze = (_z: number, cursor: number, laenge: number) => start + r * (cursor + laenge / 2);
  for (const z of [zVL, zRL]) {
    let c = 40;
    const istVL = z === zVL;
    if (absperr !== 'keine') {
      absperrung(k, id, absperr, lage.dn, [x, setze(z, c, lAbsperr), z], 'y', 1, wand);
      c += lAbsperr + 40;
    }
    if (istVL && a.pumpe && !boden) {
      const p = a.pumpe;
      const l = p.baulaenge_mm;
      const yP = setze(z, c, l);
      const breite = PUMPE_BREITE_mm[p.bauart];
      const pumpeTeil = pumpenTeil(a, lage.dn);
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
    if (!istVL && a.armaturen.schmutzfaenger && !boden) {
      const l = BAULAENGE_mm.schmutzfaenger;
      schmutzfaenger(k, id, lage.dn, [x, setze(z, c, l), z], 'y', 1, [0, 0, 1]);
      c += l + 40;
    }
    if (!istVL && a.armaturen.waermemengenzaehler) {
      const l = BAULAENGE_mm.waermemengenzaehler;
      const yW = setze(z, c, l);
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x, yW, z], achse: 'y', durchmesser_mm: rohr.aussen_mm * 1.3, laenge_mm: l, form: 'wmz', teil: { schluessel: 'wmz', dn: lage.dn } });
      k.push({ art: 'quader', bauteil: id, rolle: 'messgeraet', mitte: [x, yW, z + rohr.aussen_mm], groesse: [110, 120, 50], form: 'rechenwerk', richtung: 1, teil: { schluessel: 'wmz', dn: lage.dn, neben: true } });
      c += l + 40;
    }
    // Absperrung oben am Anschluss (wie in den ENERPIPE-Plänen: Klappe zwischen Stutzen- und Anschlussflansch)
    if (absperr !== 'keine' && !boden) {
      absperrung(k, id, absperr, lage.dn, [x, ende - r * (20 + lAbsperr / 2), z], 'y', 1, wand);
    }
  }

  // Mischer / Rücklaufanhebung: Ventil im Vorlauf + Querverbindung zum Rücklauf
  if (mischer) {
    const yM = yMischer;
    k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [x, yM, zVL], groesse: [rohr.flansch_mm * 0.9, BAULAENGE_mm.mischer, rohr.flansch_mm * 0.9], form: 'mischer' });
    k.push({ art: 'quader', bauteil: id, rolle: 'motor', mitte: [x, yM, zVL - rohr.flansch_mm * 0.7], groesse: [90, 110, 80], form: 'stellantrieb', richtung: -1 });
    k.push({ art: 'zylinder', bauteil: id, rolle: 'ruecklauf', mitte: [x, yM, 0], achse: 'z', durchmesser_mm: rohr.aussen_mm, laenge_mm: zRL - zVL });
    if (a.pumpe?.mischer === '4-wege') {
      k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [x, yM, zRL], groesse: [rohr.flansch_mm * 0.9, BAULAENGE_mm.mischer, rohr.flansch_mm * 0.9], form: 'mischer', richtung: -1 });
    }
  }

  if (boden) {
    bodenGruppe(a, lage, v, k, b, { start, endeVL, ende, zVL, zRL, laenge });
  } else {
    // Messgeräte oben am Stutzen (unter der oberen Absperrung)
    const yMess = ende - r * (120 + (absperr === 'keine' ? 0 : lAbsperr + 20));
    if (a.armaturen.thermometer) {
      for (const z of [zVL, zRL]) {
        k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x + rohr.aussen_mm / 2 + 40, yMess, z], achse: 'x', durchmesser_mm: 70, laenge_mm: 30, form: 'zeiger', richtung: 1 });
      }
    }
    if (a.armaturen.manometer) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [x - rohr.aussen_mm / 2 - 40, yMess - r * 90, zVL], achse: 'x', durchmesser_mm: 80, laenge_mm: 30, form: 'zeiger', richtung: -1 });
    }
  }
  if (a.armaturen.entleerung) {
    for (const z of [zVL, zRL]) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [x, start + r * 20, z + Math.sign(z) * (rohr.aussen_mm / 2 + 40)], achse: 'z', durchmesser_mm: 30, laenge_mm: 80, form: 'kfe', richtung: Math.sign(z) as 1 | -1 });
    }
  }

  if (v.daemmung.aktiv && v.daemmung.dicke_mm > 0) {
    for (const z of [zVL, zRL]) {
      const e = z === zVL ? endeVL : ende;
      k.push({ art: 'zylinder', bauteil: id, rolle: 'daemmung', mitte: [x, (start + e) / 2, z], achse: 'y', durchmesser_mm: rohr.aussen_mm + 2 * v.daemmung.dicke_mm, laenge_mm: Math.abs(e - start) });
    }
  }

  // Beschriftungen abwechselnd hoch, damit sich Nachbarn nicht überdecken (Bodengruppe: am Gruppenende)
  if (!boden) b.push({ bauteil: id, text: a.name, pos: [x, ende + r * (140 + (index % 2) * 190), 0] });
}

function pumpenTeil(a: Abgang, dn: number): TeilBezug {
  const p = a.pumpe!;
  return { schluessel: `pumpe:${`${p.hersteller} ${p.modell}`.trim() || 'Pumpe'}`, dn };
}

/** Absperrklappe (Zwischenflansch) bzw. Kugelhahn mit Hebel, Achse x/y/z; Hebel quer zur Achse */
function absperrung(k: Koerper[], id: string, art: 'klappe' | 'kugelhahn', dn: Nennweite, mitte: Vec3, achse: 'x' | 'y' | 'z', richtung: 1 | -1, wandVorne = false) {
  const rohr = ROHR[dn];
  const l = BAULAENGE_mm[art];
  k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte, achse, durchmesser_mm: art === 'klappe' ? rohr.flansch_mm : rohr.aussen_mm * 1.25, laenge_mm: l, form: art, richtung, teil: { schluessel: art, dn } });
  // Hebel: am senkrechten Stutzen seitlich (−x), an waagerechten Leitungen nach oben gedreht zur Seite (+z bzw. −x)
  // Hebellänge wie in den Plänen etwa 1,2 × Flansch-Ø (mindestens 160 mm)
  const lH = Math.max(160, Math.round(rohr.flansch_mm * 1.2));
  const off = rohr.flansch_mm / 2 + lH / 2 - 20;
  // Am senkrechten Stutzen zeigt der Hebel quer vom Sammler weg (Vorlauf nach hinten, Rücklauf nach vorne), damit er
  // nicht in den Nachbarabgang ragt; an waagerechten Leitungen nach vorne
  const sz = achse === 'y' && mitte[2] < 0 ? -1 : 1;
  if (achse === 'y' && sz === 1 && wandVorne) {
    // Wandkonsole: hinter dem Rücklauf steht die Wand – Hebel kurz zur Seite wie bisher
    k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [mitte[0] - rohr.flansch_mm / 2 - 60, mitte[1], mitte[2]], groesse: [160, 20, 30], form: 'hebel', richtung: 1, teil: { schluessel: art, dn, neben: true } });
  } else if (achse === 'x' || achse === 'y') k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [mitte[0], mitte[1], mitte[2] + sz * off], groesse: [30, 20, lH], form: 'hebel', richtung: 1, teil: { schluessel: art, dn, neben: true } });
  else k.push({ art: 'quader', bauteil: id, rolle: 'armatur', mitte: [mitte[0] - off, mitte[1], mitte[2]], groesse: [lH, 20, 30], form: 'hebel', richtung: 1, teil: { schluessel: art, dn, neben: true } });
}

/** Schmutzfänger (Y-Form) mit Siebstutzen schräg nach unten-außen (seite = Einheitsachse für den Siebstutzen) */
function schmutzfaenger(k: Koerper[], id: string, dn: Nennweite, mitte: Vec3, achse: 'x' | 'y' | 'z', richtung: 1 | -1, seite: Vec3) {
  const rohr = ROHR[dn];
  const l = BAULAENGE_mm.schmutzfaenger;
  k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte, achse, durchmesser_mm: rohr.aussen_mm * 1.6, laenge_mm: l, form: 'schmutzfaenger', richtung, teil: { schluessel: 'schmutzfaenger', dn } });
  const sAchse = seite[0] !== 0 ? 'x' : seite[1] !== 0 ? 'y' : 'z';
  const sRichtung = (seite[0] + seite[1] + seite[2]) > 0 ? 1 : -1;
  const pos: Vec3 = [mitte[0] + seite[0] * rohr.aussen_mm, mitte[1] + seite[1] * rohr.aussen_mm, mitte[2] + seite[2] * rohr.aussen_mm];
  k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: pos, achse: sAchse, durchmesser_mm: rohr.aussen_mm, laenge_mm: rohr.aussen_mm * 1.2, form: 'sieb', richtung: sRichtung, teil: { schluessel: 'schmutzfaenger', dn, neben: true } });
}

/**
 * Pumpengruppe am Boden links neben dem Sammler (Netzabgang wie in den ENERPIPE-Plänen):
 * Vorlauf vom kurzen Stutzen mit Bogen nach links, hinunter auf Pumpenhöhe, durch eine oder zwei stehende Pumpen
 * auf Grundrahmen (bei Doppelpumpe zwei parallele Stränge), Anschlussflansch links unten.
 * Rücklauf vom Stutzen oben mit Bogen nach links, mit Schmutzfänger, Abscheider und Absperrung, Anschlussflansch links oben.
 */
function bodenGruppe(a: Abgang, lage: AbgangLage, v: Verteiler, k: Koerper[], b: Beschriftung[],
  m: { start: number; endeVL: number; ende: number; zVL: number; zRL: number; laenge: number }) {
  const id = a.id;
  const p = a.pumpe!;
  const dn = lage.dn;
  const rohr = ROHR[dn];
  const d = rohr.aussen_mm;
  const x0 = lage.x_mm;
  const PG = PUMPENGRUPPE;
  const yP = PG.anschlusshoehe_mm;
  const absperr = a.armaturen.absperrung;
  const lA = absperr === 'keine' ? 0 : BAULAENGE_mm[absperr];
  const luft = PG.luft_mm;

  // Lage entlang x, gerechnet als Abstand o vom Sammlerende nach außen (links: x = −o, rechts: x = Länge + o):
  // Fallleitung, Abzweig, je Strang Klappe–Pumpe–Klappe, Zusammenführung, Absperrung, Ende
  const seite = bodenGruppeSeite(v) === 1 ? 1 : -1;
  const X = (o: number) => (seite < 0 ? -o : m.laenge + o);
  const oFall = Math.max(250, rohr.flansch_mm);
  const oAbzweig = oFall + 250;
  const oK1 = oAbzweig + luft + lA / 2 + 60;
  const oPumpe = oK1 + lA / 2 + luft + PG.rahmen_breite_mm / 2;
  const oK2 = oPumpe + PG.rahmen_breite_mm / 2 + luft + lA / 2;
  const oZusammen = oK2 + lA / 2 + luft + 60;
  const oEndK = oZusammen + 250 + lA / 2;
  const oEnde = oEndK + lA / 2 + luft + 100;
  const [xFall, xAbzweig, xK1, xPumpe, xK2, xZusammen, xEndK, xEnde] = [oFall, oAbzweig, oK1, oPumpe, oK2, oZusammen, oEndK, oEnde].map(X);
  const r = seite; // Richtung nach außen (für Flansche und Armaturen auf der waagerechten Leitung)

  // Vorlauf: Stutzen → Bogen → links → Bogen → hinunter → Bogen → links bis zum Ende
  k.push(...leitung(id, 'vorlauf', [[x0, m.start, m.zVL], [x0, m.endeVL, m.zVL], [xFall, m.endeVL, m.zVL], [xFall, yP, m.zVL], [xEnde, yP, m.zVL]], d));
  // Strangabstand: Hebel (1,2 × Flansch) des einen Strangs darf nicht in die Klappe des anderen ragen
  const strangabstand = Math.max(PG.strangabstand_mm, Math.round(rohr.flansch_mm * 1.7 + Math.max(160, rohr.flansch_mm * 1.2) + 60));
  const straenge = p.doppelpumpe ? [m.zVL, m.zVL - strangabstand] : [m.zVL];
  if (p.doppelpumpe) {
    // zweiter Strang: Abzweig nach vorne, parallel, zurück
    const z2 = straenge[1];
    k.push(...leitung(id, 'vorlauf', [[xAbzweig, yP, m.zVL], [xAbzweig, yP, z2], [xZusammen, yP, z2], [xZusammen, yP, m.zVL]], d));
  }
  const pumpeTeil = pumpenTeil(a, dn);
  const D = Math.round(PUMPE_BREITE_mm[p.bauart] * 1.25);
  for (const z of straenge) {
    if (absperr !== 'keine') {
      absperrung(k, id, absperr, dn, [xK1, yP, z], 'x', r);
      absperrung(k, id, absperr, dn, [xK2, yP, z], 'x', r);
    }
    k.push({ art: 'quader', bauteil: id, rolle: 'gestell', mitte: [xPumpe, PG.rahmen_hoehe_mm / 2, z], groesse: [PG.rahmen_breite_mm, PG.rahmen_hoehe_mm, PG.rahmen_tiefe_mm], form: 'grundrahmen' });
    const h = PG.pumpe_hoehe_mm;
    k.push({ art: 'zylinder', bauteil: id, rolle: 'pumpe', mitte: [xPumpe, PG.rahmen_hoehe_mm + h / 2, z], achse: 'y', durchmesser_mm: D, laenge_mm: h, form: 'pumpe-stehend', teil: pumpeTeil });
  }
  if (absperr !== 'keine') absperrung(k, id, absperr, dn, [xEndK, yP, m.zVL], 'x', r);
  k.push({ art: 'zylinder', bauteil: id, rolle: 'flansch', mitte: [xEnde + r * 10, yP, m.zVL], achse: 'x', durchmesser_mm: rohr.flansch_mm, laenge_mm: 20, form: 'flansch', richtung: r });
  if (a.armaturen.manometer) {
    // Manometer vor und hinter den Pumpen (Förderhöhe ablesen)
    for (const xm of [xAbzweig - r * 120, xZusammen + r * 120]) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [xm, yP + d / 2 + 110, m.zVL], achse: 'y', durchmesser_mm: 80, laenge_mm: 30, form: 'zeiger', richtung: 1 });
    }
  }

  // Rücklauf: Stutzen → Bogen → links bis zum Ende; Schmutzfänger, Abscheider, Absperrung, Thermometer
  const yR = m.ende;
  k.push(...leitung(id, 'ruecklauf', [[x0, m.start, m.zRL], [x0, yR, m.zRL], [xEnde, yR, m.zRL]], d));
  let oc = oFall + 150; // nach dem Bogen, Abstand vom Sammlerende
  const nimm = (l: number) => { const mitte = oc + l / 2; oc += l + luft; return X(mitte); };
  if (v.zubehoer.entluefter) {
    // Entgasung als Abscheider stehend auf der Netz-Rücklaufleitung (statt des Entlüfters am Sammler)
    const hA = ABSCHEIDER.hoehe_mm;
    const dA = Math.round(d * ABSCHEIDER.faktor);
    const xA = nimm(dA + 40);
    k.push({ art: 'zylinder', bauteil: id, rolle: 'armatur', mitte: [xA, yR + hA * 0.15, m.zRL], achse: 'y', durchmesser_mm: dA, laenge_mm: hA, form: 'abscheider' });
  }
  if (a.armaturen.schmutzfaenger) schmutzfaenger(k, id, dn, [nimm(BAULAENGE_mm.schmutzfaenger), yR, m.zRL], 'x', r, [0, -1, 0]);
  if (absperr !== 'keine') absperrung(k, id, absperr, dn, [X(Math.min(oc + lA / 2, oEnde - lA / 2 - luft)), yR, m.zRL], 'x', r);
  k.push({ art: 'zylinder', bauteil: id, rolle: 'flansch', mitte: [xEnde + r * 10, yR, m.zRL], achse: 'x', durchmesser_mm: rohr.flansch_mm, laenge_mm: 20, form: 'flansch', richtung: r });
  if (a.armaturen.thermometer) {
    for (const [z, y] of [[m.zRL, yR], [m.zVL, yP]] as const) {
      k.push({ art: 'zylinder', bauteil: id, rolle: 'messgeraet', mitte: [xEnde - r * 160, y + d / 2 + 60, z], achse: 'y', durchmesser_mm: 70, laenge_mm: 30, form: 'zeiger', richtung: 1 });
    }
  }
  b.push({ bauteil: id, text: a.name, pos: [xEnde, yR + 260, (m.zVL + m.zRL) / 2] });
}
