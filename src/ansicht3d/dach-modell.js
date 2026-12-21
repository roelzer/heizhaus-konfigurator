// Dachaufbau als three.js-Objekte (A21, F6; DESIGN.md §15; Umbau 2026-12-21 „echtes Flachdach“): Gefälleschicht mit
// Bahnnähten, Attika mit Abdeckblech und Tropfkante, Attikagullys mit Rinnenkessel und Fallrohr außen, Notüberläufe.
// Keine Planzeichen auf der Dachfläche – so sieht ein gebautes Dach aus. Alle Maße kommen aus der
// Logik (`dachAufbau`, `dachflaecheHoehe_m` – die einzige Formel der Dachfläche) und aus design/tokens.json.
// Der Körper `dach` (Tragschicht) baut szene.js; hier entsteht alles darauf.
import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshLambertMaterial,
  Shape,
} from 'three';
import tokens from '../../design/tokens.json';
import { dachflaecheHoehe_m } from '../logik/dach.js';
import { farbe, quaderGeometrie, baueMesh, koerperMitKontur, zylinderY } from './koerper.js';

const d3 = tokens.dach3d;
/** Genauigkeit beim Zusammenlegen gleicher Knickstellen (Meter). */
const EPS = 1e-9;

/** @typedef {import('../logik/dach.js').Dachaufbau} Dachaufbau */

/** Sortierte, eindeutige Knickstellen. */
function knicke(werte) {
  return [...werte].sort((p, q) => p - q).filter((w, i, alle) => i === 0 || w - alle[i - 1] > EPS);
}

/**
 * Gefälleschicht einer Teilfläche: Ebenen zwischen den Knicken an Gully-Achse und Traufe, Höhen aus
 * `dachflaecheHoehe_m`. Je Ebene eigene Eckpunkte, damit die Knicke scharf bleiben.
 */
function gefaelleGeometrie(aufbau, t) {
  const xs = knicke([t.minX_m, t.ablaufX_m, t.maxX_m].filter((x) => x >= t.minX_m - EPS && x <= t.maxX_m + EPS));
  const zs = knicke([t.minZ_m, t.ablaufZ_m, t.maxZ_m].filter((z) => z >= t.minZ_m - EPS && z <= t.maxZ_m + EPS));
  const ecke = (x, z) => [x, dachflaecheHoehe_m(aufbau, x, z), z];
  const punkte = [];
  for (let i = 0; i + 1 < xs.length; i += 1) {
    for (let j = 0; j + 1 < zs.length; j += 1) {
      const a = ecke(xs[i], zs[j]);
      const b = ecke(xs[i], zs[j + 1]);
      const c = ecke(xs[i + 1], zs[j]);
      const e = ecke(xs[i + 1], zs[j + 1]);
      // Gegen den Uhrzeigersinn von oben gesehen: Normale zeigt nach +y.
      punkte.push(...a, ...b, ...c, ...c, ...b, ...e);
    }
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  geometrie.computeVertexNormals();
  return geometrie;
}

/**
 * Nähte der Abdichtungsbahnen: parallel zur Traufe im Abstand einer Bahnbreite, knapp über der Dachfläche.
 * Die Linie knickt am Gully (Kehle), deshalb drei Punkte je Teilfläche.
 */
function nahtPunkte(aufbau, t, anhebung_m) {
  const punkte = [];
  const quer = t.achse === 'z' ? [t.minZ_m, t.maxZ_m] : [t.minX_m, t.maxX_m];
  const traufe_m = t.achse === 'z' ? t.ablaufZ_m : t.ablaufX_m;
  const richtung = traufe_m <= quer[0] + EPS ? 1 : -1;
  const entlang = t.achse === 'z' ? [t.minX_m, t.ablaufX_m, t.maxX_m] : [t.minZ_m, t.ablaufZ_m, t.maxZ_m];
  for (let k = 1; ; k += 1) {
    const q = traufe_m + richtung * k * aufbau.bahnBreite_m;
    if (q <= quer[0] + EPS || q >= quer[1] - EPS) break;
    const p = entlang.map((e) => (t.achse === 'z' ? [e, q] : [q, e]))
      .map(([x, z]) => [x, dachflaecheHoehe_m(aufbau, x, z) + anhebung_m, z]);
    punkte.push(...p[0], ...p[1], ...p[1], ...p[2]);
  }
  return punkte;
}

/** Welche Seite ein Attika-Quader ist: dünne Achse, Richtung nach außen und Innenfläche. */
function seitenLage(q) {
  const dickeX = q.maxX_m - q.minX_m;
  const dickeZ = q.maxZ_m - q.minZ_m;
  if (dickeZ < dickeX) {
    const aussen = q.minZ_m + q.maxZ_m > 0 ? 1 : -1;
    return {
      achse: 'z', aussen, innen_m: aussen > 0 ? q.minZ_m : q.maxZ_m, dicke_m: dickeZ,
      von_m: q.minX_m, bis_m: q.maxX_m, seite: aussen > 0 ? 'vorne' : 'hinten',
    };
  }
  const aussen = q.minX_m + q.maxX_m > 0 ? 1 : -1;
  return {
    achse: 'x', aussen, innen_m: aussen > 0 ? q.minX_m : q.maxX_m, dicke_m: dickeX,
    von_m: q.minZ_m, bis_m: q.maxZ_m, seite: aussen > 0 ? 'rechts' : 'links',
  };
}

/** Punkt eines Seitenprofils: u entlang der Seite, s von der Innenfläche nach außen, y Höhe. */
function seitenPunkt(lage, u, s, y) {
  const quer = lage.innen_m + lage.aussen * s;
  return lage.achse === 'z' ? [u, y, quer] : [quer, y, u];
}

/**
 * Attika als Prisma mit schrägem Kopf: außen so hoch wie das Abdeckblech, innen um dessen Neigung tiefer.
 * Der Profil-Schnitt (s, y) wird entlang der Seite ausgezogen und in die Szene gedreht; die Drehung
 * behält die Orientierung bei (Determinante > 0), sonst stünden die Flächen von innen nach außen.
 */
function attikaGeometrie(q, lage, innenOberkante_m) {
  const profil = new Shape([
    { x: 0, y: q.minY_m },
    { x: lage.dicke_m, y: q.minY_m },
    { x: lage.dicke_m, y: q.maxY_m },
    { x: 0, y: innenOberkante_m },
  ]);
  const laenge_m = lage.bis_m - lage.von_m;
  const geometrie = new ExtrudeGeometry(profil, { depth: laenge_m, bevelEnabled: false });
  // Shape-Raum (X = s, Y = y, Z = Tiefe) → Welt; Richtung der Tiefe so, dass die Determinante positiv ist.
  const tiefe = lage.achse === 'z' ? -lage.aussen : lage.aussen;
  const anfang_m = tiefe > 0 ? lage.von_m : lage.bis_m;
  const matrix = lage.achse === 'z'
    ? new Matrix4().set(0, 0, tiefe, anfang_m, 0, 1, 0, 0, lage.aussen, 0, 0, lage.innen_m, 0, 0, 0, 1)
    : new Matrix4().set(lage.aussen, 0, 0, lage.innen_m, 0, 1, 0, 0, 0, 0, tiefe, anfang_m, 0, 0, 0, 1);
  geometrie.applyMatrix4(matrix);
  return geometrie;
}

/** Abdeckblech einer Seite: geneigte Oberseite, waagerechter Überstand und abgekantete Tropfkante (Fläche ohne Dicke). */
function blechGeometrie(lage, blech) {
  const ueber_m = lage.dicke_m + blech.ueberstand_m;
  const profil = [
    [0, blech.innenOberkante_m],
    [lage.dicke_m, blech.aussenOberkante_m],
    [ueber_m, blech.aussenOberkante_m],
    [ueber_m, blech.aussenOberkante_m - blech.tropfkante_m],
  ];
  const punkte = [];
  for (let i = 0; i + 1 < profil.length; i += 1) {
    const [s0, y0] = profil[i];
    const [s1, y1] = profil[i + 1];
    const a = seitenPunkt(lage, lage.von_m, s0, y0);
    const b = seitenPunkt(lage, lage.bis_m, s0, y0);
    const c = seitenPunkt(lage, lage.von_m, s1, y1);
    const e = seitenPunkt(lage, lage.bis_m, s1, y1);
    punkte.push(...a, ...b, ...c, ...c, ...b, ...e);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  geometrie.computeVertexNormals();
  return geometrie;
}

/** Tropfkante: die untere Kante der abgekanteten Fläche als dunkle Konturlinie. */
function tropfkanteLinie(lage, blech) {
  const ueber_m = lage.dicke_m + blech.ueberstand_m;
  const unten_m = blech.aussenOberkante_m - blech.tropfkante_m;
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute([
    ...seitenPunkt(lage, lage.von_m, ueber_m, unten_m), ...seitenPunkt(lage, lage.bis_m, ueber_m, unten_m),
  ], 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(tokens.geraete3d.korpusKante) }));
  linie.name = 'kontur';
  return linie;
}

/** Außenmaße der Seite: Richtung nach außen als Vektor (x, z). */
function aussenRichtung(seite) {
  return { hinten: [0, -1], vorne: [0, 1], links: [-1, 0], rechts: [1, 0] }[seite];
}

/**
 * Attikagully mit Rohr durch die Attika, Rinnenkessel und Fallrohr außen an der Wand bis zum Boden.
 * Der Gully sitzt an der Attika-Innenseite in der Kehle; alles Weitere ist außen am Haus.
 */
function entwaesserung(aufbau, g, anhebung_m) {
  const teile = [];
  const [ax, az] = aussenRichtung(g.seite);
  const rost_m = d3.gullyRost_m;
  // Rost auf der Dachfläche, vor der Attika-Innenseite.
  const rx = g.x_m - ax * (rost_m / 2);
  const rz = g.z_m - az * (rost_m / 2);
  const y_m = dachflaecheHoehe_m(aufbau, g.x_m, g.z_m) + anhebung_m;
  teile.push(koerperMitKontur('gully', quaderGeometrie({
    minX_m: rx - rost_m / 2, maxX_m: rx + rost_m / 2, minY_m: y_m - 0.01, maxY_m: y_m + 0.01,
    minZ_m: rz - rost_m / 2, maxZ_m: rz + rost_m / 2,
  }), d3.ablauf, d3.speier, {}));

  // Rechteckrohr durch die Attika bis über die Außenseite.
  const [rohrB_m, rohrH_m] = d3.gullyRohr_m;
  const aussenWand = { x: g.x_m + ax * aufbau.wandDicke_m, z: g.z_m + az * aufbau.wandDicke_m };
  const [kesselB_m, kesselH_m, kesselT_m] = d3.rinnenkessel_m;
  const kesselMitte = { x: aussenWand.x + ax * (d3.fallrohrWandabstand_m + kesselT_m / 2), z: aussenWand.z + az * (d3.fallrohrWandabstand_m + kesselT_m / 2) };
  const rohrEnde = { x: kesselMitte.x, z: kesselMitte.z };
  const rohrY = g.y_m + 0.005;
  const breiteX = ax === 0 ? rohrB_m : 0;
  const breiteZ = az === 0 ? rohrB_m : 0;
  teile.push(koerperMitKontur('gully', quaderGeometrie({
    minX_m: Math.min(g.x_m, rohrEnde.x) - breiteX / 2, maxX_m: Math.max(g.x_m, rohrEnde.x) + breiteX / 2,
    minY_m: rohrY, maxY_m: rohrY + rohrH_m,
    minZ_m: Math.min(g.z_m, rohrEnde.z) - breiteZ / 2, maxZ_m: Math.max(g.z_m, rohrEnde.z) + breiteZ / 2,
  }), d3.fallrohr, tokens.szene3d.dachKante, {}));

  // Rinnenkessel unter dem Rohrende, Fallrohr bis zum Gelände (Unterkante Bodenplatte).
  const kesselOben_m = rohrY + rohrH_m / 2;
  const kesselQuerX = ax === 0 ? kesselB_m : kesselT_m;
  const kesselQuerZ = az === 0 ? kesselB_m : kesselT_m;
  teile.push(koerperMitKontur('rinnenkessel', quaderGeometrie({
    minX_m: kesselMitte.x - kesselQuerX / 2, maxX_m: kesselMitte.x + kesselQuerX / 2,
    minY_m: kesselOben_m - kesselH_m, maxY_m: kesselOben_m,
    minZ_m: kesselMitte.z - kesselQuerZ / 2, maxZ_m: kesselMitte.z + kesselQuerZ / 2,
  }), d3.fallrohr, tokens.szene3d.dachKante, {}));
  const radius_m = d3.fallrohrDurchmesser_m / 2;
  teile.push(baueMesh('fallrohr', zylinderY(radius_m, aufbau.gelaendeY_m, kesselOben_m - kesselH_m, kesselMitte.x, kesselMitte.z),
    new MeshLambertMaterial({ color: farbe(d3.fallrohr) }), {}));
  return teile;
}

/**
 * Baut den Dachaufbau. Die Kinder der Gruppe liegen alle auf einer Ebene (Namen siehe ARCHITEKTUR §6.2):
 * `dachgefaelle`, `bahnnaht`, `attika`, `attikainnen`, `abdeckblech`, `gully`, `rinnenkessel`, `fallrohr`, `speier`.
 * @param {Dachaufbau} aufbau  Ergebnis von `dachAufbau(konfig)` (nicht null)
 * @param {{ beschriftung?: boolean }} [_optionen]  bleibt für die Aufrufer; das Dach trägt keine Texte mehr
 * @returns {Group}
 * @throws {Error} ohne Dachaufbau
 */
export function baueDachaufbau(aufbau, _optionen = {}) {
  if (aufbau === null || aufbau === undefined) {
    throw new Error('Dachaufbau nicht möglich: Es gibt kein Dach (dachAufbau liefert null).');
  }
  const gruppe = new Group();
  gruppe.name = 'dachaufbau';
  const anhebung_m = tokens.wartung3d.hoehe_m;
  const innenAnhebung_m = tokens.wartung3d.wandstreifen.hoeheUeberFlaeche_m;

  const naehte = [];
  aufbau.teilflaechen.forEach((t, feld) => {
    gruppe.add(baueMesh('dachgefaelle', gefaelleGeometrie(aufbau, t),
      new MeshLambertMaterial({ color: farbe(d3.abdichtung), side: DoubleSide }), { feld }));
    naehte.push(...nahtPunkte(aufbau, t, innenAnhebung_m));
  });
  if (naehte.length > 0) {
    const geometrie = new BufferGeometry();
    geometrie.setAttribute('position', new Float32BufferAttribute(naehte, 3));
    const linien = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(d3.naht) }));
    linien.name = 'bahnnaht';
    gruppe.add(linien);
  }

  aufbau.attika.forEach((q) => {
    const lage = seitenLage(q);
    const blech = aufbau.abdeckblech.find((b) => b.seite === lage.seite);
    gruppe.add(koerperMitKontur('attika', attikaGeometrie(q, lage, blech.innenOberkante_m), d3.attika, tokens.szene3d.dachKante,
      { seite: lage.seite }));

    // Innenseite: hochgeführte Abdichtung, eine Haut knapp vor der Attika; unter der Dachfläche verdeckt.
    const innen = [
      ...seitenPunkt(lage, lage.von_m, -innenAnhebung_m, q.minY_m), ...seitenPunkt(lage, lage.bis_m, -innenAnhebung_m, q.minY_m),
      ...seitenPunkt(lage, lage.von_m, -innenAnhebung_m, blech.innenOberkante_m),
      ...seitenPunkt(lage, lage.von_m, -innenAnhebung_m, blech.innenOberkante_m), ...seitenPunkt(lage, lage.bis_m, -innenAnhebung_m, q.minY_m),
      ...seitenPunkt(lage, lage.bis_m, -innenAnhebung_m, blech.innenOberkante_m),
    ];
    const innenGeometrie = new BufferGeometry();
    innenGeometrie.setAttribute('position', new Float32BufferAttribute(innen, 3));
    innenGeometrie.computeVertexNormals();
    gruppe.add(baueMesh('attikainnen', innenGeometrie,
      new MeshLambertMaterial({ color: farbe(d3.attikaInnen), side: DoubleSide }), { seite: lage.seite }));

    const blechMesh = baueMesh('abdeckblech', blechGeometrie(lage, blech),
      new MeshLambertMaterial({ color: farbe(d3.abdeckblech), side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      { seite: lage.seite });
    blechMesh.add(tropfkanteLinie(lage, blech));
    gruppe.add(blechMesh);
  });

  for (const g of aufbau.ablaeufe) gruppe.add(...entwaesserung(aufbau, g, innenAnhebung_m));

  // Notüberlauf: Rechteckrohr durch die Attika der Traufseite, von der Innenseite bis über die Außenseite hinaus.
  const [speierBreite_m, speierHoehe_m] = d3.speierQuerschnitt_m;
  for (const s of aufbau.speier) {
    const [ax, az] = aussenRichtung(s.seite);
    const innen = ax === 0 ? s.z_m - az * (aufbau.wandDicke_m / 2) : s.x_m - ax * (aufbau.wandDicke_m / 2);
    const aussen = (ax === 0 ? s.z_m : s.x_m) + (ax === 0 ? az : ax) * (aufbau.wandDicke_m / 2 + d3.speierAuskragung_m);
    const [von, bis] = [Math.min(innen, aussen), Math.max(innen, aussen)];
    gruppe.add(koerperMitKontur('speier', quaderGeometrie(ax === 0
      ? { minX_m: s.x_m - speierBreite_m / 2, maxX_m: s.x_m + speierBreite_m / 2, minY_m: s.unterkante_m, maxY_m: s.unterkante_m + speierHoehe_m, minZ_m: von, maxZ_m: bis }
      : { minX_m: von, maxX_m: bis, minY_m: s.unterkante_m, maxY_m: s.unterkante_m + speierHoehe_m, minZ_m: s.z_m - speierBreite_m / 2, maxZ_m: s.z_m + speierBreite_m / 2 }),
    d3.speier, tokens.szene3d.dachKante, { seite: s.seite }));
  }
  return gruppe;
}
