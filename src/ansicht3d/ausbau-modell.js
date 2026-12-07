// Innenwände und Öffnungen in 3D (A24, A25; DESIGN.md §22.2/§22.3, AE-48). Nur Anzeige: Lage und Maße kommen
// aus der Logik, Farben und Darstellungsmaße aus design/tokens.json. Öffnungen schneiden die Wand nicht aus,
// sondern liegen als Fläche je Wandseite knapp vor der Wand (AE-48).
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, MeshLambertMaterial,
  PlaneGeometry,
} from 'three';
import tokens from '../../design/tokens.json';
import { innenwaendeListe, oeffnungenListe, innenwandRechteck } from '../logik/ausbau-daten.js';
import { oeffnungLage } from '../logik/innenausbau.js';
import { lichteHoehe_m, innenflaeche } from '../logik/aufstellung.js';
import { plattenQuader } from '../logik/geometrie.js';
import {
  farbe, kontur, quaderGeometrie, baueMesh, koerperMitKontur,
} from './koerper.js';
import { textSprite } from './text-sprite.js';

const ia = tokens.innenausbau3d;
const s3d = tokens.szene3d;
const g3 = tokens.geraete3d;

/** Abstand der Öffnungsfläche vor der Wandfläche als Anteil der Wanddicke (bei 15 cm Wand 1 cm, Bauplan A3-T2). */
const OEFFNUNG_VOR_WAND_ANTEIL = 1 / 15;
/** Türgriff: Höhe als Anteil der Türhöhe, Länge und Abstand zur Kante als Anteil der Türbreite. */
const GRIFF_HOEHE_ANTEIL = 0.5;
const GRIFF_LAENGE_ANTEIL = 0.1;
const GRIFF_RAND_ANTEIL = 0.1;
/** Linien, die genau auf der Oberkante lägen, entfallen (sie fielen mit der Kontur zusammen). */
const RUNDUNG = 1e-9;

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {{ art: 'innenwand' | 'oeffnung' | 'rauchrohr', index: number } | null} Auswahl */

const istGewaehlt = (auswahl, art, index) => auswahl !== null && auswahl.art === art && auswahl.index === index;

/** Zusätzliche Kontur in Auswahlfarbe; heißt `auswahlKontur`, damit das Exportbild sie ausblendet. */
function mitAuswahlKontur(mesh) {
  const linie = kontur(mesh.geometry, g3.auswahl);
  linie.name = 'auswahlKontur';
  mesh.add(linie);
}

function linien(name, punkte, token) {
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(token) }));
  linie.name = name;
  return linie;
}

function innenwand(konfig, wand, index, gewaehlt) {
  const r = innenwandRechteck(wand);
  const geometrie = quaderGeometrie({ ...r, minY_m: 0, maxY_m: lichteHoehe_m(konfig) });
  const mesh = koerperMitKontur('innenwand', geometrie, ia.innenwand, s3d.wandKante, { innenwand: index });
  if (gewaehlt) mitAuswahlKontur(mesh);
  return mesh;
}

/**
 * Rechnet Wand-Koordinaten (u entlang der Wand ab Öffnungsmitte, n quer ab Mittellinie) in Welt-Koordinaten.
 * `innen` ist die Querrichtung zur Plattenmitte (+1 oder −1); liegt die Wand genau auf der Mitte, gilt −1.
 */
function wandSystem(lage) {
  const quer_m = lage.achse === 'x' ? lage.z_m : lage.x_m;
  const innen = quer_m < 0 ? 1 : -1;
  const welt = (u_m, y_m, n_m) => (lage.achse === 'x'
    ? [lage.x_m + u_m, y_m, lage.z_m + n_m]
    : [lage.x_m + n_m, y_m, lage.z_m + u_m]);
  return { innen, welt };
}

/** Senkrechte Fläche der Öffnung im Abstand n_m vor der Mittellinie, beidseitig sichtbar. */
function flaeche(lage, system, n_m, farbToken, kantenToken) {
  const geometrie = new PlaneGeometry(lage.breite_m, lage.hoehe_m);
  if (lage.achse === 'z') geometrie.rotateY(Math.PI / 2);
  geometrie.translate(...system.welt(0, lage.unterkante_m + lage.hoehe_m / 2, n_m));
  const material = new MeshLambertMaterial({ color: farbe(farbToken), side: DoubleSide });
  const mesh = baueMesh('oeffnungFlaeche', geometrie, material);
  mesh.add(kontur(geometrie, kantenToken));
  return mesh;
}

/** Waagerechte Linien über die Breite alle `abstand_m` ab der Unterkante, auf beiden Flächen. */
function waagerechteLinien(name, lage, system, seiten, abstand_m) {
  const punkte = [];
  const halb_m = lage.breite_m / 2;
  const oben_m = lage.unterkante_m + lage.hoehe_m;
  for (const n_m of seiten) {
    for (let k = 1; lage.unterkante_m + k * abstand_m < oben_m - RUNDUNG; k += 1) {
      const y_m = lage.unterkante_m + k * abstand_m;
      punkte.push(...system.welt(-halb_m, y_m, n_m), ...system.welt(halb_m, y_m, n_m));
    }
  }
  return linien(name, punkte, g3.korpusKante);
}

/** Wickelkasten innen oben; reicht die lichte Höhe nicht über die Öffnung, rückt er nach unten. */
function wickelkasten(konfig, lage, system, innenFlaeche_m) {
  const [kastenHoehe_m, kastenTiefe_m] = ia.rolltorKasten_m;
  const unten_m = Math.min(lage.unterkante_m + lage.hoehe_m, lichteHoehe_m(konfig) - kastenHoehe_m);
  const halb_m = lage.breite_m / 2;
  const a = system.welt(-halb_m, unten_m, innenFlaeche_m);
  const b = system.welt(halb_m, unten_m + kastenHoehe_m, innenFlaeche_m + system.innen * kastenTiefe_m);
  const geometrie = quaderGeometrie({
    minX_m: Math.min(a[0], b[0]), maxX_m: Math.max(a[0], b[0]),
    minY_m: a[1], maxY_m: b[1],
    minZ_m: Math.min(a[2], b[2]), maxZ_m: Math.max(a[2], b[2]),
  });
  return koerperMitKontur('rolltorKasten', geometrie, ia.tor, g3.korpusKante);
}

function tuerGriffe(lage, system, seiten) {
  const rechts_m = lage.breite_m / 2 - lage.breite_m * GRIFF_RAND_ANTEIL;
  const links_m = rechts_m - lage.breite_m * GRIFF_LAENGE_ANTEIL;
  const y_m = lage.unterkante_m + lage.hoehe_m * GRIFF_HOEHE_ANTEIL;
  const punkte = seiten.flatMap((n_m) => [...system.welt(links_m, y_m, n_m), ...system.welt(rechts_m, y_m, n_m)]);
  return linien('tuerGriff', punkte, g3.korpusKante);
}

function oeffnung(konfig, index, wandDicke_m, gewaehlt, beschriftung) {
  const lage = oeffnungLage(konfig, index);
  const system = wandSystem(lage);
  const abstand_m = wandDicke_m / 2 + wandDicke_m * OEFFNUNG_VOR_WAND_ANTEIL;
  const innenFlaeche_m = system.innen * abstand_m;
  const seiten = [innenFlaeche_m, -innenFlaeche_m];
  const gruppe = new Group();
  gruppe.name = 'oeffnung';
  gruppe.userData = { oeffnung: index, typ: lage.typ };

  const tor = lage.typ === 'rolltor' || lage.typ === 'sektionaltor';
  const tuer = lage.typ === 'tuer';
  const farbToken = tor ? ia.tor : tuer ? ia.tuerBlatt : ia.lueftungGitter;
  const kantenToken = tuer ? ia.tuerZarge : s3d.wandKante;
  const flaechen = seiten.map((n_m) => flaeche(lage, system, n_m, farbToken, kantenToken));
  gruppe.add(...flaechen);
  if (tor) {
    const fuge_m = lage.typ === 'rolltor' ? ia.rolltorLamelle_m : ia.sektionalPaneel_m;
    gruppe.add(waagerechteLinien('torLinien', lage, system, seiten, fuge_m));
  }
  if (lage.typ === 'rolltor') gruppe.add(wickelkasten(konfig, lage, system, innenFlaeche_m));
  if (tuer) gruppe.add(tuerGriffe(lage, system, seiten));
  if (!tor && !tuer) gruppe.add(waagerechteLinien('gitterLinien', lage, system, seiten, ia.lueftungLamelle_m));

  if (gewaehlt) {
    for (const f of flaechen) mitAuswahlKontur(f);
    if (beschriftung && !tor && !tuer) {
      const kuerzel = textSprite('oeffnungKuerzel', lage.typ === 'zuluft' ? 'ZL' : 'AL', s3d.masslinie,
        tokens.schrift.familieText.wert, false, 'beschriftung');
      kuerzel.position.set(...system.welt(0, lage.unterkante_m + lage.hoehe_m, innenFlaeche_m));
      gruppe.add(kuerzel);
    }
  }
  return gruppe;
}

/**
 * Innenwände und Öffnungen der Konfiguration.
 * @param {Konfiguration} konfig
 * @param {Auswahl} auswahl  `zustand().ausbau ?? null`; passende Art und Nummer bekommen die Auswahl-Kontur
 * @param {{ beschriftung?: boolean }} [optionen]  ohne Beschriftung (Tests ohne DOM) entfällt das Kürzel „ZL“/„AL“
 * @returns {Group}  Name `innenausbau`; Kinder `innenwand` (`userData.innenwand`) und `oeffnung` (`userData { oeffnung, typ }`)
 * @throws {Error} mit Beschriftung, wenn der Browser keine 2D-Zeichenfläche liefert
 */
export function baueInnenausbau(konfig, auswahl, { beschriftung = true } = {}) {
  const gruppe = new Group();
  gruppe.name = 'innenausbau';
  innenwaendeListe(konfig).forEach((wand, i) => {
    gruppe.add(innenwand(konfig, wand, i, istGewaehlt(auswahl, 'innenwand', i)));
  });
  // ansicht3d liest masse.js nicht (AE-14): die Wanddicke ist der Abstand Plattenrand – Innenfläche.
  const wandDicke_m = innenflaeche(konfig).minX_m - plattenQuader(konfig).minX_m;
  oeffnungenListe(konfig).forEach((_, i) => {
    gruppe.add(oeffnung(konfig, i, wandDicke_m, istGewaehlt(auswahl, 'oeffnung', i), beschriftung));
  });
  return gruppe;
}
