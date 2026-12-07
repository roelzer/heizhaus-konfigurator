// Gerätemodelle als three.js-Gruppen (A15, DESIGN.md §14): Kessel, Multizyklon und Aschebehälter aus
// einfachen Grundkörpern mit Konturlinien, parametrisch aus `geraeteTeile` (ARCHITEKTUR §6.2, AE-29/30/36).
// Lokale Achsen wie im Datenmodell: lokal +x = Einschubseite → Gebläseseite, lokal +z = Ascheseite.
// Alle Maße kommen aus dem Teil (Logik, Meter) oder aus `design/tokens.json` (geraete3d); Anteile ohne
// Einheit sind Darstellungsverhältnisse. Jedes Mesh und jede Hilfslinie trägt `userData.teil`.
import {
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
} from 'three';
import tokens from '../../design/tokens.json';
import { farbe, quaderGeometrie } from './koerper.js';
import { METER_JE_MUSTERPIXEL } from './linien.js';

const g3 = tokens.geraete3d;
const tt = g3.teile;

/** Anteil an Zylinderhöhe bzw. -durchmesser, wie die Aschetonne unter dem Kegel des Multizyklons sitzt. */
const TONNE_ANTEIL_HOEHE = 0.4;
const TONNE_ANTEIL_DURCHMESSER = 0.45;
/** Füße und Stutzen des Multizyklons im Verhältnis zum Zylinderdurchmesser. */
const FUSS_ANTEIL = 0.12;
const STUTZEN_ANTEIL = 0.16;
/** Lage der Türgriff-Leiste in der Tür und der Seitengriffe am Korpus (Anteile). */
const GRIFFLEISTE_ANTEIL = 0.2;
const SEITENGRIFF_LAGEN = [0.25, 0.75];
const SEITENGRIFF_HOEHE_ANTEIL = 0.6;
/** Schauglas sitzt im oberen Teil der Tür; Dicke von Glas und Glut als Anteil des Türvorstands. */
const SCHAUGLAS_ANTEIL = 0.3;
const GLAS_DICKE_ANTEIL = 0.5;
/** Kantenlänge der Rad-Dicke und Breite des Bügels der fahrbaren Aschebehälter (Anteile). */
const RAD_DICKE_ANTEIL = 0.3;
const BUEGEL_BREITE_ANTEIL = 0.8;
/** Eine Anbau-Tiefe unter der Hälfte des Türvorstands wird nicht als Körper gezeichnet, sondern nur als Fläche. */
const FLACH_ANTEIL = 0.5;

/** @typedef {ReturnType<import('../logik/aufstellung.js').geraeteTeile>[number]} Teil */

function segmente(radius_m) {
  return 2 * radius_m >= tt.segmenteGrossAb_m ? tt.segmenteGross : tt.segmenteKlein;
}

/** Konturlinien eines Teils; geschätzte Geräte gestrichelt (DESIGN.md §14, tokens.geraete3d.geschaetztKante). */
function konturLinien(geometrie, geschaetzt, name) {
  const kanten = new EdgesGeometry(geometrie);
  let linien;
  if (geschaetzt) {
    const material = new LineDashedMaterial({
      color: farbe(g3.korpusKante),
      dashSize: g3.geschaetztKante.strich_px * METER_JE_MUSTERPIXEL,
      gapSize: g3.geschaetztKante.luecke_px * METER_JE_MUSTERPIXEL,
    });
    linien = new LineSegments(kanten, material);
    linien.computeLineDistances();
  } else {
    linien = new LineSegments(kanten, new LineBasicMaterial({ color: farbe(g3.korpusKante) }));
  }
  linien.name = 'kontur';
  linien.userData.teil = name;
  return linien;
}

/** Teil des Geräts: beleuchteter Körper mit Kontur; `userData.teil` auf Körper und Kontur. */
function teilMesh(name, geometrie, farbToken, geschaetzt, material = null) {
  const mesh = new Mesh(geometrie, material ?? new MeshLambertMaterial({ color: farbe(farbToken) }));
  mesh.name = name;
  mesh.userData.teil = name;
  mesh.add(konturLinien(geometrie, geschaetzt, name));
  return mesh;
}

const quader = (x0, x1, y0, y1, z0, z1) => quaderGeometrie({
  minX_m: x0, maxX_m: x1, minY_m: y0, maxY_m: y1, minZ_m: z0, maxZ_m: z1,
});

function zylinderX(radius_m, x0, x1, y, z) {
  const g = new CylinderGeometry(radius_m, radius_m, x1 - x0, segmente(radius_m));
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}

function zylinderY(radius_m, y0, y1, x, z) {
  const g = new CylinderGeometry(radius_m, radius_m, y1 - y0, segmente(radius_m));
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}

function zylinderZ(radius_m, z0, z1, x, y) {
  const g = new CylinderGeometry(radius_m, radius_m, z1 - z0, segmente(radius_m));
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

/**
 * Anbauteil auf der Längsseite des Korpus (lokal ±z): Quader mit Tiefe = kleiner von Wunschtiefe und Rand,
 * damit es in der Grundfläche bleibt; ohne nennenswerten Rand nur eine Fläche auf der Korpusseite.
 */
function anbau(name, x0, x1, y0, y1, seite, halbKorpus_m, tiefeMax_m, rand_m, farbToken, geschaetzt) {
  const tiefe_m = Math.min(tiefeMax_m, rand_m);
  if (tiefe_m >= tt.tuerVorstand_m * FLACH_ANTEIL) {
    const z0 = seite * halbKorpus_m;
    const z1 = seite * (halbKorpus_m + tiefe_m);
    return teilMesh(name, quader(x0, x1, y0, y1, Math.min(z0, z1), Math.max(z0, z1)), farbToken, geschaetzt);
  }
  const flaeche = new PlaneGeometry(x1 - x0, y1 - y0);
  if (seite < 0) flaeche.rotateY(Math.PI);
  flaeche.translate((x0 + x1) / 2, (y0 + y1) / 2, seite * halbKorpus_m);
  return teilMesh(name, flaeche, farbToken, geschaetzt, new MeshLambertMaterial({
    color: farbe(farbToken), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

function baueKessel(t) {
  const aus = [];
  const geschaetzt = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const halbK = t.korpusBreite_m / 2;
  const rand = (t.breite_m - t.korpusBreite_m) / 2;
  const sockel = g3.sockelHoehe_m;
  const korpusHoehe = t.hoehe_m - sockel;

  aus.push(teilMesh('sockel', quader(-halbL, halbL, 0, sockel, -halbK, halbK), g3.sockel, geschaetzt));
  aus.push(teilMesh('korpus', quader(-halbL, halbL, sockel, t.hoehe_m, -halbK, halbK), g3.korpus, geschaetzt));

  // Einschub-Strang: Schleuse am wandseitigen Ende (innerer Rand des Wandstreifens), Rohr bis zur Stirnseite.
  // Der Rohrdurchmesser folgt dem Kesselfeld: Abgasrohr bis 250 mm gehört zu den Kesseln bis 101 kW.
  const stokerDurchmesser = t.abgasrohr_m <= tt.stokerDurchmesserBis101kW_m
    ? tt.stokerDurchmesserBis101kW_m : tt.stokerDurchmesserAb150kW_m;
  const stokerAchse = tt.stokerUnterkante_m + stokerDurchmesser / 2;
  const [schleuseX, schleuseY, schleuseZ] = tt.zellenradschleuse_m;
  const strangLaenge = t.einschubAbstand_m - t.wandstreifenTiefe_m;
  if (strangLaenge < schleuseX) {
    throw new Error(`Einschub von ${t.bezeichnung} nicht darstellbar: Der Strang (${strangLaenge} m) ist kürzer als die Zellenradschleuse.`);
  }
  const wandEnde = -halbL - strangLaenge;
  aus.push(teilMesh('zellenradschleuse', quader(wandEnde, wandEnde + schleuseX, stokerAchse - schleuseY / 2, stokerAchse + schleuseY / 2, -schleuseZ / 2, schleuseZ / 2), g3.stahl, geschaetzt));
  aus.push(teilMesh('stoker', zylinderX(stokerDurchmesser / 2, wandEnde + schleuseX, -halbL, stokerAchse, 0), g3.stahl, geschaetzt));
  aus.push(teilMesh('schleusenmotor', zylinderY(tt.schleusenMotorDurchmesser_m / 2, stokerAchse + schleuseY / 2,
    stokerAchse + schleuseY / 2 + tt.schleusenMotorLaenge_m, wandEnde + schleuseX / 2, 0), g3.antrieb, geschaetzt));

  // Feuerraumtür an der Stirnseite, unten mindestens `tuerAbstandStoker_m` über dem Stoker.
  const tuerBreite = tt.tuerBreite_anteil * t.korpusBreite_m;
  const tuerOben = t.hoehe_m - tt.tuerOben_anteil * korpusHoehe;
  const tuerUnten = Math.max(tuerOben - tt.tuerHoehe_anteil * korpusHoehe, stokerAchse + stokerDurchmesser / 2 + tt.tuerAbstandStoker_m);
  if (!(tuerOben > tuerUnten)) {
    throw new Error(`Feuerraumtür von ${t.bezeichnung} nicht darstellbar: Über dem Stoker ist kein Platz.`);
  }
  const tuerAussen = -halbL - tt.tuerVorstand_m;
  aus.push(teilMesh('tuer', quader(tuerAussen, -halbL, tuerUnten, tuerOben, -tuerBreite / 2, tuerBreite / 2), g3.tuer, geschaetzt));
  const [griffLaenge, griffHoehe, griffTiefe] = tt.griffLeiste_m;
  const griffMitte = tuerUnten + GRIFFLEISTE_ANTEIL * (tuerOben - tuerUnten);
  aus.push(teilMesh('griffleiste', quader(tuerAussen - griffTiefe, tuerAussen, griffMitte - griffHoehe / 2, griffMitte + griffHoehe / 2, -griffLaenge / 2, griffLaenge / 2), g3.korpusKante, geschaetzt));
  const glasMitte = tuerOben - SCHAUGLAS_ANTEIL * (tuerOben - tuerUnten);
  const glasDicke = tt.tuerVorstand_m * GLAS_DICKE_ANTEIL;
  aus.push(teilMesh('schauglas', zylinderX(tt.schauglasDurchmesser_m / 2, tuerAussen - glasDicke, tuerAussen, glasMitte, 0), g3.schauglas, geschaetzt));
  aus.push(teilMesh('schauglas', zylinderX(tt.schauglasDurchmesser_m * tt.glutDurchmesser_anteil / 2, tuerAussen - 2 * glasDicke, tuerAussen - glasDicke, glasMitte, 0),
    g3.glut, geschaetzt, new MeshBasicMaterial({ color: farbe(g3.glut), transparent: true, opacity: g3.glut.deckkraft })));

  // Ascheraumtür und Schaltkasten auf der Ascheseite (+z), Seitengriffe auf der Gegenseite (−z), alles im Rand.
  const aschetuerEnde = halbL - tt.aschetuerAbstandEnde_m;
  aus.push(anbau('aschetuer', aschetuerEnde - tt.aschetuerLaenge_m, aschetuerEnde,
    sockel + tt.aschetuerUnten_anteil * korpusHoehe, sockel + (tt.aschetuerUnten_anteil + tt.aschetuerHoehe_anteil) * korpusHoehe,
    1, halbK, tt.tuerVorstand_m, rand, g3.tuer, geschaetzt));
  const [kastenLaenge, kastenHoehe] = tt.schaltkasten_m;
  aus.push(anbau('schaltkasten', halbL - kastenLaenge, halbL, tuerOben - kastenHoehe, tuerOben,
    1, halbK, tt.schaltkastenTiefe_m, rand, g3.tuer, geschaetzt));
  const [buegelLaenge, buegelDicke] = tt.griffBuegel_m;
  for (const anteil of SEITENGRIFF_LAGEN) {
    const mitteX = -halbL + anteil * t.laenge_m;
    const mitteY = sockel + SEITENGRIFF_HOEHE_ANTEIL * korpusHoehe;
    aus.push(anbau('griffleiste', mitteX - buegelLaenge / 2, mitteX + buegelLaenge / 2, mitteY - buegelDicke / 2, mitteY + buegelDicke / 2,
      -1, halbK, tt.griffTiefeMax_m, rand, g3.korpusKante, geschaetzt));
  }

  // Rauchgasgebläse oben am Gebläse-Ende, Motor auf der Gegenseite der Ascheseite, Abgasrohr in die Gebläse-Fläche.
  const geblaeseRadius = (t.abgasrohr_m + tt.geblaeseDurchmesserZuschlag_m) / 2;
  const geblaeseLaenge = tt.geblaeseLaenge_anteil * t.laenge_m;
  const achse = t.hoeheGeblaese_m;
  const geblaeseMitteX = halbL - geblaeseLaenge / 2;
  aus.push(teilMesh('geblaese', zylinderX(geblaeseRadius, halbL - geblaeseLaenge, halbL, achse, 0), g3.stahl, geschaetzt));
  if (achse - geblaeseRadius > t.hoehe_m) {
    aus.push(teilMesh('geblaese', quader(halbL - geblaeseLaenge, halbL, t.hoehe_m, achse - geblaeseRadius, -geblaeseRadius / 2, geblaeseRadius / 2), g3.stahl, geschaetzt));
  }
  const motorLaenge = Math.min(tt.geblaeseMotorLaenge_m, t.breite_m / 2 - geblaeseRadius);
  if (motorLaenge >= tt.tuerVorstand_m * FLACH_ANTEIL) {
    aus.push(teilMesh('geblaesemotor', zylinderZ(tt.geblaeseMotorDurchmesser_m / 2, -geblaeseRadius - motorLaenge, -geblaeseRadius, geblaeseMitteX, achse), g3.antrieb, geschaetzt));
  }
  aus.push(teilMesh('abgasrohr', zylinderX(t.abgasrohr_m / 2, halbL, halbL + tt.abgasrohrStueckLaenge_m, achse, 0), g3.abgasrohr, geschaetzt));
  // HSK-RA: Die Tonne steht hinter dem Kessel; das Rohr dorthin bleibt auch ohne Tonne stehen. Es liegt auf der
  // Mittelachse (z = 0), das Spiegeln ändert es also nicht.
  if (t.ascheStutzenLaenge_m !== null) {
    aus.push(teilMesh('aschestutzen', zylinderX(tt.ascheStutzenDurchmesser_m / 2, halbL, halbL + t.ascheStutzenLaenge_m, tt.ascheStutzenHoehe_m, 0), g3.stahl, geschaetzt));
  }
  return aus;
}

function baueMultizyklon(t) {
  const aus = [];
  const geschaetzt = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const halbB = t.breite_m / 2;
  const radius = Math.min(t.breite_m, t.laenge_m) / 2;
  const fuss = tt.zyklonFussHoehe_m;
  const fussKante = FUSS_ANTEIL * radius * 2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (halbL - fussKante / 2);
      const z = sz * (halbB - fussKante / 2);
      aus.push(teilMesh('fuss', quader(x - fussKante / 2, x + fussKante / 2, 0, fuss, z - fussKante / 2, z + fussKante / 2), g3.sockel, geschaetzt));
    }
  }
  const zylinderHoehe = tt.zyklonZylinder_anteil * t.hoehe_m;
  const zylinderUnten = t.hoehe_m - zylinderHoehe;
  const tonneHoehe = TONNE_ANTEIL_HOEHE * (zylinderUnten - fuss);
  const tonneRadius = TONNE_ANTEIL_DURCHMESSER * radius;
  aus.push(teilMesh('aschetonne', zylinderY(tonneRadius, fuss, fuss + tonneHoehe, 0, 0), g3.tonne, geschaetzt));
  const kegelHoehe = zylinderUnten - fuss - tonneHoehe;
  const kegel = new CylinderGeometry(radius, tonneRadius, kegelHoehe, segmente(radius));
  kegel.translate(0, fuss + tonneHoehe + kegelHoehe / 2, 0);
  aus.push(teilMesh('kegel', kegel, g3.stahl, geschaetzt));
  aus.push(teilMesh('zylinder', zylinderY(radius, zylinderUnten, t.hoehe_m, 0, 0), g3.stahl, geschaetzt));
  // Rauchgas-Eintritt zur Kesselseite (−x), Austritt zur anderen Seite (+x), mittig am Zylinder.
  const stutzenRadius = STUTZEN_ANTEIL * radius * 2;
  const stutzenHoehe = zylinderUnten + zylinderHoehe / 2;
  aus.push(teilMesh('stutzen', zylinderX(stutzenRadius, -radius - tt.zyklonStutzenLaenge_m, -radius + stutzenRadius, stutzenHoehe, 0), g3.abgasrohr, geschaetzt));
  aus.push(teilMesh('stutzen', zylinderX(stutzenRadius, radius - stutzenRadius, radius + tt.zyklonStutzenLaenge_m, stutzenHoehe, 0), g3.abgasrohr, geschaetzt));
  return aus;
}

function baueAschebehaelter(t) {
  const geschaetzt = t.geschaetzt;
  if (t.form === 'zylinder') {
    return [teilMesh('korpus', zylinderY(Math.min(t.breite_m, t.laenge_m) / 2, 0, t.hoehe_m, 0, 0), g3.tonne, geschaetzt)];
  }
  const aus = [];
  const halbL = t.laenge_m / 2;
  const halbB = t.breite_m / 2;
  const rad = tt.tonnenRadDurchmesser_m;
  const radDicke = RAD_DICKE_ANTEIL * rad;
  aus.push(teilMesh('korpus', quader(-halbL, halbL, rad, t.hoehe_m, -halbB, halbB), g3.tonne, geschaetzt));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const z = sz * halbB;
      aus.push(teilMesh('rad', zylinderZ(rad / 2, Math.min(z, z - sz * radDicke), Math.max(z, z - sz * radDicke), sx * (halbL - rad / 2), rad / 2), g3.antrieb, geschaetzt));
    }
  }
  // Bügelgriff an der +x-Seite: zwei Stützen und ein Quergriff über dem Korpus.
  const [, dicke] = tt.griffBuegel_m;
  const buegelHalb = (BUEGEL_BREITE_ANTEIL * t.breite_m) / 2;
  const oben = t.hoehe_m + tt.tonnenBuegelHoehe_m;
  for (const sz of [-1, 1]) {
    aus.push(teilMesh('buegel', quader(halbL - dicke, halbL, t.hoehe_m, oben, sz * buegelHalb - dicke / 2, sz * buegelHalb + dicke / 2), g3.sockel, geschaetzt));
  }
  aus.push(teilMesh('buegel', quader(halbL - dicke, halbL, oben - dicke, oben, -buegelHalb, buegelHalb), g3.sockel, geschaetzt));
  return aus;
}

const BAUER = { kessel: baueKessel, multizyklon: baueMultizyklon, aschebehaelter: baueAschebehaelter };

/**
 * Baut das Modell eines Geräts an seiner Stelle im Haus (Mitte, Drehung, Spiegelung).
 * Spiegeln klappt das Modell um die Längsachse (lokal z → −z): Ascheseite, Schaltkasten und Griffe wechseln
 * die Seite, Einschub und Gebläse bleiben.
 * @param {Teil} teil  ein Eintrag aus `geraeteTeile(konfig)`
 * @returns {Group}  Name `geraet`, `userData { geraetIndex, modell, typ }`
 * @throws {Error} bei unbekanntem Gerätetyp oder einem Kessel, dessen Maße nicht zusammenpassen
 */
export function baueGeraetModell(teil) {
  const bauer = Object.hasOwn(BAUER, teil.typ) ? BAUER[teil.typ] : null;
  if (bauer === null) throw new Error(`Gerätemodell nicht möglich: Unbekannter Gerätetyp „${String(teil.typ)}“.`);
  const modell = new Group();
  modell.name = 'modell';
  modell.scale.z = teil.gespiegelt ? -1 : 1;
  for (const t of bauer(teil)) modell.add(t);
  const gruppe = new Group();
  gruppe.name = 'geraet';
  gruppe.userData = { geraetIndex: teil.index, modell: teil.modell, typ: teil.typ };
  gruppe.position.set(teil.mitte.x_m, 0, teil.mitte.z_m);
  gruppe.rotation.y = MathUtils.degToRad(teil.drehung);
  gruppe.add(modell);
  return gruppe;
}
