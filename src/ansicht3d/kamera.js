// Kamera-Einpassung (DESIGN.md §4 A5, §6.3, §10 T1/T10): Start schräg von vorne rechts, etwa 30° von
// oben, Modell ganz im freien Rechteck der Fläche; Zoom so, dass das Modell zwischen ca. 15 % und
// 100 % der Fläche bleibt; Neigung höchstens 85°, damit die Kamera nie unter den Boden schaut.
// Winkel, Sichtfeld und Ränder stehen in design/tokens.json (szene3d.kamera).
import { MathUtils, PerspectiveCamera, Sphere, Vector3 } from 'three';
import tokens from '../../design/tokens.json';

const kameraTokens = tokens.szene3d.kamera;
/** Kleinster sichtbarer Anteil des Modells beim Herauszoomen (DESIGN.md §4 A5). */
const KLEINSTER_ANTEIL_PROZENT = 15;
/** Suche des kleinsten Abstands durch Halbieren: 40 Schritte sind weit genauer als ein Bildpunkt. */
const HALBIERUNGEN = 40;
/** Verdoppeln, bis alles passt; mehr Schritte hieße ein Abstand jenseits jeder sinnvollen Größe. */
const MAX_VERDOPPLUNGEN = 60;
/** Etwas außerhalb der Umkugel liegen alle Punkte sicher vor der Kamera. */
const NAH_ZUSCHLAG = 1.001;

export const maxNeigung_rad = MathUtils.degToRad(kameraTokens.maxNeigung_grad);

/** @typedef {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} Flaeche */
/**
 * @typedef {{ punkt: Vector3, links_px: number, rechts_px: number, oben_px: number, unten_px: number }} Marke
 *   Kasten fester Bildgröße: so weit reicht er vom Bildpunkt des Punkts nach links, rechts, oben, unten.
 */

/**
 * @typedef {Object} Einpassung
 * @property {Vector3} ziel  Mitte des Modells (Drehpunkt)
 * @property {number} abstand_m  Abstand, bei dem die Umkugel des Modells ganz ins Bild passt
 * @property {number} minAbstand_m  Modell füllt die Fläche (100 %)
 * @property {number} maxAbstand_m  Modell füllt noch 15 % der Fläche
 */

/**
 * Abstände für ein Modell. Maßgeblich ist der engere halbe Sichtwinkel – im Hochformat die Breite.
 * @param {import('three').Box3} modell  Hüllquader in Metern
 * @param {number} sichtfeld_grad  senkrechter Sichtwinkel der Kamera
 * @param {number} seitenverhaeltnis  Breite / Höhe der Fläche
 * @returns {Einpassung}
 */
export function einpassung(modell, sichtfeld_grad, seitenverhaeltnis) {
  const kugel = modell.getBoundingSphere(new Sphere());
  const halbHoch = MathUtils.degToRad(sichtfeld_grad) / 2;
  const halbBreit = Math.atan(Math.tan(halbHoch) * seitenverhaeltnis);
  const halb = Math.min(halbHoch, halbBreit);
  return {
    ziel: kugel.center.clone(),
    abstand_m: kugel.radius / Math.sin(halb),
    minAbstand_m: kugel.radius / Math.tan(halb),
    maxAbstand_m: (kugel.radius * 100) / (KLEINSTER_ANTEIL_PROZENT * Math.tan(halb)),
  };
}

/**
 * Startposition der Kamera (Richtung aus startNeigung_grad und startDrehung_grad, Abstand der Einpassung).
 * @param {Einpassung} e
 * @returns {Vector3}
 */
export function startPosition(e) {
  const hoehe = MathUtils.degToRad(kameraTokens.startNeigung_grad);
  const seite = MathUtils.degToRad(kameraTokens.startDrehung_grad);
  const richtung = new Vector3(
    Math.cos(hoehe) * Math.sin(seite),
    Math.sin(hoehe),
    Math.cos(hoehe) * Math.cos(seite),
  );
  return richtung.multiplyScalar(e.abstand_m).add(e.ziel);
}

/**
 * Position für den Blick senkrecht von oben.
 * @param {Einpassung} e
 * @returns {Vector3}
 */
export function draufsichtPosition(e) {
  return new Vector3(0, e.abstand_m, 0).add(e.ziel);
}

/**
 * Freies Rechteck der 3D-Fläche, in dem das Modell in der Startansicht liegen soll ($einpassen):
 * Fläche minus `einpassRand_px` ringsum und minus den rechts verdeckten Streifen (am Desktop die
 * Spalte des schwebenden Schriftfelds – die Breite kommt von der Oberfläche, W-N1). Bleibt daneben
 * kein Platz, gilt die ganze Fläche – die Szene soll auch in einem sehr schmalen Fenster bedienbar bleiben.
 * @param {number} breite_px
 * @param {number} hoehe_px
 * @param {number} verdecktRechts_px
 * @returns {Flaeche}
 */
export function freiesRechteck(breite_px, hoehe_px, verdecktRechts_px) {
  const rand_px = kameraTokens.einpassRand_px;
  const ohneVerdeckung_px = breite_px - 2 * rand_px;
  const mitVerdeckung_px = ohneVerdeckung_px - verdecktRechts_px;
  return {
    links_px: rand_px,
    oben_px: rand_px,
    breite_px: mitVerdeckung_px > 0 ? mitVerdeckung_px : ohneVerdeckung_px,
    hoehe_px: hoehe_px - 2 * rand_px,
  };
}

/**
 * Kleinster Kameraabstand längs `richtung`, bei dem alle `punkte` im freien Rechteck liegen, und der
 * Bildversatz (für `setViewOffset`), der das Bild dorthin schiebt. Der Versatz verschiebt das Bild nur,
 * die Blickrichtung bleibt.
 * - `zentrieren: 'ziel'` – das Ziel (Drehpunkt) liegt in der Mitte des Rechtecks; so bleibt das Modell
 *   beim Drehen dort (Startansicht).
 * - `zentrieren: 'huelle'` – die Bild-Hülle der Punkte liegt mittig im Rechteck; größtmögliches Bild
 *   (Export, dort wird nicht gedreht).
 * `marken` (optional) sind Kästen fester Bildgröße um einen Punkt – Beschriftung, deren Größe in px nicht
 * mit dem Abstand wächst oder schrumpft; auch sie müssen ganz im Rechteck liegen.
 * @param {{ punkte: Vector3[], marken?: Marke[], ziel: Vector3, richtung: Vector3, sichtfeld_grad: number,
 *   breite_px: number, hoehe_px: number, frei: Flaeche, zentrieren: 'ziel'|'huelle' }} eingabe
 *   `richtung` zeigt vom Ziel zur Kamera (Länge 1)
 * @returns {{ abstand_m: number, versatzX_px: number, versatzY_px: number }}
 * @throws {RangeError} wenn das Rechteck keine Fläche hat
 */
export function ausschnitt({
  punkte, marken = [], ziel, richtung, sichtfeld_grad, breite_px, hoehe_px, frei, zentrieren,
}) {
  if (!(frei.breite_px > 0 && frei.hoehe_px > 0 && breite_px > 0 && hoehe_px > 0)) {
    throw new RangeError(`Einpassen nicht möglich: Das freie Rechteck hat keine Fläche (${frei.breite_px} × ${frei.hoehe_px} px).`);
  }
  if (zentrieren !== 'ziel' && zentrieren !== 'huelle') {
    throw new RangeError(`Unbekannte Zentrierung: ${String(zentrieren)}`);
  }
  const kamera = new PerspectiveCamera(sichtfeld_grad, breite_px / hoehe_px);
  const freiMitteX_px = frei.links_px + frei.breite_px / 2;
  const freiMitteY_px = frei.oben_px + frei.hoehe_px / 2;

  /** Bild-Hülle ohne Versatz: das Ziel liegt dabei in der Bildmitte. */
  function huelle(abstand_m) {
    kamera.position.copy(ziel).addScaledVector(richtung, abstand_m);
    kamera.lookAt(ziel);
    kamera.updateMatrixWorld();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const bildpunkt = (p) => {
      const v = p.clone().project(kamera);
      return { x: ((v.x + 1) / 2) * breite_px, y: ((1 - v.y) / 2) * hoehe_px };
    };
    for (const p of punkte) {
      const { x, y } = bildpunkt(p);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (const m of marken) {
      const { x, y } = bildpunkt(m.punkt);
      minX = Math.min(minX, x - m.links_px);
      maxX = Math.max(maxX, x + m.rechts_px);
      minY = Math.min(minY, y - m.oben_px);
      maxY = Math.max(maxY, y + m.unten_px);
    }
    return { minX, maxX, minY, maxY };
  }

  function versatz(h) {
    if (zentrieren === 'ziel') return { x: breite_px / 2 - freiMitteX_px, y: hoehe_px / 2 - freiMitteY_px };
    return { x: (h.minX + h.maxX) / 2 - freiMitteX_px, y: (h.minY + h.maxY) / 2 - freiMitteY_px };
  }

  function passt(abstand_m) {
    const h = huelle(abstand_m);
    const v = versatz(h);
    return h.minX - v.x >= frei.links_px && h.maxX - v.x <= frei.links_px + frei.breite_px
      && h.minY - v.y >= frei.oben_px && h.maxY - v.y <= frei.oben_px + frei.hoehe_px;
  }

  const radius_m = Math.max(...punkte.map((p) => p.distanceTo(ziel)), ...marken.map((m) => m.punkt.distanceTo(ziel)));
  let nah_m = radius_m * NAH_ZUSCHLAG;
  let fern_m = nah_m;
  let verdopplungen = 0;
  while (!passt(fern_m)) {
    if (verdopplungen === MAX_VERDOPPLUNGEN) {
      throw new RangeError('Einpassen nicht möglich: Das Modell passt in keinem Abstand ins freie Rechteck.');
    }
    nah_m = fern_m;
    fern_m *= 2;
    verdopplungen += 1;
  }
  if (fern_m !== nah_m) {
    for (let i = 0; i < HALBIERUNGEN; i += 1) {
      const mitte_m = (nah_m + fern_m) / 2;
      if (passt(mitte_m)) fern_m = mitte_m;
      else nah_m = mitte_m;
    }
  }
  const v = versatz(huelle(fern_m));
  return { abstand_m: fern_m, versatzX_px: v.x, versatzY_px: v.y };
}
