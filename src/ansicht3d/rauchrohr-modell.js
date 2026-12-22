// Rauchrohr und Kamin je Kessel in 3D (A26, A27; DESIGN.md §22.4). Führung, Durchmesser und Höhen kommen aus
// der Logik (`rauchrohre`), Farben und Ringabstand aus design/tokens.json. Die Konstanten unten sind
// Darstellungsverhältnisse ohne Einheit (Anteile am Kaminradius).
import {
  BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, SphereGeometry,
} from 'three';
import tokens from '../../design/tokens.json';
import { rauchrohre, firstHoehe_m, kaminMuendung_m } from '../logik/rauchrohr.js';
import { dachAufbau, dachflaecheHoehe_m } from '../logik/dach.js';
import { formatiereZahl, SCHMAL } from '../logik/format.js';
import {
  farbe, kontur, koerperMitKontur, segmente, quader, zylinderX, zylinderY, zylinderZ,
} from './koerper.js';
import { textSprite, richteAus } from './text-sprite.js';

const rr = tokens.rauchrohr3d;
const g3 = tokens.geraete3d;

/** Kamin doppelwandig: Außenradius als Vielfaches des Rohrradius. */
const KAMIN_AUSSEN_ANTEIL = 1.25;
/** Dachkragen: Radius und Höhe als Anteil des Kaminradius. */
const KRAGEN_RADIUS_ANTEIL = 1.5;
const KRAGEN_HOEHE_ANTEIL = 0.5;
/** Reinigungsöffnung vorn am Kaminfuß: Abstand zum Fuß, Höhe, Breite und Tiefe als Anteil des Kaminradius. */
const REINIGUNG_ABSTAND_ANTEIL = 0.5;
const REINIGUNG_HOEHE_ANTEIL = 1.2;
const REINIGUNG_BREITE_ANTEIL = 0.8;
const REINIGUNG_TIEFE_ANTEIL = 0.1;
/** Mündungsmaß: Abstand der Maßlinie zur Kaminachse und Länge der Endstriche als Anteil des Kaminradius. */
const MASS_ABSTAND_ANTEIL = 3;
const MASS_STRICH_ANTEIL = 1;
/** Bogenkugeln brauchen weniger Breitenkreise als Längenkreise (Dreiecke ≤ 2000 je Kessel, Bauplan). */
const BOGEN_BREITEN_TEILER = 4;
/** Eine Ringfuge, die genau auf der Mündung läge, entfällt (sie fiele mit der Kontur zusammen). */
const RUNDUNG = 1e-9;

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

function linien(name, punkte, token) {
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linie = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(token) }));
  linie.name = name;
  return linie;
}

/** Durchmesser in mm → Radius in m. */
const rohrRadius_m = (fuehrung) => fuehrung.durchmesser_mm / 2000;
const kaminRadius_m = (fuehrung) => rohrRadius_m(fuehrung) * KAMIN_AUSSEN_ANTEIL;

/** Zusätzliche Kontur in Auswahlfarbe; heißt `auswahlKontur`, damit das Exportbild sie ausblendet. */
function mitAuswahlKontur(mesh) {
  const linie = kontur(mesh.geometry, g3.auswahl);
  linie.name = 'auswahlKontur';
  mesh.add(linie);
}

/** Zylinder zwischen zwei achsparallelen Punkten. */
function strecke(radius_m, p, q) {
  if (p.x_m !== q.x_m) return zylinderX(radius_m, Math.min(p.x_m, q.x_m), Math.max(p.x_m, q.x_m), p.y_m, p.z_m);
  if (p.y_m !== q.y_m) return zylinderY(radius_m, Math.min(p.y_m, q.y_m), Math.max(p.y_m, q.y_m), p.x_m, p.z_m);
  return zylinderZ(radius_m, Math.min(p.z_m, q.z_m), Math.max(p.z_m, q.z_m), p.x_m, p.y_m);
}

function rohrGruppe(fuehrung, kante, gewaehlt) {
  const radius_m = rohrRadius_m(fuehrung);
  const { punkte } = fuehrung.rohr;
  const gruppe = new Group();
  gruppe.name = 'rauchrohr';
  gruppe.userData = { kessel: fuehrung.kessel };
  const teile = [];
  for (let i = 1; i < punkte.length; i += 1) {
    teile.push(koerperMitKontur('rohrStueck', strecke(radius_m, punkte[i - 1], punkte[i]), rr.rohr, kante));
  }
  // Bögen als Kugel in jeder Ecke: schließt die Fuge zwischen den Zylindern ohne Torus-Rechnung.
  for (const p of punkte.slice(1, -1)) {
    const n = segmente(radius_m);
    const kugel = new SphereGeometry(radius_m, n, n / BOGEN_BREITEN_TEILER);
    kugel.translate(p.x_m, p.y_m, p.z_m);
    teile.push(koerperMitKontur('bogen', kugel, rr.rohr, kante));
  }
  for (const t of teile) {
    if (gewaehlt) mitAuswahlKontur(t);
    gruppe.add(t);
  }
  return gruppe;
}

function kaminGruppe(fuehrung, kante, gewaehlt) {
  const { x_m, z_m, fuss_m, muendung_m } = fuehrung.kamin;
  const radius_m = kaminRadius_m(fuehrung);
  const gruppe = new Group();
  gruppe.name = 'kamin';
  gruppe.userData = { kessel: fuehrung.kessel };
  const mantel = koerperMitKontur('kaminMantel', zylinderY(radius_m, fuss_m, muendung_m, x_m, z_m), rr.kamin, kante);
  if (gewaehlt) mitAuswahlKontur(mantel);
  gruppe.add(mantel);

  const n = segmente(radius_m);
  for (let k = 1; fuss_m + k * rr.kaminRing_m < muendung_m - RUNDUNG; k += 1) {
    const y_m = fuss_m + k * rr.kaminRing_m;
    const punkte = [];
    for (let i = 0; i < n; i += 1) {
      const a = (2 * Math.PI * i) / n;
      const b = (2 * Math.PI * (i + 1)) / n;
      punkte.push(x_m + radius_m * Math.cos(a), y_m, z_m + radius_m * Math.sin(a),
        x_m + radius_m * Math.cos(b), y_m, z_m + radius_m * Math.sin(b));
    }
    gruppe.add(linien('kaminRing', punkte, g3.korpusKante));
  }

  const halbeBreite_m = (radius_m * REINIGUNG_BREITE_ANTEIL) / 2;
  const unten_m = fuss_m + radius_m * REINIGUNG_ABSTAND_ANTEIL;
  const tiefe_m = radius_m * REINIGUNG_TIEFE_ANTEIL;
  gruppe.add(koerperMitKontur('reinigung', quader(
    x_m - halbeBreite_m, x_m + halbeBreite_m,
    unten_m, unten_m + radius_m * REINIGUNG_HOEHE_ANTEIL,
    z_m + radius_m - tiefe_m, z_m + radius_m + tiefe_m,
  ), rr.dachkragen, kante));
  return gruppe;
}

/** Kragen auf der Dachfläche; steht der Kamin nicht über einer Dach-Teilfläche (z. B. außerhalb des Dachs), entfällt er. */
function dachkragen(aufbau, fuehrung) {
  const { x_m, z_m } = fuehrung.kamin;
  const ueberDach = aufbau.teilflaechen.some((t) => x_m >= t.minX_m && x_m <= t.maxX_m && z_m >= t.minZ_m && z_m <= t.maxZ_m);
  if (!ueberDach) return null;
  const radius_m = kaminRadius_m(fuehrung);
  const unten_m = dachflaecheHoehe_m(aufbau, x_m, z_m);
  const geometrie = zylinderY(radius_m * KRAGEN_RADIUS_ANTEIL, unten_m, unten_m + radius_m * KRAGEN_HOEHE_ANTEIL, x_m, z_m);
  return koerperMitKontur('dachkragen', geometrie, rr.dachkragen, g3.korpusKante, { kessel: fuehrung.kessel });
}

/** Senkrechte Maßkette neben dem Kamin vom fiktiven First bis zur Mündung (DESIGN §22.4). */
function muendungsmass(konfig, fuehrung, beschriftung) {
  const { x_m, z_m, muendung_m } = fuehrung.kamin;
  const radius_m = kaminRadius_m(fuehrung);
  const first_m = firstHoehe_m(konfig);
  const lx_m = x_m + radius_m * MASS_ABSTAND_ANTEIL;
  const strich_m = radius_m * MASS_STRICH_ANTEIL;
  const gruppe = new Group();
  gruppe.name = 'muendungsmass';
  gruppe.userData = { kessel: fuehrung.kessel };
  gruppe.add(linien('masslinie', [
    lx_m, first_m, z_m, lx_m, muendung_m, z_m,
    lx_m - strich_m, first_m, z_m, lx_m + strich_m, first_m, z_m,
    lx_m - strich_m, muendung_m, z_m, lx_m + strich_m, muendung_m, z_m,
  ], rr.muendungMass));
  if (beschriftung) {
    const ueber = formatiereZahl(muendung_m - first_m, 2);
    // Über dem gesetzlichen Minimum (Kessel über 400 kW) ist der Zuschlag ein Planwert, keine Mindesthöhe.
    const einordnung = muendung_m > kaminMuendung_m(konfig) ? 'Planwert' : `mind. ${ueber}${SCHMAL}m`;
    const text = textSprite('masstext', `${ueber}${SCHMAL}m über fiktivem First (${einordnung})`,
      rr.muendungMass, tokens.schrift.familieZahl.wert, true, 'beschriftung');
    text.position.set(lx_m, (first_m + muendung_m) / 2, z_m);
    richteAus(text, 'mitte', 0);
    gruppe.add(text);
  }
  return gruppe;
}

/**
 * Rauchrohre und Kamine aller Kessel.
 * @param {Konfiguration} konfig
 * @param {{ art: string, index: number } | null} auswahl  `zustand().ausbau ?? null`; bei `art: 'rauchrohr'` ist
 *   `index` die Kessel-Nummer in der Geräteliste
 * @param {{ beschriftung?: boolean }} [optionen]  ohne Beschriftung (Tests ohne DOM) entfällt der Text des Mündungsmaßes
 * @returns {Group}  Name `rauchrohre`; Kinder `rauchrohr`, `kamin`, `dachkragen`, `muendungsmass` je mit `userData.kessel`
 * @throws {Error} mit Beschriftung, wenn der Browser keine 2D-Zeichenfläche liefert
 */
export function baueRauchrohre(konfig, auswahl, { beschriftung = true } = {}) {
  const gruppe = new Group();
  gruppe.name = 'rauchrohre';
  const aufbau = dachAufbau(konfig);
  for (const fuehrung of rauchrohre(konfig)) {
    const kante = fuehrung.stoesse.length > 0 ? tokens.farbe.warnung : g3.korpusKante;
    const gewaehlt = auswahl !== null && auswahl.art === 'rauchrohr' && auswahl.index === fuehrung.kessel;
    if (fuehrung.rohr !== null) gruppe.add(rohrGruppe(fuehrung, kante, gewaehlt));
    gruppe.add(kaminGruppe(fuehrung, kante, gewaehlt));
    if (aufbau !== null) {
      const kragen = dachkragen(aufbau, fuehrung);
      if (kragen !== null) gruppe.add(kragen);
      gruppe.add(muendungsmass(konfig, fuehrung, beschriftung));
    }
  }
  return gruppe;
}
