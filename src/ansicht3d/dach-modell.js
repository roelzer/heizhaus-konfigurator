// Dachaufbau als three.js-Objekte (A21, F6; DESIGN.md §15): Gefälleschicht, Attika mit Abdeckblech und
// Tropfkante, Abläufe, Notüberlauf (Speier), Kehllinien und Gefällepfeile. Alle Maße kommen aus der
// Logik (`dachAufbau`, `dachflaecheHoehe_m` – die einzige Formel der Dachfläche) und aus design/tokens.json.
// Der Körper `dach` (Tragschicht) baut szene.js; hier entsteht alles darauf.
import {
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  Shape,
} from 'three';
import tokens from '../../design/tokens.json';
import { dachflaecheHoehe_m } from '../logik/dach.js';
import { formatiereZahl, SCHMAL } from '../logik/format.js';
import { farbe, quaderGeometrie, baueMesh, koerperMitKontur } from './koerper.js';
import { musterLinie } from './linien.js';
import { textSprite } from './text-sprite.js';

const d3 = tokens.dach3d;
/** Breite des Pfeilschafts im Verhältnis zur Breite der Pfeilspitze. */
const SCHAFT_ANTEIL = 0.25;
/** Länge, über die das Gefälle gemessen wird (1 m: Höhenunterschied in m je m, mal 100 = Prozent). */
const MESSSTRECKE = 1;
/** Pfeilspitze „2 %“ (quer zur Kehle) und „1 %“ (auf der Kehle): Länge × Breite aus den Tokens. */
const PFEIL_FLAECHE = { spitze: d3.gefaellePfeilSpitze_m, anteil: d3.gefaellePfeilLaenge_anteil, max: d3.gefaellePfeilLaengeMax_m };
const PFEIL_KEHLE = { spitze: d3.kehlPfeilSpitze_m, anteil: d3.kehlPfeilLaenge_anteil, max: d3.kehlPfeilLaengeMax_m };

/** @typedef {import('../logik/dach.js').Dachaufbau} Dachaufbau */

/**
 * Gefälleschicht eines Felds: vier Ebenen um Kehle (z) und Ablauf (x), Höhen aus `dachflaecheHoehe_m`.
 * Je Ebene eigene Eckpunkte, damit die Knicke an Kehle und Ablaufachse scharf bleiben.
 */
function gefaelleGeometrie(aufbau, t) {
  const xs = [t.minX_m, t.ablaufX_m, t.maxX_m];
  const zs = [t.minZ_m, t.kehleZ_m, t.maxZ_m];
  const ecke = (x, z) => [x, dachflaecheHoehe_m(aufbau, x, z), z];
  const punkte = [];
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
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

/** Flacher Pfeil auf der Dachfläche: Schaft und Spitze, jeder Eckpunkt auf der Höhe der Dachfläche. */
function pfeilGeometrie(aufbau, von, nach, spitze, anhebung_m) {
  const [spitzeLaenge_m, spitzeBreite_m] = spitze;
  const laenge = Math.hypot(nach.x - von.x, nach.z - von.z);
  const richtung = { x: (nach.x - von.x) / laenge, z: (nach.z - von.z) / laenge };
  const quer = { x: -richtung.z, z: richtung.x };
  const fuss = { x: nach.x - richtung.x * spitzeLaenge_m, z: nach.z - richtung.z * spitzeLaenge_m };
  const punkt = (p, seitlich_m) => {
    const x = p.x + quer.x * seitlich_m;
    const z = p.z + quer.z * seitlich_m;
    return [x, dachflaecheHoehe_m(aufbau, x, z) + anhebung_m, z];
  };
  const schaft_m = (spitzeBreite_m * SCHAFT_ANTEIL) / 2;
  const spitzeHalb_m = spitzeBreite_m / 2;
  const a = punkt(von, -schaft_m);
  const b = punkt(von, schaft_m);
  const c = punkt(fuss, -schaft_m);
  const e = punkt(fuss, schaft_m);
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute([
    ...a, ...b, ...c, ...c, ...b, ...e,
    ...punkt(fuss, -spitzeHalb_m), ...punkt(fuss, spitzeHalb_m), ...punkt(nach, 0),
  ], 3));
  return geometrie;
}

/** Gefälle in Prozent, abgeleitet aus der Dachfläche selbst (eine Formel für Logik, Modell und Text). */
function prozentText(aufbau, t, richtung) {
  const unten = dachflaecheHoehe_m(aufbau, t.ablaufX_m, t.kehleZ_m);
  const gefaelle = richtung === 'quer'
    ? (dachflaecheHoehe_m(aufbau, t.ablaufX_m, t.kehleZ_m + MESSSTRECKE) - unten) / MESSSTRECKE
    : (dachflaecheHoehe_m(aufbau, t.ablaufX_m + MESSSTRECKE, t.kehleZ_m) - unten) / MESSSTRECKE;
  return `${formatiereZahl(Math.round(gefaelle * 100), 0)}${SCHMAL}%`;
}

function planzeichenMaterial() {
  return new MeshBasicMaterial({
    color: farbe(d3.gefaellePfeil), side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
}

/** Gefällepfeile, Kehllinie und (optional) Texte eines Felds. */
function planzeichenFeld(aufbau, t, feld, anhebung_m, beschriftung) {
  const teile = [];
  const radius_m = d3.ablaufDurchmesser_m / 2;
  const pfeil = (art, von, nach, form) => {
    const mesh = baueMesh('gefaellepfeil', pfeilGeometrie(aufbau, von, nach, form.spitze, anhebung_m), planzeichenMaterial(), { art, feld });
    teile.push(mesh);
    return mesh;
  };
  const text = (inhalt, x, z) => {
    const sprite = textSprite('gefaelleText', inhalt, d3.gefaellePfeil, tokens.schrift.familieText.wert, false, 'beschriftung');
    sprite.position.set(x, dachflaecheHoehe_m(aufbau, x, z) + anhebung_m, z);
    sprite.userData.feld = feld;
    teile.push(sprite);
  };
  const querText = beschriftung ? prozentText(aufbau, t, 'quer') : null;
  const kehlText = beschriftung ? prozentText(aufbau, t, 'kehle') : null;

  // „2 %“ quer zur Kehle: je Reihenhälfte ein Pfeil, Spitze zur Kehle.
  const x = t.minX_m + d3.gefaellePfeilLage_anteil * (t.maxX_m - t.minX_m);
  for (const seite of [-1, 1]) {
    const rand_m = seite < 0 ? t.minZ_m : t.maxZ_m;
    const strecke_m = Math.abs(t.kehleZ_m - rand_m);
    const laenge_m = Math.min(PFEIL_FLAECHE.anteil * strecke_m, PFEIL_FLAECHE.max);
    const spitzeZ = t.kehleZ_m + seite * d3.gefaellePfeilAbstandKehle_m;
    const endeZ = spitzeZ + seite * laenge_m;
    pfeil('flaeche', { x, z: endeZ }, { x, z: spitzeZ }, PFEIL_FLAECHE);
    if (beschriftung) text(querText, x + d3.gefaelleTextAbstand_m, (spitzeZ + endeZ) / 2);
  }

  // „1 %“ auf der Kehle: Pfeile links und rechts vom Ablauf, Spitze zum Ablauf.
  for (const seite of [-1, 1]) {
    const ablaufRand = t.ablaufX_m + seite * radius_m;
    const feldRand = seite < 0 ? t.minX_m : t.maxX_m;
    const strecke_m = Math.abs(ablaufRand - feldRand);
    const laenge_m = Math.min(PFEIL_KEHLE.anteil * strecke_m, PFEIL_KEHLE.max);
    const spitzeX = ablaufRand + seite * d3.kehlPfeilAbstandAblauf_m;
    const endeX = spitzeX + seite * laenge_m;
    pfeil('kehle', { x: endeX, z: t.kehleZ_m }, { x: spitzeX, z: t.kehleZ_m }, PFEIL_KEHLE);
    if (beschriftung) text(kehlText, (spitzeX + endeX) / 2, t.kehleZ_m + d3.gefaelleTextAbstand_m);

    // Kehllinie vom Feldrand bis zur Lücke vor dem Ablauf (das Strichmuster beginnt am Feldrand).
    const luecke = ablaufRand + seite * d3.kehllinieLueckeAblauf_m;
    const anfang = seite < 0 ? feldRand : luecke;
    const ende = seite < 0 ? luecke : feldRand;
    const punktAuf = (px) => [px, dachflaecheHoehe_m(aufbau, px, t.kehleZ_m) + anhebung_m, t.kehleZ_m];
    const linie = musterLinie(
      seite < 0 ? [punktAuf(anfang), punktAuf(ende)] : [punktAuf(ende), punktAuf(anfang)],
      [d3.kehllinie.strich_px, d3.kehllinie.luecke_px], d3.kehllinie, { name: 'kehllinie' },
    );
    linie.userData.feld = feld;
    teile.push(linie);
  }
  return teile;
}

/**
 * Baut den Dachaufbau. Die Kinder der Gruppe liegen alle auf einer Ebene (Namen siehe ARCHITEKTUR §6.2):
 * `dachgefaelle`, `attika`, `abdeckblech`, `ablauf`, `ablaufring`, `speier`, `gefaellepfeil`, `kehllinie`
 * und mit Beschriftung `gefaelleText`.
 * @param {Dachaufbau} aufbau  Ergebnis von `dachAufbau(konfig)` (nicht null)
 * @param {{ beschriftung?: boolean }} [optionen]  Texte „2 %“/„1 %“ brauchen eine 2D-Zeichenfläche (Browser)
 * @returns {Group}
 * @throws {Error} ohne Dachaufbau
 */
export function baueDachaufbau(aufbau, { beschriftung = false } = {}) {
  if (aufbau === null || aufbau === undefined) {
    throw new Error('Dachaufbau nicht möglich: Es gibt kein Dach (dachAufbau liefert null).');
  }
  const gruppe = new Group();
  gruppe.name = 'dachaufbau';
  const anhebung_m = tokens.wartung3d.hoehe_m;
  const innenAnhebung_m = tokens.wartung3d.wandstreifen.hoeheUeberFlaeche_m;

  aufbau.teilflaechen.forEach((t, feld) => {
    gruppe.add(baueMesh('dachgefaelle', gefaelleGeometrie(aufbau, t),
      new MeshLambertMaterial({ color: farbe(d3.abdichtung), side: DoubleSide }), { feld }));
    gruppe.add(...planzeichenFeld(aufbau, t, feld, anhebung_m, beschriftung));
  });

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

  const radius_m = d3.ablaufDurchmesser_m / 2;
  for (const a of aufbau.ablaeufe) {
    const scheibe = new CircleGeometry(radius_m, tokens.geraete3d.teile.segmenteKlein);
    scheibe.rotateX(-Math.PI / 2);
    scheibe.translate(a.x_m, a.y_m + anhebung_m, a.z_m);
    gruppe.add(baueMesh('ablauf', scheibe, new MeshLambertMaterial({ color: farbe(d3.ablauf), side: DoubleSide }), {}));
    const ring = new RingGeometry(radius_m - d3.ablaufRing_m, radius_m, tokens.geraete3d.teile.segmenteKlein);
    ring.rotateX(-Math.PI / 2);
    ring.translate(a.x_m, a.y_m + anhebung_m + innenAnhebung_m, a.z_m);
    gruppe.add(baueMesh('ablaufring', ring, new MeshLambertMaterial({ color: farbe(d3.speier), side: DoubleSide }), {}));
  }

  // Speier: Rechteckrohr durch die rechte (+x) Attika, von deren Innenseite bis über die Außenseite hinaus.
  const rechts = aufbau.attika.map(seitenLage).find((l) => l.seite === 'rechts');
  const [speierBreite_m, speierHoehe_m] = d3.speierQuerschnitt_m;
  for (const s of aufbau.speier) {
    gruppe.add(koerperMitKontur('speier', quaderGeometrie({
      minX_m: rechts.innen_m,
      maxX_m: rechts.innen_m + rechts.dicke_m + d3.speierAuskragung_m,
      minY_m: s.unterkante_m,
      maxY_m: s.unterkante_m + speierHoehe_m,
      minZ_m: s.z_m - speierBreite_m / 2,
      maxZ_m: s.z_m + speierBreite_m / 2,
    }), d3.speier, tokens.szene3d.dachKante, {}));
  }
  return gruppe;
}
