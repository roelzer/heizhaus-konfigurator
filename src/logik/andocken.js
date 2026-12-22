// Andocken (Simon, 21.12.2026): Teile, die fest mit einem anderen verbunden sind, rasten an ihm ein.
// - Multizyklon → Kessel: auf der Kesselachse hinter dem Gebläse, gleiche Drehung, damit das Rauchrohr gerade
//   und ohne Versatz in den Zyklon geht.
// - Zellenradschleuse → Kessel: auf dem Einschub (Befüllung) am wandseitigen Ende des Stokers, auf der Achse.
// - Förderschnecke → Zellenradschleuse: Abwurf-Ende (Motorseite, lokal +x) über der Schleuse, Achse durch ihre Mitte.
// Ob ein Teil angedockt ist, steht nirgends gespeichert: Es ist angedockt, wenn es genau an der Andock-Stelle
// seines Partners steht. So bleibt das Datenmodell (und die Adresse) unverändert.
// Reine Rechnung; liest den Katalog und die Grundgeometrie, nicht aufstellung.js (Architekturregel R7).
import { andockFang_m } from '../masse.js';
import { eintrag } from '../katalog/katalog.js';
import {
  COS, SIN, mm, ganz, halbMasse, lokalZuWelt, weltZuLokal,
} from './geraet-geometrie.js';

/** @typedef {import('./konfiguration.js').Geraet} Geraet */

const EPS = 1e-6;
/** Welche Art dockt an welche (Partner-Typ). */
const PARTNER_TYP = Object.freeze({ multizyklon: 'kessel', zellenradschleuse: 'kessel', schnecke: 'zellenradschleuse' });

const typVon = (g) => eintrag(g.modell).typ;
const zuDm = (wert_m) => ganz(Math.round(wert_m * 10));

function gleicheLage(a, b) {
  return a.x_dm === b.x_dm && a.z_dm === b.z_dm && a.drehung === b.drehung;
}

/** Gerät `g` mit Mitte im lokalen Punkt (lx, 0) des Partners und dessen Drehung. */
function aufAchse(partner, g, lx_m) {
  const p = lokalZuWelt(partner, lx_m, 0);
  return Object.freeze({ ...g, x_dm: zuDm(p.x_m), z_dm: zuDm(p.z_m), drehung: partner.drehung });
}

/** Multizyklon hinter dem Kessel auf dessen Achse; null, wenn er nicht zum Kessel passt oder zu weit weg steht. */
function zyklonLage(kessel, zyklon) {
  const e = eintrag(kessel.modell);
  if (e.multizyklon !== zyklon.modell) return null;
  const lokal = weltZuLokal(kessel, zyklon.x_dm / 10, zyklon.z_dm / 10);
  const naechst_m = halbMasse(kessel.modell).hx_m + mm(eintrag(zyklon.modell).laenge_mm) / 2;
  const weitest_m = naechst_m + mm(e.wartung.geblaese_mm) + andockFang_m;
  if (Math.abs(lokal.z_m) > andockFang_m + EPS) return null;
  if (lokal.x_m < naechst_m - andockFang_m - EPS || lokal.x_m > weitest_m + EPS) return null;
  // Längs bleibt der Zyklon, wo er abgestellt wurde, aber nie im Kessel.
  const lx_m = Math.max(Math.round(lokal.x_m * 10), Math.ceil(naechst_m * 10 - EPS)) / 10;
  return aufAchse(kessel, zyklon, lx_m);
}

/**
 * Mitte der Zellenradschleuse auf der Kesselachse (lokal x): ihre Außenkante am wandseitigen Ende des Stokers
 * (Einschubabstand minus Freihaltestreifen an der Wand); ist der Strang kürzer, sitzt sie direkt am Kessel.
 */
function schleuseLx_m(kessel, schleuse) {
  const w = eintrag(kessel.modell).wartung;
  const strang_m = mm(w.einschubAbstand_mm) - mm(w.wandstreifenTiefe_mm);
  const laenge_m = mm(eintrag(schleuse.modell).laenge_mm);
  return -halbMasse(kessel.modell).hx_m - Math.max(strang_m, laenge_m) + laenge_m / 2;
}

/** Zellenradschleuse auf dem Einschub des Kessels; null, wenn sie nicht in der Nähe des Einschubs steht. */
function schleuseLage(kessel, schleuse) {
  const e = eintrag(kessel.modell);
  const hx_m = halbMasse(kessel.modell).hx_m;
  const lokal = weltZuLokal(kessel, schleuse.x_dm / 10, schleuse.z_dm / 10);
  if (Math.abs(lokal.z_m) > andockFang_m + EPS) return null;
  if (lokal.x_m > -hx_m + andockFang_m + EPS || lokal.x_m < -hx_m - mm(e.wartung.einschubAbstand_mm) - andockFang_m - EPS) return null;
  return aufAchse(kessel, schleuse, Math.round(schleuseLx_m(kessel, schleuse) * 10) / 10);
}

/** Abstand Schneckenmitte – Schleusenmitte in Dezimetern: das Motor-Ende schließt mit der Schleuse ab. */
function schneckenVersatz_dm(schleuse, schnecke) {
  const versatz_m = mm(eintrag(schnecke.modell).laenge_mm) / 2 - mm(eintrag(schleuse.modell).laenge_mm) / 2;
  return Math.floor(versatz_m * 10 + EPS);
}

/**
 * Förderschnecke mit dem Abwurf-Ende über der Schleuse. Die Richtung der Schnecke bleibt (wie gedreht), nur
 * das Ende wird gewählt, das näher an der Schleuse liegt; null, wenn die Schnecke zu weit weg steht.
 */
function schneckeLage(schleuse, schnecke) {
  const a_dm = schneckenVersatz_dm(schleuse, schnecke);
  let beste = null;
  for (const drehung of [schnecke.drehung, (schnecke.drehung + 180) % 360]) {
    const i = drehung / 90;
    // lokal +x zeigt in der Welt nach (COS, −SIN); die Mitte liegt a hinter der Schleuse.
    const x_dm = ganz(schleuse.x_dm - a_dm * COS[i]);
    const z_dm = ganz(schleuse.z_dm + a_dm * SIN[i]);
    const abstand_m = Math.hypot(x_dm - schnecke.x_dm, z_dm - schnecke.z_dm) / 10;
    if (abstand_m <= andockFang_m + EPS && (beste === null || abstand_m < beste.abstand_m)) {
      beste = { abstand_m, lage: Object.freeze({ ...schnecke, x_dm, z_dm, drehung }) };
    }
  }
  return beste === null ? null : beste.lage;
}

const LAGE = { multizyklon: zyklonLage, zellenradschleuse: schleuseLage, schnecke: schneckeLage };

/**
 * Andock-Lage von `g` an `partner`, oder null (falscher Typ, passt nicht, zu weit weg).
 * @param {Geraet} partner
 * @param {Geraet} g
 * @returns {Geraet | null}
 */
export function andockLage(partner, g) {
  const typ = typVon(g);
  if (!Object.hasOwn(PARTNER_TYP, typ) || typVon(partner) !== PARTNER_TYP[typ]) return null;
  return LAGE[typ](partner, g);
}

/**
 * An welchem Gerät ist liste[j] angedockt? Angedockt heißt: Es steht genau an der Andock-Stelle des Partners.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} j
 * @returns {number | null}  Index des Partners
 */
export function partnerVon(liste, j) {
  const g = liste[j];
  const typ = typVon(g);
  if (!Object.hasOwn(PARTNER_TYP, typ)) return null;
  for (let p = 0; p < liste.length; p += 1) {
    if (p === j || typVon(liste[p]) !== PARTNER_TYP[typ]) continue;
    const lage = LAGE[typ](liste[p], g);
    if (lage !== null && gleicheLage(lage, g)) return p;
  }
  return null;
}

/**
 * Alle Geräte, die (auch über andere) an liste[p] hängen: Kessel → Zyklon, Schleuse → Schnecke.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} p
 * @returns {number[]}  Indizes, ohne p
 */
export function angedockteKette(liste, p) {
  const partner = liste.map((_, j) => partnerVon(liste, j));
  const kette = [];
  const offen = [p];
  while (offen.length > 0) {
    const aktuell = offen.shift();
    partner.forEach((q, j) => {
      if (q === aktuell && j !== p && !kette.includes(j)) {
        kette.push(j);
        offen.push(j);
      }
    });
  }
  return kette;
}

/**
 * Sind liste[a] und liste[b] direkt aneinander angedockt (in einer der beiden Richtungen)?
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} a
 * @param {number} b
 */
export function sindAngedockt(liste, a, b) {
  return partnerVon(liste, a) === b || partnerVon(liste, b) === a;
}

/**
 * Rastet ein Gerät an der nächsten freien passenden Andock-Stelle ein (Fangweite `andockFang_m`). Belegte
 * Stellen (dort steht schon ein anderes Teil derselben Art) zählen nicht.
 * @param {ReadonlyArray<Geraet>} liste  Geräte ohne das Gerät selbst an Stelle `index`
 * @param {number | null} index  Stelle des Geräts in der Liste (wird übersprungen); null = neues Gerät
 * @param {Geraet} g  gewünschte Lage
 * @returns {{ geraet: Geraet, partner: number | null }}
 */
export function andocken(liste, index, g) {
  const typ = typVon(g);
  if (!Object.hasOwn(PARTNER_TYP, typ)) return { geraet: g, partner: null };
  let beste = null;
  for (let p = 0; p < liste.length; p += 1) {
    if (p === index || typVon(liste[p]) !== PARTNER_TYP[typ]) continue;
    const lage = LAGE[typ](liste[p], g);
    if (lage === null) continue;
    const belegt = liste.some((h, j) => j !== index && j !== p && typVon(h) === typ && partnerVon(liste, j) === p);
    if (belegt) continue;
    const abstand = Math.hypot(lage.x_dm - g.x_dm, lage.z_dm - g.z_dm);
    if (beste === null || abstand < beste.abstand) beste = { abstand, geraet: lage, partner: p };
  }
  return beste === null ? { geraet: g, partner: null } : { geraet: beste.geraet, partner: beste.partner };
}

/**
 * Freie Andock-Stellen für ein neues Gerät dieses Modells, beste zuerst (für „Gerät einsetzen“): je passendem
 * Partner ohne eigenes Teil dieser Art die Lage; bei der Schnecke alle vier Richtungen.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {string} modell
 * @returns {Geraet[]}
 */
export function freieAndockStellen(liste, modell) {
  const typ = eintrag(modell).typ;
  if (!Object.hasOwn(PARTNER_TYP, typ)) return [];
  const aus = [];
  liste.forEach((partner, p) => {
    if (typVon(partner) !== PARTNER_TYP[typ]) return;
    if (liste.some((h, j) => typVon(h) === typ && partnerVon(liste, j) === p)) return;
    if (typ === 'schnecke') {
      // Abwurf-Ende über der Schleuse; erst von der Schleuse weg (Kesselachse, zur Wand), dann quer, dann zum Kessel.
      const a_dm = schneckenVersatz_dm(partner, { modell });
      for (const schritt of [0, 90, 270, 180]) {
        // Motor-Ende (+x) zeigt zur Schleuse: Die Schnecke kommt aus der Gegenrichtung.
        const drehung = (partner.drehung + schritt) % 360;
        const i = drehung / 90;
        aus.push(Object.freeze({
          modell, x_dm: ganz(partner.x_dm - a_dm * COS[i]), z_dm: ganz(partner.z_dm + a_dm * SIN[i]), drehung, gespiegelt: false,
        }));
      }
      return;
    }
    if (typ === 'multizyklon' && eintrag(partner.modell).multizyklon !== modell) return;
    const probe = { modell, x_dm: partner.x_dm, z_dm: partner.z_dm, drehung: partner.drehung, gespiegelt: false };
    const lx_m = typ === 'multizyklon'
      ? halbMasse(partner.modell).hx_m + mm(eintrag(partner.modell).wartung.geblaese_mm) + mm(eintrag(modell).laenge_mm) / 2
      : schleuseLx_m(partner, probe);
    const lx_dm = typ === 'multizyklon' ? Math.ceil(lx_m * 10 - EPS) : Math.round(lx_m * 10);
    aus.push(aufAchse(partner, probe, lx_dm / 10));
  });
  return aus;
}

/**
 * Unterkante eines Geräts über dem Boden: Eine angedockte Förderschnecke liegt auf ihrer Zellenradschleuse.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} j
 * @returns {number}  Meter
 */
export function unterkante_m(liste, j) {
  if (typVon(liste[j]) !== 'schnecke') return 0;
  const p = partnerVon(liste, j);
  return p === null ? 0 : mm(eintrag(liste[p].modell).hoehe_mm);
}

/**
 * Lage eines Geräts nach dem Drehen um 90°: Eine angedockte Förderschnecke schwenkt um ihre Schleuse und bleibt
 * angedockt; alles andere dreht um die eigene Mitte.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} j
 * @param {0 | 90 | 180 | 270} drehung  neue Drehung
 * @returns {Geraet}
 */
export function gedrehteLage(liste, j, drehung) {
  const g = liste[j];
  const p = partnerVon(liste, j);
  if (p === null || typVon(g) !== 'schnecke') return Object.freeze({ ...g, drehung });
  const schleuse = liste[p];
  const a_dm = schneckenVersatz_dm(schleuse, g);
  const i = drehung / 90;
  return Object.freeze({ ...g, x_dm: ganz(schleuse.x_dm - a_dm * COS[i]), z_dm: ganz(schleuse.z_dm + a_dm * SIN[i]), drehung });
}

/**
 * Lage von liste[j], wenn sein Partner `alt` zu `neu` bewegt oder gedreht wird (starr mitgenommen).
 * @param {Geraet} alt
 * @param {Geraet} neu
 * @param {Geraet} g
 * @returns {Geraet}
 */
export function mitgenommen(alt, neu, g) {
  const lokal = weltZuLokal(alt, g.x_dm / 10, g.z_dm / 10);
  const p = lokalZuWelt(neu, lokal.x_m, lokal.z_m);
  const drehung = (g.drehung + neu.drehung - alt.drehung + 360) % 360;
  return Object.freeze({ ...g, x_dm: zuDm(p.x_m), z_dm: zuDm(p.z_m), drehung });
}

/**
 * Neue Geräteliste, wenn liste[index] zu `neu` wird: Was an ihm hängt (Kessel → Zyklon, Schleuse → Schnecke),
 * wandert starr mit.
 * @param {ReadonlyArray<Geraet>} liste
 * @param {number} index
 * @param {Geraet} neu
 * @returns {{ liste: Geraet[], bewegt: number[] }}  bewegt = index und die mitgenommenen Geräte
 */
export function listeMitKette(liste, index, neu) {
  const kette = angedockteKette(liste, index);
  const alt = liste[index];
  return {
    liste: liste.map((g, j) => {
      if (j === index) return neu;
      return kette.includes(j) ? mitgenommen(alt, neu, g) : g;
    }),
    bewegt: [index, ...kette],
  };
}
