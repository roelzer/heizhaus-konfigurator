// Dach als three.js-Objekte (A21, F6; Umbau 2026-12-21 nach Simon: flach geneigtes Dach statt Attika-Flachdach).
// Sandwich-Trapezblech mit Hochsicken in Fallrichtung, Dachüberstand, Ortgangblech an den Giebelseiten,
// Giebeldreiecke (bzw. beim Pultdach die höhere Stirnwand) in Wandfarbe, Hängerinne an der Traufe und Fallrohre
// außen an der Wand bis zum Gelände. Alle Maße kommen aus der Logik (`dachAufbau`, `dachflaecheHoehe_m` – die einzige
// Formel der Dachfläche) und aus design/tokens.json.
import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  MeshLambertMaterial,
  Shape,
  Group,
  Vector3,
} from 'three';
import tokens from '../../design/tokens.json';
import { dachflaecheHoehe_m, dachUnterseite_m } from '../logik/dach.js';
import { farbe, baueMesh, koerperMitKontur, zylinderX, zylinderY, zylinderZ } from './koerper.js';

const d3 = tokens.dach3d;
const s3d = tokens.szene3d;

/** @typedef {import('../logik/dach.js').Dachaufbau} Dachaufbau */
/** @typedef {import('../logik/dach.js').Teilflaeche} Teilflaeche */

/** Punkt (quer, entlang) einer Teilfläche in Weltkoordinaten (x, z). */
function welt(t, quer_m, entlang_m) {
  return t.achse === 'z' ? [entlang_m, quer_m] : [quer_m, entlang_m];
}

/** Grenzen einer Teilfläche quer (Fallachse) und entlang (Traufrichtung). */
function grenzen(t) {
  return t.achse === 'z'
    ? { quer: [t.minZ_m, t.maxZ_m], entlang: [t.minX_m, t.maxX_m] }
    : { quer: [t.minX_m, t.maxX_m], entlang: [t.minZ_m, t.maxZ_m] };
}

/**
 * Geschlossener Körper aus acht Ecken (unten a b c d, oben e f g h, je im Umlauf). Die Dreiecke werden so gedreht,
 * dass ihre Normale vom Körpermittelpunkt weg zeigt – dann stimmt die Vorderseite unabhängig von der Lage.
 */
function koerperAusEcken(unten, oben) {
  const alle = [...unten, ...oben];
  const mitte = alle.reduce((m, p) => m.add(new Vector3(...p)), new Vector3()).multiplyScalar(1 / alle.length);
  const flaechen = [
    [unten[0], unten[1], unten[2], unten[3]],
    [oben[0], oben[1], oben[2], oben[3]],
    ...[0, 1, 2, 3].map((i) => [unten[i], unten[(i + 1) % 4], oben[(i + 1) % 4], oben[i]]),
  ];
  const punkte = [];
  for (const [a, b, c, e] of flaechen) {
    for (const [p, q, r] of [[a, b, c], [a, c, e]]) {
      const vp = new Vector3(...p);
      const normale = new Vector3(...q).sub(vp).cross(new Vector3(...r).sub(vp));
      const nachAussen = new Vector3(...p).add(new Vector3(...q)).add(new Vector3(...r)).multiplyScalar(1 / 3).sub(mitte);
      punkte.push(...(normale.dot(nachAussen) >= 0 ? [...p, ...q, ...r] : [...p, ...r, ...q]));
    }
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  geometrie.computeVertexNormals();
  return geometrie;
}

/** Ecken eines Streifens auf der Dachfläche: quer von–bis, entlang a–b, Unter- und Oberkante als Funktion. */
function streifen(t, quer, entlang, unterkante, oberkante) {
  const ecken = [[quer[0], entlang[0]], [quer[1], entlang[0]], [quer[1], entlang[1]], [quer[0], entlang[1]]];
  const g = grenzen(t);
  const klemme = (w, [a, b]) => Math.min(Math.max(w, a), b);
  // Höhen am nächsten Punkt der Fläche: das Ortgangblech steht seitlich über die Fläche hinaus.
  const auf = (f) => ecken.map(([q, e]) => {
    const [x, z] = welt(t, q, e);
    return [x, f(...welt(t, klemme(q, g.quer), klemme(e, g.entlang))), z];
  });
  return koerperAusEcken(auf(unterkante), auf(oberkante));
}

/** Paneel einer Teilfläche: zwischen Dachunter- und -oberseite. */
function paneelGeometrie(aufbau, t) {
  const g = grenzen(t);
  return streifen(t, g.quer, g.entlang, (x, z) => dachUnterseite_m(aufbau, x, z), (x, z) => dachflaecheHoehe_m(aufbau, x, z));
}

/** Hochsicken des Trapezblechs: schmale Streifen in Fallrichtung im Rippenabstand, alle in einem Körper. */
function rippenGeometrie(aufbau, t) {
  const g = grenzen(t);
  const halb_m = d3.rippeBreite_m / 2;
  const oben = (x, z) => dachflaecheHoehe_m(aufbau, x, z);
  const geometrien = [];
  const laenge_m = g.entlang[1] - g.entlang[0];
  const anzahl = Math.floor(laenge_m / aufbau.rippe_m);
  const rand_m = (laenge_m - anzahl * aufbau.rippe_m) / 2 + aufbau.rippe_m / 2;
  for (let i = 0; i < anzahl; i += 1) {
    const e = g.entlang[0] + rand_m + i * aufbau.rippe_m;
    geometrien.push(streifen(t, g.quer, [e - halb_m, e + halb_m], oben, (x, z) => oben(x, z) + d3.rippeHoehe_m));
  }
  return vereinige(geometrien);
}

/** Legt mehrere nicht indizierte Geometrien zu einer zusammen. */
function vereinige(geometrien) {
  const punkte = [];
  for (const g of geometrien) punkte.push(...g.getAttribute('position').array);
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  geometrie.computeVertexNormals();
  return geometrie;
}

/**
 * Ortgangblech: Winkel an den beiden Rändern quer zur Traufe, deckt die Stirnseite des Paneels ab und steht
 * oben etwas über. Ein schmaler Körper je Rand, der der Dachneigung folgt.
 */
function ortgangGeometrien(aufbau, t) {
  const g = grenzen(t);
  const unten = (x, z) => dachUnterseite_m(aufbau, x, z) - d3.ortgangTiefe_m;
  const oben = (x, z) => dachflaecheHoehe_m(aufbau, x, z) + d3.ortgangUeberstand_m;
  const dicke_m = d3.ortgangUeberstand_m;
  return [
    streifen(t, g.quer, [g.entlang[0] - dicke_m, g.entlang[0]], unten, oben),
    streifen(t, g.quer, [g.entlang[1], g.entlang[1] + dicke_m], unten, oben),
  ];
}

/**
 * Giebelfeld zwischen Wandoberkante und Dachunterseite als Prisma mit Wanddicke. Shape-Raum (X = u entlang
 * `achse`, Y = Höhe, Z = Tiefe) → Welt; die Tiefe zeigt so, dass die Determinante positiv bleibt.
 */
function giebelGeometrie(gb) {
  const geometrie = new ExtrudeGeometry(new Shape(gb.punkte.map(([u, y]) => ({ x: u, y }))),
    { depth: Math.abs(gb.aussen_m - gb.innen_m), bevelEnabled: false });
  const matrix = gb.achse === 'x'
    ? new Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, Math.min(gb.aussen_m, gb.innen_m), 0, 0, 0, 1)
    : new Matrix4().set(0, 0, -1, Math.max(gb.aussen_m, gb.innen_m), 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
  geometrie.applyMatrix4(matrix);
  return geometrie;
}

/** Hängerinne entlang der Traufe, knapp unter und vor der Dachkante. */
function rinneGeometrie(aufbau, r) {
  const t = aufbau.teilflaechen.find((f) => f.seite === r.seite);
  const radius_m = d3.rinneDurchmesser_m / 2;
  const mitteQuer_m = r.lage_m + t.richtung * (radius_m - d3.rinneAbstandKante_m);
  const mitteY_m = r.y_m - aufbau.paneelDicke_m - radius_m / 2;
  return t.achse === 'z'
    ? zylinderX(radius_m, r.von_m, r.bis_m, mitteY_m, mitteQuer_m)
    : zylinderZ(radius_m, r.von_m, r.bis_m, mitteQuer_m, mitteY_m);
}

/**
 * Fallrohr: kurzer Stutzen unter der Rinne, Verzug waagerecht zur Wand, dann senkrecht an der Wand bis zum Gelände.
 * @returns {import('three').BufferGeometry[]}
 */
function fallrohrGeometrien(aufbau, f) {
  const t = aufbau.teilflaechen.find((e) => e.seite === f.seite);
  const r = aufbau.rinnen.find((e) => e.seite === f.seite);
  const radius_m = d3.fallrohrDurchmesser_m / 2;
  const rinneRadius_m = d3.rinneDurchmesser_m / 2;
  const rinneQuer_m = r.lage_m + t.richtung * (rinneRadius_m - d3.rinneAbstandKante_m);
  const wandQuer_m = t.traufe_m + t.richtung * (d3.fallrohrWandabstand_m + radius_m);
  const rinneUnten_m = r.y_m - aufbau.paneelDicke_m - rinneRadius_m;
  const verzug_m = rinneUnten_m - d3.fallrohrVersatz_m;
  const entlang_m = t.achse === 'z' ? f.x_m : f.z_m;
  const [rx, rz] = welt(t, rinneQuer_m, entlang_m);
  const [wx, wz] = welt(t, wandQuer_m, entlang_m);
  const [von, bis] = [Math.min(rinneQuer_m, wandQuer_m), Math.max(rinneQuer_m, wandQuer_m)];
  return [
    zylinderY(radius_m, verzug_m, rinneUnten_m + rinneRadius_m / 2, rx, rz),
    t.achse === 'z' ? zylinderZ(radius_m, von, bis, wx, verzug_m) : zylinderX(radius_m, von, bis, verzug_m, wz),
    zylinderY(radius_m, aufbau.gelaendeY_m, verzug_m, wx, wz),
  ];
}

/**
 * Baut das Dach. Die Kinder der Gruppe liegen alle auf einer Ebene:
 * `dach` (Paneel je Dachfläche, anklickbar), `trapezrippe`, `ortgang`, `giebel`, `rinne`, `fallrohr`.
 * @param {Dachaufbau} aufbau  Ergebnis von `dachAufbau(konfig)` (nicht null)
 * @param {{ beschriftung?: boolean }} [_optionen]  bleibt für die Aufrufer; das Dach trägt keine Texte
 * @returns {Group}
 * @throws {Error} ohne Dachaufbau
 */
export function baueDachaufbau(aufbau, _optionen = {}) {
  if (aufbau === null || aufbau === undefined) {
    throw new Error('Dachaufbau nicht möglich: Es gibt kein Dach (dachAufbau liefert null).');
  }
  const gruppe = new Group();
  gruppe.name = 'dachaufbau';
  const rohrMaterial = new MeshLambertMaterial({ color: farbe(d3.fallrohr) });

  aufbau.teilflaechen.forEach((t, feld) => {
    gruppe.add(koerperMitKontur('dach', paneelGeometrie(aufbau, t), d3.abdichtung, s3d.dachKante,
      { trefferArt: 'dach', feld, seite: t.seite }));
    gruppe.add(baueMesh('trapezrippe', rippenGeometrie(aufbau, t),
      new MeshLambertMaterial({ color: farbe(d3.rippe) }), { feld }));
    for (const g of ortgangGeometrien(aufbau, t)) {
      gruppe.add(baueMesh('ortgang', g, new MeshLambertMaterial({ color: farbe(d3.ortgang) }), { feld }));
    }
  });
  for (const gb of aufbau.giebel) {
    gruppe.add(koerperMitKontur('giebel', giebelGeometrie(gb), s3d.wand, s3d.wandKante, { seite: gb.seite }));
  }
  for (const r of aufbau.rinnen) {
    gruppe.add(baueMesh('rinne', rinneGeometrie(aufbau, r),
      new MeshLambertMaterial({ color: farbe(d3.rinne), side: DoubleSide }), { seite: r.seite }));
  }
  for (const f of aufbau.fallrohre) {
    for (const g of fallrohrGeometrien(aufbau, f)) gruppe.add(baueMesh('fallrohr', g, rohrMaterial, { seite: f.seite }));
  }
  return gruppe;
}
