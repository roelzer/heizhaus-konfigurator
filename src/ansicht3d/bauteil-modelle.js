// Modelle der Bauteile aus Auftrag 3 (A28, DESIGN.md §22.5): Puffer, Verteiler, Druckhaltung, Schubboden,
// Förderschnecke, Zellenradschleuse, Befülltrog, Hydraulikaggregat. Einfache Silhouetten ohne Schrift, alles
// innerhalb der Grundfläche (lokal x = Länge, z = Breite) und von y = 0 bis zur Katalog-Höhe.
// Maße kommen aus dem Teil (Logik, Meter) oder aus `design/tokens.json`; die Konstanten unten sind
// Darstellungsverhältnisse ohne Einheit (Anteile an Breite, Länge, Höhe oder Durchmesser).
import {
  BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, MeshLambertMaterial, PlaneGeometry,
} from 'three';
import tokens from '../../design/tokens.json';
import {
  farbe, teilMesh, quader, zylinderX, zylinderY, geraetGruppe,
} from './koerper.js';

const g3 = tokens.geraete3d;

/** Puffer: Stutzen-Stummel ragen um diesen Anteil des Radius aus dem Mantel; Deckel-Höhe als Anteil der Höhe. */
const PUFFER_STUTZEN_ANTEIL = 0.1;
const PUFFER_DECKEL_ANTEIL = 0.03;
const PUFFER_STUTZEN_RADIUS_ANTEIL = 0.05;
const PUFFER_STUTZEN_HOEHEN = [0.2, 0.4, 0.6, 0.8];
/** Verteiler: Balken-Achse über dem Boden, Radius, Konsolen- und Stutzenlage. */
const VERTEILER_ACHSE_ANTEIL = 0.55;
const VERTEILER_RADIUS_ANTEIL = 0.8;
const VERTEILER_KONSOLEN = [-0.35, 0.35];
const VERTEILER_KONSOLE_BREITE_ANTEIL = 0.05;
const VERTEILER_STUTZEN = [-0.3, -0.1, 0.1, 0.3];
const VERTEILER_STUTZEN_RADIUS_ANTEIL = 0.35;
/** Druckhaltung: Behälter auf dem vorderen Teil der Länge, Füße und Pumpe. */
const DRUCK_BEHAELTER_LAENGE_ANTEIL = 0.6;
const DRUCK_FUSS_HOEHE_ANTEIL = 0.08;
const DRUCK_FUSS_ANTEIL = 0.2;
const DRUCK_FUSS_LAGE_ANTEIL = 0.6;
const DRUCK_PUMPE_BREITE_ANTEIL = 0.6;
const DRUCK_PUMPE_HOEHE_ANTEIL = 0.35;
/** Schubboden: Zahl der Schubstangen (Längslinien). */
const SCHUBSTANGEN = 4;
/** Förderschnecke: Motor-Radius als Anteil des Kanal-Radius, Motor-Länge in Kanal-Radien. */
const SCHNECKE_MOTOR_RADIUS_ANTEIL = 0.7;
const SCHNECKE_MOTOR_LAENGE_RADIEN = 3;
/** Zellenradschleuse: Würfel höchstens so hoch wie dieser Anteil der Höhe; Motor-Radius als Anteil der Würfelkante. */
const SCHLEUSE_WUERFEL_ANTEIL = 0.65;
const SCHLEUSE_MOTOR_ANTEIL = 0.3;
/** Befülltrog: Wanddicke als Anteil der kürzeren Seite. */
const TROG_WAND_ANTEIL = 0.03;
/** Hydraulikaggregat: Tank-Höhe als Anteil der Höhe, Motor-Länge als Anteil der Länge. */
const AGGREGAT_TANK_ANTEIL = 0.6;
const AGGREGAT_MOTOR_LAENGE_ANTEIL = 0.6;

/** Fläche, die deckungsgleich auf einem Körper liegt (ohne Versatz flimmerten beide gegeneinander). */
function aufliegend(farbToken) {
  return new MeshLambertMaterial({
    color: farbe(farbToken), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
}

function bauePuffer(t) {
  const aussen = Math.min(t.laenge_m, t.breite_m) / 2;
  const mantel = aussen * (1 - PUFFER_STUTZEN_ANTEIL);
  const deckel = PUFFER_DECKEL_ANTEIL * t.hoehe_m;
  const g = t.geschaetzt;
  const aus = [
    teilMesh('korpus', zylinderY(mantel, 0, t.hoehe_m - deckel, 0, 0), g3.hydraulik, g),
    teilMesh('deckel', zylinderY((mantel + aussen) / 2, t.hoehe_m - deckel, t.hoehe_m, 0, 0), g3.hydraulik, g),
  ];
  const stutzenRadius = PUFFER_STUTZEN_RADIUS_ANTEIL * 2 * aussen;
  for (const anteil of PUFFER_STUTZEN_HOEHEN) {
    // Der Stummel beginnt im Mantel, damit an den Facetten des Zylinders keine Lücke bleibt.
    aus.push(teilMesh('stutzen', zylinderX(stutzenRadius, mantel * (1 - PUFFER_STUTZEN_ANTEIL), aussen, anteil * t.hoehe_m, 0), g3.hydraulik, g));
  }
  return aus;
}

function baueVerteiler(t) {
  const g = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const achse = VERTEILER_ACHSE_ANTEIL * t.hoehe_m;
  const radius = VERTEILER_RADIUS_ANTEIL * Math.min(t.breite_m / 2, t.hoehe_m - achse);
  const aus = [teilMesh('korpus', zylinderX(radius, -halbL, halbL, achse, 0), g3.hydraulik, g)];
  const konsoleHalb = (VERTEILER_KONSOLE_BREITE_ANTEIL * t.laenge_m) / 2;
  for (const anteil of VERTEILER_KONSOLEN) {
    const x = anteil * t.laenge_m;
    aus.push(teilMesh('konsole', quader(x - konsoleHalb, x + konsoleHalb, 0, achse, -radius, radius), g3.stahl, g));
  }
  for (const anteil of VERTEILER_STUTZEN) {
    aus.push(teilMesh('stutzen', zylinderY(VERTEILER_STUTZEN_RADIUS_ANTEIL * radius, achse, t.hoehe_m, anteil * t.laenge_m, 0), g3.hydraulik, g));
  }
  return aus;
}

function baueDruckhaltung(t) {
  const g = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const radius = Math.min(DRUCK_BEHAELTER_LAENGE_ANTEIL * t.laenge_m, t.breite_m) / 2;
  const mitteX = -halbL + radius;
  const fuss = DRUCK_FUSS_HOEHE_ANTEIL * t.hoehe_m;
  const aus = [teilMesh('korpus', zylinderY(radius, fuss, t.hoehe_m, mitteX, 0), g3.hydraulik, g)];
  const fussHalb = DRUCK_FUSS_ANTEIL * radius / 2;
  const lage = DRUCK_FUSS_LAGE_ANTEIL * radius;
  for (const [dx, dz] of [[-lage, -lage], [-lage, lage], [lage, -lage], [lage, lage]]) {
    aus.push(teilMesh('fuss', quader(mitteX + dx - fussHalb, mitteX + dx + fussHalb, 0, fuss, dz - fussHalb, dz + fussHalb), g3.stahl, g));
  }
  const pumpeHalbB = (DRUCK_PUMPE_BREITE_ANTEIL * t.breite_m) / 2;
  aus.push(teilMesh('pumpe', quader(-halbL + 2 * radius, halbL, 0, DRUCK_PUMPE_HOEHE_ANTEIL * t.hoehe_m, -pumpeHalbB, pumpeHalbB), g3.antrieb, g));
  return aus;
}

function baueSchubboden(t) {
  const halbL = t.laenge_m / 2;
  const halbB = t.breite_m / 2;
  const hoehe = g3.schubbodenHoehe_m;
  const punkte = [];
  for (let i = 1; i <= SCHUBSTANGEN; i += 1) {
    const z = -halbB + (i * t.breite_m) / (SCHUBSTANGEN + 1);
    punkte.push(-halbL, hoehe, z, halbL, hoehe, z);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const stangen = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(g3.korpusKante) }));
  stangen.name = 'schubstangen';
  stangen.userData.teil = 'schubstangen';
  return [teilMesh('korpus', quader(-halbL, halbL, 0, hoehe, -halbB, halbB), g3.hackgut, t.geschaetzt), stangen];
}

function baueSchnecke(t) {
  const g = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const radius = Math.min(t.breite_m, t.hoehe_m) / 2;
  const motorAnfang = halbL - SCHNECKE_MOTOR_LAENGE_RADIEN * radius;
  return [
    teilMesh('korpus', zylinderX(radius, -halbL, motorAnfang, radius, 0), g3.stahl, g),
    teilMesh('motor', zylinderX(SCHNECKE_MOTOR_RADIUS_ANTEIL * radius, motorAnfang, halbL, radius, 0), g3.antrieb, g),
  ];
}

function baueZellenradschleuse(t) {
  const g = t.geschaetzt;
  const kante = Math.min(t.laenge_m, t.breite_m, SCHLEUSE_WUERFEL_ANTEIL * t.hoehe_m);
  const halb = kante / 2;
  return [
    teilMesh('korpus', quader(-halb, halb, 0, kante, -halb, halb), g3.stahl, g),
    teilMesh('motor', zylinderY(SCHLEUSE_MOTOR_ANTEIL * kante, kante, t.hoehe_m, 0, 0), g3.antrieb, g),
  ];
}

function baueBefuelltrog(t) {
  const g = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const halbB = t.breite_m / 2;
  const wand = TROG_WAND_ANTEIL * Math.min(t.laenge_m, t.breite_m);
  const h = t.hoehe_m;
  const innen = new PlaneGeometry(t.laenge_m - 2 * wand, t.breite_m - 2 * wand);
  innen.rotateX(-Math.PI / 2);
  innen.translate(0, wand, 0);
  return [
    teilMesh('korpus', quader(-halbL, halbL, 0, wand, -halbB, halbB), g3.stahl, g),
    teilMesh('korpus', quader(-halbL, -halbL + wand, wand, h, -halbB, halbB), g3.stahl, g),
    teilMesh('korpus', quader(halbL - wand, halbL, wand, h, -halbB, halbB), g3.stahl, g),
    teilMesh('korpus', quader(-halbL + wand, halbL - wand, wand, h, -halbB, -halbB + wand), g3.stahl, g),
    teilMesh('korpus', quader(-halbL + wand, halbL - wand, wand, h, halbB - wand, halbB), g3.stahl, g),
    // Die Innenseite ist dunkler, damit man den offenen Trog von oben erkennt.
    teilMesh('innen', innen, g3.antrieb, g, aufliegend(g3.antrieb)),
  ];
}

function baueHydraulikaggregat(t) {
  const g = t.geschaetzt;
  const halbL = t.laenge_m / 2;
  const halbB = t.breite_m / 2;
  const tank = AGGREGAT_TANK_ANTEIL * t.hoehe_m;
  const radius = Math.min((t.hoehe_m - tank) / 2, halbB);
  const motorHalb = (AGGREGAT_MOTOR_LAENGE_ANTEIL * t.laenge_m) / 2;
  return [
    teilMesh('korpus', quader(-halbL, halbL, 0, tank, -halbB, halbB), g3.stahl, g),
    teilMesh('motor', zylinderX(radius, -motorHalb, motorHalb, t.hoehe_m - radius, 0), g3.antrieb, g),
  ];
}

const BAUER = {
  puffer: bauePuffer,
  verteiler: baueVerteiler,
  druckhaltung: baueDruckhaltung,
  schubboden: baueSchubboden,
  schnecke: baueSchnecke,
  zellenradschleuse: baueZellenradschleuse,
  befuelltrog: baueBefuelltrog,
  hydraulikaggregat: baueHydraulikaggregat,
};

/**
 * Ist das ein Typ aus Auftrag 3, den dieses Modul zeichnet?
 * @param {string} typ
 * @returns {boolean}
 */
export function istBauteilTyp(typ) {
  return Object.hasOwn(BAUER, typ);
}

/**
 * Baut das Modell eines neuen Bauteils an seiner Stelle im Haus (Mitte, Drehung, Spiegelung).
 * @param {ReturnType<import('../logik/aufstellung.js').geraeteTeile>[number]} teil  ein Eintrag aus `geraeteTeile(konfig)`
 * @returns {import('three').Group}  Name `geraet`, `userData { geraetIndex, modell, typ }`
 * @throws {Error} wenn der Typ kein Bauteil aus Auftrag 3 ist
 */
export function baueBauteilModell(teil) {
  if (!istBauteilTyp(teil.typ)) {
    throw new Error(`Bauteil-Modell nicht möglich: Der Gerätetyp „${String(teil.typ)}“ ist kein Bauteil aus Auftrag 3.`);
  }
  return geraetGruppe(teil, BAUER[teil.typ](teil));
}
