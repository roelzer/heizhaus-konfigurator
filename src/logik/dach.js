// Flachdach-Aufbau mit Gefälle, Attika, Abdeckblech, Attikagullys mit Fallrohr außen und Notüberläufen
// (F6, AE-19, AE-33, Umbau 2026-12-21 „echtes Flachdach“). Alle Höhen der Dachfläche kommen aus dachflaecheHoehe_m;
// Logik, 3D-Modell und Tests rechnen deshalb dieselbe Fläche. Koordinaten wie geometrie.js (Meter, Plattenoberkante y = 0).
//
// Entwässerung wie bei kleinen Hallen und Modulbauten üblich: Gefälle 2 % quer über die kürzere Hausrichtung zur
// Traufseite, dort entlang der Attika eine Kehle mit 1 % zu den Attikagullys. Das Wasser geht durch die Attika in
// einen Rinnenkessel und das Fallrohr außen an der Wand – kein Regenrohr durch den Heizraum. Ist das Haus mehr als
// ein Wandmodul tief, hat das Dach einen Grat in der Mitte und entwässert zu beiden Längsseiten.
import {
  wandLaenge_m, wandHoehe_m, wandDicke_m, dachDicke_m, attikaHoehe_m, aufkantungMin_m, dachGefaelle, kehlGefaelle,
  abdeckNeigung_grad, tropfkanteAbstand_m, tropfkanteHoehe_m, speierHoehe_m, gullyEckAbstand_m, notueberlaufVersatz_m,
  bahnBreite_m, plattenDicke_m,
} from '../masse.js';
import { wandLagen } from './aufstellung.js';

/** @typedef {import('./konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('./geometrie.js').Quader} Quader */
/** @typedef {'hinten' | 'rechts' | 'vorne' | 'links'} Seite */
/**
 * Eine ebene Gefällezone: Gully am Rand `seite`, Kehle entlang der Attika, Fläche steigt quer dazu mit 2 %.
 * `achse` ist die Richtung des 2-%-Gefälles ('z': Traufe hinten/vorne, Kehle entlang x; 'x': Traufe links/rechts).
 * @typedef {{ achse: 'x' | 'z', seite: Seite, ablaufX_m: number, ablaufZ_m: number, minX_m: number, maxX_m: number,
 *   minZ_m: number, maxZ_m: number, yAblauf_m: number }} Teilflaeche
 */
/** @typedef {{ seite: Seite, x_m: number, z_m: number, y_m: number }} Gully  x/z an der Attika-Innenseite */
/** @typedef {{ seite: Seite, x_m: number, z_m: number, unterkante_m: number }} Speier  x/z Mitte in der Attika */
/**
 * @typedef {Object} Dachaufbau  (eingefroren)
 * @property {'x' | 'z'} gefaelleAchse  Richtung des 2-%-Gefälles (quer über die kürzere Hausrichtung)
 * @property {ReadonlyArray<Seite>} traufseiten  Seiten mit Gullys (Tiefpunkte): eine beim Pultgefälle, zwei mit Grat
 * @property {ReadonlyArray<Teilflaeche>} teilflaechen
 * @property {ReadonlyArray<Quader>} attika
 * @property {ReadonlyArray<{ seite: string, innenOberkante_m: number, aussenOberkante_m: number, neigung_grad: number, ueberstand_m: number, tropfkante_m: number }>} abdeckblech
 * @property {ReadonlyArray<Gully>} ablaeufe  Attikagullys, je einer mit Rinnenkessel und Fallrohr außen
 * @property {ReadonlyArray<Speier>} speier  Notüberläufe neben den Gullys
 * @property {number} hoechsterPunkt_m  höchster Punkt der Dachfläche
 * @property {number} oberkanteAttika_m  Oberkante des Abdeckblechs außen
 * @property {number} wandDicke_m  Dicke von Wand und Attika (für Rohre durch die Attika)
 * @property {number} bahnBreite_m  Abstand der Bahnnähte der Abdichtung
 * @property {number} gelaendeY_m  Unterkante der Bodenplatte (Ende der Fallrohre)
 */

/** Toleranz für „liegt auf dem Rand einer Teilfläche“ (Meter). */
const RAND_TOLERANZ_M = 1e-9;

function hoeheIn(t, x_m, z_m) {
  const entlang = t.achse === 'z' ? Math.abs(x_m - t.ablaufX_m) : Math.abs(z_m - t.ablaufZ_m);
  const quer = t.achse === 'z' ? Math.abs(z_m - t.ablaufZ_m) : Math.abs(x_m - t.ablaufX_m);
  return t.yAblauf_m + kehlGefaelle * entlang + dachGefaelle * quer;
}

function enthaelt(t, x_m, z_m) {
  return x_m >= t.minX_m - RAND_TOLERANZ_M && x_m <= t.maxX_m + RAND_TOLERANZ_M
    && z_m >= t.minZ_m - RAND_TOLERANZ_M && z_m <= t.maxZ_m + RAND_TOLERANZ_M;
}

/**
 * Höhe der Dachfläche (Oberkante Gefälleschicht) an einem Punkt der Innenfläche. Einzige Formel (AE-33):
 * Oberkante Tragschicht am Gully + Kehlgefälle · Abstand entlang der Traufe + Flächengefälle · Abstand quer zur Traufe.
 * @param {{ teilflaechen: ReadonlyArray<Teilflaeche> }} aufbau
 * @param {number} x_m
 * @param {number} z_m
 * @returns {number}
 * @throws {RangeError} wenn der Punkt außerhalb der Dachfläche liegt
 */
export function dachflaecheHoehe_m(aufbau, x_m, z_m) {
  const teilflaeche = aufbau.teilflaechen.find((t) => enthaelt(t, x_m, z_m));
  if (teilflaeche === undefined) {
    throw new RangeError(`Der Punkt (${x_m}; ${z_m}) liegt nicht auf der Dachfläche.`);
  }
  return hoeheIn(teilflaeche, x_m, z_m);
}

function quader(minX_m, maxX_m, minY_m, maxY_m, minZ_m, maxZ_m) {
  return Object.freeze({ minX_m, maxX_m, minY_m, maxY_m, minZ_m, maxZ_m });
}

/**
 * Gully-Lagen entlang einer Traufe mit `anzahl` Wandmodulen: an beiden Enden (Abstand zur Ecke), dazwischen an jedem
 * zweiten Modulstoß. Dort sitzen die Eckpfosten der Container, an denen das Fallrohr außen befestigt wird.
 */
function gullyLagen(anzahl, innen_m) {
  const halb_m = (anzahl * wandLaenge_m) / 2;
  const lagen = [-innen_m + gullyEckAbstand_m];
  for (let j = 2; j < anzahl; j += 2) lagen.push(-halb_m + j * wandLaenge_m);
  lagen.push(innen_m - gullyEckAbstand_m);
  return lagen;
}

/** Zonen entlang der Traufe: je Gully von der Mitte zum Vorgänger bis zur Mitte zum Nachfolger. */
function zonen(lagen, innen_m) {
  return lagen.map((lage, i) => ({
    lage_m: lage,
    min_m: i === 0 ? -innen_m : (lagen[i - 1] + lage) / 2,
    max_m: i === lagen.length - 1 ? innen_m : (lage + lagen[i + 1]) / 2,
  }));
}

/**
 * Dachaufbau der Konfiguration.
 * @param {Konfiguration} konfig
 * @returns {Dachaufbau | null}  null ohne Dach
 */
export function dachAufbau(konfig) {
  if (!konfig.dach) return null;
  const halbX_m = (konfig.rasterX * wandLaenge_m) / 2;
  const halbZ_m = (konfig.rasterZ * wandLaenge_m) / 2;
  const innenX_m = halbX_m - wandDicke_m;
  const innenZ_m = halbZ_m - wandDicke_m;
  const wandOberkante_m = wandLagen(konfig) * wandHoehe_m;
  const yAblauf_m = wandOberkante_m + dachDicke_m;

  // 2 % quer über die kürzere Richtung (bei Gleichstand über z, Traufe hinten).
  const achse = konfig.rasterZ <= konfig.rasterX ? 'z' : 'x';
  const querAnzahl = achse === 'z' ? konfig.rasterZ : konfig.rasterX;
  const entlangAnzahl = achse === 'z' ? konfig.rasterX : konfig.rasterZ;
  const querInnen_m = achse === 'z' ? innenZ_m : innenX_m;
  const entlangInnen_m = achse === 'z' ? innenX_m : innenZ_m;
  const [tiefSeite, hochSeite] = achse === 'z' ? ['hinten', 'vorne'] : ['links', 'rechts'];
  const flaechen = querAnzahl === 1
    ? [{ min_m: -querInnen_m, max_m: querInnen_m, traufe_m: -querInnen_m, seite: tiefSeite }]
    : [
      { min_m: -querInnen_m, max_m: 0, traufe_m: -querInnen_m, seite: tiefSeite },
      { min_m: 0, max_m: querInnen_m, traufe_m: querInnen_m, seite: hochSeite },
    ];
  const zonenEntlang = zonen(gullyLagen(entlangAnzahl, entlangInnen_m), entlangInnen_m);

  const teilflaechen = [];
  for (const f of flaechen) {
    for (const zone of zonenEntlang) {
      teilflaechen.push(Object.freeze(achse === 'z'
        ? {
          achse, seite: f.seite, ablaufX_m: zone.lage_m, ablaufZ_m: f.traufe_m,
          minX_m: zone.min_m, maxX_m: zone.max_m, minZ_m: f.min_m, maxZ_m: f.max_m, yAblauf_m,
        }
        : {
          achse, seite: f.seite, ablaufX_m: f.traufe_m, ablaufZ_m: zone.lage_m,
          minX_m: f.min_m, maxX_m: f.max_m, minZ_m: zone.min_m, maxZ_m: zone.max_m, yAblauf_m,
        }));
    }
  }

  // Die Höhe ist je Teilfläche konvex; das Maximum liegt in einer Ecke.
  let hoechsterPunkt_m = -Infinity;
  for (const t of teilflaechen) {
    for (const x_m of [t.minX_m, t.maxX_m]) {
      for (const z_m of [t.minZ_m, t.maxZ_m]) hoechsterPunkt_m = Math.max(hoechsterPunkt_m, hoeheIn(t, x_m, z_m));
    }
  }

  // Attika mind. so hoch, dass die Abdichtung überall 15 cm über der Dachfläche hochgeführt ist (F6); sonst Standard.
  const neigung_m = Math.tan((abdeckNeigung_grad * Math.PI) / 180) * wandDicke_m;
  const noetig_m = Math.ceil((hoechsterPunkt_m + aufkantungMin_m + neigung_m) * 100) / 100;
  const oberkanteAttika_m = Math.max(wandOberkante_m + attikaHoehe_m, noetig_m);

  const attika = [
    quader(-halbX_m, halbX_m, yAblauf_m, oberkanteAttika_m, -halbZ_m, -innenZ_m),
    quader(-halbX_m, halbX_m, yAblauf_m, oberkanteAttika_m, innenZ_m, halbZ_m),
    quader(-halbX_m, -innenX_m, yAblauf_m, oberkanteAttika_m, -innenZ_m, innenZ_m),
    quader(innenX_m, halbX_m, yAblauf_m, oberkanteAttika_m, -innenZ_m, innenZ_m),
  ];

  const innenOberkante_m = oberkanteAttika_m - neigung_m;
  const abdeckblech = ['hinten', 'rechts', 'vorne', 'links'].map((seite) => Object.freeze({
    seite,
    innenOberkante_m,
    aussenOberkante_m: oberkanteAttika_m,
    neigung_grad: abdeckNeigung_grad,
    ueberstand_m: tropfkanteAbstand_m,
    tropfkante_m: tropfkanteHoehe_m,
  }));

  const ablaeufe = teilflaechen.map((t) => Object.freeze({ seite: t.seite, x_m: t.ablaufX_m, z_m: t.ablaufZ_m, y_m: t.yAblauf_m }));

  // Notüberlauf neben jedem Gully, zur Zonenmitte versetzt; Unterkante über der Dachfläche an der Attika-Innenseite.
  const speier = teilflaechen.map((t) => {
    const entlangMin = achse === 'z' ? t.minX_m : t.minZ_m;
    const entlangMax = achse === 'z' ? t.maxX_m : t.maxZ_m;
    const gully = achse === 'z' ? t.ablaufX_m : t.ablaufZ_m;
    const richtung = entlangMax - gully >= gully - entlangMin ? 1 : -1;
    const lage_m = gully + richtung * notueberlaufVersatz_m;
    const innenX = achse === 'z' ? lage_m : t.ablaufX_m;
    const innenZ = achse === 'z' ? t.ablaufZ_m : lage_m;
    const aussen = Math.sign(achse === 'z' ? t.ablaufZ_m : t.ablaufX_m);
    const mitte_m = aussen * ((achse === 'z' ? innenZ_m : innenX_m) + wandDicke_m / 2);
    return Object.freeze({
      seite: t.seite,
      x_m: achse === 'z' ? lage_m : mitte_m,
      z_m: achse === 'z' ? mitte_m : lage_m,
      unterkante_m: hoeheIn(t, innenX, innenZ) + speierHoehe_m,
    });
  });

  return Object.freeze({
    gefaelleAchse: achse,
    traufseiten: Object.freeze(flaechen.map((f) => f.seite)),
    teilflaechen: Object.freeze(teilflaechen),
    attika: Object.freeze(attika),
    abdeckblech: Object.freeze(abdeckblech),
    ablaeufe: Object.freeze(ablaeufe),
    speier: Object.freeze(speier),
    hoechsterPunkt_m,
    oberkanteAttika_m,
    wandDicke_m,
    bahnBreite_m,
    gelaendeY_m: -plattenDicke_m,
  });
}

/**
 * Gesamthöhe von der Plattenoberkante bis Oberkante Abdeckblech, ohne Dach bis Wandoberkante.
 * @param {Konfiguration} konfig
 * @returns {number}
 */
export function gesamtHoehe_m(konfig) {
  if (konfig.dach) return dachAufbau(konfig).oberkanteAttika_m;
  return wandLagen(konfig) * wandHoehe_m;
}
