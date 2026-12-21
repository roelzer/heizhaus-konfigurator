// Szeneninhalt aus der Konfiguration (DESIGN.md §6, ARCHITEKTUR §6). Alle Maße kommen aus der
// Logik (Geometrie in Metern) oder aus design/tokens.json; hier wird nur in three.js-Objekte übersetzt.
// Wand- und Geister-Körper hängen über die Gehrung von den Nachbarwänden ab – darum wird der Inhalt
// nach jeder Änderung vollständig neu gebaut statt einzeln nachgeführt.
import {
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  Sprite,
} from 'three';
import tokens from '../../design/tokens.json';
import { kantenAbschnitte, istWand } from '../logik/konfiguration.js';
import {
  plattenQuader,
  dachQuader,
  abschnittLinie,
  wandKoerper,
  rasterAbstand_m,
} from '../logik/geometrie.js';
import { wandLagen, geraeteTeile, pruefhinweise } from '../logik/aufstellung.js';
import { dachAufbau } from '../logik/dach.js';
import { masskettenLage, seitenLabelLage, hoehenkettenLage } from './beschriftung.js';
import { textSprite, richteAus } from './text-sprite.js';
import {
  farbe, kontur, quaderGeometrie, baueMesh, koerperMitKontur,
} from './koerper.js';
import { baueDachaufbau } from './dach-modell.js';
import { bauePv } from './pv-modell.js';
import { pvBelegung } from '../logik/pv.js';
import { baueGeraetModell } from './geraete-modelle.js';
import { baueWartungsflaechen } from './wartung-modell.js';
import { baueInnenausbau } from './ausbau-modell.js';
import { baueRauchrohre } from './rauchrohr-modell.js';

const s3d = tokens.szene3d;

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

/** Unsichtbar, aber vom Raycaster treffbar (DESIGN.md §6.2). */
function unsichtbaresMaterial() {
  return new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
}

/**
 * Wandkörper als Extrusion des Grundrisses. Der Grundriss liegt in der x-z-Ebene; die Shape liegt
 * in x-y, darum (x | z) → (x | −z) und danach Drehung um −90° um x, damit die Höhe nach +y zeigt.
 * Ohne Lagenangabe reicht der Körper über alle Wandlagen des Hauses (Geist, Vorschau, Fokus);
 * mit `lage` ist es genau diese Lage.
 */
function wandGeometrie(konfig, kantenId, lage = null) {
  const unten = lage ?? 0;
  const oben = lage ?? wandLagen(konfig) - 1;
  const { grundriss, minY_m } = wandKoerper(konfig, kantenId, unten);
  const { maxY_m } = wandKoerper(konfig, kantenId, oben);
  const form = new Shape(grundriss.map((p) => ({ x: p.x_m, y: -p.z_m })));
  const geometrie = new ExtrudeGeometry(form, { depth: maxY_m - minY_m, bevelEnabled: false });
  geometrie.rotateX(-Math.PI / 2);
  geometrie.translate(0, minY_m, 0);
  return geometrie;
}

/** Hängt eine Liste von Objekten an; three.js meldet einen Fehler, wenn `add` ohne Argument aufgerufen wird. */
function fuege(gruppe, objekte) {
  for (const objekt of [...objekte]) gruppe.add(objekt);
}

/** Fugenlinie zwischen zwei Wandlagen entlang der Außenkante einer Wand. */
function lagenfuge(konfig, kantenId, lage) {
  const { start, ende } = abschnittLinie(konfig, kantenId);
  const y_m = wandKoerper(konfig, kantenId, lage).minY_m;
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute([start.x_m, y_m, start.z_m, ende.x_m, y_m, ende.z_m], 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(s3d.wandlagenFuge) }));
  linie.name = 'lagenfuge';
  linie.userData.kantenId = kantenId;
  return linie;
}

/**
 * Rot markierte Geräte: Prüfhinweis zu Höhe (P2) oder Wartungsfläche (P1, P6) – Kontur in warnKontur.
 * Die Konturen der Teile sind die LineSegments namens `kontur`.
 */
function warneGeraete(konfig, geraete) {
  const warn = new Set(pruefhinweise(konfig).filter((h) => ['P1', 'P2', 'P6'].includes(h.nr)).map((h) => h.index));
  for (const geraet of geraete) {
    if (!warn.has(geraet.userData.geraetIndex)) continue;
    geraet.traverse((teil) => {
      if (teil.isLineSegments) teil.material.color.set(farbe(tokens.geraete3d.warnKontur));
    });
  }
}

/** Höhenmaßkette: senkrechte Linie mit Querstrichen an Boden und Oberkante, Text mittig darauf. */
function hoehenkette(konfig) {
  const lage = hoehenkettenLage(konfig, s3d.masskettenAbstand_m);
  if (lage === null) return null;
  const { x_m, z_m } = lage.punkt;
  const boden_m = plattenQuader(konfig).maxY_m;
  const strich_m = s3d.masskettenAbstand_m / 2;
  const punkte = [
    x_m, boden_m, z_m, x_m, lage.hoehe_m, z_m,
    x_m, boden_m, z_m, x_m + strich_m, boden_m, z_m - strich_m,
    x_m, lage.hoehe_m, z_m, x_m + strich_m, lage.hoehe_m, z_m - strich_m,
  ];
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(s3d.masslinie) }));
  linie.name = 'masslinie';
  const text = textSprite('masstext', lage.text, s3d.masslinie, tokens.schrift.familieZahl.wert, true, 'beschriftung');
  text.position.set(x_m, lage.hoehe_m / 2, z_m);
  richteAus(text, 'mitte', 0);
  const gruppe = new Group();
  gruppe.name = 'hoehenkette';
  gruppe.add(linie, text);
  return gruppe;
}

/**
 * Flaches Rechteck auf Höhe y entlang eines Abschnitts, an jedem Ende um die Markierungslücke
 * verkürzt. `versatzInnen_m` verschiebt die Mitte quer zur Kante ins Platteninnere.
 */
function streifenGeometrie(konfig, kantenId, breite_m, versatzInnen_m, hoehe_m) {
  const { start, ende, nachInnen } = abschnittLinie(konfig, kantenId);
  const laenge_m = Math.hypot(ende.x_m - start.x_m, ende.z_m - start.z_m) - 2 * s3d.markierungLuecke_m;
  const entlangX = start.z_m === ende.z_m;
  const geometrie = new PlaneGeometry(laenge_m, breite_m);
  geometrie.rotateX(-Math.PI / 2);
  if (!entlangX) geometrie.rotateY(Math.PI / 2);
  geometrie.translate(
    (start.x_m + ende.x_m) / 2 + nachInnen.x * versatzInnen_m,
    hoehe_m,
    (start.z_m + ende.z_m) / 2 + nachInnen.z * versatzInnen_m,
  );
  return geometrie;
}

function bodenraster(konfig) {
  const platte = plattenQuader(konfig);
  const abstand_m = rasterAbstand_m();
  // Das Raster reicht über die Platte hinaus (Orientierung beim Drehen).
  const ueberstand = s3d.kamera.bodenRasterUeberstand_felder;
  const rand_m = ueberstand * abstand_m;
  const minX_m = platte.minX_m - rand_m;
  const maxX_m = platte.maxX_m + rand_m;
  const minZ_m = platte.minZ_m - rand_m;
  const maxZ_m = platte.maxZ_m + rand_m;
  const y_m = platte.minY_m;
  const punkte = [];
  const linienX = konfig.rasterX + 2 * ueberstand;
  const linienZ = konfig.rasterZ + 2 * ueberstand;
  for (let i = 0; i <= linienX; i += 1) {
    const x_m = minX_m + i * abstand_m;
    punkte.push(x_m, y_m, minZ_m, x_m, y_m, maxZ_m);
  }
  for (let i = 0; i <= linienZ; i += 1) {
    const z_m = minZ_m + i * abstand_m;
    punkte.push(minX_m, y_m, z_m, maxX_m, y_m, z_m);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linien = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(s3d.bodenRaster) }));
  linien.name = 'bodenraster';
  return linien;
}

/** Maßkette: Linie im Abstand vor der Kante, Hilfslinien zurück zur Plattenkante, Text an der Mitte. */
function masskette({ start, ende, text, ausrichtung }, abstand_m, y_m) {
  const laenge_m = Math.hypot(ende.x_m - start.x_m, ende.z_m - start.z_m);
  const mitte = { x_m: (start.x_m + ende.x_m) / 2, z_m: (start.z_m + ende.z_m) / 2 };
  // Senkrechte zur Linie, Richtung Plattenmitte (Ursprung): dort liegt die Kante, die bemaßt wird.
  let quer = { x: -(ende.z_m - start.z_m) / laenge_m, z: (ende.x_m - start.x_m) / laenge_m };
  if (quer.x * mitte.x_m + quer.z * mitte.z_m > 0) quer = { x: -quer.x, z: -quer.z };
  const zurKante = (p) => [p.x_m + quer.x * abstand_m, y_m, p.z_m + quer.z * abstand_m];
  const punkte = [
    start.x_m, y_m, start.z_m, ende.x_m, y_m, ende.z_m,
    ...zurKante(start), start.x_m, y_m, start.z_m,
    ...zurKante(ende), ende.x_m, y_m, ende.z_m,
  ];
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(s3d.masslinie) }));
  linie.name = 'masslinie';

  const beschriftung = textSprite('masstext', text, s3d.masslinie, tokens.schrift.familieZahl.wert, true);
  beschriftung.position.set(mitte.x_m, y_m, mitte.z_m);
  // Der Text steht auf der Linie oder hängt darunter, statt quer darauf zu liegen.
  richteAus(beschriftung, ausrichtung, 0);

  const gruppe = new Group();
  gruppe.name = 'masskette';
  gruppe.add(linie, beschriftung);
  return gruppe;
}

function beschriftungen(konfig) {
  const abstand_m = s3d.masskettenAbstand_m;
  const boden_m = plattenQuader(konfig).minY_m;
  const aus = masskettenLage(konfig, abstand_m).map((lage) => masskette(lage, abstand_m, boden_m));
  // Außerhalb der Maßkette, damit „V“ und „L“ die Maßzahl nicht verdecken (T9).
  for (const { buchstabe, punkt, ausrichtung } of seitenLabelLage(konfig, s3d.seitenLabelAbstand_m)) {
    const label = textSprite('seitenLabel', buchstabe, s3d.seitenLabel, tokens.schrift.familieText.wert);
    label.position.set(punkt.x_m, boden_m, punkt.z_m);
    // Zusätzlich abstand.xxs Luft zum Punkt, damit Buchstabe und Maßzahl sich nicht berühren.
    richteAus(label, ausrichtung, tokens.abstand.xxs);
    aus.push(label);
  }
  return aus;
}

/**
 * Baut alle Bauteile, Markierungen und Trefferkörper zur Konfiguration.
 * @param {Konfiguration} konfig
 * @param {{ beschriftung?: boolean, wartungZeigen?: boolean }} [optionen]  Maßketten, Höhenkette, Seitenbuchstaben
 *   und Gefälletexte brauchen eine 2D-Zeichenfläche (Browser), darum lässt man sie in Tests ohne DOM weg.
 *   `wartungZeigen` (Standard: an) blendet die Wartungsflächen der Kessel ein oder aus;
 *   `ausgewaehlt` ist das Gerät, dessen Wartungsflächen kräftiger erscheinen;
 *   `ausbau` (`zustand().ausbau`) hebt eine Innenwand, Öffnung oder ein Rauchrohr hervor.
 * @returns {Group}
 * @throws {Error} mit Beschriftung, wenn der Browser keine 2D-Zeichenfläche liefert
 */
export function baueSzenenInhalt(konfig, {
  beschriftung = true, wartungZeigen = true, ausgewaehlt = null, ausbau = null,
} = {}) {
  const gruppe = new Group();
  gruppe.name = 'szenenInhalt';
  gruppe.add(bodenraster(konfig));
  gruppe.add(koerperMitKontur('platte', quaderGeometrie(plattenQuader(konfig)), s3d.platte, s3d.platteKante,
    { trefferArt: 'platte' }));

  const lagen = wandLagen(konfig);
  for (const { id } of kantenAbschnitte(konfig)) {
    if (istWand(konfig, id)) {
      for (let lage = 0; lage < lagen; lage += 1) {
        gruppe.add(koerperMitKontur('wand', wandGeometrie(konfig, id, lage), s3d.wand, s3d.wandKante,
          { kantenId: id, trefferArt: 'wand', lage }));
      }
      if (lagen > 1) gruppe.add(lagenfuge(konfig, id, 1));
      continue;
    }
    const markierung = new MeshBasicMaterial({
      color: farbe(s3d.markierungFrei),
      transparent: s3d.markierungFrei.deckkraft < 1,
      opacity: s3d.markierungFrei.deckkraft,
    });
    gruppe.add(baueMesh('markierung',
      streifenGeometrie(konfig, id, s3d.markierungBreite_m, s3d.markierungBreite_m / 2, s3d.markierungHoehe_m),
      markierung, { kantenId: id }));
    gruppe.add(baueMesh('trefferband',
      streifenGeometrie(konfig, id, tokens.masse.trefferBandKante_m, 0, s3d.trefferbandHoehe_m),
      unsichtbaresMaterial(), { kantenId: id, trefferArt: 'band' }));
    gruppe.add(baueMesh('geist', wandGeometrie(konfig, id), unsichtbaresMaterial(),
      { kantenId: id, trefferArt: 'geist' }));
  }

  const dach = dachQuader(konfig);
  if (dach !== null) {
    gruppe.add(koerperMitKontur('dach', quaderGeometrie(dach), s3d.dach, s3d.dachKante, { trefferArt: 'dach' }));
    // Die Teile des Aufbaus liegen flach in der Szene (nicht in einer Untergruppe), damit sie einzeln
    // gefunden und beim Dachaufsetzen mitbewegt werden.
    const aufbau = dachAufbau(konfig);
    fuege(gruppe, baueDachaufbau(aufbau, { beschriftung }).children);
    const pv = pvBelegung(konfig);
    if (pv !== null) fuege(gruppe, bauePv(aufbau, pv).children);
  }

  const geraete = geraeteTeile(konfig).map(baueGeraetModell);
  warneGeraete(konfig, geraete);
  fuege(gruppe, geraete);
  if (wartungZeigen) fuege(gruppe, baueWartungsflaechen(konfig, ausgewaehlt));
  // Leere Gruppen bleiben weg, damit Häuser ohne Innenausbau und Kessel denselben Szeneninhalt haben wie bisher.
  for (const teil of [baueInnenausbau(konfig, ausbau, { beschriftung }), baueRauchrohre(konfig, ausbau, { beschriftung })]) {
    if (teil.children.length > 0) gruppe.add(teil);
  }

  if (beschriftung) {
    fuege(gruppe, beschriftungen(konfig));
    const kette = hoehenkette(konfig);
    if (kette !== null) gruppe.add(kette);
  }
  return gruppe;
}

/**
 * Setzt die Größe aller Text-Sprites so, dass sie auf einer Fläche der Höhe `hoehe_px` ihre feste
 * Pixelhöhe haben. Ohne Größenabschwächung gilt: Bildhöhe = scale.y · H / (2 · tan(Sichtwinkel/2)).
 * @param {import('three').Object3D} objekt
 * @param {number} hoehe_px  Höhe der Zeichenfläche in CSS-Pixeln
 * @param {number} sichtfeld_grad  senkrechter Sichtwinkel der Kamera
 * @param {number} [schrift_px]  Schriftgröße in Pixeln; ohne Angabe die Bildschirmgröße (mass3d),
 *   im Exportbild mass3dExport – die Zeilenhöhe wächst im gleichen Verhältnis
 * @throws {RangeError} bei Höhe ≤ 0
 */
export function skaliereBeschriftung(objekt, hoehe_px, sichtfeld_grad, schrift_px = tokens.schrift.groesse.mass3d.px) {
  if (!(hoehe_px > 0)) throw new RangeError(`Beschriftung braucht eine Flächenhöhe über 0 px (war ${hoehe_px}).`);
  const jePixel = (2 * Math.tan((sichtfeld_grad * Math.PI) / 360)) / hoehe_px;
  const faktor = schrift_px / tokens.schrift.groesse.mass3d.px;
  objekt.traverse((teil) => {
    if (!(teil instanceof Sprite) || teil.userData.hoehe_px === undefined) return;
    const hoehe = teil.userData.hoehe_px * faktor * jePixel;
    teil.scale.set(hoehe * teil.userData.seitenverhaeltnis, hoehe, 1);
  });
}

/**
 * Vorschau beim Zeigen auf einen Abschnitt: freie Kante → Geister-Wand (setzen),
 * gesetzte Wand → rote Überlagerung (entfernen). Nicht treffbar.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {Group}
 * @throws {Error} bei unbekannter Kante
 */
export function baueVorschau(konfig, kantenId) {
  const token = istWand(konfig, kantenId) ? s3d.vorschauEntfernen : s3d.vorschauSetzen;
  const geometrie = wandGeometrie(konfig, kantenId);
  const flaeche = new Mesh(geometrie, new MeshBasicMaterial({
    color: farbe(token),
    transparent: true,
    opacity: token.deckkraft,
    depthWrite: false,
    // Liegt deckungsgleich auf der Wand; ohne Versatz flimmern beide Flächen gegeneinander.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  }));
  const gruppe = new Group();
  gruppe.name = 'vorschau';
  gruppe.add(flaeche, kontur(geometrie, token, token.konturDeckkraft));
  return gruppe;
}

/**
 * Blaue Kontur um den Abschnitt, der im Grundriss-Schema den Tastaturfokus hat.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {LineSegments}
 * @throws {Error} bei unbekannter Kante
 */
export function baueFokus(konfig, kantenId) {
  const geometrie = wandGeometrie(konfig, kantenId);
  const linien = kontur(geometrie, s3d.fokus3d);
  geometrie.dispose();
  linien.name = 'fokus';
  return linien;
}

/**
 * Fokus in 3D als blauer Streifen in Markierungsbreite (T8, unbeleuchtet): an einer freien Kante auf
 * der Platte nach innen (deckt die orange Markierung), an einer Wand außen am Wandfuß, damit er
 * von außen sichtbar ist. Ergänzt die Kontur aus baueFokus().
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {Mesh}
 * @throws {Error} bei unbekannter Kante
 */
export function baueFokusStreifen(konfig, kantenId) {
  const breite_m = s3d.fokus3dBreite_m;
  const versatzInnen_m = istWand(konfig, kantenId) ? -breite_m / 2 : breite_m / 2;
  const material = new MeshBasicMaterial({
    color: farbe(s3d.fokus3d),
    // Liegt auf Höhe der Markierung; ohne Versatz flimmern beide Flächen gegeneinander.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const streifen = new Mesh(
    streifenGeometrie(konfig, kantenId, breite_m, versatzInnen_m, s3d.markierungHoehe_m),
    material,
  );
  streifen.name = 'fokusStreifen';
  return streifen;
}

/**
 * Gibt Geometrien, Materialien und Texturen eines Objekts samt Kindern frei (GPU-Speicher).
 * @param {import('three').Object3D} objekt
 */
export function entsorgeSzenenInhalt(objekt) {
  objekt.traverse((teil) => {
    // Alle Sprites teilen sich in three.js eine Geometrie; sie gehört nicht diesem Objekt.
    if (teil.geometry && !teil.isSprite) teil.geometry.dispose();
    if (teil.material) {
      for (const material of [teil.material].flat()) {
        if (material.map) material.map.dispose();
        material.dispose();
      }
    }
  });
}
